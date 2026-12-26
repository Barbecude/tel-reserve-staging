<?php

namespace Tests\Feature;

use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use Database\Seeders\RoomSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReservationHistoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_sees_only_own_reservation_history_with_summary_counts(): void
    {
        RoomSeeder::seedDefaults();
        $user = User::factory()->create(['role' => 'mahasiswa']);
        $otherUser = User::factory()->create(['role' => 'mahasiswa']);
        $room = Room::where('name', 'Ruang Diskusi 3B')->firstOrFail();

        Reservation::create([
            'user_id' => $user->id,
            'room_id' => $room->id,
            'schedule_label' => 'Kamis, 3 Des 2026, 08.00 - 10.00',
            'purpose' => 'Rapat Himpunan',
            'status' => 'pending',
        ]);

        Reservation::create([
            'user_id' => $user->id,
            'room_id' => $room->id,
            'schedule_label' => 'Kamis, 3 Des 2026, 12.00 - 14.00',
            'purpose' => 'Kelas Pengganti',
            'status' => 'confirmed',
        ]);

        Reservation::create([
            'user_id' => $user->id,
            'room_id' => $room->id,
            'schedule_label' => 'Jumat, 4 Des 2026, 14.00 - 16.00',
            'purpose' => 'Batal',
            'status' => 'cancelled',
        ]);

        // Another user's reservation must not appear
        Reservation::create([
            'user_id' => $otherUser->id,
            'room_id' => $room->id,
            'schedule_label' => 'Sabtu, 5 Des 2026, 10.00 - 12.00',
            'purpose' => 'Milik Orang Lain',
            'status' => 'confirmed',
        ]);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reservations')
            ->assertOk()
            ->assertJsonCount(3, 'reservations')
            ->assertJsonPath('summary.total', 3)
            ->assertJsonPath('summary.pending', 1)
            ->assertJsonPath('summary.confirmed', 1)
            ->assertJsonPath('summary.cancelled', 1)
            ->assertJsonPath('summary.rejected', 0)
            ->assertJsonMissing(['purpose' => 'Milik Orang Lain']);
    }

    public function test_user_can_filter_reservation_history_by_status_and_search_query(): void
    {
        RoomSeeder::seedDefaults();
        $user = User::factory()->create(['role' => 'mahasiswa']);
        $aula = Room::where('name', 'Aula Manterawu')->firstOrFail();
        $diskusi = Room::where('name', 'Ruang Diskusi 3B')->firstOrFail();

        Reservation::create([
            'user_id' => $user->id,
            'room_id' => $aula->id,
            'schedule_label' => 'Senin, 7 Des 2026, 08.00 - 10.00',
            'purpose' => 'Seminar Nasional',
            'status' => 'confirmed',
        ]);

        Reservation::create([
            'user_id' => $user->id,
            'room_id' => $diskusi->id,
            'schedule_label' => 'Selasa, 8 Des 2026, 14.00 - 16.00',
            'purpose' => 'Diskusi Kelompok',
            'status' => 'rejected',
        ]);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reservations?status=confirmed')
            ->assertOk()
            ->assertJsonCount(1, 'reservations')
            ->assertJsonPath('reservations.0.purpose', 'Seminar Nasional');

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/reservations?q=Manterawu')
            ->assertOk()
            ->assertJsonCount(1, 'reservations')
            ->assertJsonPath('reservations.0.room.name', 'Aula Manterawu');
    }
}
