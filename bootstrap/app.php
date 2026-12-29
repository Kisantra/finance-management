<?php

use App\Http\Middleware\EnsurePlatformAdmin;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RedirectToFirstRunSetup;
use App\Http\Middleware\SetDocumentLocale;
use App\Http\Middleware\SetLocale;
use App\Http\Middleware\SetPermissionsTeam;
use App\Mcp\TokenDitolak;
use App\Services\ErrorReportService;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Spatie\Permission\Middleware\RoleMiddleware;
use Spatie\Permission\Middleware\RoleOrPermissionMiddleware;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->prependToPriorityList(SubstituteBindings::class, EnsurePlatformAdmin::class);

        $middleware->alias([
            'role' => RoleMiddleware::class,
            'permission' => PermissionMiddleware::class,
            'role_or_permission' => RoleOrPermissionMiddleware::class,
            // Dokumen (PDF/Excel) selalu Bahasa Indonesia — pasang di setiap rute dokumen baru.
            'locale.dokumen' => SetDocumentLocale::class,
        ]);

        // Proksi di mesin yang sama (mis. Tailscale Serve di pengembangan) meneruskan https + nama host
        // lewat X-Forwarded-*; tanpa ini tautan & pengalihan jatuh ke http://.
        $middleware->trustProxies(at: ['127.0.0.1', '::1']);

        // SetPermissionsTeam wajib sebelum HandleInertiaRequests:
        // share() memanggil getAllPermissions() yang butuh konteks team.
        // Instalasi baru: semua halaman ke walkthrough /setup selama berkas token deploy.sh ada.
        $middleware->web(prepend: [RedirectToFirstRunSetup::class]);

        $middleware->web(append: [
            SetLocale::class,
            SetPermissionsTeam::class,
            HandleInertiaRequests::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->dontFlash(['claim_token', 'setup_token', 'admin_password', 'admin_password_confirmation', 'openai_api_key']);
        $exceptions->context(fn () => ['error_id' => ErrorReportService::referenceId(request())]);

        // Token Claude yang kedaluwarsa atau dicabut: 401 biasa, bukan error (Watchpost #20).
        $exceptions->dontReportWhen(TokenDitolak::wajar(...));

        // respond(), bukan render(): Handler mengubah TokenMismatchException menjadi
        // HttpException(419) SEBELUM callback render dicocokkan, sehingga callback
        // bertipe TokenMismatchException tidak pernah terpicu (penyebab layar
        // "419 PAGE EXPIRED" saat logout di produksi).
        $exceptions->respond(function (Response $response, Throwable $e, Request $request) {
            // Logout dengan sesi yang sudah habis: pengguna memang sudah keluar.
            if ($response->getStatusCode() === 419 && $request->routeIs('logout')) {
                return redirect()->route('login');
            }

            return app(ErrorReportService::class)->respond($response, $e, $request);
        });
    })->create();
