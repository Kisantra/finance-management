<?php

namespace Tests\Feature\Ai;

use App\Models\AiRequest;
use App\Models\CompanyProfile;
use App\Models\User;
use Database\Seeders\MasterPermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Sakelar Fitur AI di Profil perusahaan: hanya tampil bila AI aktif di instalasi (config ai.enabled +
 * kunci API), menyimpan company_profiles.ai_enabled, dan menampilkan pemakaian bulan berjalan.
 */
class PengaturanAiTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        Permission::firstOrCreate(['name' => 'manage company profile']);
        Role::firstOrCreate(['name' => 'admin'])->givePermissionTo('manage company profile');

        $this->admin = User::factory()->create();
        $this->admin->assignRole('admin');
    }

    public function test_bagian_fitur_ai_disembunyikan_bila_ai_tidak_aktif_di_instalasi(): void
    {
        config(['ai.enabled' => false, 'ai.api_key' => 'sk-tes']);

        $this->actingAs($this->admin)->get('/settings/company')
            ->assertInertia(fn ($page) => $page->where('ai', null));

        config(['ai.enabled' => true, 'ai.api_key' => null]);

        $this->actingAs($this->admin)->get('/settings/company')
            ->assertInertia(fn ($page) => $page->where('ai', null));
    }

    public function test_pemakaian_bulan_ini_dan_batas_dikirim_ke_halaman(): void
    {
        config(['ai.enabled' => true, 'ai.api_key' => 'sk-tes', 'ai.batas_bulanan_usd' => 25]);
        CompanyProfile::factory()->create(['ai_enabled' => true]);
        AiRequest::create(['fitur' => 'uji', 'model' => 'claude-opus-5-5', 'status' => 'ok', 'biaya_mikro_usd' => 80_000]);
        AiRequest::create(['fitur' => 'uji', 'model' => 'claude-opus-5-5', 'status' => 'gagal', 'biaya_mikro_usd' => 0]);

        $this->actingAs($this->admin)->get('/settings/company')
            ->assertInertia(fn ($page) => $page
                ->where('companyProfile.ai_enabled', true)
                ->where('ai.permintaan', 2)
                ->where('ai.biaya_usd', 0.08)
                ->where('ai.batas_usd', 25));
    }

    public function test_sakelar_ai_tersimpan_dan_bisa_dimatikan(): void
    {
        config(['ai.enabled' => true, 'ai.api_key' => 'sk-tes']);

        $this->actingAs($this->admin)->post('/settings/company', [...$this->payload(), 'ai_enabled' => '1'])
            ->assertSessionHasNoErrors();
        $this->assertTrue(CompanyProfile::current()->ai_enabled);

        $this->actingAs($this->admin)->post('/settings/company', [...$this->payload(), 'ai_enabled' => '0'])
            ->assertSessionHasNoErrors();
        $this->assertFalse(CompanyProfile::current()->ai_enabled);
    }

    public function test_izin_use_ai_terdaftar_untuk_admin_dan_finance_manager_saja(): void
    {
        $this->seed(MasterPermissionSeeder::class);

        $this->assertTrue(Role::findByName('admin')->hasPermissionTo('use ai'));
        $this->assertTrue(Role::findByName('finance manager')->hasPermissionTo('use ai'));
        $this->assertFalse(Role::findByName('staff')->hasPermissionTo('use ai'));
    }

    private function payload(): array
    {
        return [
            'name' => 'PT. CONTOH NUSANTARA',
            'abbreviation' => 'CTH',
            'address' => 'Jl. Contoh No. 1',
            'email' => 'contoh@example.com',
            'phone' => '0811-0000-0000',
            'ppn_rate' => 11,
            'finance_manager_name' => 'Nama Contoh',
            'finance_manager_position' => 'Manajer Keuangan',
        ];
    }
}
