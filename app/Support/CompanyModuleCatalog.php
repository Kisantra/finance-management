<?php

namespace App\Support;

use App\Models\Company;

final class CompanyModuleCatalog
{
    /**
     * @return array<string, array{label: string, description: string, category: string, dependencies: list<string>, permissions: list<string>, defaultEnabled: bool}>
     */
    public static function definitions(): array
    {
        return config('modules.catalog');
    }

    public static function presentation(): array
    {
        $features = [];

        foreach (self::definitions() as $key => $definition) {
            $features[] = [
                ...$definition,
                'key' => $key,
                'label' => __($definition['label']),
                'description' => __($definition['description']),
                'category' => __($definition['category']),
            ];
        }

        return $features;
    }

    /** @return list<string> */
    public static function hiddenPermissions(?Company $company): array
    {
        $permissions = [];

        foreach (self::definitions() as $key => $definition) {
            if (! $company?->hasModule($key)) {
                $permissions = [...$permissions, ...$definition['permissions']];
            }
        }

        return array_values(array_unique($permissions));
    }
}
