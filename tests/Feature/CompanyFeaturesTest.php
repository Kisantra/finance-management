<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Organization;
use App\Models\Permission;
use App\Models\PlatformAccessGrant;
use App\Models\PlatformAuditEvent;
use App\Models\User;
use App\Services\PlatformAccessService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CompanyFeaturesTest extends TestCase
{
    use RefreshDatabase;

    public function test_platform_admin_can_change_an_unrelated_company_and_trace_the_effective_changes(): void
    {
        $company = $this->createCompany('other-company');
        $current = Company::findOrFail(self::TEST_COMPANY);
        $operator = $this->platformAdmin();

        $this->assertFalse($company->hasModule('mining'));
        $this->assertFalse($operator->companies()->exists());
        $this->get('/platform/features')->assertOk()->assertInertia(fn ($page) => $page
            ->component('platform/features/index', false)
            ->has('featureCatalog', 1)
            ->where('featureCatalog.0.key', 'mining')
            ->where('featureCatalog.0.defaultEnabled', false)
            ->has('platformCompanies', 2)
            ->has('featureActivity', 0));
        $this->get('/c/'.$company->id.'/dashboard')->assertForbidden();
        tenancy()->end();

        $path = '/platform/companies/'.$company->id.'/features/mining';
        $this->from('/platform/features')->put($path, ['enabled' => true])->assertRedirect('/platform/features');
        $this->assertTrue($company->refresh()->hasModule('mining'));
        $this->assertFalse($current->refresh()->hasModule('mining'));
        $this->put($path, ['enabled' => true])->assertRedirect();
        $this->put($path, ['enabled' => false])->assertRedirect();
        $this->assertFalse($company->refresh()->hasModule('mining'));

        $events = PlatformAuditEvent::query()->where('subject_type', 'company')->oldest('id')->get();
        $this->assertSame(['company_feature.enabled', 'company_feature.disabled'], $events->pluck('action')->all());
        $this->assertSame($operator->id, $events->first()->actor_user_id);
        $this->assertEquals(['feature' => 'mining', 'source' => 'platform'], $events->first()->details);

        $this->get('/platform/features?company='.$company->id)->assertInertia(fn ($page) => $page
            ->component('platform/features/index', false)
            ->has('featureActivity', 2)
            ->where('featureActivity.0.companySlug', $company->id)
            ->where('featureActivity.0.enabled', false)
            ->where('featureActivity.0.actorName', $operator->name));
        $this->get('/platform/features?company='.self::TEST_COMPANY)->assertInertia(fn ($page) => $page
            ->component('platform/features/index', false)
            ->has('featureActivity', 0));
    }

    public function test_tenant_permissions_never_grant_platform_feature_management(): void
    {
        $company = Company::findOrFail(self::TEST_COMPANY);
        $tenantAdmin = $this->tenantAdmin();
        $tenantAdmin->givePermissionTo(Permission::findOrCreate('platform.admin'));

        $tenantFeaturePath = '/admin/companies/'.$company->id;
        $this->get('/platform/features')->assertForbidden();
        $this->put('/platform/companies/'.$company->id.'/features/mining', ['enabled' => true])->assertForbidden();
        $this->put('/platform/companies/company-does-not-exist/features/mining', ['enabled' => true])->assertForbidden();
        $this->put($tenantFeaturePath.'/features/mining', ['enabled' => true])->assertForbidden();
        $this->post($tenantFeaturePath.'/mining', ['enabled' => true])->assertForbidden();
        $this->assertFalse($company->fresh()->hasModule('mining'));
    }

    public function test_existing_operator_remains_limited_to_their_organization(): void
    {
        $company = Company::findOrFail(self::TEST_COMPANY);
        $unrelated = $this->createCompany('other-company');
        $operator = $this->tenantAdmin();
        DB::table('platform_access_grants')->insert([
            'user_id' => $operator->id,
            'role' => PlatformAccessGrant::MODULE_OPERATOR,
        ]);

        $this->get('/platform/features')->assertForbidden();
        $this->put('/admin/companies/'.$unrelated->id.'/features/mining', ['enabled' => true])->assertForbidden();
        $this->post('/admin/companies/'.$company->id.'/mining', ['enabled' => true])->assertRedirect();
        $this->assertTrue($company->fresh()->hasModule('mining'));

        $event = PlatformAuditEvent::sole();
        $this->assertSame($operator->id, $event->actor_user_id);
        $this->assertSame('legacy_operator', $event->details['source']);
    }

    public function test_platform_rejects_unknown_features_invalid_input_and_inactive_targets(): void
    {
        $this->platformAdmin();
        $active = $this->createCompany('other-company');
        $inactive = $this->createCompany('inactive-company', status: 'inactive');

        $this->putJson('/platform/companies/'.$active->id.'/features/unknown', ['enabled' => true])->assertNotFound();
        $this->putJson('/platform/companies/'.$active->id.'/features/mining', ['enabled' => 'yes'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('enabled');
        $this->putJson('/platform/companies/'.$inactive->id.'/features/mining', ['enabled' => true])->assertForbidden();

        $this->assertFalse(PlatformAuditEvent::query()->where('subject_type', 'company')->exists());
    }

    public function test_registry_defaults_and_dependencies_apply_to_cli_updates(): void
    {
        $company = Company::findOrFail(self::TEST_COMPANY);
        $definition = config('modules.catalog.mining');
        config([
            'modules.catalog.prerequisite' => [...$definition, 'defaultEnabled' => true],
            'modules.catalog.dependent' => [...$definition, 'dependencies' => ['prerequisite']],
        ]);

        $this->assertSame(['prerequisite'], $company->enabledModuleKeys());
        $this->moduleCommand('dependent', 'on')->assertSuccessful();
        $this->moduleCommand('prerequisite', 'off')->assertFailed();
        $this->assertSame(['prerequisite', 'dependent'], $company->refresh()->enabledModuleKeys());

        $this->moduleCommand('dependent', 'off')->assertSuccessful();
        $this->moduleCommand('prerequisite', 'off')->assertSuccessful();
        $this->moduleCommand('dependent', 'on')->assertFailed();
        $this->assertSame([], $company->refresh()->enabledModuleKeys());

        $event = PlatformAuditEvent::query()->latest('id')->firstOrFail();
        $this->assertNull($event->actor_user_id);
        $this->assertEquals(['feature' => 'prerequisite', 'source' => 'cli'], $event->details);
    }

    private function moduleCommand(string $module, string $state)
    {
        return $this->artisan('central:module', ['company' => self::TEST_COMPANY, 'module' => $module, 'state' => $state]);
    }

    private function platformAdmin(): User
    {
        $user = User::factory()->create(['status' => 'active']);
        app(PlatformAccessService::class)->grant($user->id, 'test');
        $this->actingAs($user);
        $user->companies()->detach();

        return $user;
    }

    private function tenantAdmin(): User
    {
        $user = User::factory()->create(['status' => 'active']);
        $user->organization()->associate(Company::findOrFail(self::TEST_COMPANY)->organization)->save();
        $user->givePermissionTo(Permission::findOrCreate('manage companies'));
        $this->actingAs($user);

        return $user;
    }

    private function createCompany(string $slug, string $status = 'active'): Company
    {
        $organization = Organization::firstOrCreate(['slug' => 'other-org'], ['name' => 'Other Org', 'company_quota' => 5]);

        return Company::withoutEvents(fn () => Company::create([
            'id' => $slug,
            'name' => $slug,
            'organization_id' => $organization->id,
            'abbreviation' => 'OTH',
            'status' => $status,
        ]));
    }
}
