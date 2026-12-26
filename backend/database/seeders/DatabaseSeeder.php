<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // User::factory(10)->create();

        $this->call(RoomSeeder::class);

        User::firstOrCreate(
            ['email' => 'test@example.com'],
            [
                'name' => 'Test User',
                'role' => 'mahasiswa',
                'password' => 'password123',
            ]
        );

        User::firstOrCreate(
            ['email' => 'staff@telkomuniversity.ac.id'],
            [
                'name' => 'Staff Pengelola',
                'role' => 'staff',
                'password' => 'password123',
            ]
        );
    }
}
