<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\Payment;
use App\Models\TransactionCategory;
use App\Models\User;
use App\Services\CategoryTemplateService;
use App\Services\JournalService;
use App\Services\ProfitLossService;
use Database\Seeders\TransactionCategorySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Ubah nominal transfer (jumlah + biaya admin, kedua kaki) dan penyesuaian saldo (koreksi saldo per
 * tanggal, tidak masuk Laba Rugi). Angka dihitung tangan dari data uji.
 */
class UbahTransferPenyesuaianTest extends TestCase
{
    use RefreshDatabase;

    private const MIGRASI = 'migrations/tenant/2026_12_07_090000_add_penyesuaian_saldo_category.php';

    private User $pengguna;

    private BankAccount $bca;

    private BankAccount $kas;

    private TransactionCategory $kategoriTransfer;

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        foreach (['view', 'create', 'edit', 'delete'] as $aksi) {
            Permission::firstOrCreate(['name' => "{$aksi} transfer"]);
        }

        $this->pengguna = $this->penggunaDenganIzin('view transfer', 'create transfer', 'edit transfer', 'delete transfer');

        $this->bca = BankAccount::factory()->create(['account_name' => 'Operasional', 'bank_name' => 'BCA', 'initial_balance' => 10_000_000]);
        $this->kas = BankAccount::factory()->cash(cashLimit: 3_000_000)->create(['account_name' => 'Kas Kecil', 'initial_balance' => 500_000]);

        $induk = TransactionCategory::create(['type' => 'transfer', 'label' => 'Transfer Internal']);
        $this->kategoriTransfer = TransactionCategory::create(['type' => 'transfer', 'label' => 'Antar Rekening Sendiri', 'parent_id' => $induk->id]);
    }

    private function penggunaDenganIzin(string ...$izin): User
    {
        foreach ($izin as $nama) {
            Permission::firstOrCreate(['name' => $nama]);
        }

        $user = User::factory()->create();
        $user->givePermissionTo($izin);

        return $user;
    }

    /** @return array{0: BankTransaction, 1: BankTransaction} [kaki keluar, kaki masuk] */
    private function catatTransfer(int $jumlah = 1_000_000, int $biaya = 2_500, string $tanggal = '2026-11-10'): array
    {
        $this->actingAs($this->pengguna)->post('/bank-transactions/transfer', [
            'from_account_id' => $this->bca->id,
            'to_account_id' => $this->kas->id,
            'category_id' => $this->kategoriTransfer->id,
            'amount' => $jumlah,
            'admin_fee' => $biaya,
            'description' => 'Isi kas',
            'transfer_date' => $tanggal,
        ])->assertSessionHasNoErrors();

        return [
            BankTransaction::where('transaction_type', 'debit')->latest('id')->firstOrFail(),
            BankTransaction::where('transaction_type', 'credit')->latest('id')->firstOrFail(),
        ];
    }

    /**
     * @param  array<string, mixed>  $ubah
     * @return array<string, mixed>
     */
    private function ubahTransfer(BankTransaction $kaki, array $ubah = []): array
    {
        return array_merge([
            'transaction_date' => $kaki->transaction_date->toDateString(),
            'description' => 'Isi kas',
            'amount' => $kaki->amount,
            'admin_fee' => 0,
        ], $ubah);
    }

    /* ─── Fitur 1: ubah nominal transfer ───────────────────── */

    public function test_ubah_jumlah_dan_biaya_admin_memperbarui_kedua_kaki_dan_saldo_kedua_rekening(): void
    {
        [$keluar, $masuk] = $this->catatTransfer(1_000_000, 2_500);
        $this->assertSame(10_000_000 - 1_002_500, $this->bca->fresh()->balance);
        $this->assertSame(500_000 + 1_000_000, $this->kas->fresh()->balance);

        $this->actingAs($this->pengguna)->put("/bank-transactions/{$masuk->id}", [
            'transaction_date' => '2026-11-12',
            'description' => 'Isi kas November',
            'amount' => 1_500_000,
            'admin_fee' => 6_500,
        ])->assertSessionHasNoErrors();

        $this->assertSame(1_500_000, $masuk->fresh()->amount);
        $this->assertSame(1_506_500, $keluar->fresh()->amount);
        $this->assertSame('2026-11-12', $keluar->fresh()->transaction_date->toDateString());
        $this->assertSame('Transfer + Admin Fee - Isi kas November', $keluar->fresh()->description);
        $this->assertSame('Transfer masuk - Isi kas November', $masuk->fresh()->description);
        $this->assertSame(10_000_000 - 1_506_500, $this->bca->fresh()->balance);
        $this->assertSame(500_000 + 1_500_000, $this->kas->fresh()->balance);
        $this->assertSame($this->pengguna->id, $keluar->fresh()->updated_by);
        $this->assertSame($this->pengguna->id, $masuk->fresh()->updated_by);
    }

    public function test_biaya_admin_dikosongkan_menjadikan_kaki_keluar_sama_dengan_jumlah(): void
    {
        [$keluar, $masuk] = $this->catatTransfer(1_000_000, 2_500);

        $this->actingAs($this->pengguna)->put("/bank-transactions/{$masuk->id}", $this->ubahTransfer($masuk, ['admin_fee' => 0]))
            ->assertSessionHasNoErrors();

        $this->assertSame(1_000_000, $keluar->fresh()->amount);
        $this->assertSame(1_000_000, $masuk->fresh()->amount);
    }

    public function test_deskripsi_berprefiks_dari_form_tidak_digandakan(): void
    {
        [$keluar, $masuk] = $this->catatTransfer();

        $this->actingAs($this->pengguna)->put("/bank-transactions/{$masuk->id}", $this->ubahTransfer($masuk, [
            'description' => 'Transfer masuk - Isi kas baru', 'amount' => 1_000_000, 'admin_fee' => 2_500,
        ]))->assertSessionHasNoErrors();

        $this->assertSame('Transfer masuk - Isi kas baru', $masuk->fresh()->description);
        $this->assertSame('Transfer + Admin Fee - Isi kas baru', $keluar->fresh()->description);
    }

    public function test_ubah_transfer_memakai_validasi_yang_sama_dengan_membuat_transfer(): void
    {
        [, $masuk] = $this->catatTransfer();

        $this->actingAs($this->pengguna)->put("/bank-transactions/{$masuk->id}", $this->ubahTransfer($masuk, ['amount' => 0]))
            ->assertSessionHasErrors('amount');
        $this->actingAs($this->pengguna)->put("/bank-transactions/{$masuk->id}", $this->ubahTransfer($masuk, ['admin_fee' => -1]))
            ->assertSessionHasErrors('admin_fee');
        $this->actingAs($this->pengguna)->put("/bank-transactions/{$masuk->id}", $this->ubahTransfer($masuk, ['amount' => 'abc']))
            ->assertSessionHasErrors('amount');

        $this->assertSame(1_000_000, $masuk->fresh()->amount);
    }

    public function test_nominal_transfer_tanpa_pasangan_ditolak_tetapi_tanggal_dan_keterangan_boleh(): void
    {
        $sendiri = BankTransaction::create([
            'bank_account_id' => $this->kas->id, 'category_id' => $this->kategoriTransfer->id,
            'amount' => 400_000, 'transaction_date' => '2026-11-03', 'transaction_type' => 'credit',
            'description' => 'Transfer masuk - Yatim', 'reference_number' => 'TRF20261103-AAAAAA', 'transfer_group_id' => '01JTESTYATIM000000000000AA',
        ]);

        $this->actingAs($this->pengguna)->put("/bank-transactions/{$sendiri->id}", $this->ubahTransfer($sendiri, ['amount' => 450_000]))
            ->assertSessionHasErrors('amount');
        $this->assertSame(400_000, $sendiri->fresh()->amount);

        $this->actingAs($this->pengguna)->put("/bank-transactions/{$sendiri->id}", $this->ubahTransfer($sendiri, [
            'transaction_date' => '2026-11-04', 'description' => 'Yatim diperbaiki',
        ]))->assertSessionHasNoErrors();

        $this->assertSame(400_000, $sendiri->fresh()->amount);
        $this->assertSame('2026-11-04', $sendiri->fresh()->transaction_date->toDateString());
        $this->assertSame('Transfer masuk - Yatim diperbaiki', $sendiri->fresh()->description);
    }

    public function test_ubah_transfer_butuh_izin_edit_transfer_dan_tidak_mengubah_apa_pun_tanpanya(): void
    {
        [$keluar, $masuk] = $this->catatTransfer();
        $tanpaIzin = $this->penggunaDenganIzin('view transfer', 'create transfer');

        $this->actingAs($tanpaIzin)->put("/bank-transactions/{$masuk->id}", $this->ubahTransfer($masuk, ['amount' => 9_000_000]))
            ->assertForbidden();

        $this->assertSame(1_000_000, $masuk->fresh()->amount);
        $this->assertSame(1_002_500, $keluar->fresh()->amount);
    }

    /* ─── Fitur 2: penyesuaian saldo ───────────────────────── */

    /**
     * @param  array<string, mixed>  $ubah
     * @return array<string, mixed>
     */
    private function payloadPenyesuaian(array $ubah = []): array
    {
        return array_merge([
            'bank_account_id' => $this->kas->id,
            'adjustment_date' => '2026-11-15',
            'expected_balance' => 480_000,
            'description' => 'Hitung fisik kas',
        ], $ubah);
    }

    /** @param  array<string, mixed>  $ubah */
    private function catatPenyesuaian(array $ubah = []): BankTransaction
    {
        $this->actingAs($this->pengguna)->post('/bank-transactions/adjustment', $this->payloadPenyesuaian($ubah))
            ->assertSessionHasNoErrors();

        return BankTransaction::latest('id')->firstOrFail();
    }

    public function test_penyesuaian_turun_tersimpan_sebagai_debit_dan_saldo_per_tanggal_sama_dengan_saldo_seharusnya(): void
    {
        $penyesuaian = $this->catatPenyesuaian();

        $this->assertSame('debit', $penyesuaian->transaction_type);
        $this->assertSame(20_000, $penyesuaian->amount);
        $this->assertSame(TransactionCategory::ADJUSTMENT_KEY, $penyesuaian->category->system_key);
        $this->assertSame('adjustment', $penyesuaian->category->type);
        $this->assertNull($penyesuaian->category->pl_group);
        $this->assertSame(480_000, BankAccount::balanceAsOf($this->kas->id, '2026-11-15'));
        $this->assertSame(480_000, $this->kas->fresh()->balance);
    }

    public function test_penyesuaian_naik_tersimpan_sebagai_kredit(): void
    {
        $penyesuaian = $this->catatPenyesuaian(['expected_balance' => 530_000]);

        $this->assertSame('credit', $penyesuaian->transaction_type);
        $this->assertSame(30_000, $penyesuaian->amount);
        $this->assertSame(530_000, $this->kas->fresh()->balance);
    }

    public function test_saldo_tercatat_dihitung_per_tanggal_dengan_pembayaran_dan_mutasi_sesudahnya_diabaikan(): void
    {
        $this->bayarInvoice($this->kas, 100_000, '2026-11-10');
        $this->mutasi($this->kas, 'debit', 50_000, '2026-11-12');
        $this->mutasi($this->kas, 'credit', 700_000, '2026-11-20');
        $this->bayarInvoice($this->kas, 300_000, '2026-11-21');

        // Per 15 Nov: 500.000 + 100.000 − 50.000 = 550.000 (mutasi 20/21 Nov belum terjadi).
        $penyesuaian = $this->catatPenyesuaian(['expected_balance' => 540_000]);

        $this->assertSame(10_000, $penyesuaian->amount);
        $this->assertSame('debit', $penyesuaian->transaction_type);
        $this->assertSame(540_000, BankAccount::balanceAsOf($this->kas->id, '2026-11-15'));
        $this->assertSame(500_000 + 100_000 - 50_000 - 10_000, BankAccount::balanceAsOf($this->kas->id, '2026-11-15'));
    }

    public function test_selisih_nol_ditolak_dan_tidak_menyimpan_apa_pun(): void
    {
        $this->actingAs($this->pengguna)->post('/bank-transactions/adjustment', $this->payloadPenyesuaian(['expected_balance' => 500_000]))
            ->assertSessionHasErrors('expected_balance');

        $this->assertSame(0, BankTransaction::count());
    }

    public function test_pesan_keterangan_kosong_memakai_nama_isian_formulir(): void
    {
        $this->actingAs($this->pengguna)->post('/bank-transactions/adjustment', $this->payloadPenyesuaian(['description' => '']))
            ->assertSessionHasErrors(['description' => 'Keterangan wajib diisi.']);
    }

    public function test_server_menghitung_ulang_selisih_dan_mengabaikan_isian_klien(): void
    {
        $this->actingAs($this->pengguna)->post('/bank-transactions/adjustment', $this->payloadPenyesuaian([
            'expected_balance' => 480_000,
            'difference' => 999_999, 'amount' => 123, 'transaction_type' => 'credit', 'category_id' => $this->kategoriTransfer->id,
        ]))->assertSessionHasNoErrors();

        $baris = BankTransaction::sole();
        $this->assertSame(20_000, $baris->amount);
        $this->assertSame('debit', $baris->transaction_type);
        $this->assertSame(TransactionCategory::ADJUSTMENT_KEY, $baris->category->system_key);
    }

    public function test_ubah_penyesuaian_menghitung_ulang_tanpa_baris_itu_sendiri(): void
    {
        $penyesuaian = $this->catatPenyesuaian(['expected_balance' => 480_000]);
        $this->assertSame(480_000, $this->kas->fresh()->balance);

        // Tanpa baris ini saldo tercatat per 15 Nov = 500.000 (bukan 480.000): seharusnya 520.000 → +20.000.
        $this->actingAs($this->pengguna)->put("/bank-transactions/{$penyesuaian->id}/adjustment", [
            'adjustment_date' => '2026-11-15', 'expected_balance' => 520_000, 'description' => 'Hitung ulang',
        ])->assertSessionHasNoErrors();

        $penyesuaian->refresh();
        $this->assertSame('credit', $penyesuaian->transaction_type);
        $this->assertSame(20_000, $penyesuaian->amount);
        $this->assertSame('Hitung ulang', $penyesuaian->description);
        $this->assertSame(520_000, $this->kas->fresh()->balance);

        $this->actingAs($this->pengguna)->put("/bank-transactions/{$penyesuaian->id}/adjustment", [
            'adjustment_date' => '2026-11-15', 'expected_balance' => 500_000, 'description' => 'Tanpa selisih',
        ])->assertSessionHasErrors('expected_balance');
        $this->assertSame(20_000, $penyesuaian->fresh()->amount);
    }

    public function test_ubah_penyesuaian_lama_berkategori_buatan_pengguna_tetap_memakai_kategorinya(): void
    {
        $lama = TransactionCategory::create(['type' => 'adjustment', 'label' => 'Selisih Kas']);
        $baris = BankTransaction::create([
            'bank_account_id' => $this->kas->id, 'category_id' => $lama->id, 'amount' => 5_000,
            'transaction_date' => '2026-11-05', 'transaction_type' => 'debit', 'description' => 'Selisih lama',
        ]);

        $this->actingAs($this->pengguna)->put("/bank-transactions/{$baris->id}/adjustment", [
            'adjustment_date' => '2026-11-06', 'expected_balance' => 510_000, 'description' => 'Diperbaiki',
        ])->assertSessionHasNoErrors();

        $baris->refresh();
        $this->assertSame($lama->id, $baris->category_id);
        $this->assertSame('credit', $baris->transaction_type);
        $this->assertSame(10_000, $baris->amount);
    }

    public function test_ubah_dan_hapus_lampiran_penyesuaian(): void
    {
        Storage::fake('public');
        $penyesuaian = $this->catatPenyesuaian(['attachment' => UploadedFile::fake()->create('koran.pdf', 20, 'application/pdf')]);
        $this->assertNotNull($penyesuaian->attachment_path);
        Storage::disk('public')->assertExists($penyesuaian->attachment_path);
        $lama = $penyesuaian->attachment_path;

        $this->actingAs($this->pengguna)->put("/bank-transactions/{$penyesuaian->id}/adjustment", [
            'adjustment_date' => '2026-11-15', 'expected_balance' => 480_000, 'description' => 'Tanpa lampiran', 'remove_attachment' => true,
        ])->assertSessionHasNoErrors();

        $this->assertNull($penyesuaian->fresh()->attachment_path);
        Storage::disk('public')->assertMissing($lama);
    }

    public function test_hapus_penyesuaian_mengembalikan_saldo_dan_butuh_izin_delete_transfer(): void
    {
        $penyesuaian = $this->catatPenyesuaian();
        $tanpaIzin = $this->penggunaDenganIzin('view transfer', 'edit transfer', 'create transfer');

        $this->actingAs($tanpaIzin)->delete("/bank-transactions/{$penyesuaian->id}")->assertForbidden();
        $this->assertSame(480_000, $this->kas->fresh()->balance);

        $this->actingAs($this->pengguna)->delete("/bank-transactions/{$penyesuaian->id}")->assertRedirect();
        $this->assertModelMissing($penyesuaian);
        $this->assertSame(500_000, $this->kas->fresh()->balance);
    }

    public function test_izin_menu_transfer_berlaku_untuk_catat_ubah_dan_alat_saldo(): void
    {
        $penyesuaian = $this->catatPenyesuaian();
        $pembaca = $this->penggunaDenganIzin('view income', 'create income', 'edit income', 'delete income');

        $this->actingAs($pembaca)->post('/bank-transactions/adjustment', $this->payloadPenyesuaian(['expected_balance' => 100_000]))->assertForbidden();
        $this->actingAs($pembaca)->put("/bank-transactions/{$penyesuaian->id}/adjustment", [
            'adjustment_date' => '2026-11-15', 'expected_balance' => 100_000, 'description' => 'x',
        ])->assertForbidden();
        $this->actingAs($pembaca)->get('/cash-flow/adjustment-balance?account='.$this->kas->id.'&date=2026-11-15')->assertForbidden();
        $this->actingAs($pembaca)->get('/cash-flow/transfers?tab=adjustments')->assertForbidden();

        $this->assertSame(480_000, $this->kas->fresh()->balance);
    }

    public function test_ubah_penyesuaian_hanya_untuk_baris_berkategori_penyesuaian(): void
    {
        $biasa = BankTransaction::create([
            'bank_account_id' => $this->kas->id, 'category_id' => TransactionCategory::create(['type' => 'income', 'label' => 'Jasa'])->id,
            'amount' => 10_000, 'transaction_date' => '2026-11-05', 'transaction_type' => 'credit', 'description' => 'Biasa',
        ]);

        $this->actingAs($this->pengguna)->put("/bank-transactions/{$biasa->id}/adjustment", [
            'adjustment_date' => '2026-11-05', 'expected_balance' => 1, 'description' => 'x',
        ])->assertForbidden();
        $this->assertSame(10_000, $biasa->fresh()->amount);
    }

    public function test_endpoint_saldo_tercatat_mengecualikan_baris_yang_diubah(): void
    {
        $penyesuaian = $this->catatPenyesuaian();

        $this->actingAs($this->pengguna)->getJson('/cash-flow/adjustment-balance?account='.$this->kas->id.'&date=2026-11-15')
            ->assertOk()->assertJson(['balance' => 480_000]);
        $this->actingAs($this->pengguna)->getJson('/cash-flow/adjustment-balance?account='.$this->kas->id.'&date=2026-11-15&exclude='.$penyesuaian->id)
            ->assertOk()->assertJson(['balance' => 500_000]);
        $this->actingAs($this->pengguna)->getJson('/cash-flow/adjustment-balance?account='.$this->kas->id.'&date=2026-11-14')
            ->assertOk()->assertJson(['balance' => 500_000]);
    }

    public function test_penyesuaian_tidak_masuk_laba_rugi_dan_bukan_belum_diklasifikasi(): void
    {
        $jasa = TransactionCategory::create(['type' => 'income', 'label' => 'Jasa', 'pl_group' => 'revenue']);
        $atk = TransactionCategory::create(['type' => 'expense', 'label' => 'ATK', 'pl_group' => 'opex']);
        $this->mutasi($this->bca, 'credit', 2_000_000, '2026-11-05', $jasa);
        $this->mutasi($this->bca, 'debit', 300_000, '2026-11-06', $atk);

        $laporan = fn (): array => app(ProfitLossService::class)->generate(Carbon::parse('2026-11-01')->startOfDay(), Carbon::parse('2026-11-30')->endOfDay());
        $sebelum = $laporan();

        $this->catatPenyesuaian(['bank_account_id' => $this->bca->id, 'expected_balance' => 12_500_000]);
        $this->catatPenyesuaian(['bank_account_id' => $this->bca->id, 'expected_balance' => 9_000_000, 'adjustment_date' => '2026-11-20']);
        $this->assertSame(2, BankTransaction::whereHas('category', fn ($q) => $q->where('type', 'adjustment'))->count());

        $sesudah = $laporan();
        $this->assertSame($sebelum, $sesudah);
        $this->assertSame(0, $sesudah['unclassified']['income']['total'] + $sesudah['unclassified']['expense']['total']);
    }

    public function test_jurnal_penyesuaian_memakai_akun_penyesuaian_saldo_menurut_arah(): void
    {
        $turun = $this->catatPenyesuaian(['expected_balance' => 480_000]);
        $naik = $this->catatPenyesuaian(['expected_balance' => 600_000, 'adjustment_date' => '2026-11-16']);

        $ringkas = fn (BankTransaction $t): array => array_map(
            fn (array $l): array => [$l['account'], $l['side'], $l['amount']],
            JournalService::forTransaction($t)
        );

        $this->assertSame([['Penyesuaian Saldo', 'debit', 20_000], ['Kas Kecil', 'credit', 20_000]], $ringkas($turun));
        $this->assertSame([['Kas Kecil', 'debit', 120_000], ['Penyesuaian Saldo', 'credit', 120_000]], $ringkas($naik));
    }

    public function test_kategori_penyesuaian_tidak_bisa_dipilih_di_form_pemasukan_pengeluaran(): void
    {
        $this->catatPenyesuaian();
        $kategori = TransactionCategory::findSystem(TransactionCategory::ADJUSTMENT_KEY);
        $pencatat = $this->penggunaDenganIzin('view income', 'create income', 'view expense', 'create expense', 'view categories');

        foreach (['credit', 'debit'] as $arah) {
            $this->actingAs($pencatat)->post('/bank-transactions', [
                'bank_account_id' => $this->kas->id, 'category_id' => $kategori->id, 'amount' => 1000,
                'transaction_date' => '2026-11-15', 'transaction_type' => $arah, 'description' => 'x',
            ])->assertSessionHasErrors('category_id');

            $opsi = collect($this->actingAs($pencatat)->getJson("/api/transaction-categories?type={$arah}")->assertOk()->json());
            $this->assertFalse($opsi->contains('value', $kategori->id));
        }

        $this->assertSame(1, BankTransaction::count());
    }

    public function test_ubah_lewat_endpoint_umum_ditolak_untuk_baris_penyesuaian(): void
    {
        $penyesuaian = $this->catatPenyesuaian();

        $this->actingAs($this->pengguna)->put("/bank-transactions/{$penyesuaian->id}", [
            'transaction_date' => '2026-11-15', 'description' => 'x', 'amount' => 999_999, 'category_id' => $penyesuaian->category_id,
        ])->assertSessionHasErrors('amount');
        $this->assertSame(20_000, $penyesuaian->fresh()->amount);
    }

    public function test_izin_penyesuaian_adalah_transfer_untuk_kedua_arah(): void
    {
        $turun = $this->catatPenyesuaian();
        $naik = $this->catatPenyesuaian(['expected_balance' => 600_000, 'adjustment_date' => '2026-11-16']);

        $this->assertSame('transfer', $turun->fresh()->permissionFeature());
        $this->assertSame('transfer', $naik->fresh()->permissionFeature());
        $this->assertSame('delete transfer', $naik->fresh()->abilityFor('delete'));
    }

    public function test_tab_penyesuaian_menampilkan_semua_transaksi_bertipe_adjustment_dan_tab_transfer_tidak(): void
    {
        $baru = $this->catatPenyesuaian();
        $lama = TransactionCategory::create(['type' => 'adjustment', 'label' => 'Selisih Kas']);
        $barisLama = BankTransaction::create([
            'bank_account_id' => $this->bca->id, 'category_id' => $lama->id, 'amount' => 7_000,
            'transaction_date' => '2026-11-02', 'transaction_type' => 'credit', 'description' => 'Selisih lama',
        ]);
        $this->catatTransfer();

        $this->actingAs($this->pengguna)->get('/cash-flow/transfers?tab=adjustments')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('cash-flow/transfers')
            ->where('tab', 'adjustments')
            ->where('rows', [])
            ->has('adjustments', 2)
            ->where('adjustments.0.id', $baru->id)
            ->where('adjustments.0.category_label', 'Penyesuaian Saldo')
            ->where('adjustments.0.account.journal_name', 'Kas Kecil')
            ->where('adjustments.1.id', $barisLama->id)
            ->where('adjustments.1.category_label', 'Selisih Kas')
            ->where('adjustmentStats', ['increase' => 7_000, 'decrease' => 20_000, 'count' => 2])
            ->where('pagination.total', 2)
        );

        $this->actingAs($this->pengguna)->get('/cash-flow/transfers')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('tab', 'transfers')
            ->has('rows', 1)
            ->where('adjustments', [])
        );
    }

    /* ─── Kategori sistem: migrasi, seeder, template ───────── */

    public function test_migrasi_membuat_kategori_sistem_idempoten_untuk_perusahaan_yang_sudah_berjalan(): void
    {
        TransactionCategory::create(['type' => 'income', 'label' => 'Kategori yang sudah ada']);
        $this->assertNull(TransactionCategory::findSystem(TransactionCategory::ADJUSTMENT_KEY));
        $migrasi = require database_path(self::MIGRASI);

        $migrasi->up();
        $migrasi->up();

        $kategori = TransactionCategory::where('system_key', TransactionCategory::ADJUSTMENT_KEY)->get();
        $this->assertCount(1, $kategori);
        $this->assertSame('adjustment', $kategori->first()->type);
        $this->assertNull($kategori->first()->pl_group);
        $this->assertNull($kategori->first()->parent_id);
    }

    public function test_migrasi_memberi_kunci_pada_induk_bernama_sama_dan_melewati_database_kosong(): void
    {
        DB::table('transaction_categories')->delete();
        $migrasi = require database_path(self::MIGRASI);
        $migrasi->up();
        $this->assertSame(0, TransactionCategory::count(), 'database tanpa kategori diisi seeder, bukan migrasi');

        $sama = TransactionCategory::create(['type' => 'adjustment', 'label' => 'Penyesuaian Saldo']);
        $migrasi->up();

        $this->assertSame(TransactionCategory::ADJUSTMENT_KEY, $sama->fresh()->system_key);
        $this->assertSame(1, TransactionCategory::count());
    }

    public function test_seeder_membuat_kategori_dan_pakai_template_tidak_mengubahnya(): void
    {
        $this->seed(TransactionCategorySeeder::class);
        $kategori = TransactionCategory::findSystem(TransactionCategory::ADJUSTMENT_KEY);
        $this->assertNotNull($kategori);
        $this->assertSame('adjustment', $kategori->type);

        app(CategoryTemplateService::class)->apply();
        $this->seed(TransactionCategorySeeder::class);

        $setelah = TransactionCategory::where('system_key', TransactionCategory::ADJUSTMENT_KEY)->sole();
        $this->assertSame($kategori->id, $setelah->id);
        $this->assertSame('Penyesuaian Saldo', $setelah->label);
        $this->assertNull($setelah->pl_group);
        $this->assertNull($setelah->parent_id);
    }

    public function test_kategori_penyesuaian_sistem_tidak_bisa_dihapus_dari_halaman_kategori(): void
    {
        $kategori = TransactionCategory::penyesuaianSaldo();
        $pengelola = $this->penggunaDenganIzin('view categories', 'manage categories');

        $this->actingAs($pengelola)->delete("/transaction-categories/{$kategori->id}");

        $this->assertModelExists($kategori);
    }

    /* ─── Bantuan data ─────────────────────────────────────── */

    private function mutasi(BankAccount $rekening, string $arah, int $jumlah, string $tanggal, ?TransactionCategory $kategori = null): BankTransaction
    {
        $kategori ??= TransactionCategory::firstOrCreate(
            ['type' => $arah === 'credit' ? 'income' : 'expense', 'label' => 'Uji '.$arah],
            ['pl_group' => $arah === 'credit' ? 'revenue' : 'opex']
        );

        return BankTransaction::create([
            'bank_account_id' => $rekening->id, 'category_id' => $kategori->id, 'amount' => $jumlah,
            'transaction_date' => $tanggal, 'transaction_type' => $arah, 'description' => 'Uji',
        ]);
    }

    private function bayarInvoice(BankAccount $rekening, int $jumlah, string $tanggal): Payment
    {
        return Payment::factory()->create(['bank_account_id' => $rekening->id, 'amount' => $jumlah, 'payment_date' => $tanggal]);
    }
}
