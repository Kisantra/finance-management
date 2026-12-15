<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\PlatformAccessService;
use App\Services\SystemOwnerService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SystemOwnershipWebTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_stages_only_digest_and_returns_after_sign_in_for_explicit_confirmation(): void
    {
        $account = User::factory()->create(['password' => 'password', 'status' => 'active']);
        $ownership = app(SystemOwnerService::class);
        $token = $ownership->issueClaim();

        $this->get('/platform/claim?claim_token='.$token)
            ->assertInertia(fn (Assert $page) => $page->component('platform/claim')->where('available', false));
        $this->assertTrue($ownership->canClaim($token));
        $this->postJson('/platform/claim/stage', ['claim_token' => 'invalid'])->assertUnprocessable();
        $this->postJson('/platform/claim/stage', ['claim_token' => $token])
            ->assertNoContent()
            ->assertSessionHas('system_owner.claim_digest', hash('sha256', $token))
            ->assertSessionMissing('_old_input.claim_token');

        $this->get('/platform/claim')->assertInertia(fn (Assert $page) => $page
            ->component('platform/claim')->where('available', true)->where('account', null));
        $this->get('/platform/claim/continue')->assertRedirect('/login');
        $this->post('/login', ['email' => $account->email, 'password' => 'password'])
            ->assertRedirect('/platform/claim/continue');
        $this->get('/platform/claim/continue')->assertRedirect('/platform/claim');
        $this->get('/platform/claim')->assertInertia(fn (Assert $page) => $page
            ->where('account.email', $account->email)
            ->where('account.active', true));
        $this->assertNull($ownership->ownerId());

        $this->from('/platform/claim')->post('/platform/claim')->assertSessionHasErrors('confirm');
        $this->assertNull($ownership->ownerId());
        $this->post('/platform/claim', ['confirm' => true])
            ->assertRedirect(route('dashboard', ['company' => self::TEST_COMPANY]))
            ->assertSessionMissing('system_owner.claim_digest');
        $this->assertTrue($ownership->isOwner($account));
        $this->postJson('/platform/claim/stage', ['claim_token' => $token])->assertUnprocessable();
    }

    public function test_existing_inactive_account_can_change_accounts_without_consuming_claim(): void
    {
        $inactive = User::factory()->create(['status' => 'inactive']);
        $target = User::factory()->create(['password' => 'password', 'status' => 'active']);
        $ownership = app(SystemOwnerService::class);
        $token = $ownership->issueClaim();

        $this->be($inactive);
        $this->postJson('/platform/claim/stage', ['claim_token' => $token])->assertNoContent();
        $this->get('/platform/claim')->assertInertia(fn (Assert $page) => $page
            ->where('account.email', $inactive->email)->where('account.active', false));
        $this->from('/platform/claim')->post('/platform/claim', ['confirm' => true])->assertSessionHasErrors('owner');
        $this->assertTrue($ownership->canClaim($token));

        $this->post('/platform/claim/switch-account')->assertRedirect('/login');
        $this->assertGuest();
        $this->post('/login', ['email' => $target->email, 'password' => 'password'])->assertRedirect('/platform/claim');
        $this->get('/platform/claim')->assertInertia(fn (Assert $page) => $page->where('account.email', $target->email));
        $this->post('/platform/claim', ['confirm' => true])->assertSessionDoesntHaveErrors();
        $this->assertTrue($ownership->isOwner($target));
    }

    public function test_access_search_password_and_history_follow_transferred_ownership(): void
    {
        $owner = User::factory()->create(['name' => 'Pemilik Contoh', 'password' => 'password', 'status' => 'active']);
        $target = User::factory()->create(['name' => 'Penerima Contoh', 'status' => 'active']);
        $inactive = User::factory()->create(['name' => 'Penerima Nonaktif', 'status' => 'inactive']);
        $platformAdmin = User::factory()->create(['status' => 'active']);
        app(PlatformAccessService::class)->grant($platformAdmin->id, 'cli');
        $ownership = app(SystemOwnerService::class);
        $ownership->claim($owner, $ownership->issueClaim());

        $this->get('/platform/ownership')->assertRedirect('/login');
        $this->be($platformAdmin);
        $this->get('/platform/ownership')->assertForbidden();
        $this->getJson('/platform/ownership/candidates?search=Penerima')->assertForbidden();
        $this->post('/platform/ownership/transfer', ['user_id' => $target->id, 'password' => 'password'])->assertForbidden();

        $this->be($owner);
        $this->get('/platform/ownership')->assertInertia(fn (Assert $page) => $page
            ->component('platform/ownership/index')
            ->where('owner.email', $owner->email)
            ->where('history.0.event', 'claimed')
            ->missing('candidates'));
        $this->getJson('/platform/ownership/candidates?search=Penerima')->assertExactJson([
            $target->only(['id', 'name', 'email']),
        ]);
        $this->getJson('/platform/ownership/candidates?search=%25%25')->assertExactJson([]);

        $this->from('/platform/ownership')->post('/platform/ownership/transfer', ['user_id' => $target->id, 'password' => 'wrong'])
            ->assertSessionHasErrors('password');
        $this->post('/platform/ownership/transfer', ['user_id' => $inactive->id, 'password' => 'password'])
            ->assertSessionHasErrors('owner');
        $this->assertTrue($ownership->isOwner($owner));

        $this->post('/platform/ownership/transfer', ['user_id' => $target->id, 'password' => 'password'])
            ->assertRedirect('/login');
        $this->assertGuest();
        $this->be($owner);
        $this->get('/platform/ownership')->assertForbidden();
        $this->be($target);
        $this->get('/platform/ownership')->assertInertia(fn (Assert $page) => $page
            ->where('owner.email', $target->email)
            ->where('history.0.event', 'transferred')
            ->where('history.0.from', $owner->name)
            ->where('history.0.to', $target->name)
            ->where('history.1.event', 'claimed'));
    }
}
