<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ChatbotController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\GoogleCalendarController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\StaffController;
use App\Http\Controllers\Api\StaffRoomController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'ok']));

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });
});

Route::get('/rooms', [DashboardController::class, 'rooms']);
Route::get('/rooms/{room}', [DashboardController::class, 'roomDetail']);
Route::post('/chatbot', [ChatbotController::class, 'chat']);

Route::get('/google-calendar/callback', [GoogleCalendarController::class, 'callback']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index']);
    Route::get('/reservations', [DashboardController::class, 'reservations']);
    Route::post('/reservations', [DashboardController::class, 'storeReservation']);
    Route::patch('/reservations/{reservation}/cancel', [DashboardController::class, 'cancelReservation']);

    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::patch('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::patch('/notifications/{notification}/read', [NotificationController::class, 'markAsRead']);
    Route::delete('/notifications/{notification}', [NotificationController::class, 'destroy']);

    Route::get('/google-calendar/status', [GoogleCalendarController::class, 'status']);
    Route::get('/google-calendar/connect', [GoogleCalendarController::class, 'connect']);
    Route::delete('/google-calendar/disconnect', [GoogleCalendarController::class, 'disconnect']);
    Route::post('/reservations/{reservation}/calendar-sync', [GoogleCalendarController::class, 'syncReservation']);

    Route::get('/profile', [ProfileController::class, 'show']);
    Route::post('/profile', [ProfileController::class, 'update']);
    Route::put('/profile/password', [ProfileController::class, 'updatePassword']);

    Route::middleware('role:staff')->prefix('staff')->group(function () {
        Route::get('/overview', [StaffController::class, 'overview']);
        Route::patch('/reservations/{reservation}/approve', [StaffController::class, 'approveReservation']);
        Route::patch('/reservations/{reservation}/reject', [StaffController::class, 'rejectReservation']);
        Route::post('/rooms', [StaffRoomController::class, 'store']);
        Route::put('/rooms/{room}', [StaffRoomController::class, 'update']);
        Route::delete('/rooms/{room}', [StaffRoomController::class, 'destroy']);
    });
});
