<?php

namespace App\Services;

use App\Models\Company;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Str;
use Throwable;

/**
 * Menjalankan migrasi tenant untuk SATU perusahaan (sama dengan langkah per
 * perusahaan di `central:deploy-migrate`).
 */
class TenantMigrator
{
    /**
     * Null bila database perusahaan itu sudah mutakhir, atau pesan error singkat.
     *
     * Keberadaan database diperiksa lebih dulu: `migrate --force` bawaan Laravel
     * MEMBUAT database MySQL yang hilang, dan itu tidak boleh terjadi diam-diam.
     */
    public function migrate(Company $company): ?string
    {
        try {
            $database = (string) $company->database()->getName();

            if (! $company->database()->manager()->databaseExists($database)) {
                return "database {$database} tidak ditemukan";
            }

            $exitCode = Artisan::call('tenants:migrate', ['--tenants' => [(string) $company->getTenantKey()], '--force' => true]);
        } catch (Throwable $e) {
            $this->endTenancyQuietly();

            return Str::limit($e->getMessage(), 150);
        }

        return $exitCode === 0 ? null : "exit code {$exitCode}";
    }

    private function endTenancyQuietly(): void
    {
        try {
            if (tenancy()->initialized) {
                tenancy()->end();
            }
        } catch (Throwable) {
        }
    }
}
