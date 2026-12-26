<?php

namespace Tests\Feature;

use App\Models\Room;
use App\Models\User;
use Database\Seeders\RoomSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RoomCatalogTest extends TestCase
{
    use RefreshDatabase;

    public function test_room_detail_returns_facilities_and_time_slots(): void
    {
        RoomSeeder::seedDefaults();
        $user = User::factory()->create();
        $room = Room::where('name', 'Ruang Diskusi 3B')->firstOrFail();

        Sanctum::actingAs($user);

        $response = $this->getJson("/api/rooms/{$room->id}?date=".urlencode('Kamis, 3 Des 2026'));

        $response->assertOk()
            ->assertJsonPath('room.name', 'Ruang Diskusi 3B')
            ->assertJsonPath('room.building', 'Gedung Cacuk Sudarijanto Lt. 3')
            ->assertJsonPath('room.capacity', 10)
            ->assertJsonPath('room.facilities.0', 'Wi-Fi Kampus')
            ->assertJsonPath('room.facilities.1', 'Smart TV & HDMI')
            ->assertJsonPath('room.facilities.2', '10 Kursi & Meja')
            ->assertJsonCount(4, 'slots')
            ->assertJsonPath('slots.1.status', 'Penuh');
    }

    public function test_booking_slot_marks_it_full_and_prevents_double_booking(): void
    {
        RoomSeeder::seedDefaults();
        $user = User::factory()->create();
        $room = Room::where('name', 'Ruang Diskusi 3B')->firstOrFail();

        Sanctum::actingAs($user);

        $this->postJson('/api/reservations', [
            'room_id' => $room->id,
            'date_label' => 'Kamis, 3 Des 2026',
            'time_slot' => '14.00 - 16.00',
            'schedule_label' => 'Kamis, 3 Des 2026, 14.00 - 16.00',
            'purpose' => 'Diskusi Tugas Besar Pemrograman Web 2',
            'attendee_count' => 8,
            'synced_to_calendar' => false,
        ])
            ->assertCreated()
            ->assertJsonPath('reservation.attendee_count', 8)
            ->assertJsonPath('reservation.synced_to_calendar', false);

        $this->getJson("/api/rooms/{$room->id}?date=".urlencode('Kamis, 3 Des 2026'))
            ->assertOk()
            ->assertJsonPath('slots.3.status', 'Penuh')
            ->assertJsonPath('slots.3.available', false);

        $this->postJson('/api/reservations', [
            'room_id' => $room->id,
            'date_label' => 'Kamis, 3 Des 2026',
            'time_slot' => '14.00 - 16.00',
            'schedule_label' => 'Kamis, 3 Des 2026, 14.00 - 16.00',
        ])
            ->assertUnprocessable();
    }

    public function test_rooms_endpoint_filters_by_category_and_search(): void
    {
        RoomSeeder::seedDefaults();
        $user = User::factory()->create();

        Sanctum::actingAs($user);

        $this->getJson('/api/rooms?category=aula')
            ->assertOk()
            ->assertJsonFragment(['name' => 'Aula Manterawu'])
            ->assertJsonFragment(['name' => 'Aula Damar'])
            ->assertJsonMissing(['name' => 'Ruang Diskusi 3B']);
    }

    public function test_all_seeded_rooms_have_dummy_image_urls(): void
    {
        RoomSeeder::seedDefaults();
        $user = User::factory()->create();

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/rooms')
            ->assertOk();

        $rooms = $response->json('rooms');
        $this->assertCount(14, $rooms);

        foreach ($rooms as $room) {
            $this->assertNotEmpty($room['image_url']);
            $this->assertTrue(
                str_starts_with($room['image_url'], 'https://')
                || str_starts_with($room['image_url'], '/images/rooms/')
            );
        }
    }

    public function test_guest_can_browse_rooms_and_room_detail_without_authentication(): void
    {
        RoomSeeder::seedDefaults();
        $room = Room::where('name', 'Ruang Diskusi 3B')->firstOrFail();

        $this->getJson('/api/rooms?recommended=1')
            ->assertOk()
            ->assertJsonCount(3, 'rooms');

        $this->getJson("/api/rooms/{$room->id}?date=".urlencode('Kamis, 3 Des 2026'))
            ->assertOk()
            ->assertJsonPath('room.name', 'Ruang Diskusi 3B')
            ->assertJsonCount(4, 'slots');
    }

    public function test_guest_cannot_create_reservation_without_authentication(): void
    {
        RoomSeeder::seedDefaults();
        $room = Room::where('name', 'Ruang Diskusi 3B')->firstOrFail();

        $this->postJson('/api/reservations', [
            'room_id' => $room->id,
            'schedule_label' => 'Kamis, 3 Des 2026, 14.00 - 16.00',
        ])->assertUnauthorized();
    }
}
