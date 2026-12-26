<?php

namespace Tests\Feature;

use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use Database\Seeders\RoomSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StaffApprovalTest extends TestCase
{
    use RefreshDatabase;

    public function test_mahasiswa_is_forbidden_from_approving_or_rejecting_reservations(): void
    {
        RoomSeeder::seedDefaults();
        $mahasiswa = User::factory()->create(['role' => 'mahasiswa']);
        $room = Room::firstOrFail();

        $reservation = Reservation::create([
            'user_id' => $mahasiswa->id,
            'room_id' => $room->id,
            'date_label' => 'Kamis, 3 Des 2026',
            'time_slot' => '14.00 - 16.00',
            'schedule_label' => 'Kamis, 3 Des 2026, 14.00 - 16.00',
            'status' => 'pending',
        ]);

        $this->actingAs($mahasiswa, 'sanctum')
            ->patchJson("/api/staff/reservations/{$reservation->id}/approve")
            ->assertForbidden();

        $this->actingAs($mahasiswa, 'sanctum')
            ->patchJson("/api/staff/reservations/{$reservation->id}/reject", [
                'reason' => 'Bentrok jadwal',
            ])
            ->assertForbidden();
    }

    public function test_new_reservation_starts_pending_and_staff_can_approve(): void
    {
        RoomSeeder::seedDefaults();
        $mahasiswa = User::factory()->create(['role' => 'mahasiswa']);
        $staff = User::factory()->create(['role' => 'staff']);
        $room = Room::where('name', 'Ruang Diskusi 3B')->firstOrFail();

        $createRes = $this->actingAs($mahasiswa, 'sanctum')
            ->postJson('/api/reservations', [
                'room_id' => $room->id,
                'date_label' => 'Kamis, 3 Des 2026',
                'time_slot' => '14.00 - 16.00',
                'schedule_label' => 'Kamis, 3 Des 2026, 14.00 - 16.00',
                'purpose' => 'Diskusi PBW2',
                'attendee_count' => 6,
            ])
            ->assertCreated()
            ->assertJsonPath('reservation.status', 'pending');

        $reservationId = $createRes->json('reservation.id');

        $this->actingAs($staff, 'sanctum')
            ->getJson('/api/staff/overview')
            ->assertOk()
            ->assertJsonPath('stats.pending_reservations', 1);

        $this->actingAs($staff, 'sanctum')
            ->patchJson("/api/staff/reservations/{$reservationId}/approve")
            ->assertOk()
            ->assertJsonPath('reservation.status', 'confirmed');

        $this->assertDatabaseHas('reservations', [
            'id' => $reservationId,
            'status' => 'confirmed',
        ]);

        $this->assertDatabaseHas('notifications', [
            'user_id' => $mahasiswa->id,
            'reservation_id' => $reservationId,
            'title' => 'Peminjaman Disetujui',
        ]);

        // Cannot approve an already confirmed reservation
        $this->actingAs($staff, 'sanctum')
            ->patchJson("/api/staff/reservations/{$reservationId}/approve")
            ->assertUnprocessable();
    }

    public function test_staff_can_reject_reservation_and_free_time_slot(): void
    {
        RoomSeeder::seedDefaults();
        $mahasiswa = User::factory()->create(['role' => 'mahasiswa']);
        $staff = User::factory()->create(['role' => 'staff']);
        $room = Room::where('name', 'Ruang Diskusi 3B')->firstOrFail();

        $reservation = Reservation::create([
            'user_id' => $mahasiswa->id,
            'room_id' => $room->id,
            'date_label' => 'Kamis, 3 Des 2026',
            'time_slot' => '14.00 - 16.00',
            'schedule_label' => 'Kamis, 3 Des 2026, 14.00 - 16.00',
            'status' => 'pending',
        ]);

        // Slot is occupied while pending
        $this->actingAs($mahasiswa, 'sanctum')
            ->getJson("/api/rooms/{$room->id}?date=" . urlencode('Kamis, 3 Des 2026'))
            ->assertOk()
            ->assertJsonPath('slots.3.status', 'Penuh');

        $this->actingAs($staff, 'sanctum')
            ->patchJson("/api/staff/reservations/{$reservation->id}/reject", [
                'reason' => 'Ruangan dipakai untuk kegiatan fakultas',
            ])
            ->assertOk()
            ->assertJsonPath('reservation.status', 'rejected');

        $this->assertDatabaseHas('reservations', [
            'id' => $reservation->id,
            'status' => 'rejected',
        ]);

        $this->assertDatabaseHas('notifications', [
            'user_id' => $mahasiswa->id,
            'reservation_id' => $reservation->id,
            'title' => 'Peminjaman Ditolak',
        ]);

        // Slot becomes available again after rejection
        $this->actingAs($mahasiswa, 'sanctum')
            ->getJson("/api/rooms/{$room->id}?date=" . urlencode('Kamis, 3 Des 2026'))
            ->assertOk()
            ->assertJsonPath('slots.3.status', 'Tersedia')
            ->assertJsonPath('slots.3.available', true);
    }
}
