<?php

namespace App\Http\Controllers\Admin;

use App\Exceptions\PlatformAccessException;
use App\Http\Controllers\Controller;
use App\Models\PlatformAccessGrant;
use App\Models\User;
use App\Services\PlatformAccessService;
use App\Services\SystemOwnerService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PlatformAdminController extends Controller
{
    public function index(Request $request, PlatformAccessService $access): Response
    {
        $ownerId = app(SystemOwnerService::class)->ownerId();
        $self = $request->user()->id;
        $hasActiveOwner = $access->hasActiveSystemOwner();
        $admins = User::query()->whereHas('platformAccessGrants', fn ($query) => $query->where('role', PlatformAccessGrant::ADMIN))
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'status']);
        $activeCount = $admins->filter(fn (User $user) => $user->isActive())->count();
        $candidates = User::query()->where('status', 'active')
            ->when($ownerId !== null, fn ($query) => $query->whereKeyNot($ownerId))
            ->whereDoesntHave('platformAccessGrants', fn ($query) => $query->where('role', PlatformAccessGrant::ADMIN))
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        return Inertia::render('admin/platform-admins/index', [
            'admins' => $admins->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'canRevoke' => ($user->getKey() !== $ownerId || $self === $ownerId)
                    && (! $user->isActive() || $activeCount > 1 || $hasActiveOwner),
            ]),
            'candidates' => $candidates,
        ]);
    }

    public function store(Request $request, PlatformAccessService $access): RedirectResponse
    {
        $validated = $request->validate(['user_id' => ['required', 'integer', 'min:1']]);

        try {
            $access->grant((int) $validated['user_id'], 'web', $request->user());
        } catch (PlatformAccessException $exception) {
            throw ValidationException::withMessages(['user_id' => $exception->getMessage()]);
        }

        return back()->with('success', __('Akses Platform Admin diberikan.'));
    }

    public function destroy(Request $request, User $user, PlatformAccessService $access): RedirectResponse
    {
        try {
            $access->revoke($user->id, 'web', $request->user());
        } catch (PlatformAccessException $exception) {
            throw ValidationException::withMessages(['user_id' => $exception->getMessage()]);
        }

        $message = __('Akses Platform Admin dicabut.');

        if ($request->user()->isNot($user)) {
            return back()->with('success', $message);
        }

        if ($user->isSystemOwner()) {
            return redirect()->route('platform.features.index')->with('success', $message);
        }

        if ($user->accessibleCompanies()->exists()) {
            return redirect()->route('choose-company')->with('success', $message);
        }

        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login')->with('success', $message);
    }
}
