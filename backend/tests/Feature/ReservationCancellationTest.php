<?php

namespace Tests\Feature;

use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use Database\Seeders\RoomSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReservationCancellationTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_cancel_own_pending_reservation_and_free_slot(): void
    {
        RoomSeeder::seedDefaults();
        $user = User::factory()->create(['role' => 'mahasiswa']);
        $room = Room::where('name', 'Ruang Diskusi 3B')->firstOrFail();

        $reservation = Reservation::create([
            'user_id' => $user->id,
            'room_id' => $room->id,
            'date_label' => 'Kamis, 3 Des 2026',
            'time_slot' => '14.00 - 16.00',
            'schedule_label' => 'Kamis, 3 Des 2026, 14.00 - 16.00',
            'status' => 'pending',
        ]);

        // Slot is occupied before cancellation
        $this->actingAs($user, 'sanctum')
            ->getJson("/api/rooms/{$room->id}?date=" . urlencode('Kamis, 3 Des 2026'))
            ->assertOk()
            ->assertJsonPath('slots.3.status', 'Penuh');

        $this->actingAs($user, 'sanctum')
            ->patchJson("/api/reservations/{$reservation->id}/cancel")
            ->assertOk()
            ->assertJsonPath('reservation.status', 'cancelled');

        $this->assertDatabaseHas('reservations', [
            'id' => $reservation->id,
            'status' => 'cancelled',
        ]);

        $this->assertDatabaseHas('notifications', [
            'user_id' => $user->id,
            'reservation_id' => $reservation->id,
            'title' => 'Peminjaman Dibatalkan',
        ]);

        // Slot becomes available again
        $this->actingAs($user, 'sanctum')
            ->getJson("/api/rooms/{$room->id}?date=" . urlencode('Kamis, 3 Des 2026'))
            ->assertOk()
            ->assertJsonPath('slots.3.status', 'Tersedia')
            ->assertJsonPath('slots.3.available', true);
    }

    public function test_user_can_cancel_own_confirmed_reservation(): void
    {
        RoomSeeder::seedDefaults();
        $user = User::factory()->create(['role' => 'mahasiswa']);
        $room = Room::firstOrFail();

        $reservation = Reservation::create([
            'user_id' => $user->id,
            'room_id' => $room->id,
            'schedule_label' => 'Jumat, 4 Des 2026, 08.00 - 10.00',
            'status' => 'confirmed',
        ]);

        $this->actingAs($user, 'sanctum')
            ->patchJson("/api/reservations/{$reservation->id}/cancel")
            ->assertOk()
            ->assertJsonPath('reservation.status', 'cancelled');
    }

    public function test_user_cannot_cancel_another_users_reservation(): void
    {
        RoomSeeder::seedDefaults();
        $owner = User::factory()->create(['role' => 'mahasiswa']);
        $otherUser = User::factory()->create(['role' => 'mahasiswa']);
        $room = Room::firstOrFail();

        $reservation = Reservation::create([
            'user_id' => $owner->id,
            'room_id' => $room->id,
            'schedule_label' => 'Kamis, 3 Des 2026, 12.00 - 14.00',
            'status' => 'pending',
        ]);

        $this->actingAs($otherUser, 'sanctum')
            ->patchJson("/api/reservations/{$reservation->id}/cancel")
            ->assertForbidden();
    }

    public function test_user_cannot_cancel_already_cancelled_or_rejected_reservation(): void
    {
        RoomSeeder::seedDefaults();
        $user = User::factory()->create(['role' => 'mahasiswa']);
        $room = Room::firstOrFail();

        $rejected = Reservation::create([
            'user_id' => $user->id,
            'room_id' => $room->id,
            'schedule_label' => 'Kamis, 3 Des 2026, 08.00 - 10.00',
            'status' => 'rejected',
        ]);

        $this->actingAs($user, 'sanctum')
            ->patchJson("/api/reservations/{$rejected->id}/cancel")
            ->assertUnprocessable();

        $cancelled = Reservation::create([
            'user_id' => $user->id,
            'room_id' => $room->id,
            'schedule_label' => 'Kamis, 3 Des 2026, 12.00 - 14.00',
            'status' => 'cancelled',
        ]);

        $this->actingAs($user, 'sanctum')
            ->patchJson("/api/reservations/{$cancelled->id}/cancel")
            ->assertUnprocessable();
    }
}
