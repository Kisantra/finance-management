<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const KUNCI = 'ADJ-BALANCE';

    private const LABEL = 'Penyesuaian Saldo';

    /**
     * Kategori sistem Penyesuaian Saldo (type `adjustment`, tanpa grup L/R) untuk perusahaan yang
     * sudah berjalan; perusahaan baru mendapatkannya dari TransactionCategorySeeder. Expand-only dan
     * idempoten: kategori yang sudah ada berkunci itu dibiarkan; kategori induk bernama sama tanpa
     * kunci diberi kunci (tanpa mengubah baris lain); selain itu dibuat. Database yang belum punya
     * satu kategori pun (baru dimigrasi, belum diisi seeder) dilewati — seeder yang mengisinya.
     */
    public function up(): void
    {
        if (! Schema::hasTable('transaction_categories') || ! Schema::hasColumn('transaction_categories', 'system_key')) {
            return;
        }

        if (DB::table('transaction_categories')->where('system_key', self::KUNCI)->exists()
            || ! DB::table('transaction_categories')->exists()) {
            return;
        }

        $sama = DB::table('transaction_categories')
            ->where('type', 'adjustment')
            ->where('label', self::LABEL)
            ->whereNull('parent_id')
            ->whereNull('system_key')
            ->value('id');

        if ($sama !== null) {
            DB::table('transaction_categories')->where('id', $sama)->update(['system_key' => self::KUNCI]);

            return;
        }

        DB::table('transaction_categories')->insert([
            'type' => 'adjustment',
            'label' => self::LABEL,
            'system_key' => self::KUNCI,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        // Expand-only: kategori yang sudah dipakai transaksi tidak dihapus.
    }
};
