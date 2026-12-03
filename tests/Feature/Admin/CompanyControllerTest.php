<?php

namespace Tests\Feature\Admin;

use App\Models\Company;
use App\Models\Organization;
use App\Models\User;
use App\Services\InvoiceNumberService;
use App\Services\TenantMigrator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\File;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Stancl\Tenancy\Events\TenantCreated;
use Stancl\Tenancy\Events\TenantDeleted;
use Tests\TestCase;

class CompanyControllerTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected Organization $organization;

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        setPermissionsTeamId(null);
        Permission::firstOrCreate(['name' => 'manage companies']);
        Role::firstOrCreate(['name' => 'admin'])->givePermissionTo('manage companies');
        setPermissionsTeamId(self::TEST_COMPANY);

        $this->organization = Organization::where('slug', 'test-org')->firstOrFail();

        $this->admin = User::factory()->create();
        $this->admin->organization()->associate($this->organization->id)->save();
        $this->admin->assignRole('admin');
    }

    public function test_index_lists_organization_companies_with_members_and_preview(): void
    {
        $this->actingAs($this->admin)
            ->get('/admin/companies')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('admin/companies/index')
                ->has('organizationCompanies', 1)
                ->where('organizationCompanies.0.slug', self::TEST_COMPANY)
                ->where('organizationCompanies.0.is_member', true)
                ->where('organizationCompanies.0.members', fn ($members) => collect($members)
                    ->contains(fn ($member) => $member['id'] === $this->admin->id && $member['role'] === 'admin'))
                ->where('quota.total', 100)
                ->where('preview.invoiceFormat', InvoiceNumberService::DEFAULT_FORMAT)
                ->where('preview.invoicePadding', InvoiceNumberService::DEFAULT_PADDING)
                ->where('preview.databasePrefix', (string) config('tenancy.database.prefix'))
            );
    }

    public function test_index_reads_each_members_role_per_company(): void
    {
        Event::fake([TenantCreated::class]);
        Company::create(['id' => 'pt-kedua', 'organization_id' => $this->organization->id, 'name' => 'PT Kedua', 'abbreviation' => 'KDA']);

        setPermissionsTeamId(null);
        Role::firstOrCreate(['name' => 'staff']);

        $staf = User::factory()->create();
        $staf->companies()->attach([self::TEST_COMPANY, 'pt-kedua']);
        setPermissionsTeamId('pt-kedua');
        $staf->assignRole('staff');
        setPermissionsTeamId(self::TEST_COMPANY);

        $this->actingAs($this->admin)
            ->get('/admin/companies')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('organizationCompanies', 2)
                ->where('organizationCompanies', function ($companies) use ($staf): bool {
                    $perSlug = collect($companies)->keyBy('slug');
                    $peran = fn (string $slug) => collect($perSlug[$slug]['members'])->pluck('role', 'id');

                    return $perSlug['pt-kedua']['is_member'] === false
                        && $peran('pt-kedua')->all() === [$staf->id => 'staff']
                        && $peran(self::TEST_COMPANY)->get($staf->id) === null
                        && $peran(self::TEST_COMPANY)->get($this->admin->id) === 'admin';
                })
            );
    }

    public function test_store_provisions_company_and_grants_creator_admin_access(): void
    {
        Event::fake([TenantCreated::class]);

        $this->actingAs($this->admin)
            ->post('/admin/companies', [
                'name' => 'PT Kinara Sejahtera',
                'slug' => 'pt-kinara',
                'abbreviation' => 'knr',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('companies', [
            'id' => 'pt-kinara',
            'name' => 'PT Kinara Sejahtera',
            'abbreviation' => 'KNR',
            'organization_id' => $this->organization->id,
        ]);

        Event::assertDispatched(TenantCreated::class);

        $this->assertTrue($this->admin->companies()->whereKey('pt-kinara')->exists());

        setPermissionsTeamId('pt-kinara');
        $this->assertTrue($this->admin->fresh()->hasRole('admin'));
    }

    public function test_store_rejects_invalid_slug(): void
    {
        Event::fake([TenantCreated::class]);

        $this->actingAs($this->admin)
            ->post('/admin/companies', [
                'name' => 'PT Salah',
                'slug' => 'PT Salah!',
                'abbreviation' => 'PS',
            ])
            ->assertSessionHasErrors('slug');

        Event::assertNotDispatched(TenantCreated::class);
    }

    public function test_store_rejects_duplicate_slug(): void
    {
        Event::fake([TenantCreated::class]);

        $this->actingAs($this->admin)
            ->post('/admin/companies', [
                'name' => 'Duplikat',
                'slug' => self::TEST_COMPANY,
                'abbreviation' => 'DUP',
            ])
            ->assertSessionHasErrors('slug');
    }

    public function test_store_enforces_organization_quota(): void
    {
        Event::fake([TenantCreated::class]);
        $this->organization->update(['company_quota' => 1]);

        $this->actingAs($this->admin)
            ->post('/admin/companies', [
                'name' => 'PT Lebih',
                'slug' => 'pt-lebih',
                'abbreviation' => 'PL',
            ])
            ->assertSessionHasErrors('slug');

        $this->assertDatabaseMissing('companies', ['id' => 'pt-lebih']);
    }

    public function test_store_requires_manage_companies_permission(): void
    {
        $noPerm = User::factory()->create();
        $noPerm->organization()->associate($this->organization->id)->save();

        $this->actingAs($noPerm)
            ->post('/admin/companies', [
                'name' => 'PT Ilegal',
                'slug' => 'pt-ilegal',
                'abbreviation' => 'IL',
            ])
            ->assertForbidden();
    }

    public function test_retry_reprovisions_failed_company(): void
    {
        Event::fake([TenantCreated::class]);

        Company::withoutEvents(fn () => Company::create([
            'id' => 'pt-gagal',
            'organization_id' => $this->organization->id,
            'name' => 'PT Gagal',
            'abbreviation' => 'PG',
            'status' => 'failed',
        ]));

        $this->actingAs($this->admin)
            ->post('/admin/companies/pt-gagal/retry')
            ->assertRedirect()
            ->assertSessionHas('success');

        Event::assertDispatched(TenantCreated::class);
        $this->assertDatabaseHas('companies', ['id' => 'pt-gagal', 'name' => 'PT Gagal']);
        $this->assertTrue($this->admin->companies()->whereKey('pt-gagal')->exists());
    }

    public function test_retry_rejected_for_active_company(): void
    {
        $this->actingAs($this->admin)
            ->post('/admin/companies/'.self::TEST_COMPANY.'/retry')
            ->assertForbidden();
    }

    protected function tearDown(): void
    {
        foreach (glob(storage_path('app/backups/hapus-pt-*')) ?: [] as $folder) {
            File::deleteDirectory($folder);
        }

        parent::tearDown();
    }

    private function perusahaan(string $slug, string $status, ?Organization $organisasi = null): Company
    {
        return Company::withoutEvents(fn () => Company::create([
            'id' => $slug,
            'organization_id' => ($organisasi ?? $this->organization)->id,
            'name' => 'PT '.ucfirst($slug),
            'abbreviation' => 'PT',
            'status' => $status,
        ]));
    }

    private function organisasiLain(): Organization
    {
        return Organization::firstOrCreate(['slug' => 'org-lain'], ['name' => 'Org Lain', 'company_quota' => 5]);
    }

    public function test_deactivate_marks_active_company_inactive_and_keeps_members(): void
    {
        $this->perusahaan('pt-tidur', 'active');
        $this->admin->companies()->attach('pt-tidur');

        $this->actingAs($this->admin)
            ->post('/admin/companies/pt-tidur/deactivate')
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('companies', ['id' => 'pt-tidur', 'status' => 'inactive']);
        $this->assertTrue($this->admin->companies()->whereKey('pt-tidur')->exists());
    }

    public function test_inactive_company_is_hidden_from_switcher_and_cannot_be_opened(): void
    {
        $this->perusahaan('pt-tidur', 'inactive');
        $this->admin->companies()->attach('pt-tidur');

        $this->actingAs($this->admin)
            ->get('/c/pt-tidur/dashboard')
            ->assertForbidden();

        $this->actingAs($this->admin)
            ->get('/admin/companies')
            ->assertInertia(fn ($page) => $page
                ->where('companies', fn ($daftar) => collect($daftar)->pluck('slug')->all() === [self::TEST_COMPANY])
                ->where('organizationCompanies', fn ($daftar) => collect($daftar)->firstWhere('slug', 'pt-tidur')['status'] === 'inactive')
            );
    }

    public function test_deactivate_rejects_company_that_is_not_active(): void
    {
        $this->perusahaan('pt-gagal', 'failed');

        $this->actingAs($this->admin)
            ->post('/admin/companies/pt-gagal/deactivate')
            ->assertSessionHasErrors('company');

        $this->assertDatabaseHas('companies', ['id' => 'pt-gagal', 'status' => 'failed']);
    }

    public function test_deactivate_rejects_company_currently_open(): void
    {
        $this->actingAs($this->admin)
            ->post('/c/'.self::TEST_COMPANY.'/admin/companies/'.self::TEST_COMPANY.'/deactivate')
            ->assertForbidden();

        $this->assertDatabaseHas('companies', ['id' => self::TEST_COMPANY, 'status' => 'active']);
    }

    public function test_deactivate_and_activate_reject_company_of_another_organization(): void
    {
        $this->perusahaan('pt-asing', 'active', $this->organisasiLain());
        $this->perusahaan('pt-asing-mati', 'inactive', $this->organisasiLain());

        $this->actingAs($this->admin)->post('/admin/companies/pt-asing/deactivate')->assertForbidden();
        $this->actingAs($this->admin)->post('/admin/companies/pt-asing-mati/activate')->assertForbidden();

        $this->assertDatabaseHas('companies', ['id' => 'pt-asing', 'status' => 'active']);
        $this->assertDatabaseHas('companies', ['id' => 'pt-asing-mati', 'status' => 'inactive']);
    }

    public function test_lifecycle_actions_require_manage_companies_permission(): void
    {
        $this->perusahaan('pt-tidur', 'inactive');
        $tanpaIzin = User::factory()->create();
        $tanpaIzin->organization()->associate($this->organization->id)->save();

        $this->actingAs($tanpaIzin)->post('/admin/companies/pt-tidur/activate')->assertForbidden();
        $this->actingAs($tanpaIzin)->post('/admin/companies/pt-tidur/deactivate')->assertForbidden();
        $this->actingAs($tanpaIzin)->get('/admin/companies/pt-tidur/summary')->assertForbidden();
        $this->actingAs($tanpaIzin)->delete('/admin/companies/pt-tidur', ['confirm_name' => 'PT Pt-tidur'])->assertForbidden();
    }

    public function test_activate_migrates_database_first_then_marks_active(): void
    {
        $this->perusahaan('pt-tidur', 'inactive');
        $this->mock(TenantMigrator::class)->shouldReceive('migrate')->once()->andReturnNull();

        $this->actingAs($this->admin)
            ->post('/admin/companies/pt-tidur/activate')
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('companies', ['id' => 'pt-tidur', 'status' => 'active']);
    }

    public function test_activate_failed_migration_keeps_company_inactive(): void
    {
        $this->perusahaan('pt-tidur', 'inactive');
        $this->mock(TenantMigrator::class)->shouldReceive('migrate')->once()->andReturn('exit code 1');

        $this->actingAs($this->admin)
            ->post('/admin/companies/pt-tidur/activate')
            ->assertSessionHasErrors('company');

        $this->assertDatabaseHas('companies', ['id' => 'pt-tidur', 'status' => 'inactive']);
    }

    public function test_activate_only_applies_to_inactive_company(): void
    {
        $this->perusahaan('pt-gagal', 'failed');
        $this->mock(TenantMigrator::class)->shouldNotReceive('migrate');

        $this->actingAs($this->admin)
            ->post('/admin/companies/pt-gagal/activate')
            ->assertSessionHasErrors('company');

        $this->assertDatabaseHas('companies', ['id' => 'pt-gagal', 'status' => 'failed']);
    }

    public function test_summary_reports_members_and_counts(): void
    {
        $this->perusahaan('pt-tidur', 'inactive');
        $this->admin->companies()->attach('pt-tidur');

        $this->actingAs($this->admin)
            ->getJson('/admin/companies/pt-tidur/summary')
            ->assertOk()
            ->assertJsonPath('members', 1)
            ->assertJsonStructure(['database', 'members', 'invoices', 'transactions', 'clients']);
    }

    public function test_summary_rejects_company_of_another_organization(): void
    {
        $this->perusahaan('pt-asing', 'inactive', $this->organisasiLain());

        $this->actingAs($this->admin)->getJson('/admin/companies/pt-asing/summary')->assertForbidden();
    }

    public function test_destroy_requires_exact_company_name(): void
    {
        $this->perusahaan('pt-tidur', 'inactive');

        foreach (['', 'pt pt-tidur', 'PT Pt-tidu'] as $salah) {
            $this->actingAs($this->admin)
                ->delete('/admin/companies/pt-tidur', ['confirm_name' => $salah])
                ->assertSessionHasErrors('confirm_name');
        }

        $this->assertDatabaseHas('companies', ['id' => 'pt-tidur']);
        $this->assertSame([], glob(storage_path('app/backups/hapus-pt-tidur-*')) ?: []);
    }

    public function test_destroy_rejects_active_and_provisioning_company(): void
    {
        $this->perusahaan('pt-aktif', 'active');
        $this->perusahaan('pt-proses', 'provisioning');

        foreach (['pt-aktif', 'pt-proses'] as $slug) {
            $this->actingAs($this->admin)
                ->delete("/admin/companies/{$slug}", ['confirm_name' => 'PT '.ucfirst($slug)])
                ->assertSessionHasErrors('company');

            $this->assertDatabaseHas('companies', ['id' => $slug]);
        }
    }

    public function test_destroy_rejects_company_of_another_organization_even_with_right_name(): void
    {
        $this->perusahaan('pt-asing', 'inactive', $this->organisasiLain());

        $this->actingAs($this->admin)
            ->delete('/admin/companies/pt-asing', ['confirm_name' => 'PT Pt-asing'])
            ->assertForbidden();

        $this->assertDatabaseHas('companies', ['id' => 'pt-asing']);
    }

    public function test_destroy_rejects_company_currently_open(): void
    {
        Company::where('id', self::TEST_COMPANY)->update(['status' => 'inactive']);

        $this->actingAs($this->admin)
            ->delete('/c/'.self::TEST_COMPANY.'/admin/companies/'.self::TEST_COMPANY, ['confirm_name' => 'Test Company'])
            ->assertForbidden();

        $this->assertDatabaseHas('companies', ['id' => self::TEST_COMPANY]);
    }

    public function test_destroy_failed_company_without_database_removes_central_rows_and_keeps_json_backup(): void
    {
        Event::fake([TenantDeleted::class]);
        $this->perusahaan('pt-gagal', 'failed');

        $staf = User::factory()->create();
        $staf->companies()->attach('pt-gagal');
        setPermissionsTeamId('pt-gagal');
        $staf->assignRole('admin');
        setPermissionsTeamId(self::TEST_COMPANY);
        DB::table('app_notifications')->insert([
            'user_id' => $staf->id, 'company_id' => 'pt-gagal', 'type' => 'x', 'title' => 'Halo', 'message' => 'Halo',
            'created_at' => now(), 'updated_at' => now(),
        ]);

        $this->actingAs($this->admin)
            ->delete('/admin/companies/pt-gagal', ['confirm_name' => 'PT Pt-gagal'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('companies', ['id' => 'pt-gagal']);
        $this->assertDatabaseMissing('company_user', ['company_id' => 'pt-gagal']);
        $this->assertDatabaseMissing('model_has_roles', ['company_id' => 'pt-gagal']);
        $this->assertDatabaseMissing('app_notifications', ['company_id' => 'pt-gagal']);
        $this->assertSame([self::TEST_COMPANY], $this->admin->companies()->pluck('companies.id')->all());
        $this->assertDatabaseHas('companies', ['id' => self::TEST_COMPANY]);

        $folder = glob(storage_path('app/backups/hapus-pt-gagal-*'))[0] ?? null;
        $this->assertNotNull($folder, 'Folder cadangan tidak dibuat.');
        $json = json_decode((string) file_get_contents($folder.'/pusat-pt-gagal.json'), true);
        $this->assertSame('pt-gagal', $json['perusahaan']['id']);
        $this->assertCount(1, $json['company_user']);
        $this->assertCount(1, $json['model_has_roles']);
        $this->assertCount(1, $json['app_notifications']);
    }

    public function test_destroy_leaves_other_companies_central_rows_untouched(): void
    {
        Event::fake([TenantDeleted::class]);
        $this->perusahaan('pt-gagal', 'failed');
        $this->admin->companies()->attach('pt-gagal');
        $barisSebelum = DB::table('model_has_roles')->where('company_id', self::TEST_COMPANY)->count();

        $this->actingAs($this->admin)
            ->delete('/admin/companies/pt-gagal', ['confirm_name' => 'PT Pt-gagal'])
            ->assertSessionHas('success');

        $this->assertSame($barisSebelum, DB::table('model_has_roles')->where('company_id', self::TEST_COMPANY)->count());
        $this->assertTrue($this->admin->companies()->whereKey(self::TEST_COMPANY)->exists());
    }

    public function test_destroy_json_backup_includes_custom_role_permissions(): void
    {
        Event::fake([TenantDeleted::class]);
        $this->perusahaan('pt-gagal', 'failed');

        $peran = DB::table('roles')->insertGetId(['name' => 'kasir-khusus', 'guard_name' => 'web', 'company_id' => 'pt-gagal', 'created_at' => now(), 'updated_at' => now()]);
        $izin = Permission::firstOrCreate(['name' => 'manage companies']);
        DB::table('role_has_permissions')->insert(['permission_id' => $izin->id, 'role_id' => $peran]);

        $this->actingAs($this->admin)
            ->delete('/admin/companies/pt-gagal', ['confirm_name' => 'PT Pt-gagal'])
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('role_has_permissions', ['role_id' => $peran]);

        $folder = glob(storage_path('app/backups/hapus-pt-gagal-*'))[0];
        $json = json_decode((string) file_get_contents($folder.'/pusat-pt-gagal.json'), true);
        $this->assertCount(1, $json['role_has_permissions']);
        $this->assertSame($peran, $json['role_has_permissions'][0]['role_id']);
    }
}
