<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('rooms', function (Blueprint $table) {
            $table->json('facilities')->nullable()->after('highlight');
        });

        Schema::table('reservations', function (Blueprint $table) {
            $table->string('date_label', 64)->nullable()->after('room_id');
            $table->string('time_slot', 32)->nullable()->after('date_label');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('reservations', function (Blueprint $table) {
            $table->dropColumn(['date_label', 'time_slot']);
        });

        Schema::table('rooms', function (Blueprint $table) {
            $table->dropColumn('facilities');
        });
    }
};
