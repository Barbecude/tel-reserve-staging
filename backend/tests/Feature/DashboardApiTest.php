<?php

namespace Tests\Feature;

use App\Models\Room;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_requires_authentication(): void
    {
        $this->getJson('/api/dashboard')->assertUnauthorized();
    }

    public function test_authenticated_user_receives_dashboard_recommendations_and_next_schedule(): void
    {
        $user = User::factory()->create([
            'name' => 'Budi Santoso',
            'email' => 'budi.santoso@student.telkomuniversity.ac.id',
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/dashboard');

        $response->assertOk()
            ->assertJsonStructure([
                'next_schedule' => [
                    'room_name',
                    'building',
                    'schedule_label',
                    'synced_to_calendar',
                    'is_sample',
                ],
                'recommended_rooms' => [
                    '*' => ['id', 'name', 'building', 'capacity', 'status', 'highlight'],
                ],
            ])
            ->assertJsonCount(3, 'recommended_rooms');
    }

    public function test_user_can_search_rooms_and_create_reservation(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/rooms?q=Manterawu&capacity=40+')
            ->assertOk()
            ->assertJsonFragment(['name' => 'Aula Manterawu']);

        $room = Room::where('name', 'Ruang Diskusi 2A')->firstOrFail();

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/reservations', [
                'room_id' => $room->id,
                'schedule_label' => 'Hari ini, 15.00 – 17.00',
                'purpose' => 'Diskusi kelompok PBW2',
            ])
            ->assertCreated()
            ->assertJsonPath('reservation.room.name', 'Ruang Diskusi 2A');

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('next_schedule.room_name', 'Ruang Diskusi 2A')
            ->assertJsonPath('next_schedule.is_sample', false);
    }
}
