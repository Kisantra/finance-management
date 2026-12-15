<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserBelongsToCompany
{
    /**
     * Jalankan SETELAH InitializeTenancyByPath: memastikan user yang login
     * punya akses ke perusahaan aktif lewat keanggotaan atau kepemilikan sistem.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $company = tenant();

        abort_if($company === null, 404);
        abort_unless($company->isActive(), 403, __('Perusahaan ini sedang tidak aktif.'));

        abort_unless($request->user()->canAccessCompany($company), 403, __('Anda tidak memiliki akses ke perusahaan ini.'));

        return $next($request);
    }
}
