<?php

namespace App\Services;

use App\Models\GoogleCalendarToken;
use App\Models\Reservation;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class GoogleCalendarService
{
    public function isConfigured(): bool
    {
        return filled(config('services.google_calendar.client_id'))
            && filled(config('services.google_calendar.client_secret'));
    }

    public function getAuthUrl(User $user): string
    {
        $state = Crypt::encryptString((string) $user->id);

        $query = http_build_query([
            'client_id' => config('services.google_calendar.client_id'),
            'redirect_uri' => config('services.google_calendar.redirect_uri'),
            'response_type' => 'code',
            'scope' => 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/userinfo.email',
            'access_type' => 'offline',
            'prompt' => 'consent',
            'state' => $state,
        ]);

        return 'https://accounts.google.com/o/oauth2/v2/auth?' . $query;
    }

    public function handleCallback(string $code, string $state): GoogleCalendarToken
    {
        $userId = (int) Crypt::decryptString($state);

        $tokenResponse = Http::asForm()->post('https://oauth2.googleapis.com/token', [
            'code' => $code,
            'client_id' => config('services.google_calendar.client_id'),
            'client_secret' => config('services.google_calendar.client_secret'),
            'redirect_uri' => config('services.google_calendar.redirect_uri'),
            'grant_type' => 'authorization_code',
        ]);

        if ($tokenResponse->failed()) {
            throw new RuntimeException('Gagal menukar kode OAuth Google Calendar.');
        }

        $payload = $tokenResponse->json();
        $accessToken = $payload['access_token'] ?? null;

        if (! $accessToken) {
            throw new RuntimeException('Access token Google tidak ditemukan.');
        }

        $userInfo = Http::withToken($accessToken)
            ->get('https://www.googleapis.com/oauth2/v2/userinfo')
            ->json();

        $existing = GoogleCalendarToken::where('user_id', $userId)->first();

        return GoogleCalendarToken::updateOrCreate(
            ['user_id' => $userId],
            [
                'google_email' => $userInfo['email'] ?? $existing?->google_email,
                'access_token' => $accessToken,
                'refresh_token' => $payload['refresh_token'] ?? $existing?->refresh_token,
                'expires_at' => isset($payload['expires_in'])
                    ? now()->addSeconds((int) $payload['expires_in'])
                    : null,
            ]
        );
    }

    public function createEvent(GoogleCalendarToken $token, Reservation $reservation): array
    {
        $accessToken = $this->ensureFreshAccessToken($token);
        $reservation->loadMissing('room');

        [$start, $end] = $this->parseScheduleWindow($reservation->schedule_label);

        $response = Http::withToken($accessToken)->post(
            'https://www.googleapis.com/calendar/v3/calendars/primary/events',
            [
                'summary' => 'Peminjaman Ruang: ' . ($reservation->room?->name ?? 'Tel Reserve'),
                'location' => $reservation->room?->building ?? 'Telkom University',
                'description' => trim(
                    'Keperluan: ' . ($reservation->purpose ?: 'Peminjaman ruang kampus') . "\n"
                    . 'Jadwal: ' . $reservation->schedule_label . "\n"
                    . 'Dipesan melalui Tel Reserve'
                ),
                'start' => [
                    'dateTime' => $start->toIso8601String(),
                    'timeZone' => 'Asia/Jakarta',
                ],
                'end' => [
                    'dateTime' => $end->toIso8601String(),
                    'timeZone' => 'Asia/Jakarta',
                ],
            ]
        );

        if ($response->failed()) {
            throw new RuntimeException('Gagal membuat event di Google Calendar.');
        }

        $data = $response->json();

        return [
            'event_id' => $data['id'] ?? '',
            'event_url' => $data['htmlLink'] ?? 'https://calendar.google.com',
        ];
    }

    public function buildTemplateUrl(Reservation $reservation): string
    {
        $reservation->loadMissing('room');
        [$start, $end] = $this->parseScheduleWindow($reservation->schedule_label);

        $dates = $start->copy()->utc()->format('Ymd\THis\Z')
            . '/'
            . $end->copy()->utc()->format('Ymd\THis\Z');

        $query = http_build_query([
            'action' => 'TEMPLATE',
            'text' => 'Peminjaman Ruang: ' . ($reservation->room?->name ?? 'Tel Reserve'),
            'location' => $reservation->room?->building ?? 'Telkom University',
            'details' => trim(
                'Keperluan: ' . ($reservation->purpose ?: 'Peminjaman ruang kampus') . "\n"
                . 'Jadwal: ' . $reservation->schedule_label . "\n"
                . 'Tel Reserve'
            ),
            'dates' => $dates,
        ]);

        return 'https://calendar.google.com/calendar/render?' . $query;
    }

    private function ensureFreshAccessToken(GoogleCalendarToken $token): string
    {
        if ($token->expires_at && $token->expires_at->isFuture()) {
            return $token->access_token;
        }

        if (! $token->refresh_token || ! $this->isConfigured()) {
            return $token->access_token;
        }

        $response = Http::asForm()->post('https://oauth2.googleapis.com/token', [
            'client_id' => config('services.google_calendar.client_id'),
            'client_secret' => config('services.google_calendar.client_secret'),
            'refresh_token' => $token->refresh_token,
            'grant_type' => 'refresh_token',
        ]);

        if ($response->successful()) {
            $data = $response->json();
            if (! empty($data['access_token'])) {
                $token->update([
                    'access_token' => $data['access_token'],
                    'expires_at' => isset($data['expires_in'])
                        ? now()->addSeconds((int) $data['expires_in'])
                        : $token->expires_at,
                ]);
            }
        }

        return $token->access_token;
    }

    private function parseScheduleWindow(string $label): array
    {
        $tz = 'Asia/Jakarta';
        $baseDate = Carbon::now($tz);

        if (stripos($label, 'besok') !== false) {
            $baseDate = $baseDate->addDay();
        } elseif (preg_match('/(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)\s+(\d{4})/i', $label, $m)) {
            $months = [
                'jan' => 1, 'feb' => 2, 'mar' => 3, 'apr' => 4,
                'mei' => 5, 'jun' => 6, 'jul' => 7, 'agu' => 8,
                'sep' => 9, 'okt' => 10, 'nov' => 11, 'des' => 12,
            ];
            $month = $months[strtolower($m[2])] ?? $baseDate->month;
            $baseDate = Carbon::create((int) $m[3], $month, (int) $m[1], 0, 0, 0, $tz);
        }

        if (preg_match('/(\d{1,2})[.:](\d{2})\s*[-–]\s*(\d{1,2})[.:](\d{2})/', $label, $t)) {
            $start = $baseDate->copy()->setTime((int) $t[1], (int) $t[2], 0);
            $end = $baseDate->copy()->setTime((int) $t[3], (int) $t[4], 0);
            return [$start, $end];
        }

        if (preg_match('/(\d{1,2})[.:](\d{2})/', $label, $t)) {
            $start = $baseDate->copy()->setTime((int) $t[1], (int) $t[2], 0);
            return [$start, $start->copy()->addHours(2)];
        }

        $start = $baseDate->copy()->setTime(9, 0, 0);
        return [$start, $start->copy()->addHours(2)];
    }
}
