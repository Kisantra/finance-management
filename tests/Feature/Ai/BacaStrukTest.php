<?php

namespace Tests\Feature\Ai;

use App\Models\AiRequest;
use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\CompanyProfile;
use App\Models\TransactionCategory;
use App\Models\User;
use App\Services\Ai\KlienAi;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;
use Tests\Fakes\KlienAiPalsu;
use Tests\TestCase;

/**
 * Baca struk/nota: foto atau PDF dikirim sebagai lampiran, hasilnya dirapikan server (valas tidak
 * diisikan, tanggal tidak sah/di masa depan dibuang), berkas tidak disimpan.
 */
class BacaStrukTest extends TestCase
{
    use RefreshDatabase;

    private KlienAiPalsu $klien;

    private User $pengguna;

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        foreach (['create reimbursements', 'create expense', 'create income', 'use ai'] as $izin) {
            Permission::firstOrCreate(['name' => $izin]);
        }

        config(['ai.enabled' => true, 'ai.api_key' => 'sk-tes']);
        CompanyProfile::factory()->create(['ai_enabled' => true]);

        $this->klien = new KlienAiPalsu;
        $this->app->instance(KlienAi::class, $this->klien);

        $this->pengguna = User::factory()->create();
        $this->pengguna->givePermissionTo(['create reimbursements', 'use ai']);
        $this->actingAs($this->pengguna);

        $this->travelTo(Carbon::parse('2026-12-03 10:00'));
    }

    private function jawaban(array $timpa = []): array
    {
        return [
            'terbaca' => true,
            'jenis' => 'struk',
            'tanggal' => '2026-12-02',
            'total' => 187_500,
            'mata_uang' => 'IDR',
            'penjual' => 'Resto Sederhana',
            'keterangan' => 'Makan siang rapat di Resto Sederhana',
            'keyakinan' => 'tinggi',
            'catatan' => '',
            ...$timpa,
        ];
    }

    public function test_foto_struk_dikirim_sebagai_lampiran_dan_hasilnya_dirapikan(): void
    {
        $this->klien->jawab($this->jawaban());

        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('struk.jpg', 600, 900)])
            ->assertOk()
            ->assertExactJson(['galat' => null, 'hasil' => [
                'terbaca' => true,
                'jenis' => 'struk',
                'tanggal' => '2026-12-02',
                'total' => 187_500,
                'total_valas' => null,
                'mata_uang' => 'IDR',
                'penjual' => 'Resto Sederhana',
                'keterangan' => 'Makan siang rapat di Resto Sederhana',
                'kategori' => null,
                'keyakinan' => 'tinggi',
                'catatan' => null,
            ]]);

        $kirim = $this->klien->permintaan[0];
        $this->assertCount(1, $kirim['lampiran']);
        $this->assertSame('image/jpeg', $kirim['lampiran'][0]['media_type']);
        $this->assertNotFalse(base64_decode($kirim['lampiran'][0]['data'], true));
        $this->assertSame('low', $kirim['effort']);
        $this->assertMatchesRegularExpression('/"hari_ini": ?"2026-12-03"/', $kirim['pesan']);
        $this->assertArrayNotHasKey('kategori', $kirim['skema']['properties']);
        $this->assertSame('baca-struk', AiRequest::sole()->fitur);
    }

    public function test_formulir_reimbursement_ikut_membaca_kategori_yang_dipatok(): void
    {
        $this->klien
            ->jawab($this->jawaban(['kategori' => 'meals']))
            ->jawab($this->jawaban(['kategori' => 'hiburan']));

        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('struk.jpg'), 'untuk' => 'reimbursement'])
            ->assertOk()
            ->assertJsonPath('hasil.kategori', 'meals');

        $kirim = $this->klien->permintaan[0];
        $this->assertSame(
            ['transport', 'meals', 'office_supplies', 'communication', 'accommodation', 'medical', 'other'],
            $kirim['skema']['properties']['kategori']['enum'],
        );
        $this->assertContains('kategori', $kirim['skema']['required']);
        $this->assertStringContainsString('Makan & jamuan', $kirim['pesan']);

        // Di luar daftar (mis. model lain tanpa structured outputs) → tidak diisikan.
        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('struk.jpg'), 'untuk' => 'reimbursement'])
            ->assertJsonPath('hasil.kategori', null);

        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('struk.jpg'), 'untuk' => 'invoice'])
            ->assertSessionHasErrors('untuk');
    }

    /** Kategori pengeluaran "Beban Kantor › Listrik" + "Beban Pemasaran › Jamuan Klien"; id per nama. */
    private function kategoriPengeluaran(): array
    {
        $kantor = TransactionCategory::create(['type' => 'expense', 'label' => 'Beban Kantor', 'pl_group' => 'opex']);
        $pemasaran = TransactionCategory::create(['type' => 'expense', 'label' => 'Beban Pemasaran', 'pl_group' => 'opex']);

        return [
            'listrik' => TransactionCategory::create(['type' => 'expense', 'label' => 'Listrik', 'pl_group' => 'opex', 'parent_id' => $kantor->id])->id,
            'jamuan' => TransactionCategory::create(['type' => 'expense', 'label' => 'Jamuan Klien', 'pl_group' => 'opex', 'parent_id' => $pemasaran->id])->id,
        ];
    }

    public function test_pengeluaran_kategori_dari_riwayat_tanpa_panggilan_ai_kedua(): void
    {
        $this->pengguna->givePermissionTo('create expense');
        $kategori = $this->kategoriPengeluaran();
        $rekening = BankAccount::factory()->create();
        foreach (['Tagihan PLN Oktober', 'Bayar tagihan PLN September'] as $i => $deskripsi) {
            BankTransaction::factory()->create([
                'bank_account_id' => $rekening->id,
                'category_id' => $kategori['listrik'],
                'transaction_type' => 'debit',
                'description' => $deskripsi,
                'transaction_date' => now()->subDays(30 - $i)->toDateString(),
            ]);
        }
        $this->klien->jawab($this->jawaban(['keterangan' => 'Tagihan PLN November', 'penjual' => 'PLN']));

        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('pln.jpg'), 'untuk' => 'pengeluaran'])
            ->assertOk()
            ->assertJsonPath('hasil.kategori', $kategori['listrik']);

        $this->assertCount(1, $this->klien->permintaan, 'Riwayat cukup: hanya panggilan baca struk.');
        $this->assertArrayNotHasKey('kategori', $this->klien->permintaan[0]['skema']['properties']);
    }

    public function test_pengeluaran_kategori_dari_saran_ai_bila_riwayat_tidak_cukup(): void
    {
        $this->pengguna->givePermissionTo('create expense');
        $kategori = $this->kategoriPengeluaran();
        $this->klien
            ->jawab($this->jawaban())
            ->jawab(['kategori_id' => $kategori['jamuan'], 'alasan' => 'Makan bersama klien.', 'keyakinan' => 'sedang']);

        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('resto.jpg'), 'untuk' => 'pengeluaran'])
            ->assertOk()
            ->assertJsonPath('hasil.kategori', $kategori['jamuan']);

        $this->assertSame(['baca-struk', 'saran-kategori'], AiRequest::orderBy('id')->pluck('fitur')->all());
        $this->assertStringContainsString('Makan siang rapat di Resto Sederhana', $this->klien->permintaan[1]['pesan']);
    }

    public function test_pemasukan_pengeluaran_tanpa_keterangan_atau_tidak_terbaca_tidak_mencari_kategori(): void
    {
        $this->pengguna->givePermissionTo(['create expense', 'create income']);
        $this->kategoriPengeluaran();
        $this->klien
            ->jawab($this->jawaban(['terbaca' => false, 'keterangan' => '']))
            ->jawab($this->jawaban(['keterangan' => '']));

        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('a.jpg'), 'untuk' => 'pengeluaran'])
            ->assertJsonPath('hasil.kategori', null);
        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('b.jpg'), 'untuk' => 'pemasukan'])
            ->assertJsonPath('hasil.kategori', null);

        $this->assertCount(2, $this->klien->permintaan);
        $this->assertStringContainsString('formulir pencatatan pengeluaran', $this->klien->permintaan[0]['pesan']);
        $this->assertStringContainsString('formulir pencatatan pemasukan', $this->klien->permintaan[1]['pesan']);
    }

    public function test_izin_mengikuti_formulir_pemakai(): void
    {
        // Pengguna setUp hanya boleh reimbursement.
        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('a.jpg'), 'untuk' => 'pengeluaran'])->assertForbidden();
        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('a.jpg'), 'untuk' => 'pemasukan'])->assertForbidden();

        $kasir = User::factory()->create();
        $kasir->givePermissionTo(['create expense', 'use ai']);
        $this->actingAs($kasir)
            ->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('a.jpg'), 'untuk' => 'reimbursement'])
            ->assertForbidden();

        $this->assertSame([], $this->klien->permintaan);
    }

    public function test_pdf_dikirim_sebagai_dokumen(): void
    {
        $this->klien->jawab($this->jawaban(['jenis' => 'faktur']));

        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->createWithContent('nota.pdf', "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n")])
            ->assertOk()
            ->assertJsonPath('hasil.jenis', 'faktur');

        $this->assertSame('application/pdf', $this->klien->permintaan[0]['lampiran'][0]['media_type']);
    }

    public function test_valas_tanggal_tidak_sah_dan_masa_depan_tidak_diisikan(): void
    {
        $this->klien
            ->jawab($this->jawaban(['mata_uang' => 'usd', 'total' => 45.5, 'tanggal' => '2026-02-30']))
            ->jawab($this->jawaban(['tanggal' => '2027-01-15', 'total' => 0, 'penjual' => '', 'catatan' => 'Angka total ditulis tangan']));

        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('a.png')])
            ->assertJsonPath('hasil.total', null)
            ->assertJsonPath('hasil.total_valas', 45.5)
            ->assertJsonPath('hasil.mata_uang', 'USD')
            ->assertJsonPath('hasil.tanggal', null);

        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('b.png')])
            ->assertJsonPath('hasil.tanggal', null)
            ->assertJsonPath('hasil.total', null)
            ->assertJsonPath('hasil.total_valas', null)
            ->assertJsonPath('hasil.penjual', null)
            ->assertJsonPath('hasil.catatan', 'Angka total ditulis tangan');
    }

    public function test_dokumen_bukan_struk(): void
    {
        $this->klien->jawab($this->jawaban(['terbaca' => false, 'total' => 0, 'tanggal' => '', 'keterangan' => '']));

        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('kucing.jpg')])
            ->assertJsonPath('hasil.terbaca', false);
    }

    public function test_ai_mati_mengembalikan_galat_tanpa_memanggil_api(): void
    {
        CompanyProfile::query()->update(['ai_enabled' => false]);

        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('struk.jpg')])
            ->assertOk()
            ->assertJsonPath('hasil', null)
            ->assertJsonPath('galat', __('Fitur AI belum dinyalakan untuk perusahaan ini. Admin bisa menyalakannya di Profil perusahaan.'));

        $this->assertSame([], $this->klien->permintaan);
    }

    public function test_izin_dan_validasi_berkas(): void
    {
        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->create('catatan.txt', 1, 'text/plain')])
            ->assertSessionHasErrors('berkas');
        $this->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('besar.jpg')->size(6000)])
            ->assertSessionHasErrors('berkas');

        $tanpaIzin = User::factory()->create();
        $tanpaIzin->givePermissionTo('use ai');
        $this->actingAs($tanpaIzin)
            ->post('/ai/baca-struk', ['berkas' => UploadedFile::fake()->image('struk.jpg')])
            ->assertForbidden();

        $this->assertSame([], $this->klien->permintaan);
    }

    public function test_prop_bersama_ai_aktif_mengikuti_sakelar_dan_izin(): void
    {
        Permission::firstOrCreate(['name' => 'manage company profile']);
        $this->pengguna->givePermissionTo('manage company profile');

        $this->get('/settings/company')->assertInertia(fn ($page) => $page->where('aiAktif', true));

        CompanyProfile::query()->update(['ai_enabled' => false]);
        $this->get('/settings/company')->assertInertia(fn ($page) => $page->where('aiAktif', false));

        CompanyProfile::query()->update(['ai_enabled' => true]);
        $staf = User::factory()->create();
        $staf->givePermissionTo('manage company profile');
        $this->actingAs($staf)->get('/settings/company')->assertInertia(fn ($page) => $page->where('aiAktif', false));
    }
}
