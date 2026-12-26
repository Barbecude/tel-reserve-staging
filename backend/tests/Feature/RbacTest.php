<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RbacTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_access_staff_overview(): void
    {
        $this->getJson('/api/staff/overview')
            ->assertUnauthorized();
    }

    public function test_mahasiswa_cannot_access_staff_overview(): void
    {
        $mahasiswa = User::factory()->create(['role' => 'mahasiswa']);
        Sanctum::actingAs($mahasiswa);

        $this->getJson('/api/staff/overview')
            ->assertForbidden();
    }

    public function test_staff_can_access_staff_overview(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);
        Sanctum::actingAs($staff);

        $this->getJson('/api/staff/overview')
            ->assertOk()
            ->assertJsonStructure([
                'stats' => ['total_rooms', 'total_reservations', 'total_users'],
                'reservations',
            ]);
    }
}
