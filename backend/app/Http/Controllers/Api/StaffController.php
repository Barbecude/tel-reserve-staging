<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Reservation;
use App\Models\Room;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StaffController extends Controller
{
    public function overview(): JsonResponse
    {
        $reservations = Reservation::query()
            ->with(['room:id,name,building', 'user:id,name,email,role'])
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->latest()
            ->limit(25)
            ->get()
            ->map(fn (Reservation $reservation) => $this->formatReservation($reservation));

        return response()->json([
            'stats' => [
                'total_rooms' => Room::count(),
                'total_reservations' => Reservation::count(),
                'pending_reservations' => Reservation::where('status', 'pending')->count(),
                'total_users' => User::count(),
            ],
            'rooms' => Room::query()->orderBy('id')->get(),
            'reservations' => $reservations,
        ]);
    }

    /**
     * Approve a pending room reservation.
     */
    public function approveReservation(Reservation $reservation): JsonResponse
    {
        if ($reservation->status !== 'pending') {
            return response()->json([
                'message' => 'Hanya peminjaman berstatus menunggu yang dapat disetujui.',
            ], 422);
        }

        $reservation->update(['status' => 'confirmed']);
        $reservation->load(['room:id,name,building', 'user:id,name,email,role']);

        NotificationService::send(
            $reservation->user_id,
            'Peminjaman Disetujui',
            'Pengajuan ruang ' . ($reservation->room?->name ?? 'kampus') . ' (' . $reservation->schedule_label . ') telah disetujui oleh Staff.',
            'success',
            $reservation->id
        );

        return response()->json([
            'message' => 'Peminjaman berhasil disetujui.',
            'reservation' => $this->formatReservation($reservation),
        ]);
    }

    /**
     * Reject a pending room reservation and free the time slot.
     */
    public function rejectReservation(Request $request, Reservation $reservation): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        if ($reservation->status !== 'pending') {
            return response()->json([
                'message' => 'Hanya peminjaman berstatus menunggu yang dapat ditolak.',
            ], 422);
        }

        $reservation->update(['status' => 'rejected']);
        $reservation->load(['room:id,name,building', 'user:id,name,email,role']);

        $reasonSuffix = ! empty($validated['reason'])
            ? ' Alasan: ' . trim($validated['reason'])
            : '';

        NotificationService::send(
            $reservation->user_id,
            'Peminjaman Ditolak',
            'Pengajuan ruang ' . ($reservation->room?->name ?? 'kampus') . ' (' . $reservation->schedule_label . ') ditolak oleh Staff.' . $reasonSuffix,
            'warning',
            $reservation->id
        );

        return response()->json([
            'message' => 'Peminjaman telah ditolak.',
            'reservation' => $this->formatReservation($reservation),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatReservation(Reservation $reservation): array
    {
        return [
            'id' => $reservation->id,
            'schedule_label' => $reservation->schedule_label,
            'purpose' => $reservation->purpose,
            'attendee_count' => $reservation->attendee_count,
            'status' => $reservation->status,
            'room' => $reservation->room ? [
                'id' => $reservation->room->id,
                'name' => $reservation->room->name,
                'building' => $reservation->room->building,
            ] : null,
            'user' => $reservation->user ? [
                'id' => $reservation->user->id,
                'name' => $reservation->user->name,
                'email' => $reservation->user->email,
            ] : null,
        ];
    }
}
