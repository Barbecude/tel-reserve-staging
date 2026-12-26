<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\GoogleCalendarToken;
use App\Models\Reservation;
use App\Services\GoogleCalendarService;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Throwable;

class GoogleCalendarController extends Controller
{
    public function __construct(
        private readonly GoogleCalendarService $calendarService,
    ) {}

  
    public function status(Request $request): JsonResponse
    {
        $token = GoogleCalendarToken::where('user_id', $request->user()->id)->first();

        return response()->json([
            'configured' => $this->calendarService->isConfigured(),
            'connected' => (bool) $token,
            'google_email' => $token?->google_email,
        ]);
    }


    public function connect(Request $request): JsonResponse
    {
        if (! $this->calendarService->isConfigured()) {
            return response()->json([
                'message' => 'Kredensial Google Calendar OAuth belum diisi di server (.env).',
            ], 422);
        }

        return response()->json([
            'url' => $this->calendarService->getAuthUrl($request->user()),
        ]);
    }

    public function callback(Request $request): RedirectResponse
    {
        $frontendUrl = rtrim(config('services.google_calendar.frontend_url', 'http://localhost:5173'), '/');

        if (! $request->filled('code') || ! $request->filled('state')) {
            return redirect($frontendUrl . '?calendar=error');
        }

        try {
            $token = $this->calendarService->handleCallback(
                (string) $request->query('code'),
                (string) $request->query('state')
            );

            NotificationService::send(
                $token->user_id,
                'Google Calendar Terhubung',
                'Akun Google (' . ($token->google_email ?? 'Google') . ') berhasil dihubungkan untuk sinkronisasi jadwal.',
                'success'
            );

            return redirect($frontendUrl . '?calendar=connected');
        } catch (Throwable) {
            return redirect($frontendUrl . '?calendar=error');
        }
    }


    public function disconnect(Request $request): JsonResponse
    {
        GoogleCalendarToken::where('user_id', $request->user()->id)->delete();

        return response()->json([
            'message' => 'Koneksi Google Calendar diputuskan.',
        ]);
    }


    public function syncReservation(Request $request, Reservation $reservation): JsonResponse
    {
        if ($reservation->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Tidak diizinkan.'], 403);
        }

        $reservation->loadMissing('room');
        $token = GoogleCalendarToken::where('user_id', $request->user()->id)->first();

        if ($token) {
            try {
                $event = $this->calendarService->createEvent($token, $reservation);
                $reservation->update(['synced_to_calendar' => true]);

                NotificationService::send(
                    $request->user()->id,
                    'Tersinkron ke Google Calendar',
                    'Jadwal ' . ($reservation->room?->name ?? 'ruangan') . ' (' . $reservation->schedule_label . ') telah ditambahkan ke Google Calendar.',
                    'success',
                    $reservation->id
                );

                return response()->json([
                    'message' => 'Jadwal berhasil ditambahkan ke Google Calendar.',
                    'mode' => 'api',
                    'event_url' => $event['event_url'],
                ]);
            } catch (Throwable) {
     //  sengaaja kosong supaya tidak menggagalkan respons booking ke user dan kolom synced_to_calendar tetap false
            }
        }

        $templateUrl = $this->calendarService->buildTemplateUrl($reservation);
        $reservation->update(['synced_to_calendar' => true]);

        return response()->json([
            'message' => 'Tautan Google Calendar siap dibuka.',
            'mode' => 'template',
            'template_url' => $templateUrl,
        ]);
    }
}
