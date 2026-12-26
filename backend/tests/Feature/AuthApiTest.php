<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_register_with_campus_email(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Budi Santoso',
            'email' => 'budi.santoso@student.telkomuniversity.ac.id',
            'role' => 'mahasiswa',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $response->assertCreated()
            ->assertJsonStructure([
                'message',
                'user' => ['id', 'name', 'email', 'role'],
                'token',
            ])
            ->assertJsonPath('user.name', 'Budi Santoso')
            ->assertJsonPath('user.role', 'mahasiswa');

        $this->assertDatabaseHas('users', [
            'email' => 'budi.santoso@student.telkomuniversity.ac.id',
            'role' => 'mahasiswa',
        ]);
    }

    public function test_register_rejects_duplicate_email_or_invalid_role(): void
    {
        User::factory()->create([
            'email' => 'budi.santoso@student.telkomuniversity.ac.id',
        ]);

        $response = $this->postJson('/api/auth/register', [
            'name' => 'Budi Santoso',
            'email' => 'budi.santoso@student.telkomuniversity.ac.id',
            'role' => 'admin',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'role']);
    }

    public function test_user_can_login_and_fetch_profile_and_logout(): void
    {
        $user = User::factory()->create([
            'name' => 'Siti Aminah',
            'email' => 'siti.aminah@telkomuniversity.ac.id',
            'role' => 'staff',
            'password' => 'rahasia123',
        ]);

        $loginResponse = $this->postJson('/api/auth/login', [
            'email' => 'siti.aminah@telkomuniversity.ac.id',
            'password' => 'rahasia123',
        ]);

        $loginResponse->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('user.role', 'staff');

        $token = $loginResponse->json('token');

        $this->withToken($token)
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.email', 'siti.aminah@telkomuniversity.ac.id');

        $this->withToken($token)
            ->postJson('/api/auth/logout')
            ->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_login_fails_with_wrong_password(): void
    {
        User::factory()->create([
            'email' => 'budi.santoso@student.telkomuniversity.ac.id',
            'password' => 'password123',
        ]);

        $this->postJson('/api/auth/login', [
            'email' => 'budi.santoso@student.telkomuniversity.ac.id',
            'password' => 'salah-password',
        ])->assertUnprocessable();
    }

    public function test_me_requires_authentication(): void
    {
        $this->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_register_defaults_to_mahasiswa_and_rejects_staff_role(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => 'Rina Mahasiswa',
            'email' => 'rina@student.telkomuniversity.ac.id',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])
            ->assertCreated()
            ->assertJsonPath('user.role', 'mahasiswa');

        $this->postJson('/api/auth/register', [
            'name' => 'User Coba Staff',
            'email' => 'coba.staff@student.telkomuniversity.ac.id',
            'role' => 'staff',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['role']);
    }
}
