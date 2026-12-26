<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Room;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class StaffRoomController extends Controller
{
    private const FALLBACK_IMAGES = [
        'diskusi' => '/images/rooms/ruang-diskusi-3b.png',
        'kelas' => '/images/rooms/kelas-ku2-08.png',
        'aula' => '/images/rooms/aula-manterawu.png',
        'lab' => '/images/rooms/kelas-tult-0502.png',
    ];


    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120', 'unique:rooms,name'],
            'building' => ['required', 'string', 'max:160'],
            'capacity' => ['required', 'integer', 'min:1', 'max:2000'],
            'category' => ['required', 'string', Rule::in(['diskusi', 'kelas', 'aula', 'lab'])],
            'status' => ['nullable', 'string', 'max:64'],
            'highlight' => ['nullable', 'string', 'max:255'],
            'facilities' => ['nullable'],
            'is_recommended' => ['nullable'],
            'photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'image_url' => ['nullable', 'string', 'max:255'],
        ]);

        $imageUrl = $this->resolveImageUrl($request, $validated['category'], $validated['image_url'] ?? null);

        $room = Room::create([
            'name' => $validated['name'],
            'building' => $validated['building'],
            'capacity' => (int) $validated['capacity'],
            'category' => $validated['category'],
            'status' => $validated['status'] ?? 'Tersedia',
            'highlight' => $validated['highlight'] ?? 'Tersedia untuk dipinjam',
            'facilities' => $this->normalizeFacilities($request->input('facilities')),
            'image_url' => $imageUrl,
            'is_recommended' => $request->boolean('is_recommended'),
        ]);

        return response()->json([
            'message' => 'Ruangan berhasil ditambahkan.',
            'room' => $room,
        ], 201);
    }


    public function update(Request $request, Room $room): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120', Rule::unique('rooms', 'name')->ignore($room->id)],
            'building' => ['required', 'string', 'max:160'],
            'capacity' => ['required', 'integer', 'min:1', 'max:2000'],
            'category' => ['required', 'string', Rule::in(['diskusi', 'kelas', 'aula', 'lab'])],
            'status' => ['nullable', 'string', 'max:64'],
            'highlight' => ['nullable', 'string', 'max:255'],
            'facilities' => ['nullable'],
            'is_recommended' => ['nullable'],
            'photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'image_url' => ['nullable', 'string', 'max:255'],
        ]);

        $imageUrl = $room->image_url;

        if ($request->hasFile('photo')) {
            $this->deleteStoredPhoto($room->image_url);
            $path = $request->file('photo')->store('rooms', 'public');
            $imageUrl = '/storage/' . $path;
        } elseif (! empty($validated['image_url'])) {
            $imageUrl = $validated['image_url'];
        } elseif (! $imageUrl) {
            $imageUrl = self::FALLBACK_IMAGES[$validated['category']] ?? self::FALLBACK_IMAGES['diskusi'];
        }

        $room->update([
            'name' => $validated['name'],
            'building' => $validated['building'],
            'capacity' => (int) $validated['capacity'],
            'category' => $validated['category'],
            'status' => $validated['status'] ?? $room->status,
            'highlight' => $validated['highlight'] ?? $room->highlight,
            'facilities' => $request->has('facilities')
                ? $this->normalizeFacilities($request->input('facilities'))
                : $room->facilities,
            'image_url' => $imageUrl,
            'is_recommended' => $request->has('is_recommended')
                ? $request->boolean('is_recommended')
                : $room->is_recommended,
        ]);

        return response()->json([
            'message' => 'Ruangan berhasil diperbarui.',
            'room' => $room->fresh(),
        ]);
    }

    public function destroy(Room $room): JsonResponse
    {
        $this->deleteStoredPhoto($room->image_url);
        $room->delete();

        return response()->json([
            'message' => 'Ruangan berhasil dihapus.',
        ]);
    }

    private function resolveImageUrl(Request $request, string $category, ?string $customUrl): string
    {
        if ($request->hasFile('photo')) {
            $path = $request->file('photo')->store('rooms', 'public');

            return '/storage/' . $path;
        }

        if ($customUrl) {
            return $customUrl;
        }

        return self::FALLBACK_IMAGES[$category] ?? self::FALLBACK_IMAGES['diskusi'];
    }

    private function deleteStoredPhoto(?string $imageUrl): void
    {
        if (! $imageUrl || ! str_starts_with($imageUrl, '/storage/')) {
            return;
        }

        $relativePath = substr($imageUrl, strlen('/storage/'));
        Storage::disk('public')->delete($relativePath);
    }


    private function normalizeFacilities(mixed $raw): array
    {
        if (is_array($raw)) {
            return array_values(array_filter(array_map('trim', $raw)));
        }

        if (is_string($raw) && trim($raw) !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                return array_values(array_filter(array_map('trim', $decoded)));
            }

            return array_values(array_filter(array_map('trim', explode(',', $raw))));
        }

        return ['Wi-Fi Kampus'];
    }
}
