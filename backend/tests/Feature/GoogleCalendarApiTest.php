<?php

namespace Tests\Feature;

use App\Models\GoogleCalendarToken;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GoogleCalendarApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_calendar_status_returns_disconnected_by_default(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->getJson('/api/google-calendar/status');

        $response->assertOk()
            ->assertJsonPath('connected', false)
            ->assertJsonPath('google_email', null);
    }

    public function test_calendar_connect_returns_422_when_oauth_credentials_missing(): void
    {
        config([
            'services.google_calendar.client_id' => null,
            'services.google_calendar.client_secret' => null,
        ]);

        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->getJson('/api/google-calendar/connect');

        $response->assertStatus(422)
            ->assertJsonStructure(['message']);
    }

    public function test_calendar_connect_returns_google_oauth_url_when_configured(): void
    {
        config([
            'services.google_calendar.client_id' => 'test-client-id',
            'services.google_calendar.client_secret' => 'test-client-secret',
            'services.google_calendar.redirect_uri' => 'http://127.0.0.1:8001/api/google-calendar/callback',
        ]);

        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $response = $this->getJson('/api/google-calendar/connect');

        $response->assertOk()
            ->assertJsonStructure(['url']);

        $this->assertStringStartsWith(
            'https://accounts.google.com/o/oauth2/v2/auth?',
            (string) $response->json('url')
        );
    }

    public function test_sync_reservation_falls_back_to_template_url_when_not_connected(): void
    {
        $user = User::factory()->create();
        $room = Room::create([
            'name' => 'Ruang Diskusi 2A',
            'building' => 'Gedung Tokong Nanas Lt. 2',
            'category' => 'diskusi',
            'capacity' => 8,
            'highlight' => 'Cocok untuk diskusi',
            'image_url' => '/images/rooms/ruang-diskusi-2a.jpg',
            'is_recommended' => true,
        ]);

        $reservation = Reservation::create([
            'user_id' => $user->id,
            'room_id' => $room->id,
            'date_label' => 'Senin, 14 Des 2026',
            'time_slot' => '08.00 - 10.00',
            'schedule_label' => 'Senin, 14 Des 2026, 08.00 - 10.00',
            'purpose' => 'Rapat PBW2',
            'attendee_count' => 4,
            'status' => 'confirmed',
            'synced_to_calendar' => false,
        ]);

        Sanctum::actingAs($user);

        $response = $this->postJson("/api/reservations/{$reservation->id}/calendar-sync");

        $response->assertOk()
            ->assertJsonPath('mode', 'template');

        $this->assertStringStartsWith(
            'https://calendar.google.com/calendar/render?',
            (string) $response->json('template_url')
        );
    }

    public function test_user_can_disconnect_google_calendar_token(): void
    {
        $user = User::factory()->create();

        GoogleCalendarToken::create([
            'user_id' => $user->id,
            'google_email' => 'zevaldo@gmail.com',
            'access_token' => 'fake-access-token',
            'refresh_token' => 'fake-refresh-token',
            'expires_at' => now()->addHour(),
        ]);

        Sanctum::actingAs($user);

        $response = $this->deleteJson('/api/google-calendar/disconnect');

        $response->assertOk();
        $this->assertDatabaseMissing('google_calendar_tokens', [
            'user_id' => $user->id,
        ]);
    }
}
