<?php

namespace Tests\Feature;

use App\Models\Room;
use App\Models\User;
use Database\Seeders\RoomSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class StaffRoomCrudTest extends TestCase
{
    use RefreshDatabase;

    public function test_mahasiswa_is_forbidden_from_staff_room_crud_endpoints(): void
    {
        RoomSeeder::seedDefaults();
        $mahasiswa = User::factory()->create(['role' => 'mahasiswa']);
        $room = Room::firstOrFail();

        $this->actingAs($mahasiswa, 'sanctum')
            ->postJson('/api/staff/rooms', [
                'name' => 'Ruang Baru',
                'building' => 'Gedung Cacuk Lt. 1',
                'capacity' => 12,
                'category' => 'diskusi',
            ])
            ->assertForbidden();

        $this->actingAs($mahasiswa, 'sanctum')
            ->putJson("/api/staff/rooms/{$room->id}", [
                'name' => 'Ruang Diubah',
                'building' => 'Gedung Cacuk Lt. 1',
                'capacity' => 12,
                'category' => 'diskusi',
            ])
            ->assertForbidden();

        $this->actingAs($mahasiswa, 'sanctum')
            ->deleteJson("/api/staff/rooms/{$room->id}")
            ->assertForbidden();
    }

    public function test_staff_can_create_room_with_uploaded_photo(): void
    {
        Storage::fake('public');
        $staff = User::factory()->create(['role' => 'staff']);
        $photo = UploadedFile::fake()->image('lab-ai.png', 800, 600);

        $response = $this->actingAs($staff, 'sanctum')
            ->post('/api/staff/rooms', [
                'name' => 'Lab AI Tel-U',
                'building' => 'Gedung TULT Lt. 9',
                'capacity' => 35,
                'category' => 'lab',
                'status' => 'Tersedia',
                'highlight' => 'Dilengkapi GPU Workstation',
                'facilities' => 'Wi-Fi Kampus, GPU Server, Smart TV',
                'is_recommended' => '1',
                'photo' => $photo,
            ], ['Accept' => 'application/json']);

        $response->assertCreated()
            ->assertJsonPath('room.name', 'Lab AI Tel-U')
            ->assertJsonPath('room.capacity', 35)
            ->assertJsonPath('room.is_recommended', true);

        $imageUrl = $response->json('room.image_url');
        $this->assertStringStartsWith('/storage/rooms/', $imageUrl);
        Storage::disk('public')->assertExists(substr($imageUrl, strlen('/storage/')));

        $this->assertDatabaseHas('rooms', [
            'name' => 'Lab AI Tel-U',
            'image_url' => $imageUrl,
        ]);
    }

    public function test_staff_can_create_room_without_photo_using_fallback_png(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);

        $response = $this->actingAs($staff, 'sanctum')
            ->postJson('/api/staff/rooms', [
                'name' => 'Ruang Rapat Dekanat',
                'building' => 'Gedung Bangkit Lt. 3',
                'capacity' => 18,
                'category' => 'diskusi',
            ]);

        $response->assertCreated()
            ->assertJsonPath('room.image_url', '/images/rooms/ruang-diskusi-3b.png');
    }

    public function test_staff_can_update_room_and_replace_photo(): void
    {
        Storage::fake('public');
        $staff = User::factory()->create(['role' => 'staff']);
        $oldPhoto = UploadedFile::fake()->image('old.jpg', 640, 360);
        $oldPath = $oldPhoto->store('rooms', 'public');

        $room = Room::create([
            'name' => 'Ruang Lama',
            'building' => 'Gedung A Lt. 1',
            'capacity' => 10,
            'category' => 'diskusi',
            'status' => 'Tersedia',
            'highlight' => 'Siap pakai',
            'facilities' => ['Wi-Fi Kampus'],
            'image_url' => '/storage/' . $oldPath,
            'is_recommended' => false,
        ]);

        $newPhoto = UploadedFile::fake()->image('new.webp', 640, 360);

        $response = $this->actingAs($staff, 'sanctum')
            ->post("/api/staff/rooms/{$room->id}", [
                '_method' => 'PUT',
                'name' => 'Ruang Baru Diperbarui',
                'building' => 'Gedung A Lt. 2',
                'capacity' => 24,
                'category' => 'kelas',
                'status' => 'Terpakai s.d 16.00',
                'highlight' => 'Proyektor baru',
                'facilities' => 'Wi-Fi Kampus, Proyektor HD',
                'photo' => $newPhoto,
            ], ['Accept' => 'application/json']);

        $response->assertOk()
            ->assertJsonPath('room.name', 'Ruang Baru Diperbarui')
            ->assertJsonPath('room.capacity', 24)
            ->assertJsonPath('room.status', 'Terpakai s.d 16.00');

        $newUrl = $response->json('room.image_url');
        $this->assertNotEquals('/storage/' . $oldPath, $newUrl);
        Storage::disk('public')->assertMissing($oldPath);
        Storage::disk('public')->assertExists(substr($newUrl, strlen('/storage/')));
    }

    public function test_staff_can_delete_room(): void
    {
        Storage::fake('public');
        $staff = User::factory()->create(['role' => 'staff']);
        $photo = UploadedFile::fake()->image('to-delete.png', 400, 300);
        $stored = $photo->store('rooms', 'public');

        $room = Room::create([
            'name' => 'Ruang Sementara',
            'building' => 'Gedung B Lt. 1',
            'capacity' => 8,
            'category' => 'diskusi',
            'status' => 'Tersedia',
            'highlight' => 'Sementara',
            'facilities' => ['Wi-Fi Kampus'],
            'image_url' => '/storage/' . $stored,
            'is_recommended' => false,
        ]);

        $this->actingAs($staff, 'sanctum')
            ->deleteJson("/api/staff/rooms/{$room->id}")
            ->assertOk();

        $this->assertDatabaseMissing('rooms', ['id' => $room->id]);
        Storage::disk('public')->assertMissing($stored);
    }

    public function test_staff_room_rejects_non_image_photo_upload(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);
        $invalidFile = UploadedFile::fake()->create('dokumen.pdf', 100, 'application/pdf');

        $this->actingAs($staff, 'sanctum')
            ->post('/api/staff/rooms', [
                'name' => 'Ruang Invalid',
                'building' => 'Gedung X',
                'capacity' => 10,
                'category' => 'diskusi',
                'photo' => $invalidFile,
            ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['photo']);
    }
}
