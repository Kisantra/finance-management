<?php

namespace App\Http\Controllers\Platform;

use App\Http\Controllers\ChooseCompanyController;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\SystemOwnerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class SystemOwnershipController extends Controller
{
    private const CLAIM_SESSION_KEY = 'system_owner.claim_digest';

    public function showClaim(Request $request, SystemOwnerService $ownership): Response
    {
        $digest = $request->session()->get(self::CLAIM_SESSION_KEY);
        $available = is_string($digest) && $ownership->canClaimStaged($digest);
        $user = $request->user();

        return Inertia::render('platform/claim', [
            'available' => $available,
            'account' => $available && $user ? [
                'name' => $user->name,
                'email' => $user->email,
                'active' => $user->isActive(),
            ] : null,
        ])->toResponse($request)->header('Cache-Control', 'private, no-store');
    }

    public function stageClaim(Request $request, SystemOwnerService $ownership): Response
    {
        $body = $request->isJson() ? $request->json() : $request->request;
        $token = $body->all()['claim_token'] ?? null;
        $body->remove('claim_token');
        $request->session()->forget(self::CLAIM_SESSION_KEY);

        if (! is_string($token) || ! preg_match('/\A[a-f0-9]{64}\z/', $token) || ! $ownership->canClaim($token)) {
            return response()->noContent(422)->header('Cache-Control', 'private, no-store');
        }

        $request->session()->put(self::CLAIM_SESSION_KEY, hash('sha256', $token));

        return response()->noContent()->header('Cache-Control', 'private, no-store');
    }

    public function continueClaim(): RedirectResponse
    {
        return redirect()->route('platform.claim.show');
    }

    public function switchClaimAccount(Request $request, SystemOwnerService $ownership): RedirectResponse
    {
        $digest = $request->session()->get(self::CLAIM_SESSION_KEY);
        if (! is_string($digest) || ! $ownership->canClaimStaged($digest)) {
            return redirect()->route('platform.claim.show');
        }

        $this->endSession($request);
        $request->session()->put(self::CLAIM_SESSION_KEY, $digest);
        $request->session()->put('url.intended', route('platform.claim.show'));

        return redirect()->route('login');
    }

    public function claim(Request $request, SystemOwnerService $ownership, ChooseCompanyController $dashboard): RedirectResponse
    {
        $request->validate(['confirm' => ['accepted']]);
        $digest = $request->session()->get(self::CLAIM_SESSION_KEY);

        if (! is_string($digest)) {
            throw ValidationException::withMessages(['owner' => __('Tautan aktivasi tidak tersedia. Buka kembali tautan dari operator server.')]);
        }

        $ownership->claimStaged($request->user(), $digest);
        $request->session()->forget([self::CLAIM_SESSION_KEY, 'url.intended']);
        $request->session()->regenerate();
        Inertia::clearHistory();

        return $dashboard($request)->with('success', __('Kepemilikan sistem telah diaktifkan.'));
    }

    public function index(Request $request, SystemOwnerService $ownership): Response
    {
        $owner = $request->user();
        abort_unless($ownership->isOwner($owner), 403);

        return Inertia::render('platform/ownership/index', [
            'owner' => $owner->only(['name', 'email']),
            'history' => $ownership->history(),
        ])->toResponse($request)->header('Cache-Control', 'private, no-store');
    }

    public function candidates(Request $request, SystemOwnerService $ownership): JsonResponse
    {
        abort_unless($ownership->isOwner($request->user()), 403);
        $validated = $request->validate(['search' => ['required', 'string', 'min:2', 'max:100']]);
        $search = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $validated['search']).'%';

        $accounts = User::query()
            ->where('status', 'active')
            ->whereKeyNot($request->user()->getKey())
            ->where(fn ($query) => $query
                ->whereRaw("name LIKE ? ESCAPE '!'", [$search])
                ->orWhereRaw("email LIKE ? ESCAPE '!'", [$search]))
            ->orderBy('name')
            ->orderBy('id')
            ->limit(12)
            ->get(['id', 'name', 'email']);

        return response()->json($accounts)->header('Cache-Control', 'private, no-store');
    }

    public function transfer(Request $request, SystemOwnerService $ownership, ChooseCompanyController $dashboard): RedirectResponse
    {
        $actor = $request->user();
        abort_unless($ownership->isOwner($actor), 403);
        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'min:1'],
            'password' => ['required', 'string', 'current_password:web'],
        ]);

        $target = User::query()->find($validated['user_id']);
        if (! $target) {
            throw ValidationException::withMessages(['owner' => __('Akun penerima tidak tersedia. Pilih akun aktif lain.')]);
        }

        $ownership->transfer($actor, $target);
        $message = __('Kepemilikan sistem telah dialihkan.');
        Inertia::clearHistory();

        $actor = $actor->fresh();
        if ($actor && ($actor->isPlatformAdmin() || $actor->accessibleCompanies()->exists())) {
            Auth::setUser($actor);

            return $dashboard($request)->with('success', $message);
        }

        $this->endSession($request);

        return redirect()->route('login')->with('status', $message);
    }

    private function endSession(Request $request): void
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        Inertia::clearHistory();
    }
}
