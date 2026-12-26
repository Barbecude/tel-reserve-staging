<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_update_profile_and_upload_avatar(): void
    {
        Storage::fake('public');

        $user = User::factory()->create([
            'name' => 'Nama Lama',
            'role' => 'mahasiswa',
        ]);
        Sanctum::actingAs($user);

        $response = $this->postJson('/api/profile', [
            'name' => 'Nama Baru',
            'nim_nip' => '607062500029',
            'phone' => '081234567890',
            'avatar' => UploadedFile::fake()->image('avatar.png', 200, 200),
        ]);

        $response->assertOk()
            ->assertJsonPath('user.name', 'Nama Baru')
            ->assertJsonPath('user.nim_nip', '607062500029')
            ->assertJsonPath('user.phone', '081234567890');

        $avatarUrl = $response->json('user.avatar_url');
        $this->assertNotNull($avatarUrl);
        $this->assertStringStartsWith('/storage/avatars/', $avatarUrl);

        $relativePath = substr($avatarUrl, strlen('/storage/'));
        Storage::disk('public')->assertExists($relativePath);
    }

    public function test_user_cannot_update_password_with_wrong_current_password(): void
    {
        $user = User::factory()->create([
            'password' => 'password123',
        ]);
        Sanctum::actingAs($user);

        $this->putJson('/api/profile/password', [
            'current_password' => 'salah123',
            'password' => 'passwordbaru123',
            'password_confirmation' => 'passwordbaru123',
        ])->assertStatus(422);
    }

    public function test_user_can_update_password(): void
    {
        $user = User::factory()->create([
            'password' => 'password123',
        ]);
        Sanctum::actingAs($user);

        $this->putJson('/api/profile/password', [
            'current_password' => 'password123',
            'password' => 'passwordbaru123',
            'password_confirmation' => 'passwordbaru123',
        ])->assertOk();

        $this->assertTrue(Hash::check('passwordbaru123', $user->fresh()->password));
    }
}
