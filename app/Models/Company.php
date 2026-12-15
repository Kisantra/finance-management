<?php

namespace App\Models;

use App\Support\CompanyModuleCatalog;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Validation\ValidationException;
use Stancl\Tenancy\Contracts\TenantWithDatabase;
use Stancl\Tenancy\Database\Concerns\HasDatabase;
use Stancl\Tenancy\Database\Models\Tenant as BaseTenant;

/**
 * Tenant stancl/tenancy. `id` = slug URL permanen (mis. "pt-kinara") —
 * juga menjadi nama database `tenant_{id}` dan path storage per perusahaan.
 */
class Company extends BaseTenant implements TenantWithDatabase
{
    use HasDatabase;

    protected $table = 'companies';

    public function hasModule(string $key): bool
    {
        return $this->moduleIsEnabled($key, []);
    }

    /** @return list<string> */
    public function enabledModuleKeys(): array
    {
        return array_values(array_filter(array_keys(CompanyModuleCatalog::definitions()), $this->hasModule(...)));
    }

    public function setModule(
        string $key,
        bool $enabled,
        ?int $actorId = null,
        string $source = 'system',
        bool $onlyActive = false,
    ): void {
        abort_unless(isset(CompanyModuleCatalog::definitions()[$key]), 404);

        // Status dan audit sama-sama ditulis di database pusat dalam satu transaksi.
        $this->getConnection()->transaction(function () use ($key, $enabled, $actorId, $source, $onlyActive) {
            $company = self::query()->lockForUpdate()->findOrFail($this->getKey());
            abort_unless(! $onlyActive || $company->isActive(), 403, __('Perusahaan ini sedang tidak aktif.'));
            $company->validateModuleChange($key, $enabled);

            if ($company->moduleIsConfiguredAsEnabled($key) === $enabled) {
                return;
            }

            $company->enabled_modules = array_replace($company->enabled_modules ?? [], [$key => $enabled]);
            $company->save();

            PlatformAuditEvent::record(
                $enabled ? 'company_feature.enabled' : 'company_feature.disabled',
                'company',
                $company->getKey(),
                $actorId,
                ['feature' => $key, 'source' => $source],
            );
        });
        $this->refresh();
    }

    /** @param  array<string, true>  $visited */
    private function moduleIsEnabled(string $key, array $visited): bool
    {
        if (isset($visited[$key]) || ! $this->moduleIsConfiguredAsEnabled($key)) {
            return false;
        }

        $visited[$key] = true;

        foreach (CompanyModuleCatalog::definitions()[$key]['dependencies'] as $dependency) {
            if (! $this->moduleIsEnabled($dependency, $visited)) {
                return false;
            }
        }

        return true;
    }

    private function moduleIsConfiguredAsEnabled(string $key): bool
    {
        $definition = CompanyModuleCatalog::definitions()[$key] ?? null;

        return $definition !== null && ($this->enabled_modules[$key] ?? $definition['defaultEnabled']) === true;
    }

    private function validateModuleChange(string $key, bool $enabled): void
    {
        $definitions = CompanyModuleCatalog::definitions();

        if ($enabled) {
            foreach ($definitions[$key]['dependencies'] as $dependency) {
                if (! $this->moduleIsEnabled($dependency, [$key => true])) {
                    throw ValidationException::withMessages(['enabled' => __('Aktifkan fitur prasyarat terlebih dahulu.')]);
                }
            }

            return;
        }

        foreach ($definitions as $other => $definition) {
            if (in_array($key, $definition['dependencies'], true) && $this->moduleIsConfiguredAsEnabled($other)) {
                throw ValidationException::withMessages(['enabled' => __('Nonaktifkan fitur yang bergantung pada fitur ini terlebih dahulu.')]);
            }
        }
    }

    public static function getCustomColumns(): array
    {
        return [
            'id',
            'organization_id',
            'name',
            'abbreviation',
            'status',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'company_user')->withTimestamps();
    }

    public function isActive(): bool
    {
        return $this->status === 'active';
    }
}
