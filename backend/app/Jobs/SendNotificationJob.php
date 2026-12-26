<?php

namespace App\Jobs;

use App\Models\Notification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class SendNotificationJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $backoff = 5;

    public function __construct(
        public readonly int $userId,
        public readonly string $title,
        public readonly string $message,
        public readonly string $type = 'info',
        public readonly ?int $reservationId = null,
    ) {}

    public function handle(): void
    {
        Notification::create([
            'user_id' => $this->userId,
            'reservation_id' => $this->reservationId,
            'title' => $this->title,
            'message' => $this->message,
            'type' => $this->type,
        ]);
    }
}
