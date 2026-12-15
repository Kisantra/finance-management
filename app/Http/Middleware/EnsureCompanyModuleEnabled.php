<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureCompanyModuleEnabled
{
    public function handle(Request $request, Closure $next, string $module): Response
    {
        abort_unless(tenant()?->hasModule($module), 404);

        return $next($request);
    }
}
