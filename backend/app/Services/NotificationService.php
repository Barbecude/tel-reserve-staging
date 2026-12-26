<?php

namespace App\Services;

use App\Jobs\SendNotificationJob;

class NotificationService
{
    public static function send(
        int $userId,
        string $title,
        string $message,
        string $type = 'info',
        ?int $reservationId = null,
    ): void {
        SendNotificationJob::dispatch(
            $userId,
            $title,
            $message,
            $type,
            $reservationId,
        );
    }
}
