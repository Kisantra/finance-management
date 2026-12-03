<?php

namespace App\Services;

use App\Exceptions\CompanyLifecycleException;
use App\Models\BankTransaction;
use App\Models\Client;
use App\Models\Company;
use App\Models\Invoice;
use App\Models\User;
use Illuminate\Database\Connection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Spatie\Permission\PermissionRegistrar;
use Throwable;

/**
 * Siklus hidup perusahaan setelah dibuat: nonaktifkan / aktifkan kembali
 * (bisa dibatalkan, data utuh) dan hapus permanen (cadangan dulu, lalu hapus).
 *
 * Urutan hapus permanen sengaja memilih "sisakan data" bila gagal di tengah:
 * cadangan → bersihkan baris pusat → hapus perusahaan (database ikut di-drop
 * lewat pipeline TenantDeleted) → pindahkan folder unggahan ke folder cadangan.
 */
class CompanyLifecycleService
{
    public function __construct(
        private DatabaseDumper $dumper,
        private TenantMigrator $migrator,
    ) {}

    public function deactivate(Company $company): void
    {
        if ($company->status !== 'active') {
            throw new CompanyLifecycleException(__('Hanya perusahaan yang aktif yang bisa dinonaktifkan.'));
        }

        $company->update(['status' => 'inactive']);

        Log::notice('Perusahaan dinonaktifkan', ['perusahaan' => $company->getTenantKey()]);
    }

    /**
     * Migrasi dijalankan LEBIH DULU: `central:deploy-migrate` melewati perusahaan
     * non-aktif, jadi database yang tertidur selama rilis bisa tertinggal skema.
     * Gagal → status tetap `inactive`.
     */
    public function activate(Company $company): void
    {
        if ($company->status !== 'inactive') {
            throw new CompanyLifecycleException(__('Hanya perusahaan yang nonaktif yang bisa diaktifkan kembali.'));
        }

        $error = $this->migrator->migrate($company);

        if ($error !== null) {
            Log::error('Aktifkan kembali perusahaan gagal di migrasi', ['perusahaan' => $company->getTenantKey(), 'error' => $error]);

            throw new CompanyLifecycleException(__('Perusahaan belum bisa diaktifkan kembali karena database-nya gagal diperbarui (:sebab). Statusnya tetap Nonaktif; periksa log server.', ['sebab' => $error]));
        }

        $company->update(['status' => 'active']);

        Log::notice('Perusahaan diaktifkan kembali', ['perusahaan' => $company->getTenantKey()]);
    }

    /**
     * Ringkasan isi untuk dialog hapus permanen. Angka dari database perusahaan
     * itu; null bila databasenya tidak ada atau tidak terbaca.
     *
     * @return array{database: bool, members: int, invoices: int|null, transactions: int|null, clients: int|null}
     */
    public function summary(Company $company): array
    {
        $hasil = [
            'database' => $this->databaseExists($company),
            'members' => $company->members()->count(),
            'invoices' => null,
            'transactions' => null,
            'clients' => null,
        ];

        if (! $hasil['database']) {
            return $hasil;
        }

        try {
            $angka = $this->inTenant($company, fn (): array => [
                'invoices' => Invoice::query()->count(),
                'transactions' => BankTransaction::query()->count(),
                'clients' => Client::query()->count(),
            ]);
        } catch (Throwable $e) {
            Log::warning('Ringkasan isi perusahaan tidak terbaca', ['perusahaan' => $company->getTenantKey(), 'error' => $e->getMessage()]);

            return $hasil;
        }

        return [...$hasil, ...$angka];
    }

    /**
     * @return string folder cadangan (absolut)
     *
     * @throws CompanyLifecycleException
     */
    public function destroy(Company $company, User $actor): string
    {
        if (! in_array($company->status, ['inactive', 'failed'], true)) {
            throw new CompanyLifecycleException(__('Hanya perusahaan yang nonaktif atau gagal dibuat yang bisa dihapus permanen.'));
        }

        $slug = (string) $company->getTenantKey();
        $database = $this->databaseName($company);
        $databaseAda = $this->databaseExists($company);
        $folder = $this->storageRoot().'/app/backups/hapus-'.$slug.'-'.now()->format('Y-m-d_His');

        $this->cadangkan($company, $database, $databaseAda, $folder);

        try {
            $this->bersihkanBarisPusat($slug);
        } catch (Throwable $e) {
            Log::error('Hapus perusahaan dibatalkan: baris pusat gagal dibersihkan', ['perusahaan' => $slug, 'cadangan' => $folder, 'error' => $e->getMessage()]);

            throw new CompanyLifecycleException(__('Penghapusan dibatalkan: data pusat perusahaan gagal dibersihkan. Database perusahaan masih utuh. Cadangan ada di :folder.', ['folder' => $this->relatif($folder)]));
        }

        try {
            $databaseAda ? $company->delete() : Company::withoutEvents(fn () => $company->delete());
        } catch (Throwable $e) {
            Log::critical('Hapus perusahaan gagal di tengah: database mungkin tersisa', ['perusahaan' => $slug, 'database' => $database, 'cadangan' => $folder, 'error' => $e->getMessage()]);

            throw new CompanyLifecycleException(__('Perusahaan dihapus dari daftar, tetapi database-nya gagal dibuang dan masih utuh di server (:database). Cadangan ada di :folder. Hubungi pengembang.', ['database' => $database, 'folder' => $this->relatif($folder)]));
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $unggahanDipindah = $this->pindahkanUnggahan($slug, $folder);

        Log::notice('Perusahaan dihapus permanen', [
            'perusahaan' => $slug,
            'oleh' => ['id' => $actor->id, 'nama' => $actor->name],
            'waktu' => now()->toIso8601String(),
            'cadangan' => $folder,
            'database_dibuang' => $databaseAda ? $database : null,
            'unggahan_dipindah' => $unggahanDipindah,
        ]);

        return $folder;
    }

    public function relatif(string $folder): string
    {
        return 'storage/app/backups/'.basename($folder);
    }

    /**
     * @throws CompanyLifecycleException bila cadangan gagal/kosong; folder parsial dibuang
     */
    private function cadangkan(Company $company, string $database, bool $databaseAda, string $folder): void
    {
        $slug = (string) $company->getTenantKey();

        try {
            File::ensureDirectoryExists($folder);

            if ($databaseAda) {
                $dump = "{$folder}/{$database}.sql.gz";
                $error = $this->dumper->dump($database, $dump);

                if ($error !== null) {
                    throw new CompanyLifecycleException($error);
                }

                if (! is_file($dump) || filesize($dump) === 0) {
                    throw new CompanyLifecycleException('berkas cadangan kosong');
                }
            }

            $pusat = "{$folder}/pusat-{$slug}.json";
            File::put($pusat, json_encode($this->barisPusat($slug), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

            if (! is_file($pusat) || filesize($pusat) === 0) {
                throw new CompanyLifecycleException('berkas cadangan data pusat kosong');
            }
        } catch (Throwable $e) {
            File::deleteDirectory($folder);

            Log::error('Hapus perusahaan dibatalkan: cadangan gagal', ['perusahaan' => $slug, 'error' => $e->getMessage()]);

            throw new CompanyLifecycleException(__('Penghapusan dibatalkan: cadangan database gagal dibuat (:sebab). Tidak ada yang dihapus.', ['sebab' => $e->getMessage()]));
        }
    }

    /**
     * Tabel pusat yang merujuk perusahaan lewat kolom `company_id`:
     * keanggotaan, penugasan peran & izin per perusahaan (Spatie teams), peran
     * khusus perusahaan, notifikasi, dan umpan balik.
     *
     * @return array<string, string> tabel => kolom rujukan
     */
    private function tabelPusat(): array
    {
        $izin = config('permission.table_names');

        return [
            'company_user' => 'company_id',
            $izin['model_has_roles'] => 'company_id',
            $izin['model_has_permissions'] => 'company_id',
            $izin['roles'] => 'company_id',
            'app_notifications' => 'company_id',
            'feedbacks' => 'company_id',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function barisPusat(string $slug): array
    {
        $pusat = $this->central();
        $hasil = ['perusahaan' => $pusat->table('companies')->where('id', $slug)->first()];

        foreach ($this->tabelPusat() as $tabel => $kolom) {
            $hasil[$tabel] = $pusat->table($tabel)->where($kolom, $slug)->get()->all();
        }

        return $hasil;
    }

    private function bersihkanBarisPusat(string $slug): void
    {
        $izin = config('permission.table_names');

        $this->central()->transaction(function () use ($slug, $izin): void {
            $peranKhusus = $this->central()->table($izin['roles'])->where('company_id', $slug)->pluck('id');

            if ($peranKhusus->isNotEmpty()) {
                $this->central()->table($izin['role_has_permissions'])->whereIn('role_id', $peranKhusus)->delete();
                $this->central()->table($izin['model_has_roles'])->whereIn('role_id', $peranKhusus)->delete();
            }

            foreach ($this->tabelPusat() as $tabel => $kolom) {
                $this->central()->table($tabel)->where($kolom, $slug)->delete();
            }
        });
    }

    /**
     * Folder unggahan perusahaan DIPINDAHKAN (bukan dihapus) ke folder cadangan.
     * Kegagalan hanya dicatat: perusahaannya sudah terhapus, berkasnya tetap utuh.
     */
    private function pindahkanUnggahan(string $slug, string $folder): bool
    {
        $sumber = $this->storageRoot().'/'.config('tenancy.filesystem.suffix_base').$slug;

        if (! is_dir($sumber)) {
            return false;
        }

        $tujuan = "{$folder}/unggahan";

        try {
            if (File::moveDirectory($sumber, $tujuan)) {
                return true;
            }

            $sebab = error_get_last()['message'] ?? 'rename gagal';

            if (File::copyDirectory($sumber, $tujuan) && File::deleteDirectory($sumber)) {
                return true;
            }
        } catch (Throwable $e) {
            $sebab = $e->getMessage();
        }

        Log::warning('Folder unggahan perusahaan gagal dipindahkan', ['perusahaan' => $slug, 'sumber' => $sumber, 'sebab' => $sebab]);

        return false;
    }

    /**
     * Akar storage TANPA sufiks perusahaan yang sedang dibuka: di dalam request
     * `/c/{company}`, `storage_path()` sudah menunjuk `storage/tenant{slug}`.
     */
    private function storageRoot(): string
    {
        $path = rtrim(str_replace('\\', '/', storage_path()), '/');

        if (tenant() !== null) {
            $sufiks = '/'.config('tenancy.filesystem.suffix_base').tenant()->getTenantKey();

            if (str_ends_with($path, $sufiks)) {
                $path = substr($path, 0, -strlen($sufiks));
            }
        }

        return $path;
    }

    private function databaseName(Company $company): string
    {
        $database = (string) $company->database()->getName();

        if (preg_match('/^[A-Za-z0-9_-]+$/', $database) !== 1) {
            throw new CompanyLifecycleException(__('Nama database perusahaan tidak valid.'));
        }

        return $database;
    }

    private function databaseExists(Company $company): bool
    {
        return $company->database()->manager()->databaseExists($this->databaseName($company));
    }

    private function central(): Connection
    {
        return DB::connection(config('tenancy.database.central_connection', 'mysql'));
    }

    /**
     * Menjalankan $callback dalam konteks perusahaan lain lalu mengembalikan
     * konteks semula, juga bila $callback melempar.
     *
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T
     */
    private function inTenant(Company $company, callable $callback): mixed
    {
        $semula = tenant();

        tenancy()->initialize($company);

        try {
            return $callback();
        } finally {
            if ($semula !== null) {
                tenancy()->initialize($semula);
            } else {
                tenancy()->end();
            }
        }
    }
}
