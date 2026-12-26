<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'google_calendar' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect_uri' => env('GOOGLE_REDIRECT_URI', env('APP_URL', 'http://127.0.0.1:8001') . '/api/google-calendar/callback'),
        'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),
    ],

    'openrouter' => [
        'api_key' => env('GOOGLE_AI_KEY') ?: env('GEMINI_API_KEY') ?: env('OPENROUTER_API_KEY'),
        'model' => (env('GOOGLE_AI_KEY') || env('GEMINI_API_KEY'))
            ? env('GOOGLE_AI_MODEL', 'gemini-2.5-flash')
            : env('OPENROUTER_MODEL', 'openrouter/free'),
        'base_url' => (env('GOOGLE_AI_KEY') || env('GEMINI_API_KEY'))
            ? env('GOOGLE_AI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta/openai')
            : env('OPENROUTER_BASE_URL', 'https://openrouter.ai/api/v1'),
        'site_url' => env('FRONTEND_URL', 'http://localhost:5173'),
        'app_name' => env('APP_NAME', 'Tel Reserve'),
    ],

];
