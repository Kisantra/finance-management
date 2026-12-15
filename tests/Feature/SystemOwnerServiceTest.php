<?php

namespace Tests\Feature;

use App\Models\PlatformAuditEvent;
use App\Models\SystemOwnerState;
use App\Models\User;
use App\Services\SystemOwnerService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class SystemOwnerServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_claim_consumes_the_digest_at_most_once_and_records_the_assignment(): void
    {
        $this->freezeTime();
        $service = app(SystemOwnerService::class);
        $owner = User::factory()->create();
        $other = User::factory()->create();

        $token = $service->issueClaim();
        $digest = hash('sha256', $token);
        $this->assertMatchesRegularExpression('/\A[a-f0-9]{64}\z/', $token);
        $this->assertSame($digest, SystemOwnerState::query()->firstOrFail()->owner_claim_hash);
        $this->assertNull($service->issueClaim(), 'A second deploy must preserve the pending link.');
        $this->assertTrue($service->canClaim($token));
        $this->assertTrue($service->canClaimStaged($digest));

        $service->claim($owner, $token);

        $this->assertTrue($service->isOwner($owner));
        $this->assertFalse($service->isOwner($other));
        $this->assertFalse($service->canClaimStaged($digest));
        $this->assertNull($service->issueClaim(rotate: true));
        $this->assertDatabaseHas('platform_access_state', ['id' => 1, 'owner_user_id' => $owner->id, 'owner_claim_hash' => null, 'owner_claim_expires_at' => null]);
        $this->assertDatabaseCount('platform_access_grants', 0);
        $this->assertSame(['event' => 'claimed', 'from' => null, 'to' => $owner->name, 'at' => now()->toIso8601String()], $service->history()[0]);

        $this->rejectOwner(fn () => $service->claimStaged($other, $digest));
        $this->assertCount(1, $service->history());
    }

    public function test_expiration_rotation_and_inactive_users_are_enforced(): void
    {
        $service = app(SystemOwnerService::class);
        $inactive = User::factory()->create(['status' => 'inactive']);
        $first = $service->issueClaim();
        $this->rejectOwner(fn () => $service->claim($inactive, $first));

        $rotated = $service->issueClaim(rotate: true);
        $this->assertFalse($service->canClaim($first));
        $this->assertTrue($service->canClaim($rotated));

        $this->travel(24)->hours();

        $this->assertFalse($service->canClaim($rotated));
        $this->assertNotSame($rotated, $service->issueClaim());
        $this->assertNull($service->ownerId());
        $this->assertSame([], $service->history());
    }

    public function test_transfer_requires_current_owner_and_active_different_target(): void
    {
        $service = app(SystemOwnerService::class);
        $owner = User::factory()->create();
        $target = User::factory()->create();
        $inactive = User::factory()->create(['status' => 'inactive']);
        $service->claim($owner, $service->issueClaim());

        $this->rejectOwner(fn () => $service->transfer($target, $owner));
        $this->rejectOwner(fn () => $service->transfer($owner, $owner));
        $this->rejectOwner(fn () => $service->transfer($owner, $inactive));
        $this->rejectOwner(fn () => $service->recover($target));
        $service->transfer($owner, $target);
        $this->rejectOwner(fn () => $service->transfer($owner, $target));

        $this->assertFalse($service->isOwner($owner));
        $this->assertTrue($service->isOwner($target));
        $this->assertSame(['transferred', 'claimed'], array_column($service->history(), 'event'));
        $this->assertSame($owner->name, $service->history()[0]['from']);
        $this->assertSame($target->name, $service->history()[0]['to']);
        $this->assertDatabaseCount('platform_access_grants', 0);
    }

    public function test_disabled_or_missing_owner_never_reopens_public_claim_and_can_be_recovered(): void
    {
        $service = app(SystemOwnerService::class);
        $owner = User::factory()->create();
        $replacement = User::factory()->create();
        $next = User::factory()->create();
        $token = $service->issueClaim();
        $service->claim($owner, $token);

        User::query()->whereKey($owner->id)->update(['status' => 'inactive']);
        $this->assertFalse($service->isOwner($owner), 'An old in-memory active account must cease to grant access.');
        $this->assertFalse($service->canClaim($token));
        $this->assertNull($service->issueClaim(rotate: true));

        $this->artisan('central:system-owner', ['action' => 'recover', 'user' => $replacement->email, '--force' => true])->assertSuccessful();
        $this->assertTrue($service->isOwner($replacement));

        $replacement->delete();
        $this->assertNull($service->ownerId());
        $this->assertNull($service->issueClaim(rotate: true));
        $service->recover($next);

        $this->assertTrue($service->isOwner($next));
        $this->assertSame(['recovered', 'recovered', 'claimed'], array_column($service->history(), 'event'));
        $this->assertSame($replacement->name, $service->history()[0]['from']);
        $this->assertNull(PlatformAuditEvent::query()->latest('id')->value('actor_user_id'));
    }

    public function test_noninteractive_link_disclosure_is_refused_without_creating_a_token(): void
    {
        User::factory()->create();
        app()->setLocale('en');

        $this->artisan('central:system-owner', ['action' => 'issue-claim', '--no-interaction' => true])
            ->expectsOutput('Open a private terminal on the server to issue this link.')
            ->assertFailed();

        $this->assertNull(SystemOwnerState::query()->firstOrFail()->owner_claim_hash);
    }

    public function test_active_owner_recovery_requires_exact_previous_account_and_explicit_confirmation(): void
    {
        $service = app(SystemOwnerService::class);
        $owner = User::factory()->create();
        $recipient = User::factory()->create();
        $service->claim($owner, $service->issueClaim());

        $this->rejectOwner(fn () => $service->recover($recipient, 'other@example.test'));
        $this->rejectOwner(fn () => $service->recover($owner, $owner->email));
        app()->setLocale('zh');
        $this->artisan('central:system-owner', [
            'action' => 'recover',
            'user' => $recipient->email,
            '--from' => $owner->email,
            '--force' => true,
            '--no-interaction' => true,
        ])->expectsOutput('请在私有终端执行紧急恢复，并手动确认。')->assertFailed();

        $this->assertTrue($service->isOwner($owner));
        $service->recover($recipient, $owner->email);

        $this->assertTrue($service->isOwner($recipient));
        $this->assertNull($service->issueClaim());
        $this->assertSame('cli_break_glass', PlatformAuditEvent::query()->latest('id')->firstOrFail()->details['source']);
    }

    private function rejectOwner(callable $operation): void
    {
        try {
            $operation();
            $this->fail('The ownership mutation was expected to fail.');
        } catch (ValidationException $exception) {
            $this->assertArrayHasKey('owner', $exception->errors());
        }
    }
}
