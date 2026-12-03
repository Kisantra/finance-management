<?php

namespace Tests\Feature;

use App\Models\TransactionCategory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Subkategori baru ikut grup L/R induknya (B2 rapikan grup L/R). Dulu "+ Tambah" di dialog Catat
 * membuat subkategori tanpa grup, sehingga transaksinya tidak masuk total Laba Rugi.
 */
class KategoriWarisanGrupTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        Permission::firstOrCreate(['name' => 'view categories']);
        Permission::firstOrCreate(['name' => 'manage categories']);

        $this->admin = User::factory()->create();
        $this->admin->givePermissionTo(['view categories', 'manage categories']);
    }

    private function buat(array $data): TransactionCategory
    {
        $id = $this->actingAs($this->admin)
            ->postJson('/transaction-categories', $data)
            ->assertCreated()
            ->json('id');

        return TransactionCategory::findOrFail($id);
    }

    public function test_subkategori_tanpa_grup_ikut_grup_induk_dari_tambah_cepat(): void
    {
        $induk = TransactionCategory::create(['type' => 'expense', 'label' => 'Beban Kantor', 'pl_group' => 'opex']);

        $anak = $this->buat(['type' => 'expense', 'label' => 'Langganan Software', 'parent_id' => $induk->id]);

        $this->assertSame('opex', $anak->pl_group);
    }

    public function test_grup_pilihan_pengguna_tidak_ditimpa(): void
    {
        $induk = TransactionCategory::create(['type' => 'expense', 'label' => 'Beban Proyek', 'pl_group' => 'opex']);

        $anak = $this->buat(['type' => 'expense', 'label' => 'Fee Subkon', 'parent_id' => $induk->id, 'pl_group' => 'cogs']);

        $this->assertSame('cogs', $anak->pl_group);
    }

    public function test_tanpa_induk_berkelompok_atau_jenis_lain_tetap_kosong(): void
    {
        $tanpaGrup = TransactionCategory::create(['type' => 'income', 'label' => 'Lain-lain', 'pl_group' => null]);
        $modal = TransactionCategory::create(['type' => 'financing', 'label' => 'Setoran Modal', 'pl_group' => null]);

        $this->assertNull($this->buat(['type' => 'income', 'label' => 'Hibah', 'parent_id' => $tanpaGrup->id])->pl_group);
        $this->assertNull($this->buat(['type' => 'expense', 'label' => 'Kategori Induk Baru'])->pl_group);
        $this->assertNull($this->buat(['type' => 'financing', 'label' => 'Setoran Direktur', 'parent_id' => $modal->id])->pl_group);
    }

    public function test_grup_induk_dikirim_ke_form_kategori(): void
    {
        TransactionCategory::create(['type' => 'expense', 'label' => 'Beban Kantor', 'pl_group' => 'opex']);

        $this->actingAs($this->admin)->get('/transaction-categories')
            ->assertInertia(fn ($page) => $page->where('parentOptions.0.pl_group', 'opex'));
    }
}
