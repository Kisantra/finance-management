<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\PlatformAccessGrant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

/**
 * Regresi TEMUAN-DASH-01: user tanpa `view dashboard` dulu selalu dilempar ke
 * Pengeluaran. Kombinasi permission yang sah — tanpa `view dashboard` DAN tanpa
 * `view expense` — membuatnya terkunci total setelah login berhasil: setiap
 * jalur pendaratan berakhir 403 walau ia berhak membuka modul lain.
 */
class DashboardFallbackTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        foreach ([
            'view dashboard', 'view expense', 'view income', 'view invoices',
            'view clients', 'view feedbacks', 'create feedbacks',
        ] as $name) {
            Permission::findOrCreate($name, 'web');
        }
    }

    private function userWithPermissions(array $permissions): User
    {
        $user = User::factory()->create();
        $user->companies()->syncWithoutDetaching([self::TEST_COMPANY]);

        setPermissionsTeamId(self::TEST_COMPANY);

        if ($permissions !== []) {
            $user->givePermissionTo($permissions);
        }

        return $user;
    }

    public static function menuPerusahaan(): iterable
    {
        yield 'transfer' => ['view transfer', 'cash-flow.transfers'];
        yield 'invoice berulang' => ['view recurring-invoices', 'recurring-invoices.index'];
        yield 'kategori' => ['view categories', 'transaction-categories.index'];
        yield 'pertambangan' => ['view mining reports', 'reports.mining.index'];
        yield 'pengguna' => ['manage users', 'admin.users.index'];
        yield 'perusahaan' => ['manage companies', 'admin.companies.index'];
        yield 'peran' => ['view permissions', 'admin.permissions.index'];
        yield 'profil perusahaan' => ['manage company profile', 'settings.company'];
        yield 'penomoran' => ['manage invoice settings', 'settings.invoice-numbering'];
        yield 'template PDF' => ['manage pdf templates', 'settings.pdf-templates.index'];
        yield 'Claude' => ['use claude', 'settings.claude'];
    }

    #[DataProvider('menuPerusahaan')]
    public function test_peran_dengan_satu_izin_menu_diarahkan_ke_menu_itu(string $permission, string $route): void
    {
        $company = Company::findOrFail(self::TEST_COMPANY);
        if ($permission === 'view mining reports') {
            $company->setModule('mining', true);
        }

        $user = User::factory()->create(['organization_id' => $company->organization_id]);
        $role = Role::findOrCreate('operator', 'web');
        $role->givePermissionTo(Permission::findOrCreate($permission, 'web'));
        $user->assignRole($role);

        $this->actingAs($user)->get('/dashboard')->assertRedirectToRoute($route, ['company' => self::TEST_COMPANY]);
    }

    public function test_melewati_fitur_nonaktif_dan_administrasi_tanpa_organisasi(): void
    {
        $permissions = ['view mining reports', 'manage companies', 'view permissions'];
        foreach ($permissions as $permission) {
            Permission::findOrCreate($permission, 'web');
        }

        $this->actingAs($this->userWithPermissions($permissions))->get('/dashboard')
            ->assertRedirectToRoute('admin.permissions.index', ['company' => self::TEST_COMPANY]);
    }

    public function test_admin_platform_tanpa_menu_perusahaan_diarahkan_ke_platform(): void
    {
        $user = User::factory()->create(['status' => 'active']);
        DB::table('platform_access_grants')->insert(['user_id' => $user->id, 'role' => PlatformAccessGrant::ADMIN]);

        $this->actingAs($user)->get('/dashboard')->assertRedirectToRoute('platform.features.index');
    }

    public function test_tanpa_view_dashboard_tapi_punya_view_expense_mendarat_di_pengeluaran(): void
    {
        $user = $this->userWithPermissions(['view expense']);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertRedirectContains('/cash-flow/expenses');
    }

    public function test_hanya_punya_view_fund_requests_mendarat_di_pengajuan_dana(): void
    {
        // Daftar pendaratan pernah memakai nama izin 'view fund-requests' (bertanda hubung),
        // padahal izinnya 'view fund requests', sehingga modul ini tidak pernah terpilih.
        Permission::findOrCreate('view fund requests', 'web');
        $user = $this->userWithPermissions(['view fund requests']);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertRedirectContains('/fund-requests');
    }

    public function test_tanpa_view_expense_tetap_mendarat_di_modul_lain_yang_boleh_dibuka(): void
    {
        $user = $this->userWithPermissions(['view feedbacks', 'create feedbacks']);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertRedirectContains('/feedbacks');
    }

    public function test_prioritas_pendaratan_mengikuti_urutan_daftar(): void
    {
        $user = $this->userWithPermissions(['view feedbacks', 'view invoices']);

        // Invoice berada lebih tinggi dari Feedback pada daftar prioritas.
        $this->actingAs($user)
            ->get('/dashboard')
            ->assertRedirectContains('/invoices');
    }

    public function test_tanpa_akses_modul_apa_pun_barulah_403(): void
    {
        $user = $this->userWithPermissions([]);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertForbidden();
    }

    public function test_agregat_dashboard_dikirim_sebagai_integer(): void
    {
        $user = $this->userWithPermissions(['view dashboard']);

        $response = $this->actingAs($user)->get('/dashboard');
        $response->assertOk();

        $props = $response->viewData('page')['props'];

        foreach (['total_income', 'total_profit', 'total_outstanding', 'total_hpp', 'total_pp', 'total_balance'] as $key) {
            $this->assertIsInt($props['financialOverview'][$key], "financialOverview.{$key} harus integer");
        }

        foreach (['total_balance', 'income_this_month', 'expenses_this_month', 'net_this_month'] as $key) {
            $this->assertIsInt($props['stats'][$key], "stats.{$key} harus integer");
        }

        // Bentuk cashFlowChart berubah saat redesign: dulu daftar titik
        // [{label, income, expenses}], sekarang kolom paralel labels[]/income[]/expenses[]
        // supaya granularitas dan rentangnya bisa diatur. Invariannya tetap sama —
        // setiap agregat harus integer, bukan string hasil SUM().
        $chart = $props['cashFlowChart'];

        $this->assertSameSize($chart['labels'], $chart['income']);
        $this->assertSameSize($chart['labels'], $chart['expenses']);

        foreach ($chart['income'] as $nilai) {
            $this->assertIsInt($nilai, 'cashFlowChart.income harus integer');
        }
        foreach ($chart['expenses'] as $nilai) {
            $this->assertIsInt($nilai, 'cashFlowChart.expenses harus integer');
        }
    }
}
