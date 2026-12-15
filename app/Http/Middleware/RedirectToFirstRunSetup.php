<?php

namespace App\Http\Middleware;

use App\Models\SystemOwnerState;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Instalasi baru (deploy.sh mode instalasi menulis berkas token): sebelum admin & perusahaan
 * pertama dibuat lewat walkthrough, semua halaman diarahkan ke /setup. Berkas token dihapus
 * begitu walkthrough selesai. Jika penghapusan gagal, status pemilik menutup walkthrough.
 */
class RedirectToFirstRunSetup
{
    public static function tokenPath(): string
    {
        return (string) config('app.setup_token_path', storage_path('app/setup-token'));
    }

    public static function isPending(): bool
    {
        if (! is_file(self::tokenPath())) {
            return false;
        }

        $state = new SystemOwnerState;

        // Deploy membuat penanda sebelum migrasi pusat dimulai.
        return ! $state->getConnection()->getSchemaBuilder()->hasColumn($state->getTable(), 'owner_assigned_at')
            || ! $state->newQuery()->whereKey(SystemOwnerState::ID)->whereNotNull('owner_assigned_at')->exists();
    }

    public function handle(Request $request, Closure $next): Response
    {
        if ($request->is('setup', 'setup/*', 'up') || ! self::isPending()) {
            return $next($request);
        }

        return $request->expectsJson()
            ? response()->json(['message' => __('Aplikasi belum dipasang. Selesaikan langkah pemasangan di /setup.')], 503)
            : redirect('/setup');
    }
}
