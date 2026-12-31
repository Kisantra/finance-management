<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Semua perusahaan (`/grup`) dan pengarah pasca-login `/choose-company`.
 *
 * `inertia.testing.ensure_pages_exist` aktif, jadi `component('group/index')` juga memastikan
 * berkas halamannya ada. PR #52 lolos tanpa `resources/js/pages/group/index.tsx` dan produksi
 * menampilkan layar kosong ("Page not found") bagi setiap anggota ≥ 2 perusahaan.
 */
class GroupOverviewTest extends TestCase
{
    use RefreshDatabase;

    private const KEDUA = 'pt-kedua';

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        Permission::firstOrCreate(['name' => 'view dashboard']);
    }

    private function perusahaanKedua(): Company
    {
        $organization = Organization::firstOrCreate(['slug' => 'test-org'], ['name' => 'Test Org', 'company_quota' => 100]);

        return Company::withoutEvents(fn () => Company::create([
            'id' => self::KEDUA,
            'organization_id' => $organization->id,
            'name' => 'PT Kedua',
            'abbreviation' => 'KDA',
            'status' => 'active',
        ]));
    }

    /** Anggota perusahaan test (lewat actingAs) dan PT Kedua, dengan izin Ringkasan di keduanya. */
    private function anggotaDuaPerusahaan(): User
    {
        $this->perusahaanKedua();
        $user = User::factory()->create();
        $user->companies()->attach(self::KEDUA);

        foreach ([self::TEST_COMPANY, self::KEDUA] as $company) {
            setPermissionsTeamId($company);
            $user->unsetRelation('permissions');
            $user->givePermissionTo('view dashboard');
        }
        setPermissionsTeamId(self::TEST_COMPANY);

        return $user;
    }

    public function test_anggota_dua_perusahaan_melihat_halaman_semua_perusahaan(): void
    {
        $user = $this->anggotaDuaPerusahaan();

        $this->actingAs($user)
            ->get('/grup')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('group/index')
                ->has('memberships', 2)
                ->where('memberships.0.slug', self::KEDUA)
                ->where('memberships.0.can.dashboard', true)
                ->missing('snapshot_'.self::KEDUA)
                ->missing('snapshot_'.self::TEST_COMPANY)
                ->has('greeting')
                ->has('period.label')
            );
    }

    public function test_angka_tiap_perusahaan_dimuat_sebagai_prop_deferred_terpisah(): void
    {
        $user = $this->anggotaDuaPerusahaan();

        $this->actingAs($user)
            ->get('/grup')
            ->assertInertia(fn (Assert $page) => $page
                ->component('group/index')
                ->loadDeferredProps(self::KEDUA, fn (Assert $reload) => $reload
                    ->where('snapshot_'.self::KEDUA.'.status', 'ok')
                    ->has('snapshot_'.self::KEDUA.'.finance.total_balance')
                    ->has('snapshot_'.self::KEDUA.'.invoices.count')
                    ->missing('snapshot_'.self::TEST_COMPANY)
                )
            );
    }

    public function test_kartu_perusahaan_dengan_akses_terbatas_tidak_memuat_angka_invoice_global(): void
    {
        $user = $this->anggotaDuaPerusahaan();
        $user->companies()->updateExistingPivot(self::KEDUA, [
            'transaction_access' => json_encode(['own_only' => true]),
        ]);

        $this->actingAs($user)
            ->get('/grup')
            ->assertInertia(fn (Assert $page) => $page
                ->loadDeferredProps(self::KEDUA, fn (Assert $reload) => $reload
                    ->has('snapshot_'.self::KEDUA.'.finance.total_balance')
                    ->where('snapshot_'.self::KEDUA.'.invoices', null)
                )
                ->loadDeferredProps(self::TEST_COMPANY, fn (Assert $reload) => $reload
                    ->has('snapshot_'.self::TEST_COMPANY.'.invoices.count')
                )
            );
    }

    public function test_tanpa_izin_ringkasan_angka_keuangan_tidak_dikirim(): void
    {
        $this->perusahaanKedua();
        $user = User::factory()->create();
        $user->companies()->attach(self::KEDUA);

        $this->actingAs($user)
            ->get('/grup')
            ->assertInertia(fn (Assert $page) => $page
                ->component('group/index')
                ->where('memberships.0.can.dashboard', false)
                ->loadDeferredProps(self::KEDUA, fn (Assert $reload) => $reload
                    ->where('snapshot_'.self::KEDUA.'.status', 'ok')
                    ->where('snapshot_'.self::KEDUA.'.finance', null)
                    ->where('snapshot_'.self::KEDUA.'.invoices', null)
                )
            );
    }

    public function test_anggota_satu_perusahaan_dikembalikan_ke_ringkasannya(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get('/grup')->assertRedirect(route('choose-company'));

        $this->actingAs($user)
            ->get('/choose-company')
            ->assertRedirect(route('dashboard', ['company' => self::TEST_COMPANY]));
    }

    public function test_pengarah_pasca_login_membawa_anggota_dua_perusahaan_ke_semua_perusahaan(): void
    {
        $user = $this->anggotaDuaPerusahaan();

        $this->actingAs($user)->get('/choose-company')->assertRedirect(route('group'));
    }
}
