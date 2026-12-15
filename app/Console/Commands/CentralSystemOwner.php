<?php

namespace App\Console\Commands;

use App\Http\Middleware\RedirectToFirstRunSetup;
use App\Models\User;
use App\Services\PlatformAccessService;
use App\Services\SetupToken;
use App\Services\SystemOwnerService;
use Illuminate\Console\Command;
use Illuminate\Validation\ValidationException;

class CentralSystemOwner extends Command
{
    protected $signature = 'central:system-owner
        {action : issue-claim, setup-link, recover}
        {user? : ID atau email akun pemulihan}
        {--from= : Email Pemilik Sistem saat ini, untuk pemulihan darurat akun aktif}
        {--rotate : Ganti tautan yang masih berlaku}
        {--force : Konfirmasi pemulihan akun yang dipilih tanpa prompt}';

    protected $description = 'Terbitkan tautan Pemilik Sistem atau pulihkan kepemilikan';

    public function handle(SystemOwnerService $owners, PlatformAccessService $access, SetupToken $setup): int
    {
        return match ($this->argument('action')) {
            'issue-claim' => $this->issueClaim($owners),
            'setup-link' => $this->issueSetupLink($owners, $access, $setup),
            'recover' => $this->recover($owners),
            default => $this->reject('unknown_action'),
        };
    }

    private function issueClaim(SystemOwnerService $owners): int
    {
        $url = $this->linkBase();
        if ($url === null) {
            return self::FAILURE;
        }

        if (is_file(RedirectToFirstRunSetup::tokenPath()) || ! User::query()->exists()) {
            return $this->reject('existing_account_required');
        }

        $token = $owners->issueClaim(rotate: (bool) $this->option('rotate'));
        if ($token === null) {
            $this->line(__('system_owner.no_new_claim'));
        } else {
            fwrite(STDOUT, $url.'/platform/claim#'.$token.PHP_EOL);
        }

        return self::SUCCESS;
    }

    private function issueSetupLink(SystemOwnerService $owners, PlatformAccessService $access, SetupToken $setup): int
    {
        $url = $this->linkBase();
        if ($url === null) {
            return self::FAILURE;
        }

        return $access->withAccessLock(function () use ($owners, $setup, $url) {
            if (! is_file(RedirectToFirstRunSetup::tokenPath()) || ! $owners->canBootstrap()) {
                return $this->reject('setup_unavailable');
            }

            if ($setup->digest() !== null && ! $this->option('rotate')) {
                $this->line(__('system_owner.setup_ready'));

                return self::SUCCESS;
            }

            $token = $setup->issue();
            fwrite(STDOUT, $url.'/setup#'.$token.PHP_EOL);

            return self::SUCCESS;
        });
    }

    private function recover(SystemOwnerService $owners): int
    {
        $from = $this->option('from');
        if ($from !== null && ! $this->isPrivateTerminal()) {
            return $this->reject('private_recovery_required');
        }

        $identifier = trim((string) $this->argument('user'));
        $user = User::query()->where(ctype_digit($identifier) ? 'id' : 'email', $identifier)->first();
        if ($user === null) {
            return $this->reject('unknown_account');
        }

        if ($from !== null) {
            $this->line(__('system_owner.emergency_recovery_summary', [
                'site' => config('app.url'),
                'from' => $from,
                'to' => $user->email,
            ]));
        } else {
            $this->line("{$user->email} (ID {$user->id})");
        }

        if (($from !== null || ! $this->option('force')) && ! $this->confirm(__('system_owner.confirm_recovery'))) {
            return self::FAILURE;
        }

        try {
            $owners->recover($user, $from === null ? null : trim($from));
        } catch (ValidationException $exception) {
            $this->error($exception->errors()['owner'][0]);

            return self::FAILURE;
        }

        $this->info(__('system_owner.recovery_done'));

        return self::SUCCESS;
    }

    private function linkBase(): ?string
    {
        if (! $this->isPrivateTerminal()) {
            $this->reject('private_terminal_required');

            return null;
        }

        $url = rtrim((string) config('app.url'), '/');
        if (! filter_var($url, FILTER_VALIDATE_URL) || ! preg_match('~\Ahttps?://~i', $url) || strpbrk($url, '@?#') !== false) {
            $this->reject('valid_app_url_required');

            return null;
        }

        return $url;
    }

    private function isPrivateTerminal(): bool
    {
        return getenv('CI') === false && $this->input->isInteractive() && stream_isatty(STDIN) && stream_isatty(STDOUT);
    }

    private function reject(string $key): int
    {
        $this->error(__('system_owner.'.$key));

        return self::FAILURE;
    }
}
