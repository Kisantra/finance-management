<?php

namespace App\Services;

use App\Models\PlatformAuditEvent;
use App\Models\SystemOwnerState;
use App\Models\User;
use Illuminate\Validation\ValidationException;
use SensitiveParameter;

class SystemOwnerService
{
    public function __construct(private PlatformAccessService $access) {}

    public function ownerId(): ?int
    {
        return SystemOwnerState::query()->whereKey(SystemOwnerState::ID)->value('owner_user_id');
    }

    public function isOwner(User $user): bool
    {
        return $user->exists
            && SystemOwnerState::query()->whereKey(SystemOwnerState::ID)
                ->where('owner_user_id', $user->id)
                ->whereHas('owner', fn ($query) => $query->where('status', 'active'))
                ->exists();
    }

    public function issueClaim(bool $rotate = false): ?string
    {
        return $this->access->withAccessLock(function () use ($rotate) {
            $state = $this->state(lock: true);
            if ($state->owner_assigned_at !== null || ($this->hasPendingClaim($state) && ! $rotate)) {
                return null;
            }

            $token = bin2hex(random_bytes(32));
            $state->owner_claim_hash = hash('sha256', $token);
            $state->owner_claim_expires_at = now()->addHours(24);
            $state->save();

            return $token;
        });
    }

    public function canClaim(#[SensitiveParameter] string $token): bool
    {
        return $this->canClaimStaged(hash('sha256', $token));
    }

    public function canClaimStaged(#[SensitiveParameter] string $digest): bool
    {
        return $this->matches($this->state(), $digest);
    }

    public function claim(User $user, #[SensitiveParameter] string $token): void
    {
        $this->claimStaged($user, hash('sha256', $token));
    }

    /** The digest comes only from the server-side session after staging a valid token. */
    public function claimStaged(User $user, #[SensitiveParameter] string $digest): void
    {
        $this->access->withAccessLock(function () use ($user, $digest) {
            $state = $this->state(lock: true);
            if (! $this->matches($state, $digest)) {
                $this->reject(__('Tautan klaim tidak berlaku. Minta tautan baru kepada operator server.'));
            }

            $target = $this->activeUser($user->id);
            $this->assign($state, $target, 'claimed', 'claim_link', $target->id);
        });
    }

    public function transfer(User $actor, User $target): void
    {
        $this->access->withAccessLock(function () use ($actor, $target) {
            $state = $this->state(lock: true);
            $current = User::query()->lockForUpdate()->find($actor->id);
            if ($state->owner_user_id !== $actor->id || ! $current?->isActive()) {
                $this->reject(__('Pengalihan hanya dapat dilakukan oleh Pemilik Sistem yang aktif.'));
            }

            if ($actor->id === $target->id) {
                $this->reject(__('Pilih akun lain untuk menerima kepemilikan.'));
            }

            $recipient = $this->activeUser($target->id);
            $this->assign($state, $recipient, 'transferred', 'web', $current->id, $current->name);
        });
    }

    public function bootstrap(User $user, string $source): void
    {
        $this->access->withAccessLock(function () use ($user, $source) {
            $state = $this->state(lock: true);
            if ($state->owner_assigned_at !== null || User::query()->whereKeyNot($user->id)->exists()) {
                $this->reject(__('Instalasi ini sudah memiliki akun atau sudah pernah memiliki Pemilik Sistem.'));
            }

            $target = $this->activeUser($user->id);
            $this->assign($state, $target, 'claimed', $source, $target->id);
        });
    }

    public function canBootstrap(): bool
    {
        return $this->state()->owner_assigned_at === null && ! User::query()->exists();
    }

    public function recover(User $target, ?string $expectedOwnerEmail = null): void
    {
        $this->access->withAccessLock(function () use ($target, $expectedOwnerEmail) {
            $state = $this->state(lock: true);
            $previous = $state->owner_user_id === null ? null : User::query()->lockForUpdate()->find($state->owner_user_id);
            if ($state->owner_assigned_at === null || ($previous?->isActive() && $expectedOwnerEmail === null)) {
                $this->reject(__('Akun Pemilik Sistem aktif memerlukan prosedur pemulihan darurat dari terminal privat.'));
            }

            if ($expectedOwnerEmail !== null && ($previous === null || strcasecmp($previous->email, $expectedOwnerEmail) !== 0)) {
                $this->reject(__('Email yang diberikan berbeda dari email Pemilik Sistem saat ini.'));
            }

            if ($previous?->id === $target->id) {
                $this->reject(__('Pilih akun lain untuk menerima kepemilikan.'));
            }

            $recipient = $this->activeUser($target->id);
            $source = $previous?->isActive() ? 'cli_break_glass' : 'cli';
            $this->assign($state, $recipient, 'recovered', $source, from: $previous?->name ?? $state->owner_name);
        });
    }

    /** @return list<array{event: string, from: ?string, to: string, at: string}> */
    public function history(): array
    {
        return PlatformAuditEvent::query()
            ->where('subject_type', 'system_owner')
            ->where('subject_id', (string) SystemOwnerState::ID)
            ->latest('id')
            ->get(['action', 'details', 'created_at'])
            ->map(fn (PlatformAuditEvent $event) => [
                'event' => $event->action,
                'from' => $event->details['from'],
                'to' => $event->details['to'],
                'at' => $event->created_at->toIso8601String(),
            ])
            ->all();
    }

    private function state(bool $lock = false): SystemOwnerState
    {
        return SystemOwnerState::query()->when($lock, fn ($query) => $query->lockForUpdate())->findOrFail(SystemOwnerState::ID);
    }

    private function hasPendingClaim(SystemOwnerState $state): bool
    {
        return $state->owner_claim_hash !== null && $state->owner_claim_expires_at?->isFuture();
    }

    private function matches(SystemOwnerState $state, #[SensitiveParameter] string $digest): bool
    {
        return $state->owner_assigned_at === null
            && $this->hasPendingClaim($state)
            && hash_equals($state->owner_claim_hash, $digest);
    }

    private function activeUser(?int $id): User
    {
        $user = User::query()->lockForUpdate()->find($id);
        if (! $user?->isActive()) {
            $this->reject(__('Pilih akun yang masih aktif.'));
        }

        return $user;
    }

    private function assign(SystemOwnerState $state, User $to, string $event, string $source, ?int $actor = null, ?string $from = null): void
    {
        $fromId = $state->owner_user_id;
        $state->owner_user_id = $to->id;
        $state->owner_name = $to->name;
        $state->owner_assigned_at = now();
        $state->owner_claim_hash = null;
        $state->owner_claim_expires_at = null;
        $state->save();

        PlatformAuditEvent::record($event, 'system_owner', SystemOwnerState::ID, $actor, [
            'from_user_id' => $fromId,
            'to_user_id' => $to->id,
            'from' => $from,
            'to' => $to->name,
            'source' => $source,
        ]);
    }

    private function reject(string $message): never
    {
        throw ValidationException::withMessages(['owner' => $message]);
    }
}
