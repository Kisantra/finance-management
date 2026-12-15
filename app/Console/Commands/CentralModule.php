<?php

namespace App\Console\Commands;

use App\Models\Company;
use App\Support\CompanyModuleCatalog;
use Illuminate\Console\Command;
use Illuminate\Validation\ValidationException;

class CentralModule extends Command
{
    protected $signature = 'central:module {company} {module} {state=show : on, off, show}';

    protected $description = 'Kelola modul opsional untuk satu perusahaan dari pusat';

    public function handle(): int
    {
        $company = Company::find($this->argument('company'));
        $key = $this->argument('module');
        $state = $this->argument('state');

        if (! $company || ! isset(CompanyModuleCatalog::definitions()[$key]) || ! in_array($state, ['on', 'off', 'show'], true)) {
            $this->error(__('Perusahaan, modul, atau tindakan tidak valid.'));

            return self::FAILURE;
        }

        if ($state !== 'show') {
            try {
                $company->setModule($key, $state === 'on', source: 'cli');
            } catch (ValidationException $exception) {
                $this->error($exception->getMessage());

                return self::FAILURE;
            }
        }
        $this->line($company->getKey().' / '.$key.' = '.($company->hasModule($key) ? 'on' : 'off'));

        return self::SUCCESS;
    }
}
