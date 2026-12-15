<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mining_reports', function (Blueprint $table) {
            $table->json('transaction_mapping')->nullable();
            $table->json('transaction_snapshot')->nullable();
        });

        Schema::create('mining_transaction_mapping_changes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('mining_report_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('user_id');
            $table->json('changes');
            $table->timestamp('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mining_transaction_mapping_changes');

        Schema::table('mining_reports', function (Blueprint $table) {
            $table->dropColumn(['transaction_mapping', 'transaction_snapshot']);
        });
    }
};
