<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_access_state', function (Blueprint $table) {
            $table->foreignId('owner_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('owner_name')->nullable();
            // Retain the assignment after an out-of-band user deletion so public claim stays closed.
            $table->timestamp('owner_assigned_at')->nullable();
            $table->char('owner_claim_hash', 64)->nullable();
            $table->timestamp('owner_claim_expires_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('platform_access_state', function (Blueprint $table) {
            $table->dropConstrainedForeignId('owner_user_id');
            $table->dropColumn(['owner_name', 'owner_assigned_at', 'owner_claim_hash', 'owner_claim_expires_at']);
        });
    }
};
