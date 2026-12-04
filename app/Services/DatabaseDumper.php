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

        $gagalTulis = false;

        $process->run(function (string $type, string $buffer) use ($handle, &$gagalTulis): void {
            if ($type === Process::OUT && ! $gagalTulis && gzwrite($handle, $buffer) !== strlen($buffer)) {
                $gagalTulis = true;
            }
        });

        if (gzclose($handle) === false) {
            $gagalTulis = true;
        }

        if ($gagalTulis) {
            File::delete($path);

            return "gagal menulis {$path} (disk penuh?)";
        }

        if (! $process->isSuccessful()) {
            File::delete($path);

            return trim($process->getErrorOutput()) ?: 'exit code '.$process->getExitCode();
        }

        return null;
    }

    /**
     * Memastikan berkas gzip hasil {@see dump()} utuh: terbaca sampai habis tanpa
     * galat dan diakhiri penanda selesai mysqldump (`-- Dump completed`, ditulis
     * karena opsi --comments aktif secara bawaan). Null bila utuh, atau alasannya.
     */
    public function verifikasi(string $path): ?string
    {
        $handle = is_file($path) ? @gzopen($path, 'rb') : false;

        if ($handle === false) {
            return 'berkas cadangan tidak bisa dibuka';
        }

        $ekor = '';
        $total = 0;

        while (! gzeof($handle)) {
            $potongan = @gzread($handle, 1048576);

            if ($potongan === false) {
                gzclose($handle);

                return 'berkas cadangan rusak atau terpotong';
            }

            $total += strlen($potongan);
            $ekor = substr($ekor.$potongan, -1024);
        }

        gzclose($handle);

        if ($total === 0) {
            return 'berkas cadangan kosong';
        }

        if (! str_contains($ekor, '-- Dump completed')) {
            return 'berkas cadangan tidak diakhiri penanda selesai mysqldump (terpotong)';
        }

        return null;
    }
}
