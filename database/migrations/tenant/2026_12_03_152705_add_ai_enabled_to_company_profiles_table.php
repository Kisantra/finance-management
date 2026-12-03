<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sakelar fitur AI di Profil perusahaan (bawaan mati). Berlaku hanya bila AI juga aktif di tingkat
 * instalasi (config ai.enabled + kunci API); pengguna tetap butuh izin `use ai`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('company_profiles', function (Blueprint $table) {
            $table->boolean('ai_enabled')->default(false)->after('debit_note_enabled');
        });
    }

    public function down(): void
    {
        Schema::table('company_profiles', function (Blueprint $table) {
            $table->dropColumn('ai_enabled');
        });
    }
};
