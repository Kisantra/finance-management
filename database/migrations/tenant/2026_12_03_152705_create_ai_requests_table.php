<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Catatan setiap panggilan ke Claude API dari perusahaan ini (AiGateway): fitur, model, token,
 * perkiraan biaya, dan hasilnya. Dipakai untuk audit, kuota bulanan, dan menghitung biaya AI per
 * perusahaan. Isi permintaan/jawaban TIDAK disimpan di sini.
 *
 * `biaya_mikro_usd` = perkiraan biaya dalam sepersejuta dolar (integer, mengikuti konvensi nominal
 * tanpa desimal). `user_id` = id pengguna PUSAT, tanpa FK.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ai_requests', function (Blueprint $table) {
            $table->id();
            $table->string('fitur', 60);
            $table->string('model', 60);
            $table->string('status', 20);
            $table->unsignedInteger('input_tokens')->default(0);
            $table->unsignedInteger('output_tokens')->default(0);
            $table->unsignedInteger('cache_baca_tokens')->default(0);
            $table->unsignedInteger('cache_tulis_tokens')->default(0);
            $table->unsignedBigInteger('biaya_mikro_usd')->default(0);
            $table->unsignedInteger('durasi_ms')->default(0);
            $table->string('galat', 500)->nullable();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->timestamps();

            $table->index('created_at');
            $table->index(['fitur', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_requests');
    }
};
