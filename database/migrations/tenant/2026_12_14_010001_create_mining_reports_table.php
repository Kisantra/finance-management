<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mining_reports', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('year');
            $table->unsignedTinyInteger('quarter');
            $table->unsignedSmallInteger('revision');
            $table->string('status', 12);
            $table->uuid('token');
            $table->json('manual');
            $table->json('mapping');
            $table->json('automatic');
            $table->json('matrix');
            $table->unsignedBigInteger('updated_by');
            $table->timestamps();
            $table->unique(['year', 'quarter', 'revision']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mining_reports');
    }
};
