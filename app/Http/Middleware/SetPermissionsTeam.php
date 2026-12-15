<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SetPermissionsTeam
{
    /**
     * Menetapkan konteks team Spatie (= perusahaan aktif) sebelum permission
     * check apa pun. Sumber konteks: tenant yang sedang terinisialisasi
     * (routing /c/{company}, Tahap 2), fallback perusahaan aktif pertama yang bisa dibuka.
     * WAJIB terdaftar sebelum HandleInertiaRequests di web group.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user) {
            $companyId = tenant()?->getTenantKey()
                ?? $user->accessibleCompanies()->value('companies.id');

            setPermissionsTeamId($companyId);
            $user->unsetRelation('roles')->unsetRelation('permissions');
        }

        return $next($request);
    }
}
