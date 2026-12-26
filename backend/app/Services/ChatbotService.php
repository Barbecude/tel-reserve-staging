<?php

namespace App\Services;

use App\Models\GoogleCalendarToken;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\RoomSeeder;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Throwable;

class ChatbotService
{
    private const DEFAULT_SLOTS = [
        '08.00 - 10.00',
        '10.00 - 12.00',
        '12.00 - 14.00',
        '14.00 - 16.00',
    ];

    public function __construct(
        private readonly GoogleCalendarService $calendarService
    ) {}

    public function isConfigured(): bool
    {
        return filled(config('services.openrouter.api_key'));
    }

    public function reply(string $message, array $history = [], ?User $user = null, ?string $requestedModel = null): array
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('Layanan Chatbot AI belum dikonfigurasi. Isi OPENROUTER_API_KEY pada backend/.env.', 503);
        }

        $startedAt = microtime(true);
        $model = filled($requestedModel)
            ? $requestedModel
            : (string) config('services.openrouter.model', 'openrouter/free');
        $baseUrl = rtrim((string) config('services.openrouter.base_url', 'https://openrouter.ai/api/v1'), '/');

        $context = $this->buildContext($user);

        $messages = [
            [
                'role' => 'system',
                'content' => $context['prompt'],
            ],
        ];

        foreach (array_slice($history, -8) as $item) {
            if (! empty($item['role']) && ! empty($item['content'])) {
                $messages[] = [
                    'role' => $item['role'],
                    'content' => (string) $item['content'],
                ];
            }
        }

        $messages[] = [
            'role' => 'user',
            'content' => $message,
        ];

        $steps = [
            'Memahami maksud pertanyaan pengguna',
            sprintf('Membaca %d data ruangan aktif dari database Tel Reserve', $context['rooms_count']),
        ];

        $toolsUsed = [];
        $actionMeta = [
            'reservation_created' => false,
            'reservation' => null,
            'needs_login' => false,
            'needs_google_connect' => false,
            'calendar_url' => null,
            'calendar_synced' => false,
        ];

        $isOpenRouter = str_contains($baseUrl, 'openrouter.ai');

        $payload = [
            'model' => $model,
            'messages' => $messages,
            'tools' => $this->toolDefinitions(),
            'tool_choice' => 'auto',
            'temperature' => 0.4,
            'max_tokens' => 1024,
        ];

        if ($isOpenRouter) {
            $payload['reasoning'] = ['enabled' => false];
        }

        $response = $this->callOpenRouter($baseUrl, $payload);

        if ($response->failed() && in_array($response->status(), [400, 404], true)) {
            unset($payload['tools'], $payload['tool_choice']);
            $response = $this->callOpenRouter($baseUrl, $payload);
        }

        if ($response->failed()) {
            $errorDetail = $response->json('error.message') ?? 'Gagal menghubungi layanan OpenRouter.';
            throw new RuntimeException($errorDetail, 502);
        }

        $assistantMessage = data_get($response->json(), 'choices.0.message', []);
        $toolCalls = $assistantMessage['tool_calls'] ?? [];

        if (is_array($toolCalls) && count($toolCalls) > 0) {
            $messages[] = [
                'role' => 'assistant',
                'content' => $assistantMessage['content'] ?? '',
                'tool_calls' => $toolCalls,
            ];

            foreach ($toolCalls as $call) {
                $toolName = (string) data_get($call, 'function.name', '');
                $rawArgs = (string) data_get($call, 'function.arguments', '{}');
                $args = json_decode($rawArgs, true);
                if (! is_array($args)) {
                    $args = [];
                }

                $toolResult = $this->executeTool($toolName, $args, $user, $actionMeta);
                $toolsUsed[] = $toolName;
                $steps[] = $this->describeToolStep($toolName, $args);

                $messages[] = [
                    'role' => 'tool',
                    'tool_call_id' => (string) ($call['id'] ?? ('call_' . uniqid())),
                    'content' => json_encode($toolResult, JSON_UNESCAPED_UNICODE),
                ];
            }

            $followUpPayload = [
                'model' => $model,
                'messages' => $messages,
                'temperature' => 0.4,
                'max_tokens' => 1024,
            ];

            if ($isOpenRouter) {
                $followUpPayload['reasoning'] = ['enabled' => false];
            }

            $followUp = $this->callOpenRouter($baseUrl, $followUpPayload);

            if ($followUp->failed()) {
                $errorDetail = $followUp->json('error.message') ?? 'Gagal menyelesaikan respons setelah menjalankan tool.';
                throw new RuntimeException($errorDetail, 502);
            }

            $response = $followUp;
        }

        $content = trim((string) data_get($response->json(), 'choices.0.message.content', ''));

        if ($content === '') {
            throw new RuntimeException('Respons dari layanan AI kosong. Silakan coba lagi.', 502);
        }

        $resolvedModel = (string) ($response->json('model') ?? $model);
        $durationMs = (int) round((microtime(true) - $startedAt) * 1000);

        if ($user && empty($toolsUsed)) {
            $steps[] = $context['reservations_count'] > 0
                ? sprintf('Memeriksa %d jadwal peminjaman terbaru milik %s', $context['reservations_count'], $user->name)
                : sprintf('Memeriksa riwayat peminjaman akun %s', $user->name);
        }

        $steps[] = sprintf('Menyusun jawaban melalui %s', $resolvedModel);

        return [
            'reply' => $content,
            'model' => $resolvedModel,
            'duration_ms' => $durationMs,
            'thinking_steps' => $steps,
            'tools_used' => array_values(array_unique($toolsUsed)),
            'action' => $actionMeta,
        ];
    }

    private function callOpenRouter(string $baseUrl, array $payload)
    {
        return Http::withHeaders([
            'Authorization' => 'Bearer ' . config('services.openrouter.api_key'),
            'HTTP-Referer' => (string) config('services.openrouter.site_url', 'http://localhost:5173'),
            'X-Title' => (string) config('services.openrouter.app_name', 'Tel Reserve'),
        ])
            ->acceptJson()
            ->timeout(30)
            ->post($baseUrl . '/chat/completions', $payload);
    }

    private function toolDefinitions(): array
    {
        return [
            [
                'type' => 'function',
                'function' => [
                    'name' => 'cek_ketersediaan',
                    'description' => 'Mengecek ketersediaan slot jam suatu ruangan pada tanggal tertentu di database Tel Reserve.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => [
                            'room_name' => [
                                'type' => 'string',
                                'description' => 'Nama ruangan, contoh: Ruang Diskusi 2A, Aula Manterawu, Kelas KU3-04.',
                            ],
                            'date_label' => [
                                'type' => 'string',
                                'description' => 'Tanggal target, bisa berupa "hari ini", "besok", atau format seperti "Senin, 14 Des 2026".',
                            ],
                        ],
                        'required' => ['room_name'],
                    ],
                ],
            ],
            [
                'type' => 'function',
                'function' => [
                    'name' => 'buat_peminjaman',
                    'description' => 'Membuat reservasi/peminjaman ruangan langsung ke database Tel Reserve untuk pengguna yang sedang login, dan opsional menyinkronkannya ke Google Calendar.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => [
                            'room_name' => [
                                'type' => 'string',
                                'description' => 'Nama ruangan yang ingin dipinjam, contoh: Ruang Diskusi 2A.',
                            ],
                            'date_label' => [
                                'type' => 'string',
                                'description' => 'Tanggal peminjaman, bisa "hari ini", "besok", atau "Senin, 14 Des 2026".',
                            ],
                            'time_slot' => [
                                'type' => 'string',
                                'enum' => self::DEFAULT_SLOTS,
                                'description' => 'Slot waktu peminjaman. Jika pengguna tidak menyebutkan jam, pilih slot pertama yang tersedia (misal 08.00 - 10.00).',
                            ],
                            'purpose' => [
                                'type' => 'string',
                                'description' => 'Keperluan peminjaman ruangan.',
                            ],
                            'attendee_count' => [
                                'type' => 'integer',
                                'description' => 'Perkiraan jumlah peserta.',
                            ],
                            'sync_google_calendar' => [
                                'type' => 'boolean',
                                'description' => 'Set true jika pengguna meminta memasukkan atau menyinkronkan jadwal ke Google Calendar.',
                            ],
                        ],
                        'required' => ['room_name'],
                    ],
                ],
            ],
            [
                'type' => 'function',
                'function' => [
                    'name' => 'daftar_jadwal_saya',
                    'description' => 'Melihat daftar jadwal peminjaman terbaru milik pengguna yang sedang login.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => new \stdClass(),
                    ],
                ],
            ],
        ];
    }

    private function executeTool(string $name, array $args, ?User $user, array &$actionMeta): array
    {
        return match ($name) {
            'cek_ketersediaan' => $this->toolCheckAvailability($args),
            'buat_peminjaman' => $this->toolCreateReservation($args, $user, $actionMeta),
            'daftar_jadwal_saya' => $this->toolMyReservations($user),
            default => ['ok' => false, 'error' => 'Tool tidak dikenali.'],
        };
    }

    private function toolCheckAvailability(array $args): array
    {
        $room = $this->findRoomByName((string) ($args['room_name'] ?? ''));
        if (! $room) {
            return ['ok' => false, 'error' => 'Ruangan tidak ditemukan di katalog Tel Reserve.'];
        }

        $dateLabel = $this->normalizeDateLabel((string) ($args['date_label'] ?? 'besok'));
        $bookedSlots = Reservation::query()
            ->where('room_id', $room->id)
            ->where('date_label', $dateLabel)
            ->whereNotNull('time_slot')
            ->pluck('time_slot')
            ->all();

        $slots = [];
        foreach (self::DEFAULT_SLOTS as $slot) {
            $isFull = $slot === '10.00 - 12.00' || in_array($slot, $bookedSlots, true);
            $slots[] = [
                'time_slot' => $slot,
                'status' => $isFull ? 'Penuh' : 'Tersedia',
            ];
        }

        return [
            'ok' => true,
            'room' => $room->name,
            'building' => $room->building,
            'capacity' => $room->capacity,
            'date_label' => $dateLabel,
            'slots' => $slots,
        ];
    }

    private function toolCreateReservation(array $args, ?User $user, array &$actionMeta): array
    {
        if (! $user) {
            $actionMeta['needs_login'] = true;

            return [
                'ok' => false,
                'needs_login' => true,
                'error' => 'Pengguna belum masuk akun. Sampaikan dengan singkat bahwa pengguna perlu masuk akun terlebih dahulu melalui tombol Masuk yang tersedia di bawah pesan ini.',
            ];
        }

        $room = $this->findRoomByName((string) ($args['room_name'] ?? ''));
        if (! $room) {
            return [
                'ok' => false,
                'error' => 'Ruangan "' . ($args['room_name'] ?? '') . '" tidak ditemukan di katalog.',
            ];
        }

        $dateLabel = $this->normalizeDateLabel((string) ($args['date_label'] ?? 'besok'));
        $bookedSlots = Reservation::query()
            ->where('room_id', $room->id)
            ->where('date_label', $dateLabel)
            ->whereNotNull('time_slot')
            ->pluck('time_slot')
            ->all();

        $requestedSlot = (string) ($args['time_slot'] ?? '');
        if (! in_array($requestedSlot, self::DEFAULT_SLOTS, true)) {
            $requestedSlot = '';
        }

        if ($requestedSlot === '') {
            foreach (self::DEFAULT_SLOTS as $slot) {
                if ($slot !== '10.00 - 12.00' && ! in_array($slot, $bookedSlots, true)) {
                    $requestedSlot = $slot;
                    break;
                }
            }
        }

        if ($requestedSlot === '' || $requestedSlot === '10.00 - 12.00' || in_array($requestedSlot, $bookedSlots, true)) {
            return [
                'ok' => false,
                'error' => "Slot {$requestedSlot} untuk {$room->name} pada {$dateLabel} sedang penuh. Tawarkan slot lain yang tersedia.",
            ];
        }

        $purpose = trim((string) ($args['purpose'] ?? 'Peminjaman ruang via Asisten AI'));
        $attendeeCount = max(1, min((int) ($args['attendee_count'] ?? min(6, $room->capacity)), $room->capacity));
        $wantCalendar = (bool) ($args['sync_google_calendar'] ?? false);
        $scheduleLabel = "{$dateLabel}, {$requestedSlot}";

        $reservation = Reservation::create([
            'user_id' => $user->id,
            'room_id' => $room->id,
            'date_label' => $dateLabel,
            'time_slot' => $requestedSlot,
            'schedule_label' => $scheduleLabel,
            'purpose' => $purpose,
            'attendee_count' => $attendeeCount,
            'status' => 'confirmed',
            'synced_to_calendar' => false,
        ]);

        $reservation->load('room');

        $calendarSynced = false;
        $calendarUrl = null;
        $needsGoogleConnect = false;

        if ($wantCalendar) {
            $token = GoogleCalendarToken::where('user_id', $user->id)->first();
            if ($token) {
                try {
                    $event = $this->calendarService->createEvent($token, $reservation);
                    $reservation->update(['synced_to_calendar' => true]);
                    $calendarSynced = true;
                    $calendarUrl = $event['event_url'] ?? 'https://calendar.google.com';
                } catch (Throwable) {
                    $needsGoogleConnect = true;
                }
            } else {
                $needsGoogleConnect = true;
            }
        }

        NotificationService::send(
            $user->id,
            'Peminjaman Berhasil Dibuat',
            'Pengajuan ruang ' . $room->name . ' (' . $scheduleLabel . ') telah dicatat melalui Asisten AI.',
            'success',
            $reservation->id
        );

        $actionMeta = [
            'reservation_created' => true,
            'reservation' => $reservation->fresh('room')?->toArray(),
            'needs_login' => false,
            'needs_google_connect' => $needsGoogleConnect,
            'calendar_url' => $calendarUrl,
            'calendar_synced' => $calendarSynced,
        ];

        return [
            'ok' => true,
            'reservation_id' => $reservation->id,
            'room' => $room->name,
            'building' => $room->building,
            'schedule_label' => $scheduleLabel,
            'purpose' => $purpose,
            'attendee_count' => $attendeeCount,
            'status' => $reservation->status,
            'calendar_synced' => $calendarSynced,
            'needs_google_connect' => $needsGoogleConnect,
        ];
    }

    private function toolMyReservations(?User $user): array
    {
        if (! $user) {
            return ['ok' => false, 'error' => 'Pengguna belum login.'];
        }

        $items = Reservation::query()
            ->with('room')
            ->where('user_id', $user->id)
            ->latest('id')
            ->limit(5)
            ->get()
            ->map(fn (Reservation $r) => [
                'id' => $r->id,
                'room' => $r->room?->name ?? 'Ruangan',
                'building' => $r->room?->building ?? '-',
                'schedule_label' => $r->schedule_label,
                'status' => $r->status,
                'synced_to_calendar' => (bool) $r->synced_to_calendar,
            ])
            ->all();

        return [
            'ok' => true,
            'reservations' => $items,
        ];
    }

    private function findRoomByName(string $name): ?Room
    {
        $clean = trim($name);
        if ($clean === '') {
            return null;
        }

        if (Room::count() === 0) {
            RoomSeeder::seedDefaults();
        }

        $exact = Room::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($clean)])
            ->first();

        if ($exact) {
            return $exact;
        }

        return Room::query()
            ->whereRaw('LOWER(name) LIKE ?', ['%' . mb_strtolower($clean) . '%'])
            ->first();
    }

    private function normalizeDateLabel(string $input): string
    {
        $raw = trim($input);
        $tz = 'Asia/Jakarta';
        $lower = mb_strtolower($raw);

        if ($raw === '' || str_contains($lower, 'besok') || str_contains($lower, 'tomorrow')) {
            return $this->formatIndonesianDate(Carbon::now($tz)->addDay());
        }

        if (str_contains($lower, 'hari ini') || str_contains($lower, 'today')) {
            return $this->formatIndonesianDate(Carbon::now($tz));
        }

        if (str_contains($lower, 'lusa')) {
            return $this->formatIndonesianDate(Carbon::now($tz)->addDays(2));
        }

        return $raw;
    }

    private function formatIndonesianDate(Carbon $date): string
    {
        $days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
        $months = [1 => 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

        return sprintf('%s, %d %s %d', $days[$date->dayOfWeek], $date->day, $months[$date->month], $date->year);
    }

    private function describeToolStep(string $name, array $args): string
    {
        return match ($name) {
            'cek_ketersediaan' => 'Menjalankan tool cek_ketersediaan (' . ($args['room_name'] ?? 'ruangan') . ')',
            'buat_peminjaman' => 'Menjalankan tool buat_peminjaman (' . ($args['room_name'] ?? 'ruangan') . (! empty($args['sync_google_calendar']) ? ' + Google Calendar' : '') . ')',
            'daftar_jadwal_saya' => 'Menjalankan tool daftar_jadwal_saya dari database',
            default => "Menjalankan tool {$name}",
        };
    }

    private function buildContext(?User $user): array
    {
        if (Room::count() === 0) {
            RoomSeeder::seedDefaults();
        }

        $rooms = Room::query()->orderBy('id')->get();
        $todayLabel = $this->formatIndonesianDate(Carbon::now('Asia/Jakarta'));
        $tomorrowLabel = $this->formatIndonesianDate(Carbon::now('Asia/Jakarta')->addDay());

        $roomsText = $rooms
            ->map(fn (Room $room) => sprintf(
                '- %s | Gedung: %s | Kapasitas: %d orang | Kategori: %s | Catatan: %s',
                $room->name,
                $room->building,
                $room->capacity,
                $room->category,
                $room->highlight ?? '-'
            ))
            ->implode("\n");

        $prompt = "Kamu adalah Asisten AI resmi Tel Reserve, aplikasi peminjaman ruangan kampus Telkom University.\n"
            . "Tanggal hari ini: {$todayLabel}. Besok: {$tomorrowLabel}.\n"
            . "Jawab pertanyaan pengguna dalam bahasa Indonesia yang sopan, singkat, jelas, dan informatif. Jangan gunakan emoji.\n"
            . "JANGAN pernah menuliskan URL mentah atau link markdown seperti [teks](https://...) di dalam jawaban, karena tombol aksi sudah disediakan langsung oleh antarmuka aplikasi.\n"
            . "Jika tool mengembalikan needs_google_connect=true, sampaikan singkat bahwa peminjaman sudah tersimpan dan pengguna cukup klik tombol Hubungkan Google Calendar di bawah pesan ini untuk menyinkronkan jadwal.\n"
            . "Jika pengguna meminta memesan/booking ruangan, mengecek ketersediaan slot, atau melihat jadwalnya, WAJIB gunakan tool yang tersedia.\n"
            . "Jika pengguna meminta pesan ruangan sekaligus memasukkan ke Google Calendar, panggil tool buat_peminjaman dengan sync_google_calendar=true.\n"
            . "Gunakan hanya data ruangan berikut:\n"
            . $roomsText . "\n\n"
            . "Informasi layanan Tel Reserve:\n"
            . "- Slot waktu peminjaman: 08.00 - 10.00, 10.00 - 12.00, 12.00 - 14.00, dan 14.00 - 16.00.\n"
            . "- Jadwal peminjaman dapat disinkronkan ke Google Calendar melalui OAuth di halaman Jadwal Saya atau tautan Google Calendar.\n";

        $reservationsCount = 0;

        if ($user) {
            $reservations = Reservation::query()
                ->with('room')
                ->where('user_id', $user->id)
                ->latest('id')
                ->limit(3)
                ->get();

            $reservationsCount = $reservations->count();
            $prompt .= "\nPengguna saat ini sudah login: {$user->name} (peran: {$user->role}).\n";

            if ($reservations->isNotEmpty()) {
                $resvText = $reservations->map(fn (Reservation $r) => sprintf(
                    '- %s (%s) - Status: %s',
                    $r->room?->name ?? 'Ruangan',
                    $r->schedule_label,
                    $r->status
                ))->implode("\n");
                $prompt .= "Jadwal peminjaman terbaru milik pengguna:\n{$resvText}\n";
            } else {
                $prompt .= "Pengguna belum memiliki riwayat peminjaman ruang.\n";
            }
        } else {
            $prompt .= "\nPengguna saat ini berstatus tamu (belum login).\n";
        }

        return [
            'prompt' => $prompt,
            'rooms_count' => $rooms->count(),
            'reservations_count' => $reservationsCount,
        ];
    }
}
