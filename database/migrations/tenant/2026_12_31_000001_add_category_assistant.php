<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('company_profiles', 'ai_business')) {
            Schema::table('company_profiles', fn (Blueprint $t) => $t->text('ai_business')->nullable());
        }
        if (! Schema::hasColumn('bank_transactions', 'category_corrected')) {
            Schema::table('bank_transactions', fn (Blueprint $t) => $t->boolean('category_corrected')->default(false));
        }
    }

    public function down(): void
    {
        Schema::table('bank_transactions', fn (Blueprint $t) => $t->dropColumn('category_corrected'));
        Schema::table('company_profiles', fn (Blueprint $t) => $t->dropColumn('ai_business'));
    }
};
