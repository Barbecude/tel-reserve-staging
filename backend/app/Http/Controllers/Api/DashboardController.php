<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\GoogleCalendarToken;
use App\Models\Reservation;
use App\Models\Room;
use App\Services\GoogleCalendarService;
use App\Services\NotificationService;
use Database\Seeders\RoomSeeder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class DashboardController extends Controller
{
    private const DEFAULT_SLOTS = [
        '08.00 - 10.00',
        '10.00 - 12.00',
        '12.00 - 14.00',
        '14.00 - 16.00',
    ];

    public function index(Request $request): JsonResponse
    {
        if (Room::count() === 0) {
            RoomSeeder::seedDefaults();
        }

        $recommendedRooms = Room::query()
            ->where('is_recommended', true)
            ->orderBy('id')
            ->limit(3)
            ->get();

        $latestReservation = Reservation::query()
            ->with('room')
            ->where('user_id', $request->user()->id)
            ->whereNotIn('status', ['rejected', 'cancelled'])
            ->latest('id')
            ->first();

        $nextSchedule = $latestReservation
            ? [
                'id' => $latestReservation->id,
                'room_name' => $latestReservation->room->name,
                'building' => $latestReservation->room->building,
                'schedule_label' => $latestReservation->schedule_label,
                'synced_to_calendar' => $latestReservation->synced_to_calendar,
                'is_sample' => false,
            ]
            : [
                'id' => null,
                'room_name' => 'Ruang Diskusi 3B',
                'building' => 'Gedung Cacuk Lt. 3',
                'schedule_label' => 'Hari ini, 14.00 – 16.00',
                'synced_to_calendar' => true,
                'is_sample' => true,
            ];

        return response()->json([
            'next_schedule' => $nextSchedule,
            'recommended_rooms' => $recommendedRooms,
        ]);
    }

    public function rooms(Request $request): JsonResponse
    {
        if (Room::count() === 0) {
            RoomSeeder::seedDefaults();
        }

        $query = Room::query();

        if ($search = trim((string) $request->query('q', ''))) {
            $query->where(function ($builder) use ($search) {
                $builder->where('name', 'like', "%{$search}%")
                    ->orWhere('building', 'like', "%{$search}%")
                    ->orWhere('highlight', 'like', "%{$search}%");
            });
        }

        $category = trim((string) $request->query('category', ''));
        if ($category !== '' && $category !== 'all') {
            $query->where('category', $category);
        }

        $capacity = (string) $request->query('capacity', '');
        if ($capacity === '1-5') {
            $query->whereBetween('capacity', [1, 5]);
        } elseif ($capacity === '6-10') {
            $query->whereBetween('capacity', [6, 10]);
        } elseif ($capacity === '11-40') {
            $query->whereBetween('capacity', [11, 40]);
        } elseif ($capacity === '40+') {
            $query->where('capacity', '>=', 40);
        }

        if ($request->boolean('recommended')) {
            $query->where('is_recommended', true)->limit(3);
        }

        return response()->json([
            'rooms' => $query->orderBy('id')->get(),
        ]);
    }

    public function roomDetail(Request $request, Room $room): JsonResponse
    {
        $date = trim((string) $request->query('date', 'Kamis, 3 Des 2026'));

        $bookedSlots = Reservation::query()
            ->where('room_id', $room->id)
            ->where('date_label', $date)
            ->whereNotNull('time_slot')
            ->whereNotIn('status', ['rejected', 'cancelled'])
            ->pluck('time_slot')
            ->all();

        $slots = collect(self::DEFAULT_SLOTS)->map(function (string $slot) use ($bookedSlots) {
            $isFull = $slot === '10.00 - 12.00' || in_array($slot, $bookedSlots, true);

            return [
                'time' => $slot,
                'available' => ! $isFull,
                'status' => $isFull ? 'Penuh' : 'Tersedia',
            ];
        })->values();

        return response()->json([
            'room' => $room,
            'date' => $date,
            'slots' => $slots,
        ]);
    }

    public function reservations(Request $request): JsonResponse
    {
        $userId = $request->user()->id;

        $statusCounts = Reservation::query()
            ->where('user_id', $userId)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $summary = [
            'total' => (int) $statusCounts->sum(),
            'pending' => (int) ($statusCounts['pending'] ?? 0),
            'confirmed' => (int) ($statusCounts['confirmed'] ?? 0),
            'rejected' => (int) ($statusCounts['rejected'] ?? 0),
            'cancelled' => (int) ($statusCounts['cancelled'] ?? 0),
        ];

        $query = Reservation::query()
            ->with('room')
            ->where('user_id', $userId);

        $status = trim((string) $request->query('status', ''));
        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        if ($search = trim((string) $request->query('q', ''))) {
            $query->where(function ($builder) use ($search) {
                $builder->where('purpose', 'like', "%{$search}%")
                    ->orWhere('schedule_label', 'like', "%{$search}%")
                    ->orWhereHas('room', function ($roomQuery) use ($search) {
                        $roomQuery->where('name', 'like', "%{$search}%")
                            ->orWhere('building', 'like', "%{$search}%");
                    });
            });
        }

        return response()->json([
            'reservations' => $query->latest('id')->get(),
            'summary' => $summary,
        ]);
    }

    public function storeReservation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'room_id' => ['required', 'integer', 'exists:rooms,id'],
            'date_label' => ['nullable', 'string', 'max:64'],
            'time_slot' => ['nullable', 'string', 'max:32'],
            'schedule_label' => ['required', 'string', 'max:120'],
            'purpose' => ['nullable', 'string', 'max:255'],
            'attendee_count' => ['nullable', 'integer', 'min:1', 'max:500'],
            'synced_to_calendar' => ['nullable', 'boolean'],
        ]);

        if (! empty($validated['date_label']) && ! empty($validated['time_slot'])) {
            $isReserved = Reservation::query()
                ->where('room_id', $validated['room_id'])
                ->where('date_label', $validated['date_label'])
                ->where('time_slot', $validated['time_slot'])
                ->whereNotIn('status', ['rejected', 'cancelled'])
                ->exists();

            if ($isReserved) {
                return response()->json([
                    'message' => 'Slot waktu tersebut sudah penuh. Silakan pilih jam lain.',
                ], 422);
            }
        }

        $reservation = Reservation::create([
            'user_id' => $request->user()->id,
            'room_id' => $validated['room_id'],
            'date_label' => $validated['date_label'] ?? null,
            'time_slot' => $validated['time_slot'] ?? null,
            'schedule_label' => $validated['schedule_label'],
            'purpose' => $validated['purpose'] ?? null,
            'attendee_count' => $validated['attendee_count'] ?? null,
            'synced_to_calendar' => false,
            'status' => 'pending',
        ]);

        $reservation->load('room');

        $wantsSync = $validated['synced_to_calendar'] ?? true;
        if ($wantsSync) {
            $token = GoogleCalendarToken::where('user_id', $request->user()->id)->first();
            if ($token) {
                try {
                    app(GoogleCalendarService::class)->createEvent($token, $reservation);
                    $reservation->update(['synced_to_calendar' => true]);
                } catch (Throwable) {
  
                }
            }
        }

        NotificationService::send(
            $request->user()->id,
            'Peminjaman Berhasil Dibuat',
            'Pengajuan ruang ' . ($reservation->room?->name ?? 'kampus') . ' (' . $reservation->schedule_label . ') telah dicatat dan menunggu persetujuan Staff.',
            'success',
            $reservation->id
        );

        return response()->json([
            'message' => 'Peminjaman ruang berhasil dibuat.',
            'reservation' => $reservation,
        ], 201);
    }

    /**
     * Cancel a pending or confirmed reservation belonging to the authenticated user.
     */
    public function cancelReservation(Request $request, Reservation $reservation): JsonResponse
    {
        if ($reservation->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Anda tidak memiliki izin untuk membatalkan peminjaman ini.',
            ], 403);
        }

        if (! in_array($reservation->status, ['pending', 'confirmed'], true)) {
            return response()->json([
                'message' => 'Peminjaman dengan status ini tidak dapat dibatalkan.',
            ], 422);
        }

        $reservation->update(['status' => 'cancelled']);
        $reservation->load('room');

        NotificationService::send(
            $request->user()->id,
            'Peminjaman Dibatalkan',
            'Peminjaman ruang ' . ($reservation->room?->name ?? 'kampus') . ' (' . $reservation->schedule_label . ') telah dibatalkan.',
            'info',
            $reservation->id
        );

        return response()->json([
            'message' => 'Peminjaman berhasil dibatalkan.',
            'reservation' => $reservation,
        ]);
    }
}
