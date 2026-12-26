<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Disable migration transactions for PgBouncer/Neon pooler DDL compatibility.
     */
    public $withinTransaction = false;

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasColumn('rooms', 'image_url')) {
            Schema::table('rooms', function (Blueprint $table) {
                $table->string('image_url')->nullable();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasColumn('rooms', 'image_url')) {
            Schema::table('rooms', function (Blueprint $table) {
                $table->dropColumn('image_url');
            });
        }
    }
};
