<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('platform_access_state', function (Blueprint $table) {
            $table->unsignedTinyInteger('id')->primary();
        });
        DB::table('platform_access_state')->insert(['id' => 1]);

        Schema::create('platform_access_grants', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('role', 32);
            $table->primary(['user_id', 'role']);
            $table->index('role');
        });

        Schema::create('platform_audit_events', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('actor_user_id')->nullable();
            $table->string('action', 64);
            $table->string('subject_type', 32);
            $table->string('subject_id');
            $table->json('details')->nullable();
            $table->timestamp('created_at');
            $table->index(['subject_type', 'subject_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_audit_events');
        Schema::dropIfExists('platform_access_grants');
        Schema::dropIfExists('platform_access_state');
    }
};
