<?php

namespace App\Console\Commands;

use App\Exceptions\PlatformAccessException;
use App\Models\PlatformAccessGrant;
use App\Models\User;
use App\Services\PlatformAccessService;
use Illuminate\Console\Command;

class CentralPlatformAdmin extends Command
{
    protected $signature = 'central:platform-admin
        {action=list : list, grant, revoke, revoke-legacy}
        {user? : ID atau email akun pusat}
        {--force : Konfirmasi operasi secara eksplisit tanpa prompt}';

    protected $description = 'Bootstrap dan pemulihan hak Platform Admin pada database pusat';

    public function handle(PlatformAccessService $access): int
    {
        $action = $this->argument('action');

        if ($action === 'list') {
            $this->listAccess();

            return self::SUCCESS;
        }

        if (! in_array($action, ['grant', 'revoke', 'revoke-legacy'], true)) {
            $this->error('Tindakan harus list, grant, revoke, atau revoke-legacy.');

            return self::FAILURE;
        }

        $identifier = trim((string) $this->argument('user'));
        $user = User::query()->where(ctype_digit($identifier) ? 'id' : 'email', $identifier)->first();

        if (! $user) {
            $this->error('Akun pusat tidak ditemukan. Berikan ID atau email akun yang tepat.');

            return self::FAILURE;
        }

        $this->line("Akun: {$user->name} <{$user->email}> (ID {$user->id}, {$user->status})");

        if (! $this->option('force') && ! $this->confirm("Lanjutkan {$action} untuk akun ini?")) {
            return self::FAILURE;
        }

        try {
            match ($action) {
                'grant' => $access->grant($user->id, 'cli'),
                'revoke' => $access->revoke($user->id, 'cli'),
                'revoke-legacy' => $access->revoke($user->id, 'cli', role: PlatformAccessGrant::MODULE_OPERATOR),
            };
        } catch (PlatformAccessException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->info('Perintah selesai.');

        return self::SUCCESS;
    }

    private function listAccess(): void
    {
        $users = User::query()->whereHas('platformAccessGrants')
            ->with('platformAccessGrants:user_id,role')
            ->orderBy('id')
            ->get(['id', 'name', 'email', 'status']);

        $this->table(['ID', 'Nama', 'Email', 'Status', 'Akses'], $users->map(fn (User $user) => [
            $user->id,
            $user->name,
            $user->email,
            $user->status,
            $user->platformAccessGrants->pluck('role')->sort()->implode(', '),
        ]));
    }
}
