<?php

namespace App\Http\Controllers;

use App\Http\Middleware\RedirectToFirstRunSetup;
use App\Http\Requests\SetupRequest;
use App\Models\Company;
use App\Models\Organization;
use App\Models\User;
use App\Services\PlatformAccessService;
use App\Services\SetupToken;
use App\Services\SystemOwnerService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use SensitiveParameter;
use Symfony\Component\HttpFoundation\Response as HttpResponse;
use Throwable;

/**
 * Walkthrough instalasi baru (pengganti `central:bootstrap` di terminal): akun admin pertama
 * + grup + perusahaan pertama, lalu admin diarahkan ke Profil Perusahaan yang wajib
 * dilengkapi (EnsureCompanyProfileComplete). Aktif hanya selama berkas token dari
 * deploy.sh (mode instalasi) ada, dan hanya untuk pembuka tautan sekali pakai itu.
 */
class SetupController extends Controller
{
    public function show(Request $request, SetupToken $setup): Response|RedirectResponse
    {
        if (! RedirectToFirstRunSetup::isPending()) {
            return redirect('/login');
        }

        return Inertia::render('setup/index', [
            'unlocked' => $setup->matches($request->session()->get('setup_token_digest')),
            'appUrl' => rtrim((string) config('app.url'), '/'),
        ]);
    }

    public function unlock(Request $request, SetupToken $setup): HttpResponse
    {
        $body = $request->isJson() ? $request->json() : $request->request;
        $token = $body->all()['setup_token'] ?? null;
        $body->remove('setup_token');
        abort_unless(RedirectToFirstRunSetup::isPending(), 404);
        if (is_string($token) && preg_match('/\A[a-f0-9]{64}\z/', $token)) {
            $this->rememberSetupToken($request, $setup, $token);
        }

        return response()->noContent();
    }

    public function unlockLegacy(Request $request, SetupToken $setup, #[SensitiveParameter] string $token): RedirectResponse
    {
        abort_unless(RedirectToFirstRunSetup::isPending(), 404);
        $this->rememberSetupToken($request, $setup, $token);

        return redirect('/setup')->header('Referrer-Policy', 'no-referrer');
    }

    public function store(SetupRequest $request, PlatformAccessService $platformAccess, SystemOwnerService $owners): RedirectResponse
    {
        $tokenPath = RedirectToFirstRunSetup::tokenPath();
        $data = $request->validated();

        [$organization, $admin] = $platformAccess->withAccessLock(function () use ($owners, $request, $data) {
            abort_unless($owners->canBootstrap() && $request->authorize(), 404);

            $organization = Organization::firstOrCreate(
                ['slug' => Str::slug($data['company_name'])],
                ['name' => $data['company_name'], 'company_quota' => 10],
            );

            $admin = new User;
            $admin->fill([
                'name' => $data['admin_name'],
                'email' => $data['admin_email'],
                'password' => Hash::make($data['admin_password']),
                'status' => 'active',
            ]);
            // organization_id sengaja tidak fillable (lihat CentralBootstrap).
            $admin->organization_id = $organization->id;
            $admin->email_verified_at = now();
            $admin->save();

            return [$organization, $admin];
        });

        try {
            $company = Company::create([
                'id' => $data['slug'],
                'organization_id' => $organization->id,
                'name' => $data['company_name'],
                'abbreviation' => $data['abbreviation'],
            ]);
            $platformAccess->withAccessLock(function () use ($owners, $company, $admin) {
                $admin->companies()->syncWithoutDetaching([$company->getTenantKey()]);
                $timSebelumnya = getPermissionsTeamId();
                setPermissionsTeamId($company->getTenantKey());
                try {
                    $admin->unsetRelation('roles');
                    $admin->assignRole('admin');
                } finally {
                    setPermissionsTeamId($timSebelumnya);
                }

                $owners->bootstrap($admin, 'setup');
            });
        } catch (Throwable $e) {
            report($e);
            // Ulang dari awal tanpa sisa. Database tujuan dipastikan belum ada saat validasi
            // (SetupRequest), jadi yang kini ada adalah buatan percobaan ini: dibuang, supaya
            // kode URL yang sama bisa langsung dicoba lagi.
            $sisa = new Company(['id' => $data['slug']]);
            if ($sisa->database()->manager()->databaseExists($sisa->database()->getName())) {
                $sisa->database()->manager()->deleteDatabase($sisa);
            }
            Company::withoutEvents(fn () => Company::query()->whereKey($data['slug'])->delete());
            $admin->delete();
            if ($organization->wasRecentlyCreated) {
                $organization->delete();
            }

            return back()
                ->withInput($request->except('admin_password', 'admin_password_confirmation', 'setup_token'))
                ->with('error', __('Database perusahaan gagal dibuat: :pesan Pastikan pengguna MySQL di .env boleh membuat database, lalu coba lagi.', [
                    'pesan' => Str::limit($e->getMessage(), 160),
                ]));
        }

        File::delete($tokenPath);
        $request->session()->forget('setup_token_digest');
        Auth::login($admin);
        $request->session()->regenerate();

        return redirect("/c/{$company->getTenantKey()}/settings/company")
            ->with('success', __('Akun admin dan perusahaan pertama siap. Lengkapi profil perusahaan untuk mulai bekerja.'));
    }

    private function rememberSetupToken(Request $request, SetupToken $setup, #[SensitiveParameter] string $token): void
    {
        $digest = hash('sha256', $token);
        if ($setup->matches($digest)) {
            $request->session()->regenerate();
            $request->session()->put('setup_token_digest', $digest);
        }
    }
}
