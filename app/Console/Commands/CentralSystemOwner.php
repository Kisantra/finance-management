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
            default => $this->reject(__('Gunakan tindakan issue-claim, setup-link, atau recover.')),
        };
    }

    private function issueClaim(SystemOwnerService $owners): int
    {
        $url = $this->linkBase();
        if ($url === null) {
            return self::FAILURE;
        }

        if (is_file(RedirectToFirstRunSetup::tokenPath()) || ! User::query()->exists()) {
            return $this->reject(__('Tautan klaim hanya tersedia untuk instalasi yang telah memiliki akun.'));
        }

        $token = $owners->issueClaim(rotate: (bool) $this->option('rotate'));
        if ($token === null) {
            $this->line(__('Tautan sebelumnya masih berlaku atau instalasi sudah memiliki Pemilik Sistem.'));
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
                return $this->reject(__('Tautan pemasangan hanya tersedia ketika pemasangan baru sedang menunggu akun pertama.'));
            }

            if ($setup->digest() !== null && ! $this->option('rotate')) {
                $this->line(__('Tautan pemasangan sudah diterbitkan. Gunakan --rotate untuk menggantinya.'));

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
            return $this->reject(__('Lakukan pemulihan darurat dari terminal privat dan konfirmasikan secara langsung.'));
        }

        $identifier = trim((string) $this->argument('user'));
        $user = User::query()->where(ctype_digit($identifier) ? 'id' : 'email', $identifier)->first();
        if ($user === null) {
            return $this->reject(__('Berikan ID atau email akun pusat yang tepat.'));
        }

        if ($from !== null) {
            $this->line(__('Pemulihan darurat di :site dari :from ke :to', [
                'site' => config('app.url'),
                'from' => $from,
                'to' => $user->email,
            ]));
        } else {
            $this->line("{$user->email} (ID {$user->id})");
        }

        if (($from !== null || ! $this->option('force')) && ! $this->confirm(__('Pulihkan kepemilikan sistem untuk akun ini?'))) {
            return self::FAILURE;
        }

        try {
            $owners->recover($user, $from === null ? null : trim($from));
        } catch (ValidationException $exception) {
            $this->error($exception->errors()['owner'][0]);

            return self::FAILURE;
        }

        $this->info(__('Kepemilikan sistem dipulihkan dan dicatat pada riwayat.'));

        return self::SUCCESS;
    }

    private function linkBase(): ?string
    {
        if (! $this->isPrivateTerminal()) {
            $this->reject(__('Buka terminal privat di server untuk menerbitkan tautan.'));

            return null;
        }

        $url = rtrim((string) config('app.url'), '/');
        if (! filter_var($url, FILTER_VALIDATE_URL) || ! preg_match('~\Ahttps?://~i', $url) || strpbrk($url, '@?#') !== false) {
            $this->reject(__('Atur APP_URL ke alamat aplikasi yang valid sebelum menerbitkan tautan.'));

            return null;
        }

        return $url;
    }

    private function isPrivateTerminal(): bool
    {
        return getenv('CI') === false && $this->input->isInteractive() && stream_isatty(STDIN) && stream_isatty(STDOUT);
    }

    private function reject(string $message): int
    {
        $this->error($message);

        return self::FAILURE;
    }
}
