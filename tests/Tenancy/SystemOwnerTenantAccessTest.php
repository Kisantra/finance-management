<?php

namespace Tests\Tenancy;

use App\Models\Client;
use App\Models\Company;
use App\Models\Organization;
use App\Models\Permission;
use App\Models\User;
use App\Services\SystemOwnerService;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TenancyTestCase;

class SystemOwnerTenantAccessTest extends TenancyTestCase
{
    public function test_owner_reads_each_companys_own_database_across_organizations_and_ordinary_member_cannot_switch(): void
    {
        $organization = Organization::create(['slug' => 'another-owner-test-org', 'name' => 'Organisasi Lain', 'company_quota' => 10]);
        Company::findOrFail($this->slug(1))->update(['organization_id' => $organization->id]);
        $owner = User::factory()->create(['status' => 'active']);
        $ownership = app(SystemOwnerService::class);
        $token = $ownership->issueClaim();
        $this->assertNotNull($token);
        $ownership->claim($owner, $token);

        $permission = Permission::findOrCreate('view clients', 'web');
        $ordinary = $this->member($this->slug());
        setPermissionsTeamId($this->slug());
        $ordinary->givePermissionTo($permission);

        $this->useTenant();
        Client::factory()->create(['name' => 'Klien dari Database A']);
        $this->useTenant(1);
        Client::factory()->create(['name' => 'Klien dari Database B']);
        $this->endTenancy();

        $this->actingAs($owner);
        $owner->companies()->detach();
        $this->get('/c/'.$this->slug().'/clients')->assertInertia(fn (Assert $page) => $page
            ->has('clients.data', 1)
            ->where('clients.data.0.name', 'Klien dari Database A')
        );
        $this->get('/c/'.$this->slug(1).'/clients')->assertInertia(fn (Assert $page) => $page
            ->has('clients.data', 1)
            ->where('clients.data.0.name', 'Klien dari Database B')
        );
        $this->assertFalse($owner->companies()->exists());

        $this->endTenancy();
        $this->actingAs($ordinary)->get('/c/'.$this->slug(1).'/clients')->assertForbidden();
        $this->get('/c/'.$this->slug().'/clients')->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.is_system_owner', false)
            ->has('clients.data', 1)
            ->where('clients.data.0.name', 'Klien dari Database A')
        );
    }
}
