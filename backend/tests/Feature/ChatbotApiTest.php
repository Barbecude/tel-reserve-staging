<?php

namespace Tests\Feature;

use App\Models\Room;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChatbotApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_chatbot_validates_required_message(): void
    {
        $response = $this->postJson('/api/chatbot', [
            'message' => '',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['message']);
    }

    public function test_chatbot_returns_503_when_api_key_is_not_configured(): void
    {
        config(['services.openrouter.api_key' => null]);

        $response = $this->postJson('/api/chatbot', [
            'message' => 'Rekomendasi ruang rapat untuk 8 orang',
        ]);

        $response->assertStatus(503)
            ->assertJsonStructure(['message']);
    }

    public function test_chatbot_sends_room_context_to_openrouter_and_returns_reply(): void
    {
        config([
            'services.openrouter.api_key' => 'test-openrouter-key',
            'services.openrouter.model' => 'meta-llama/llama-3.3-70b-instruct:free',
            'services.openrouter.base_url' => 'https://openrouter.ai/api/v1',
        ]);

        Room::create([
            'name' => 'Ruang Diskusi 2A',
            'building' => 'Gedung Tokong Nanas Lt. 2',
            'category' => 'diskusi',
            'capacity' => 8,
            'highlight' => 'Cocok untuk rapat kelompok',
            'image_url' => 'https://example.com/room.jpg',
            'is_recommended' => true,
        ]);

        Http::fake([
            'https://openrouter.ai/api/v1/chat/completions' => Http::response([
                'model' => 'meta-llama/llama-3.3-70b-instruct:free',
                'choices' => [
                    [
                        'message' => [
                            'role' => 'assistant',
                            'content' => 'Kamu bisa meminjam Ruang Diskusi 2A di Gedung Tokong Nanas Lt. 2 berkapasitas 8 orang.',
                        ],
                    ],
                ],
            ], 200),
        ]);

        $user = User::factory()->create(['name' => 'Zevaldo']);
        Sanctum::actingAs($user);

        $response = $this->postJson('/api/chatbot', [
            'message' => 'Ruang diskusi untuk 8 orang apa saja?',
            'history' => [
                ['role' => 'user', 'content' => 'Halo'],
                ['role' => 'assistant', 'content' => 'Halo, ada yang bisa saya bantu?'],
            ],
        ]);

        $response->assertOk()
            ->assertJsonPath('model', 'meta-llama/llama-3.3-70b-instruct:free')
            ->assertJsonPath('reply', 'Kamu bisa meminjam Ruang Diskusi 2A di Gedung Tokong Nanas Lt. 2 berkapasitas 8 orang.');

        Http::assertSent(function ($request) {
            $systemMessage = $request['messages'][0]['content'] ?? '';

            return $request->url() === 'https://openrouter.ai/api/v1/chat/completions'
                && str_contains($systemMessage, 'Ruang Diskusi 2A')
                && str_contains($systemMessage, 'Zevaldo');
        });
    }

    public function test_chatbot_handles_openrouter_failure_gracefully(): void
    {
        config([
            'services.openrouter.api_key' => 'test-openrouter-key',
            'services.openrouter.base_url' => 'https://openrouter.ai/api/v1',
        ]);

        Http::fake([
            'https://openrouter.ai/api/v1/chat/completions' => Http::response([
                'error' => ['message' => 'Rate limit exceeded'],
            ], 429),
        ]);

        $response = $this->postJson('/api/chatbot', [
            'message' => 'Halo',
        ]);

        $response->assertStatus(502)
            ->assertJsonPath('message', 'Rate limit exceeded');
    }

    public function test_chatbot_executes_tool_call_to_book_room_and_build_google_calendar_link(): void
    {
        config([
            'services.openrouter.api_key' => 'test-openrouter-key',
            'services.openrouter.model' => 'openrouter/free',
            'services.openrouter.base_url' => 'https://openrouter.ai/api/v1',
        ]);

        $room = Room::create([
            'name' => 'Ruang Diskusi 2A',
            'building' => 'Gedung Tokong Nanas Lt. 2',
            'category' => 'diskusi',
            'capacity' => 8,
            'highlight' => 'Cocok untuk rapat kelompok',
            'image_url' => 'https://example.com/room.jpg',
            'is_recommended' => true,
        ]);

        Http::fake([
            'https://openrouter.ai/api/v1/chat/completions' => Http::sequence()
                ->push([
                    'model' => 'openrouter/free',
                    'choices' => [
                        [
                            'message' => [
                                'role' => 'assistant',
                                'content' => '',
                                'tool_calls' => [
                                    [
                                        'id' => 'call_book_1',
                                        'type' => 'function',
                                        'function' => [
                                            'name' => 'buat_peminjaman',
                                            'arguments' => json_encode([
                                                'room_name' => 'Ruang Diskusi 2A',
                                                'date_label' => 'besok',
                                                'time_slot' => '08.00 - 10.00',
                                                'purpose' => 'Diskusi Proyek PBW2',
                                                'sync_google_calendar' => true,
                                            ]),
                                        ],
                                    ],
                                ],
                            ],
                        ],
                    ],
                ], 200)
                ->push([
                    'model' => 'openrouter/free',
                    'choices' => [
                        [
                            'message' => [
                                'role' => 'assistant',
                                'content' => 'Ruang Diskusi 2A berhasil dipesan untuk besok pukul 08.00 - 10.00 dan tautan Google Calendar sudah disiapkan.',
                            ],
                        ],
                    ],
                ], 200),
        ]);

        $user = User::factory()->create(['name' => 'Zevaldo']);
        Sanctum::actingAs($user);

        $response = $this->postJson('/api/chatbot', [
            'message' => 'Tolong pesan Ruang Diskusi 2A untuk besok, masukkan juga ke Google Calendar',
        ]);

        $response->assertOk()
            ->assertJsonPath('tools_used.0', 'buat_peminjaman')
            ->assertJsonPath('action.reservation_created', true)
            ->assertJsonPath('action.needs_google_connect', true);

        $this->assertDatabaseHas('reservations', [
            'user_id' => $user->id,
            'room_id' => $room->id,
            'time_slot' => '08.00 - 10.00',
            'purpose' => 'Diskusi Proyek PBW2',
        ]);
    }
}
