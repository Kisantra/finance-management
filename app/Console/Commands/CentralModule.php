<?php

namespace App\Console\Commands;

use App\Models\Company;
use Illuminate\Console\Command;

class CentralModule extends Command
{
    protected $signature = 'central:module {company} {module} {state=show : on, off, show}';

    protected $description = 'Kelola modul opsional untuk satu perusahaan dari pusat';

    public function handle(): int
    {
        $company = Company::find($this->argument('company'));
        $key = $this->argument('module');
        $state = $this->argument('state');

        if (! $company || ! in_array($key, Company::MODULES, true) || ! in_array($state, ['on', 'off', 'show'], true)) {
            $this->error(__('Perusahaan, modul, atau tindakan tidak valid.'));

            return self::FAILURE;
        }

        if ($state !== 'show') {
            $company->setModule($key, $state === 'on');
        }
        $this->line($company->getKey().' / '.$key.' = '.($company->hasModule($key) ? 'on' : 'off'));

        return self::SUCCESS;
    }
}
