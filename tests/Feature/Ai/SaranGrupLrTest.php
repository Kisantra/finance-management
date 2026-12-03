<?php

namespace Tests\Feature\Ai;

use Anthropic\Core\Exceptions\AnthropicException;
use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\CompanyProfile;
use App\Models\TransactionCategory;
use App\Models\User;
use App\Services\Ai\KlienAi;
use App\Services\Ai\SaranGrupLrService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;
use Tests\Fakes\KlienAiPalsu;
use Tests\TestCase;

/**
 * B1 rapikan grup L/R: saran untuk kategori tanpa grup (ikut induk dulu, AI untuk sisanya) dan
 * penerapan sekaligus yang memeriksa kecocokan grup dengan jenis kategori.
 */
class SaranGrupLrTest extends TestCase
{
    use RefreshDatabase;

    private KlienAiPalsu $klien;

    private User $admin;

    private BankAccount $rekening;

    /** @var array<string, TransactionCategory> */
    private array $k = [];

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        foreach (['view categories', 'manage categories', 'use ai'] as $izin) {
            Permission::firstOrCreate(['name' => $izin]);
        }

        config(['ai.enabled' => true, 'ai.api_key' => 'sk-tes']);
        CompanyProfile::factory()->create(['ai_enabled' => true]);

        $this->klien = new KlienAiPalsu;
        $this->app->instance(KlienAi::class, $this->klien);

        $this->admin = User::factory()->create();
        $this->admin->givePermissionTo(['view categories', 'manage categories', 'use ai']);
        $this->actingAs($this->admin);

        $this->rekening = BankAccount::factory()->create();

        $kantor = TransactionCategory::create(['type' => 'expense', 'label' => 'Beban Kantor', 'pl_group' => 'opex']);
        $this->k = [
            'software' => TransactionCategory::create(['type' => 'expense', 'label' => 'Langganan Software', 'pl_group' => null, 'parent_id' => $kantor->id]),
            'fee' => TransactionCategory::create(['type' => 'expense', 'label' => 'Fee Mitra Proyek', 'pl_group' => null]),
            'giro' => TransactionCategory::create(['type' => 'income', 'label' => 'Jasa Giro', 'pl_group' => null]),
            'pinjaman' => TransactionCategory::create(['type' => 'income', 'label' => 'Pinjaman dari Direktur', 'pl_group' => null]),
            'kosong' => TransactionCategory::create(['type' => 'expense', 'label' => 'Belum Dipakai', 'pl_group' => null]),
            'modal' => TransactionCategory::create(['type' => 'financing', 'label' => 'Setoran Modal', 'pl_group' => null]),
        ];

        $this->transaksi('software', 'Langganan Zoom', 'debit', 450_000);
        $this->transaksi('fee', 'Fee subkon proyek OSS PT A', 'debit', 12_500_000);
        $this->transaksi('giro', 'Jasa giro November', 'credit', 85_000);
        $this->transaksi('pinjaman', 'Pinjaman direktur untuk kas', 'credit', 6_615_000);
    }

    private function transaksi(string $kategori, string $deskripsi, string $tipe, int $jumlah): void
    {
        BankTransaction::factory()->create([
            'bank_account_id' => $this->rekening->id,
            'category_id' => $this->k[$kategori]->id,
            'transaction_type' => $tipe,
            'description' => $deskripsi,
            'amount' => $jumlah,
        ]);
    }

    /** @return array<int, array<string, mixed>> baris per kategori_id */
    private function barisPerId(array $hasil): array
    {
        return collect($hasil['baris'])->keyBy('kategori_id')->all();
    }

    public function test_ikut_induk_tanpa_ai_dan_sisanya_satu_panggilan_ai_dengan_grup_dipatok_jenis(): void
    {
        $this->klien->jawab(['saran' => [
            ['kategori_id' => $this->k['fee']->id, 'grup' => 'cogs', 'alasan' => 'Dibayar per proyek.', 'keyakinan' => 'tinggi'],
            ['kategori_id' => $this->k['giro']->id, 'grup' => 'opex', 'alasan' => 'Salah jenis dari AI.', 'keyakinan' => 'sedang'],
            ['kategori_id' => $this->k['pinjaman']->id, 'grup' => 'periksa', 'alasan' => 'Ini pinjaman.', 'keyakinan' => 'tinggi'],
        ]]);

        $hasil = app(SaranGrupLrService::class)->sarankan($this->admin);
        $b = $this->barisPerId($hasil);

        $this->assertNull($hasil['galat']);
        $this->assertArrayNotHasKey($this->k['kosong']->id, $b, 'Kategori tanpa transaksi tidak disertakan.');
        $this->assertArrayNotHasKey($this->k['modal']->id, $b, 'Pendanaan tidak pernah diberi grup.');

        $this->assertSame(['opex', 'induk'], [$b[$this->k['software']->id]['grup'], $b[$this->k['software']->id]['sumber']]);
        $this->assertSame('Beban Kantor › Langganan Software', $b[$this->k['software']->id]['nama']);
        $this->assertSame(['cogs', 'ai'], [$b[$this->k['fee']->id]['grup'], $b[$this->k['fee']->id]['sumber']]);
        $this->assertSame('periksa', $b[$this->k['giro']->id]['grup'], 'opex untuk kategori pemasukan tidak sah → periksa.');
        $this->assertNull($b[$this->k['giro']->id]['alasan'], 'Alasan yang membela grup salah jenis dibuang.');
        $this->assertSame('periksa', $b[$this->k['pinjaman']->id]['grup']);
        $this->assertSame('Ini pinjaman.', $b[$this->k['pinjaman']->id]['alasan'], 'Alasan "periksa" dari AI sendiri tetap dipakai.');
        $this->assertSame(['Fee subkon proyek OSS PT A'], $b[$this->k['fee']->id]['contoh']);

        $this->assertCount(1, $this->klien->permintaan);
        $enum = $this->klien->permintaan[0]['skema']['properties']['saran']['items']['properties']['kategori_id']['enum'];
        $this->assertEqualsCanonicalizing([$this->k['fee']->id, $this->k['giro']->id, $this->k['pinjaman']->id], $enum, 'Yang sudah ikut induk tidak dikirim ke AI.');
    }

    public function test_tanpa_ai_hanya_ikut_induk(): void
    {
        CompanyProfile::query()->update(['ai_enabled' => false]);

        $b = $this->barisPerId(app(SaranGrupLrService::class)->sarankan($this->admin));

        $this->assertSame('opex', $b[$this->k['software']->id]['grup']);
        $this->assertNull($b[$this->k['fee']->id]['grup']);
        $this->assertSame([], $this->klien->permintaan);
    }

    public function test_ai_gagal_tetap_mengembalikan_ikut_induk_dengan_galat(): void
    {
        $this->klien->gagal(new AnthropicException('overloaded'));

        $hasil = app(SaranGrupLrService::class)->sarankan($this->admin);

        $this->assertSame('opex', $this->barisPerId($hasil)[$this->k['software']->id]['grup']);
        $this->assertSame(__('Layanan AI sedang tidak dapat dihubungi. Coba lagi beberapa saat lagi.'), $hasil['galat']);
    }

    public function test_endpoint_saran_butuh_izin_kelola_kategori(): void
    {
        CompanyProfile::query()->update(['ai_enabled' => false]);

        $this->postJson('/transaction-categories/saran-grup-lr')
            ->assertOk()
            ->assertJsonPath('galat', null)
            ->assertJsonCount(4, 'baris');

        $pembaca = User::factory()->create();
        $pembaca->givePermissionTo('view categories');
        $this->actingAs($pembaca)->postJson('/transaction-categories/saran-grup-lr')->assertForbidden();
    }

    public function test_terapkan_sekaligus_menyimpan_grup(): void
    {
        $this->post('/transaction-categories/terapkan-grup-lr', ['items' => [
            ['id' => $this->k['software']->id, 'pl_group' => 'opex'],
            ['id' => $this->k['fee']->id, 'pl_group' => 'cogs'],
            ['id' => $this->k['giro']->id, 'pl_group' => 'other_income'],
        ]])->assertRedirect()->assertSessionHasNoErrors()->assertSessionHas('success');

        $this->assertSame('opex', $this->k['software']->fresh()->pl_group);
        $this->assertSame('cogs', $this->k['fee']->fresh()->pl_group);
        $this->assertSame('other_income', $this->k['giro']->fresh()->pl_group);
    }

    public function test_terapkan_menolak_grup_tidak_cocok_jenis_tanpa_menyimpan_apa_pun(): void
    {
        $this->post('/transaction-categories/terapkan-grup-lr', ['items' => [
            ['id' => $this->k['fee']->id, 'pl_group' => 'cogs'],
            ['id' => $this->k['giro']->id, 'pl_group' => 'opex'],
            ['id' => $this->k['modal']->id, 'pl_group' => 'revenue'],
        ]])->assertSessionHasErrors(['items.1.pl_group', 'items.2.pl_group']);

        $this->assertNull($this->k['fee']->fresh()->pl_group, 'Satu tidak sah = tidak ada yang diterapkan.');
    }

    public function test_terapkan_menolak_kategori_sistem_dan_pengguna_tanpa_izin(): void
    {
        $sistem = TransactionCategory::create(['type' => 'expense', 'label' => 'Bunga Pinjaman', 'pl_group' => null]);
        $sistem->forceFill(['system_key' => 'EXP-INTEREST'])->save();

        $this->post('/transaction-categories/terapkan-grup-lr', ['items' => [['id' => $sistem->id, 'pl_group' => 'other_expense']]])
            ->assertSessionHasErrors('items.0.id');

        $pembaca = User::factory()->create();
        $pembaca->givePermissionTo('view categories');
        $this->actingAs($pembaca)
            ->post('/transaction-categories/terapkan-grup-lr', ['items' => [['id' => $this->k['fee']->id, 'pl_group' => 'cogs']]])
            ->assertForbidden();
    }
}
