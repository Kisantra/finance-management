<?php

namespace Tests\Feature;

use App\Mcp\AksesClaude;
use App\Models\Company;
use App\Models\Organization;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Services\GroupOverviewService;
use App\Services\PlatformAccessService;
use App\Services\SystemOwnerService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Inertia\Testing\AssertableInertia as Assert;
use Stancl\Tenancy\Events\TenantCreated;
use Tests\TestCase;

class SystemOwnerAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_signs_in_without_membership_and_sees_new_active_companies_and_registered_permissions(): void
    {
        $owner = User::factory()->create(['status' => 'active']);
        $this->claim($owner);
        Permission::findOrCreate('view dashboard', 'web');
        Permission::findOrCreate(AksesClaude::IZIN, 'web');

        $this->post('/login', ['email' => $owner->email, 'password' => 'password'])->assertRedirect('/choose-company');
        $this->get('/choose-company')->assertRedirect(route('dashboard', ['company' => self::TEST_COMPANY]));
        $this->get('/dashboard')->assertOk();
        tenancy()->end();

        $active = $this->company('another-company');
        $inactive = $this->company('closed-company', 'inactive');
        $permission = Permission::create(['name' => 'use future example', 'guard_name' => 'web']);
        $this->get('/choose-company')->assertRedirect(route('group'));
        $this->get('/grup')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('group/index')
            ->where('auth.user.is_system_owner', true)
            ->where('auth.isPlatformAdmin', true)
            ->has('auth.roles', 0)
            ->where('auth.permissions', fn ($permissions) => $permissions->contains($permission->name))
            ->has('companies', 2)
            ->where('memberships.0.slug', $active->id)
            ->where('memberships.0.can.dashboard', true)
        );

        $this->get(route('dashboard', ['company' => $active]))->assertOk();
        $this->assertEqualsCanonicalizing([self::TEST_COMPANY, $active->id], app(AksesClaude::class)->perusahaan($owner)->modelKeys());
        $this->get(route('dashboard', ['company' => $inactive]))->assertForbidden();
        tenancy()->end();
        $this->get(route('platform.features.index'))->assertOk();
        $this->assertFalse($owner->companies()->exists());
        $this->assertFalse($owner->platformAccessGrants()->exists());
    }

    public function test_owner_can_manage_users_in_open_companys_organization_and_feature_flags_still_apply(): void
    {
        $owner = User::factory()->create(['status' => 'active']);
        $this->claim($owner);
        $company = $this->company('another-company');
        Role::findOrCreate('staff', 'web');
        Permission::findOrCreate('manage users', 'web');
        Permission::findOrCreate('manage companies', 'web');
        Permission::findOrCreate('view mining reports', 'web');

        $this->actingAs($owner);
        $owner->companies()->detach();

        $this->get(route('admin.companies.index', ['company' => $company]))->assertInertia(fn (Assert $page) => $page
            ->where('organizationName', 'Another-company')
            ->has('organizationCompanies', 1)
            ->where('organizationCompanies.0.is_member', true)
        );
        $this->post('/c/'.$company->id.'/admin/users', [
            'name' => 'Pengguna Contoh',
            'email' => 'owner-tenant-test@example.test',
            'status' => 'active',
            'role' => 'staff',
            'password' => 'SandiContoh123',
            'password_confirmation' => 'SandiContoh123',
        ])->assertSessionDoesntHaveErrors();
        $member = User::query()->where('email', 'owner-tenant-test@example.test')->firstOrFail();
        $this->assertSame($company->organization_id, $member->organization_id);
        $this->assertSame([$company->id], $member->companies()->pluck('companies.id')->all());

        Event::fake([TenantCreated::class]);
        $this->post('/c/'.$company->id.'/admin/companies', [
            'name' => 'Perusahaan Contoh Baru',
            'slug' => 'owner-created-company',
            'abbreviation' => 'OCR',
        ])->assertSessionHas('success');
        $this->assertDatabaseHas('companies', ['id' => 'owner-created-company', 'organization_id' => $company->organization_id]);
        $this->assertFalse($owner->companies()->exists());
        $this->assertDatabaseMissing('model_has_roles', ['company_id' => 'owner-created-company', 'model_id' => $owner->id]);

        $this->get('/c/'.$company->id.'/reports/mining')->assertNotFound();
        tenancy()->end();
        $this->put(route('platform.features.update', ['targetCompany' => $company, 'feature' => 'mining']), ['enabled' => true])
            ->assertSessionDoesntHaveErrors();
        $this->assertTrue($company->refresh()->hasModule('mining'));

        Gate::define('protected-decision', fn () => false);
        setPermissionsTeamId($company->id);
        $this->assertFalse($owner->can('protected-decision'));
    }

    public function test_transfer_moves_dynamic_access_and_preserves_existing_grants_roles_and_memberships(): void
    {
        $company = $this->company('another-company');
        $previous = User::factory()->create(['status' => 'active']);
        $recipient = User::factory()->create(['status' => 'active']);
        app(PlatformAccessService::class)->grant($previous->id, 'test');
        $previous->companies()->attach(self::TEST_COMPANY);
        $role = Role::findOrCreate('staff', 'web');
        $role->givePermissionTo(Permission::findOrCreate('view dashboard', 'web'));
        $previous->assignRole($role);
        $future = Permission::create(['name' => 'use future example', 'guard_name' => 'web']);
        $this->claim($previous);

        setPermissionsTeamId($company->id);
        $this->assertTrue($previous->hasPermissionTo($future));
        $this->assertTrue($previous->canAccessCompany($company));

        app(SystemOwnerService::class)->transfer($previous, $recipient);

        $this->assertFalse($previous->isSystemOwner());
        $this->assertTrue($previous->isPlatformAdmin());
        $this->assertFalse($previous->hasPermissionTo($future));
        $this->assertFalse($previous->canAccessCompany($company));
        $this->assertTrue($recipient->isSystemOwner());
        $this->assertTrue($recipient->hasPermissionTo($future));
        $this->assertTrue($recipient->canAccessCompany($company));
        $this->assertFalse($recipient->companies()->exists());
        $this->assertFalse($recipient->platformAccessGrants()->exists());

        setPermissionsTeamId(self::TEST_COMPANY);
        $this->assertTrue($previous->fresh()->hasRole('staff'));
        $this->assertTrue($previous->fresh()->hasPermissionTo('view dashboard'));
        $this->assertSame([self::TEST_COMPANY], $previous->companies()->pluck('companies.id')->all());
    }

    public function test_platform_and_tenant_admin_cannot_modify_or_delete_owner_account(): void
    {
        $owner = User::factory()->create(['status' => 'active']);
        $owner->companies()->attach(self::TEST_COMPANY);
        app(PlatformAccessService::class)->grant($owner->id, 'test');
        $this->claim($owner);
        $original = $owner->only(['name', 'email', 'password', 'status']);

        $admin = User::factory()->create(['status' => 'active']);
        app(PlatformAccessService::class)->grant($admin->id, 'test');
        $admin->givePermissionTo(Permission::findOrCreate('manage users', 'web'));
        Role::findOrCreate('admin', 'web');
        Role::findOrCreate('finance manager', 'web');
        Role::findOrCreate('staff', 'web');
        $ordinary = User::factory()->create();
        $ordinary->companies()->attach(self::TEST_COMPANY);

        $this->actingAs($admin)->get('/admin/users')->assertInertia(fn (Assert $page) => $page
            ->where('users.data', fn ($users) => $users->firstWhere('id', $owner->id)['is_platform_protected'])
        );
        $this->put('/admin/users/'.$owner->id, [
            'name' => 'Pemilik Diubah',
            'email' => 'someone-else@example.test',
            'password' => 'SandiContoh123',
            'password_confirmation' => 'SandiContoh123',
            'status' => 'inactive',
            'role' => 'staff',
        ])->assertForbidden();
        $this->delete('/admin/users/'.$owner->id)->assertForbidden();
        $this->post('/admin/users/bulk-delete', ['ids' => [$owner->id, $ordinary->id]])->assertSessionHas('success');
        $this->post(route('platform.admins.store'), ['user_id' => $owner->id])->assertSessionHasErrors('user_id');
        $this->delete(route('platform.admins.destroy', $owner))->assertSessionHasErrors('user_id');

        $this->assertModelMissing($ordinary);
        $this->assertSame($original, $owner->refresh()->only(array_keys($original)));
        $this->assertTrue($owner->isSystemOwner());
        $this->assertDatabaseHas('platform_access_grants', ['user_id' => $owner->id, 'role' => 'platform_admin']);

        $this->actingAs($owner)->delete('/settings/profile', ['password' => 'password'])->assertSessionHasErrors('password');
        $this->assertModelExists($owner);
    }

    public function test_active_owner_can_revoke_the_last_explicit_platform_grant_including_their_own(): void
    {
        $owner = User::factory()->create(['status' => 'active']);
        $delegate = User::factory()->create();
        $access = app(PlatformAccessService::class);
        $access->grant($owner->id, 'test');
        $this->claim($owner);
        Company::findOrFail(self::TEST_COMPANY)->update(['status' => 'inactive']);

        $this->actingAs($owner)->get(route('platform.admins.index'))->assertInertia(fn (Assert $page) => $page
            ->has('admins', 1)
            ->where('admins.0.id', $owner->id)
            ->where('admins.0.canRevoke', true)
        );
        $this->delete(route('platform.admins.destroy', $owner))->assertRedirect(route('platform.features.index'));
        $this->assertAuthenticatedAs($owner);
        $this->assertTrue($owner->isPlatformAdmin());
        $this->assertDatabaseCount('platform_access_grants', 0);

        $access->grant($delegate->id, 'test', $owner);
        $this->get(route('platform.admins.index'))->assertInertia(fn (Assert $page) => $page
            ->has('admins', 1)
            ->where('admins.0.id', $delegate->id)
            ->where('admins.0.canRevoke', true)
        );
        $this->delete(route('platform.admins.destroy', $delegate))->assertSessionDoesntHaveErrors();
        $this->assertFalse($delegate->fresh()->isPlatformAdmin());
        $this->assertTrue($owner->isPlatformAdmin());
        $this->assertDatabaseCount('platform_access_grants', 0);
    }

    public function test_group_reads_owner_once_and_keeps_explicit_spatie_roles_scoped_per_company(): void
    {
        $owner = User::factory()->create(['status' => 'active']);
        $this->claim($owner);
        $staff = User::factory()->create();
        $companies = collect(range(1, 8))->map(fn ($number) => $this->company('group-company-'.$number));
        $companies->push($this->company('group-closed', 'inactive'));
        $staff->companies()->attach($companies->pluck('id')->all());

        setPermissionsTeamId(null);
        $role = Role::findOrCreate('staff', 'web');
        $role->givePermissionTo(Permission::findOrCreate('view dashboard', 'web'));
        Permission::findOrCreate('pay reimbursements', 'web');
        setPermissionsTeamId($companies->first()->id);
        $staff->assignRole($role);
        setPermissionsTeamId(self::TEST_COMPANY);

        $connection = $owner->getConnection();
        $connection->enableQueryLog();
        $group = app(GroupOverviewService::class);
        try {
            $ownerCards = $group->memberships($owner, $companies);
            $staffCards = $group->memberships($staff, $companies);
            $queries = collect($connection->getQueryLog());
        } finally {
            $connection->disableQueryLog();
            $connection->flushQueryLog();
        }

        $this->assertCount(2, $queries->filter(fn ($query) => str_contains($query['query'], 'platform_access_state')));
        $this->assertCount(8, $ownerCards);
        $this->assertCount(8, $staffCards);
        $this->assertTrue($ownerCards->every(fn ($card) => $card['can']['dashboard'] && $card['can']['act']));
        $this->assertSame([true, false, false, false, false, false, false, false], $staffCards->pluck('can.dashboard')->all());
        $this->assertTrue($staffCards->every(fn ($card) => ! $card['can']['act']));
        $this->assertSame(self::TEST_COMPANY, getPermissionsTeamId());
    }

    private function claim(User $user): void
    {
        $service = app(SystemOwnerService::class);
        $token = $service->issueClaim();
        $this->assertNotNull($token);
        $service->claim($user, $token);
    }

    private function company(string $slug, string $status = 'active'): Company
    {
        $organization = Organization::create(['slug' => $slug, 'name' => ucfirst($slug), 'company_quota' => 10]);

        return Company::withoutEvents(fn () => Company::create([
            'id' => $slug,
            'organization_id' => $organization->id,
            'name' => ucfirst($slug),
            'abbreviation' => 'CMP',
            'status' => $status,
        ]));
    }
}
