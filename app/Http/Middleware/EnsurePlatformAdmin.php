<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePlatformAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        // Spatie mendahului Gate biasa lewat callback global. Periksa grant pusat langsung.
        abort_unless($request->user()?->isPlatformAdmin(), 403);

        return $next($request);
    }
}
