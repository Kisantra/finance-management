<?php

namespace App\Services;

use Illuminate\Support\Facades\File;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;

/**
 * mysqldump → gzip untuk satu database di server koneksi central.
 * Dipakai `central:backup` dan pencadangan sebelum hapus permanen perusahaan.
 */
class DatabaseDumper
{
    public function binary(): ?string
    {
        return (new ExecutableFinder)->find('mysqldump');
    }

    /**
     * Menulis dump `{$database}` sebagai gzip ke `$path`. Password lewat env
     * MYSQL_PWD (tidak pernah di argumen proses). Null bila sukses, atau pesan
     * error singkat bila gagal.
     */
    public function dump(string $database, string $path): ?string
    {
        $binary = $this->binary();

        if ($binary === null) {
            return 'binary mysqldump tidak ditemukan di PATH';
        }

        $connection = config('tenancy.database.central_connection', 'mysql');

        /** @var array{host?: string, port?: int|string, username?: string, password?: string, unix_socket?: string} $config */
        $config = config("database.connections.{$connection}");

        $command = [$binary, '--single-transaction', '--routines'];

        if (! empty($config['unix_socket'])) {
            $command[] = '--socket='.$config['unix_socket'];
        } else {
            $command[] = '--host='.($config['host'] ?? '127.0.0.1');
            $command[] = '--port='.($config['port'] ?? 3306);
        }

        $command[] = '--user='.($config['username'] ?? 'root');
        $command[] = $database;

        $env = ['MYSQL_PWD' => $config['password'] ?? ''];

        // `artisan serve` di Windows membuang hampir semua variabel lingkungan, termasuk
        // SystemRoot; tanpanya mysqldump gagal membuka soket (error 2004 / 10106).
        if (PHP_OS_FAMILY === 'Windows') {
            $env['SystemRoot'] = getenv('SystemRoot') ?: 'C:\Windows';
        }

        $process = new Process($command, null, $env, null, 3600.0);

        $handle = gzopen($path, 'wb9');

        if ($handle === false) {
            return "tidak bisa menulis {$path}";
        }

        $process->run(function (string $type, string $buffer) use ($handle): void {
            if ($type === Process::OUT) {
                gzwrite($handle, $buffer);
            }
        });

        gzclose($handle);

        if (! $process->isSuccessful()) {
            File::delete($path);

            return trim($process->getErrorOutput()) ?: 'exit code '.$process->getExitCode();
        }

        return null;
    }
}
