<?php

namespace App\Services;

use App\Exceptions\PlatformAccessException;
use App\Models\PlatformAccessGrant;
use App\Models\PlatformAuditEvent;
use App\Models\User;
use Closure;
use Illuminate\Database\Connection;

class PlatformAccessService
{
    public function grant(int $userId, string $source, ?User $actor = null, bool $firstOnly = false): void
    {
        $this->withAccessLock(function (Connection $central) use ($userId, $source, $actor, $firstOnly) {
            $this->authorizeActor($actor);

            if ($firstOnly && $central->table('platform_access_grants')->where('role', PlatformAccessGrant::ADMIN)->exists()) {
                return;
            }

            $user = User::query()->lockForUpdate()->find($userId);

            if (! $user?->isActive()) {
                throw new PlatformAccessException(__('Pilih akun aktif untuk memberikan akses Platform Admin.'));
            }

            if ($user->isSystemOwner()) {
                if ($firstOnly) {
                    return;
                }

                $this->rejectOwnerGrantChange();
            }

            if ($user->platformAccessGrants()->where('role', PlatformAccessGrant::ADMIN)->exists()) {
                return;
            }

            $central->table('platform_access_grants')->insert([
                'user_id' => $userId,
                'role' => PlatformAccessGrant::ADMIN,
            ]);

            PlatformAuditEvent::record('platform_admin.granted', 'user', $userId, $actor?->id, ['source' => $source]);
        });
    }

    public function revoke(int $userId, string $source, ?User $actor = null, string $role = PlatformAccessGrant::ADMIN): void
    {
        $this->withAccessLock(function (Connection $central) use ($userId, $source, $actor, $role) {
            $this->authorizeActor($actor);

            if (app(SystemOwnerService::class)->ownerId() === $userId && $actor?->id !== $userId) {
                $this->rejectOwnerGrantChange();
            }

            $grant = $central->table('platform_access_grants')->where('user_id', $userId)->where('role', $role);

            if (! $grant->exists()) {
                return;
            }

            $userIsActive = User::query()->whereKey($userId)->where('status', 'active')->exists();

            if ($role === PlatformAccessGrant::ADMIN && $userIsActive && ! $this->hasActiveSystemOwner()
                && ! User::query()->whereKeyNot($userId)->where('status', 'active')
                    ->whereHas('platformAccessGrants', fn ($query) => $query->where('role', PlatformAccessGrant::ADMIN))
                    ->exists()) {
                throw new PlatformAccessException(__('Akses Platform Admin terakhir tidak dapat dicabut.'));
            }

            $grant->delete();

            PlatformAuditEvent::record($role.'.revoked', 'user', $userId, $actor?->id, ['source' => $source]);
        });
    }

    public function withAccessLock(Closure $operation): mixed
    {
        $central = (new PlatformAccessGrant)->getConnection();

        return $central->transaction(function () use ($central, $operation) {
            // Satu baris tetap bisa dikunci saat semua grant kosong, termasuk saat bootstrap.
            $central->table('platform_access_state')->where('id', 1)->lockForUpdate()->first();

            return $operation($central);
        }, 3);
    }

    public function hasActiveSystemOwner(): bool
    {
        $ownerId = app(SystemOwnerService::class)->ownerId();

        return $ownerId !== null && User::query()->whereKey($ownerId)->where('status', 'active')->exists();
    }

    private function authorizeActor(?User $actor): void
    {
        if ($actor !== null) {
            abort_unless($actor->fresh()?->isPlatformAdmin(), 403);
        }
    }

    private function rejectOwnerGrantChange(): never
    {
        throw new PlatformAccessException(__('Akses platform Pemilik Sistem hanya dapat diubah melalui pengalihan kepemilikan.'));
    }
}
