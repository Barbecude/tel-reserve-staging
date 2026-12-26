<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ChatbotService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;
use Throwable;

class ChatbotController extends Controller
{
    public function __construct(
        private readonly ChatbotService $chatbotService
    ) {}

    public function chat(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'min:1', 'max:1000'],
            'model' => ['nullable', 'string', 'in:gemini-2.5-flash,gemini-2.5-flash-lite,gemini-2.5-pro,openrouter/free'],
            'history' => ['nullable', 'array', 'max:10'],
            'history.*.role' => ['required_with:history', 'string', 'in:user,assistant'],
            'history.*.content' => ['required_with:history', 'string', 'max:6000'],
        ]);

        try {
            $result = $this->chatbotService->reply(
                trim($validated['message']),
                $validated['history'] ?? [],
                $request->user('sanctum'),
                $validated['model'] ?? null
            );

            return response()->json($result);
        } catch (RuntimeException $e) {
            $status = in_array($e->getCode(), [400, 422, 502, 503], true) ? $e->getCode() : 502;

            return response()->json([
                'message' => $e->getMessage(),
            ], $status);
        } catch (Throwable) {
            return response()->json([
                'message' => 'Terjadi kendala saat menghubungi asisten AI. Silakan coba lagi.',
            ], 502);
        }
    }
}
