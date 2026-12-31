<?php

namespace Tests\Feature\Ai;

use Anthropic\Core\Exceptions\AnthropicException;
use App\Models\AiRequest;
use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\CompanyProfile;
use App\Models\TransactionCategory;
use App\Models\User;
use App\Services\Ai\KlienAi;
use App\Services\Ai\SaranKategoriService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;
use Tests\Fakes\KlienAiPalsu;
use Tests\TestCase;

/**
 * Saran kategori dialog Catat: riwayat dulu (tanpa AI), AI bila riwayat tidak cukup, pilihan AI
 * dipatok ke opsi pemilih yang sah, dan endpoint memakai izin mencatat transaksi.
 */
class SaranKategoriTest extends TestCase
{
    use RefreshDatabase;

    private KlienAiPalsu $klien;

    private User $pengguna;

    private BankAccount $rekening;

    /** @var array<string, TransactionCategory> */
    private array $kategori = [];

    /** Transaksi berikutnya selalu sehari lebih baru (riwayat diurutkan dari yang terbaru). */
    private int $hari = 0;

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        foreach (['create expense', 'create income', 'use ai'] as $izin) {
            Permission::firstOrCreate(['name' => $izin]);
        }

        config(['ai.enabled' => true, 'ai.api_key' => 'sk-tes']);
        CompanyProfile::factory()->create(['ai_enabled' => true]);

        $this->klien = new KlienAiPalsu;
        $this->app->instance(KlienAi::class, $this->klien);

        $this->pengguna = User::factory()->create();
        $this->pengguna->givePermissionTo(['create expense', 'create income', 'use ai']);
        $this->actingAs($this->pengguna);

        $this->rekening = BankAccount::factory()->create();

        $kantor = TransactionCategory::create(['type' => 'expense', 'label' => 'Beban Kantor', 'pl_group' => 'opex']);
        $pemasaran = TransactionCategory::create(['type' => 'expense', 'label' => 'Beban Pemasaran', 'pl_group' => 'opex']);
        $lain = TransactionCategory::create(['type' => 'income', 'label' => 'Pendapatan Lain-lain', 'pl_group' => 'other_income']);
        $modal = TransactionCategory::create(['type' => 'financing', 'label' => 'Setoran Modal', 'pl_group' => null]);

        $this->kategori = [
            'listrik' => TransactionCategory::create(['type' => 'expense', 'label' => 'Listrik', 'pl_group' => 'opex', 'parent_id' => $kantor->id]),
            'internet' => TransactionCategory::create(['type' => 'expense', 'label' => 'Internet & Telepon', 'pl_group' => 'opex', 'parent_id' => $kantor->id]),
            'jamuan' => TransactionCategory::create(['type' => 'expense', 'label' => 'Jamuan Klien', 'pl_group' => 'opex', 'parent_id' => $pemasaran->id]),
            'giro' => TransactionCategory::create(['type' => 'income', 'label' => 'Jasa Giro', 'pl_group' => 'other_income', 'parent_id' => $lain->id]),
            'modal' => TransactionCategory::create(['type' => 'financing', 'label' => 'Setoran Modal Pemilik', 'pl_group' => null, 'parent_id' => $modal->id]),
        ];
    }

    private function transaksi(string $deskripsi, string $kategori, string $tipe = 'debit'): BankTransaction
    {
        return BankTransaction::factory()->create([
            'bank_account_id' => $this->rekening->id,
            'category_id' => $this->kategori[$kategori]->id,
            'transaction_type' => $tipe,
            'description' => $deskripsi,
            'amount' => 1_500_000,
            'transaction_date' => now()->subDays(100)->addDays($this->hari++)->toDateString(),
        ]);
    }

    private function sarankan(string $deskripsi, string $tipe = 'debit', ?User $pengguna = null): array
    {
        return app(SaranKategoriService::class)->sarankan($deskripsi, $tipe, 1_875_000, $pengguna ?? $this->pengguna);
    }

    public function test_kata_pembeda_tanpa_angka_bulan_dan_kata_umum(): void
    {
        $this->assertSame(['pln', 'kantor'], SaranKategoriService::kata('Bayar tagihan PLN kantor 10/2026 Oktober!'));
        $this->assertSame([], SaranKategoriService::kata('Bayar 123'));
    }

    public function test_riwayat_yang_konsisten_disarankan_tanpa_memanggil_ai(): void
    {
        $this->transaksi('Tagihan PLN Oktober 2026', 'listrik');
        $this->transaksi('Bayar tagihan PLN September', 'listrik');

        $hasil = $this->sarankan('Tagihan PLN November');

        $this->assertNull($hasil['galat']);
        $this->assertSame($this->kategori['listrik']->id, $hasil['saran']['kategori_id']);
        $this->assertSame('riwayat', $hasil['saran']['sumber']);
        $this->assertSame(2, $hasil['saran']['cocok']);
        $this->assertSame('Bayar tagihan PLN September', $hasil['saran']['contoh'], 'Contoh = transaksi cocok yang terbaru.');
        $this->assertSame([], $this->klien->permintaan, 'Riwayat cukup: AI tidak boleh dipanggil.');
        $this->assertSame(0, AiRequest::count());
    }

    public function test_riwayat_tidak_konsisten_diserahkan_ke_ai_dengan_pilihan_yang_dipatok(): void
    {
        $this->transaksi('Tagihan PLN Oktober', 'listrik');
        $this->transaksi('Tagihan PLN September', 'internet');
        $this->transaksi('Gaji kurir', 'jamuan', 'credit');
        $this->klien->jawab(['kategori_id' => $this->kategori['listrik']->id, 'alasan' => 'PLN adalah tagihan listrik.', 'keyakinan' => 'tinggi']);

        $hasil = $this->sarankan('Tagihan PLN November');

        $this->assertSame(['kategori_id' => $this->kategori['listrik']->id, 'sumber' => 'ai', 'cocok' => 0, 'contoh' => null, 'alasan' => 'PLN adalah tagihan listrik.', 'keyakinan' => 'tinggi'], $hasil['saran']);

        $kirim = $this->klien->permintaan[0];
        $pilihan = $kirim['skema']['properties']['kategori_id']['enum'];
        // Pengeluaran: anak kategori pengeluaran + Pendanaan; induk (judul grup) & pemasukan tidak boleh.
        $this->assertEqualsCanonicalizing(
            [$this->kategori['listrik']->id, $this->kategori['internet']->id, $this->kategori['jamuan']->id, $this->kategori['modal']->id],
            $pilihan,
        );
        $this->assertStringContainsString('Beban Kantor › Listrik', $kirim['konteks'], 'Daftar kategori di blok konteks ber-cache.');
        $this->assertStringNotContainsString('Beban Kantor › Listrik', $kirim['pesan']);
        $this->assertStringContainsString('"deskripsi": "Tagihan PLN Oktober"', $kirim['pesan'], 'Transaksi mirip dikirim sebagai contoh.');
        $this->assertStringNotContainsString('Gaji kurir', $kirim['pesan'], 'Riwayat arah lain tidak ikut.');
        $this->assertSame('low', $kirim['effort']);
        $this->assertSame('saran-kategori', AiRequest::sole()->fitur);
    }

    public function test_pilihan_ai_di_luar_opsi_dibuang(): void
    {
        $this->klien->jawab(['kategori_id' => $this->kategori['giro']->id, 'alasan' => 'x', 'keyakinan' => 'sedang']);

        $this->assertNull($this->sarankan('Pembelian kertas')['saran']);
    }

    public function test_riwayat_kosong_menjelaskan_mengapa_ai_tidak_bisa_melanjutkan(): void
    {
        $url = '/bank-transactions/saran-kategori';
        $body = ['tahap' => 'riwayat', 'transaction_type' => 'debit', 'description' => 'Pembelian kertas'];
        CompanyProfile::query()->update(['ai_enabled' => false]);

        $this->postJson($url, $body)->assertOk()
            ->assertJsonPath('galat', __('Fitur AI belum dinyalakan untuk perusahaan ini. Admin bisa menyalakannya di Profil perusahaan.'))
            ->assertJsonMissingPath('lanjut');

        config(['ai.enabled' => false]);
        $this->postJson($url, $body)->assertOk()
            ->assertJsonPath('galat', __('Kunci API belum tersedia. Minta admin menambahkan kunci dan menyalakan AI di Profil perusahaan.'));

        $this->pengguna->revokePermissionTo('use ai');
        $this->postJson($url, $body)->assertOk()
            ->assertJsonPath('galat', __('Peran Anda tidak punya izin memakai fitur AI.'));
        $this->assertSame([], $this->klien->permintaan);
    }

    public function test_tanpa_ai_hanya_riwayat_dan_tidak_memanggil_api(): void
    {
        CompanyProfile::query()->update(['ai_enabled' => false]);

        $this->assertSame(['saran' => null, 'galat' => null], $this->sarankan('Pembelian kertas'));

        $this->transaksi('Langganan internet kantor', 'internet');
        $this->transaksi('Langganan internet kantor', 'internet');
        $this->assertSame('riwayat', $this->sarankan('Langganan internet kantor Desember')['saran']['sumber']);
        $this->assertSame([], $this->klien->permintaan);
    }

    public function test_layanan_ai_gagal_menghasilkan_galat_terjemahan_tanpa_saran(): void
    {
        $this->klien->gagal(new AnthropicException('overloaded'));

        $hasil = $this->sarankan('Pembelian kertas');

        $this->assertNull($hasil['saran']);
        $this->assertSame(__('Layanan AI sedang tidak dapat dihubungi. Coba lagi beberapa saat lagi.'), $hasil['galat']);
    }

    public function test_pengukuran_hanya_memakai_riwayat_sebelum_transaksi_yang_diuji(): void
    {
        $a = $this->transaksi('Tagihan PLN Oktober', 'listrik');
        $b = $this->transaksi('Tagihan PLN September', 'listrik');

        $this->klien->jawab(['kategori_id' => $this->kategori['listrik']->id, 'alasan' => 'x', 'keyakinan' => 'tinggi']);

        $hasil = app(SaranKategoriService::class)->sarankan('Tagihan PLN November', 'debit', 0, $this->pengguna, sebelumId: $b->id);

        // Hanya $a yang lebih dulu dari $b: satu kecocokan tidak cukup untuk riwayat, jadi AI yang menjawab.
        $this->assertSame('ai', $hasil['saran']['sumber']);
        $this->assertStringContainsString('Tagihan PLN Oktober', $this->klien->permintaan[0]['pesan']);
        $this->assertStringNotContainsString('Tagihan PLN September', $this->klien->permintaan[0]['pesan']);
    }

    public function test_endpoint_mengembalikan_saran_dan_memakai_izin_mencatat(): void
    {
        $this->transaksi('Tagihan PLN Oktober', 'listrik');
        $this->transaksi('Tagihan PLN September', 'listrik');

        $this->postJson('/bank-transactions/saran-kategori', ['transaction_type' => 'debit', 'description' => 'Tagihan PLN November', 'amount' => 1_875_000])
            ->assertOk()
            ->assertJsonPath('saran.kategori_id', $this->kategori['listrik']->id)
            ->assertJsonPath('saran.sumber', 'riwayat')
            ->assertJsonPath('galat', null);

        $this->postJson('/bank-transactions/saran-kategori', ['transaction_type' => 'debit', 'description' => 'x'])
            ->assertUnprocessable();

        $tanpaIzin = User::factory()->create();
        $tanpaIzin->givePermissionTo('create income');
        $this->actingAs($tanpaIzin)
            ->postJson('/bank-transactions/saran-kategori', ['transaction_type' => 'debit', 'description' => 'Tagihan PLN November'])
            ->assertForbidden();
    }

    public function test_pengguna_tanpa_izin_ai_tetap_mendapat_saran_riwayat(): void
    {
        $this->transaksi('Tagihan PLN Oktober', 'listrik');
        $this->transaksi('Tagihan PLN September', 'listrik');

        $staf = User::factory()->create();
        $staf->givePermissionTo('create expense');

        $this->actingAs($staf)
            ->postJson('/bank-transactions/saran-kategori', ['transaction_type' => 'debit', 'description' => 'Tagihan PLN November'])
            ->assertOk()
            ->assertJsonPath('saran.sumber', 'riwayat');

        $this->actingAs($staf)
            ->postJson('/bank-transactions/saran-kategori', ['transaction_type' => 'debit', 'description' => 'Pembelian kertas'])
            ->assertOk()
            ->assertJsonPath('saran', null);

        $this->assertSame([], $this->klien->permintaan, 'Tanpa izin use ai, AI tidak dipanggil.');
    }

    public function test_perintah_pengukur_membandingkan_saran_dengan_kategori_tersimpan(): void
    {
        $this->transaksi('Tagihan PLN Oktober', 'listrik');
        $this->transaksi('Tagihan PLN September', 'listrik');
        $this->transaksi('Tagihan PLN Agustus', 'listrik');

        $this->artisan('ai:uji-kategori', ['perusahaan' => self::TEST_COMPANY, '--tanpa-ai' => true, '--sampel' => 10])
            ->expectsOutputToContain('Riwayat (gratis)')
            ->assertSuccessful();

        $this->artisan('ai:uji-kategori', ['perusahaan' => self::TEST_COMPANY])
            ->expectsOutputToContain('--pengguna')
            ->assertFailed();

        $this->assertSame([], $this->klien->permintaan);
    }

    private function izinTambahan(): void
    {
        foreach (['view categories', 'manage categories', 'view invoices', 'view services', 'view bank-accounts'] as $name) {
            $this->pengguna->givePermissionTo(Permission::findOrCreate($name));
        }
    }

    public function test_usulan_baru_memerlukan_persetujuan_dan_bisa_diterapkan_dua_kali_tanpa_duplikat(): void
    {
        $this->izinTambahan();
        $this->klien->jawab(['kategori_id' => 0, 'utama' => 'Pengembangan SDM', 'subkategori' => 'Kursus', 'grup' => 'opex', 'alasan' => 'Pelatihan staf', 'keyakinan' => 'tinggi']);
        $body = ['tahap' => 'ai', 'transaction_type' => 'debit', 'description' => 'Kursus staf'];
        $url = '/bank-transactions/saran-kategori';
        $token = $this->postJson($url, $body)->assertOk()->assertJsonPath('saran.usulan.utama', 'Pengembangan SDM')->json('saran.usulan.token');
        $this->assertDatabaseMissing('transaction_categories', ['label' => 'Kursus']);
        $id = $this->postJson($url.'/terapkan', compact('token'))->assertOk()->json('id');
        $this->postJson($url.'/terapkan', compact('token'))->assertOk()->assertJsonPath('id', $id);
        $this->assertSame('Pengembangan SDM', TransactionCategory::findOrFail($id)->parent->label);
        $this->assertSame(1, TransactionCategory::whereLabel('Kursus')->count());
        $this->postJson($url.'/terapkan', ['token' => 'rusak'])->assertUnprocessable();
        $this->pengguna->revokePermissionTo('manage categories');
        $this->postJson($url.'/terapkan', compact('token'))->assertForbidden();
    }

    public function test_subkategori_mengikuti_kategori_utama_dan_duplikat_dipakai_ulang(): void
    {
        $this->izinTambahan();
        $url = '/bank-transactions/saran-kategori';
        $body = ['tahap' => 'ai', 'transaction_type' => 'credit', 'description' => 'Hasil deposito'];
        $jawaban = ['kategori_id' => 0, 'utama' => 'pendapatan lain lain', 'subkategori' => 'Deposito', 'grup' => 'revenue', 'alasan' => 'Bunga deposito', 'keyakinan' => 'tinggi'];
        $this->klien->jawab($jawaban)->jawab($jawaban)->jawab(array_replace($jawaban, ['grup' => 'opex']));
        $token = $this->postJson($url, $body)->assertOk()->assertJsonPath('saran.usulan.grup', 'other_income')->json('saran.usulan.token');
        $id = $this->postJson($url.'/terapkan', compact('token'))->assertOk()->json('id');
        $this->postJson($url, $body)->assertOk()->assertJsonPath('saran.kategori_id', $id);
        $this->postJson($url, array_replace($body, ['description' => 'Pendapatan lain']))->assertOk()->assertJsonPath('saran', null);
    }

    public function test_profil_dipakai_ulang_sampai_seribu_transaksi_baru(): void
    {
        $this->izinTambahan();
        $a = $this->transaksi('Pengeluaran lama', 'internet');
        $url = '/bank-transactions/saran-kategori';
        $body = ['transaction_type' => 'debit', 'description' => 'Belanja buku'];
        $this->klien->jawab(['ringkasan' => 'Penerbit buku'])->jawab(['kategori_id' => $this->kategori['internet']->id, 'utama' => '', 'subkategori' => '', 'grup' => '', 'alasan' => 'Riset', 'keyakinan' => 'sedang'])->jawab(['ringkasan' => 'Penerbit media']);
        $this->postJson($url, $body + ['tahap' => 'riwayat'])->assertJsonPath('lanjut', 'profil');
        $this->postJson($url, $body + ['tahap' => 'profil'])->assertOk();
        $this->postJson($url, $body + ['tahap' => 'profil'])->assertOk();
        $this->assertCount(1, $this->klien->permintaan);
        $this->postJson($url, $body + ['tahap' => 'ai'])->assertOk();
        $this->assertStringContainsString('Penerbit buku', $this->klien->permintaan[1]['konteks']);
        $row = $a->getAttributes();
        unset($row['id']);
        foreach (array_chunk(array_fill(0, 999, $row), 100) as $chunk) {
            BankTransaction::insert($chunk);
        }
        $this->postJson($url, $body + ['tahap' => 'riwayat'])->assertJsonPath('lanjut', 'ai');
        BankTransaction::insert($row);
        $this->postJson($url, $body + ['tahap' => 'riwayat'])->assertJsonPath('lanjut', 'profil');
        $this->postJson($url, $body + ['tahap' => 'profil'])->assertOk();
        $this->assertSame('Penerbit media', CompanyProfile::current()->ai_business['text']);
    }

    public function test_koreksi_yang_disimpan_mengalahkan_kebiasaan_lama(): void
    {
        $this->transaksi('Langganan kantor', 'listrik');
        $this->transaksi('Langganan kantor', 'listrik');
        $this->transaksi('Langganan kantor', 'internet')->update(['category_corrected' => true]);
        $this->assertSame($this->kategori['internet']->id, $this->sarankan('Langganan kantor')['saran']['kategori_id']);
        $this->assertCount(0, $this->klien->permintaan);
    }

    public function test_saran_identik_dipakai_ulang_dan_profil_otomatis_dibatasi(): void
    {
        $company = CompanyProfile::current();
        $company->ai_business = ['text' => 'Rahasia sampel', 'last' => 0];
        $company->save();
        $this->klien->jawab(['kategori_id' => $this->kategori['listrik']->id, 'alasan' => 'Tagihan', 'keyakinan' => 'tinggi']);
        for ($i = 0; $i < 2; $i++) {
            $this->postJson('/bank-transactions/saran-kategori', ['tahap' => 'ai', 'transaction_type' => 'debit', 'description' => 'Tagihan baru'])
                ->assertOk()->assertJsonPath('saran.kategori_id', $this->kategori['listrik']->id);
        }
        $this->assertCount(1, $this->klien->permintaan);
        $this->assertStringNotContainsString('Rahasia sampel', $this->klien->permintaan[0]['konteks']);
        $this->assertArrayNotHasKey('utama', $this->klien->permintaan[0]['skema']['properties']);
    }
}
