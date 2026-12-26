<?php

namespace Tests\Feature;

use App\Jobs\SendNotificationJob;
use App\Models\Room;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AsyncNotificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_notification_service_dispatches_job_to_queue(): void
    {
        Queue::fake();

        $user = User::factory()->create();

        NotificationService::send(
            $user->id,
            'Status Peminjaman',
            'Pengajuan ruangan kamu telah disetujui.',
            'success',
            10
        );

        Queue::assertPushed(SendNotificationJob::class, function (SendNotificationJob $job) use ($user) {
            return $job->userId === $user->id
                && $job->title === 'Status Peminjaman'
                && $job->message === 'Pengajuan ruangan kamu telah disetujui.'
                && $job->type === 'success'
                && $job->reservationId === 10;
        });

        $this->assertDatabaseCount('notifications', 0);
    }

    public function test_send_notification_job_persists_notification_when_processed(): void
    {
        $user = User::factory()->create();

        $job = new SendNotificationJob(
            $user->id,
            'Peminjaman Disetujui',
            'Ruang Diskusi 3B siap digunakan.',
            'success',
            null
        );

        $job->handle();

        $this->assertDatabaseHas('notifications', [
            'user_id' => $user->id,
            'title' => 'Peminjaman Disetujui',
            'message' => 'Ruang Diskusi 3B siap digunakan.',
            'type' => 'success',
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/notifications');

        $response->assertOk()
            ->assertJsonPath('unread_count', 1)
            ->assertJsonPath('notifications.0.title', 'Peminjaman Disetujui');
    }

    public function test_creating_reservation_dispatches_async_notification_job(): void
    {
        Queue::fake();

        $user = User::factory()->create();
        $room = Room::create([
            'name' => 'Ruang Diskusi 3B',
            'building' => 'Gedung Cacuk Lt. 3',
            'category' => 'Ruang Diskusi',
            'capacity' => 8,
            'highlight' => 'Cocok untuk diskusi kelompok',
            'image_url' => 'https://example.com/room.jpg',
            'is_recommended' => true,
        ]);

        Sanctum::actingAs($user);

        $response = $this->postJson('/api/reservations', [
            'room_id' => $room->id,
            'date_label' => 'Senin, 14 Des 2026',
            'time_slot' => '08.00 - 10.00',
            'schedule_label' => 'Senin, 14 Des 2026, 08.00 - 10.00',
            'purpose' => 'Rapat Proyek PBW2',
            'attendee_count' => 5,
        ]);

        $response->assertCreated();

        Queue::assertPushed(SendNotificationJob::class, function (SendNotificationJob $job) use ($user) {
            return $job->userId === $user->id
                && $job->title === 'Peminjaman Berhasil Dibuat'
                && $job->type === 'success'
                && $job->reservationId !== null;
        });
    }

    public function test_rabbitmq_queue_connection_is_configured(): void
    {
        $config = config('queue.connections.rabbitmq');

        $this->assertIsArray($config);
        $this->assertSame('rabbitmq', $config['driver']);
        $this->assertArrayHasKey('hosts', $config);
    }
}
