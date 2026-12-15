<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Role;
use App\Models\User;
use App\Services\PlatformAccessService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\TestWith;
use Spatie\Permission\Models\Permission;
use Tests\TestCase;

class PlatformAdminTest extends TestCase
{
    use RefreshDatabase;

    public function test_tenant_permissions_and_same_named_role_do_not_open_platform_routes(): void
    {
        $tenantAdmin = $this->tenantAdmin();
        $role = Role::create(['name' => 'platform_admin', 'guard_name' => 'web']);
        $role->givePermissionTo(Permission::create(['name' => 'platform.admin', 'guard_name' => 'web']));
        $tenantAdmin->assignRole($role);

        $this->assertTrue($tenantAdmin->can('platform.admin'));
        $this->actingAs($tenantAdmin)
            ->get(route('platform.admins.index'))->assertForbidden();
        $this->post(route('platform.admins.store'), ['user_id' => $tenantAdmin->id])->assertForbidden();
        $this->delete(route('platform.admins.destroy', 99999))->assertForbidden();
        $this->assertFalse($tenantAdmin->fresh()->isPlatformAdmin());
    }

    public function test_only_existing_platform_admin_can_grant_and_revoke_other_active_accounts(): void
    {
        $admin = $this->platformAdmin();
        $candidate = User::factory()->create(['status' => 'active']);
        $inactive = User::factory()->create(['status' => 'inactive']);

        $this->actingAs($admin)
            ->from('/platform/admins')
            ->post(route('platform.admins.store'), ['user_id' => $inactive->id])
            ->assertSessionHasErrors('user_id');

        $this->post(route('platform.admins.store'), ['user_id' => $candidate->id])
            ->assertSessionDoesntHaveErrors();

        $this->assertTrue($candidate->fresh()->isPlatformAdmin());
        $this->assertDatabaseHas('platform_audit_events', [
            'actor_user_id' => $admin->id,
            'action' => 'platform_admin.granted',
            'subject_type' => 'user',
            'subject_id' => (string) $candidate->id,
        ]);

        $this->delete(route('platform.admins.destroy', $candidate))->assertSessionDoesntHaveErrors();
        $this->assertFalse($candidate->fresh()->isPlatformAdmin());
        $this->assertDatabaseHas('platform_audit_events', [
            'actor_user_id' => $admin->id,
            'action' => 'platform_admin.revoked',
            'subject_id' => (string) $candidate->id,
        ]);
    }

    public function test_last_active_grant_cannot_be_revoked_even_if_an_inactive_grant_exists(): void
    {
        $admin = $this->platformAdmin();
        $inactive = $this->platformAdmin();
        $inactive->update(['status' => 'inactive']);

        $this->actingAs($admin)
            ->from('/platform/admins')
            ->delete(route('platform.admins.destroy', $admin))
            ->assertSessionHasErrors('user_id');

        $this->assertTrue($admin->fresh()->isPlatformAdmin());
        $this->actingAs($inactive->fresh())->get(route('platform.admins.index'))->assertForbidden();
    }

    public function test_tenant_cannot_change_or_delete_a_platform_account(): void
    {
        $tenantAdmin = $this->tenantAdmin();
        $platformAdmin = $this->platformAdmin();
        $ordinary = User::factory()->create();
        $platformAdmin->companies()->attach(self::TEST_COMPANY);
        $ordinary->companies()->attach(self::TEST_COMPANY);
        $originalHash = $platformAdmin->password;

        $this->actingAs($tenantAdmin)->put('/admin/users/'.$platformAdmin->id, [
            'name' => 'Bukan akun asal',
            'email' => 'pengganti@example.test',
            'status' => 'inactive',
            'password' => 'ContohSandi2026',
            'password_confirmation' => 'ContohSandi2026',
            'role' => 'admin',
        ])->assertForbidden();
        $this->delete('/admin/users/'.$platformAdmin->id)->assertForbidden();
        $this->post('/admin/users/bulk-delete', ['ids' => [$platformAdmin->id, $ordinary->id]])
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('users', ['id' => $ordinary->id]);
        $this->assertSame($originalHash, $platformAdmin->fresh()->password);
        $this->assertTrue($platformAdmin->fresh()->isPlatformAdmin());
    }

    public function test_platform_admin_must_revoke_access_before_deleting_own_account(): void
    {
        $admin = $this->platformAdmin();

        $this->actingAs($admin)->delete('/settings/profile', ['password' => 'password'])
            ->assertSessionHasErrors('password');
        $this->assertTrue($admin->fresh()->isPlatformAdmin());
        $this->assertAuthenticatedAs($admin);
    }

    public function test_cli_grant_uses_explicit_account_and_legacy_operator_is_separate(): void
    {
        $legacy = $this->tenantAdmin();
        $ordinary = User::factory()->create(['status' => 'active']);
        $otherOrgUser = User::factory()->create(['status' => 'active']);

        config(['modules.legacy_operators' => [$legacy->id, $otherOrgUser->id, 99999]]);
        $migration = require database_path('migrations/2026_12_15_010001_import_legacy_module_operators.php');
        $migration->up();
        $migration->up();
        config(['modules.legacy_operators' => []]);

        $this->assertTrue($legacy->isModuleOperator());
        $this->assertFalse($legacy->isPlatformAdmin());
        $this->assertFalse($otherOrgUser->isModuleOperator());
        $this->assertDatabaseCount('platform_access_grants', 1);
        $this->assertDatabaseHas('platform_audit_events', [
            'action' => 'module_operator.granted',
            'subject_id' => (string) $legacy->id,
        ]);
        $this->actingAs($legacy)->get(route('platform.admins.index'))->assertForbidden();

        $this->artisan('central:platform-admin', ['action' => 'grant', 'user' => $ordinary->email])
            ->expectsConfirmation('Lanjutkan grant untuk akun ini?', 'no')
            ->assertFailed();
        $this->assertFalse($ordinary->isPlatformAdmin());

        $this->artisan('central:platform-admin', ['action' => 'grant', 'user' => $ordinary->email])
            ->expectsConfirmation('Lanjutkan grant untuk akun ini?', 'yes')
            ->assertSuccessful();
        $this->assertTrue($ordinary->fresh()->isPlatformAdmin());
    }

    public function test_platform_admin_without_tenant_membership_lands_in_central_panel(): void
    {
        $admin = $this->platformAdmin();

        $this->get(route('platform.admins.index'))->assertRedirect(route('login'));
        $this->actingAs($admin);
        $admin->companies()->detach();
        $this->get('/choose-company')->assertRedirect(route('platform.features.index'));

        $this->assertFalse($admin->companies()->exists());
    }

    #[TestWith([false], 'tanpa keanggotaan')]
    #[TestWith([true], 'anggota perusahaan lain')]
    public function test_platform_admin_can_return_to_platform_from_tenant_403(bool $hasOtherMembership): void
    {
        config(['app.debug' => false]);
        $admin = $this->platformAdmin();
        $this->actingAs($admin);
        $admin->companies()->detach();

        if ($hasOtherMembership) {
            $otherCompany = Company::withoutEvents(fn () => Company::create([
                'id' => 'other-company',
                'organization_id' => Company::findOrFail(self::TEST_COMPANY)->organization_id,
                'name' => 'Perusahaan lain',
                'abbreviation' => 'OTH',
                'status' => 'active',
            ]));
            $admin->companies()->attach($otherCompany->getTenantKey());
        }

        $this->get(route('dashboard', ['company' => self::TEST_COMPANY]))
            ->assertForbidden()
            ->assertInertia(fn (Assert $page) => $page
                ->component('error')
                ->where('status', 403)
                ->where('home_url', route('platform.features.index'))
                ->where('home_label', 'Ke Fitur perusahaan')
                ->where('can_report', false)
            );

        $this->get(route('platform.features.index'))->assertOk();
    }

    private function tenantAdmin(): User
    {
        $user = User::factory()->create([
            'organization_id' => Company::findOrFail(self::TEST_COMPANY)->organization_id,
            'status' => 'active',
        ]);
        $role = Role::findOrCreate('admin', 'web');
        $role->givePermissionTo(Permission::findOrCreate('manage users', 'web'));
        $user->assignRole($role);

        return $user;
    }

    private function platformAdmin(): User
    {
        $user = User::factory()->create(['status' => 'active']);
        app(PlatformAccessService::class)->grant($user->id, 'test');

        return $user;
    }
}
