<?php

namespace App\Http\Middleware;

use App\Models\AppNotification;
use App\Services\ActionCountService;
use App\Services\Ai\AiGateway;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Versi aset + bahasa tampilan. Kunjungan Inertia (GET) yang bahasanya berbeda dari halaman yang
     * sedang terbuka — sesudah masuk/keluar, atau bahasa diganti di tab lain — dijawab Inertia dengan 409
     * + muat ulang penuh, sehingga kamus bahasa baru dimuat sebelum render (resources/js/i18n.ts).
     * Bahasa dibaca SETELAH controller berjalan (rute dokumen sudah memulihkan bahasa tampilan).
     */
    public function version(Request $request): string
    {
        return parent::version($request).'|'.app()->getLocale();
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'avatar' => $user->avatar ?? null,
                    'is_system_owner' => fn () => $user->isSystemOwner(),
                ] : null,
                // Closure (lazy): dievaluasi saat render — SETELAH middleware
                // tenancy + SetPermissionsTeam men-set konteks perusahaan aktif
                'permissions' => fn () => $user ? $user->getAllPermissions()->pluck('name')->toArray() : [],
                'roles' => fn () => $user ? $user->getRoleNames()->toArray() : [],
                'isPlatformAdmin' => fn () => $user?->isPlatformAdmin() ?? false,
            ],
            'company' => fn () => tenant() ? [
                'slug' => tenant()->getTenantKey(),
                'name' => tenant('name'),
                'abbreviation' => tenant('abbreviation'),
            ] : null,
            'companies' => fn () => $user
                ? $user->accessibleCompanies()
                    ->get(['companies.id', 'name', 'abbreviation'])
                    ->map(fn ($company) => [
                        'slug' => $company->getTenantKey(),
                        'name' => $company->name,
                        'abbreviation' => $company->abbreviation,
                    ])->values()->toArray()
                : [],
            // Tombol AI di halaman (mis. Baca struk) hanya tampil bila AI aktif untuk pengguna ini di
            // perusahaan aktif. Pemeriksaan ringan tanpa kuota; kuota diperiksa saat AI dipanggil.
            'aiAktif' => fn () => tenant() !== null && AiGateway::aktifUntuk($user),
            'enabledModules' => fn () => tenant()?->enabledModuleKeys() ?? [],
            'locale' => app()->getLocale(),
            'timezone' => config('app.timezone'),
            'flash' => [
                'success' => session('success'),
                'error' => session('error'),
                'warning' => session('warning'),
                'info' => session('info'),
            ],
            'notifications' => fn () => $user ? $this->getNotifications($user->id) : null,
            // Query ke tabel TENANT — hanya dalam konteks perusahaan aktif
            'actionCounts' => fn () => $user && tenant() ? app(ActionCountService::class)->forUser($user) : null,
        ];
    }

    private function getNotifications(int $userId): array
    {
        // Penyaringan perusahaan hidup di AppNotification::scopeForCurrentCompany().
        // Dulu ia closure di sini saja, dan NotificationController tidak punya
        // padanannya — lonceng menampilkan 1 notifikasi, drawer-nya 2.
        $recent = AppNotification::forUser($userId)
            ->forCurrentCompany()
            ->recent()
            ->orderByDesc('created_at')
            ->limit(10)
            ->get()
            ->map(fn (AppNotification $n) => [
                'id' => $n->id,
                'type' => $n->type,
                ...$n->teksTampil(),
                'data' => $n->data,
                'read_at' => $n->read_at?->toIso8601String(),
                'created_at' => $n->created_at?->toIso8601String(),
                'icon' => $n->icon,
                'color' => $n->color,
            ]);

        return [
            'recent' => $recent->values()->toArray(),
            'unread_count' => AppNotification::forUser($userId)->forCurrentCompany()->unread()->count(),
        ];
    }
}
