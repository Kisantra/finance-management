<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\PermissionRegistrar;

class PermissionController extends Controller
{
    private function visiblePermissions(): Builder
    {
        return Permission::query()->when(! tenant()?->hasModule('mining'),
            fn ($query) => $query->where('name', 'not like', '% mining reports'));
    }

    public function index(Request $request): Response
    {
        abort_unless(auth()->user()->can('view permissions'), 403);

        $permissions = $this->visiblePermissions()->orderBy('name')->get();
        $roles = Role::with(['permissions' => fn ($query) => $query->whereIn('permissions.id', $permissions->modelKeys())])
            ->withCount('users')
            ->orderBy('name')
            ->get()
            ->map(fn (Role $role) => [
                'id' => $role->id,
                'name' => $role->name,
                'icon' => $role->icon ?? 'shield-check',
                'permissions_count' => $role->permissions->count(),
                'users_count' => $role->users_count,
                'permission_ids' => $role->permissions->pluck('id')->toArray(),
            ]);

        $groupedPermissions = $permissions
            ->groupBy(function (Permission $p) {
                $parts = explode(' ', $p->name, 2);

                return count($parts) > 1 ? ucwords($parts[1]) : 'Other';
            })
            ->sortKeys()
            ->map(fn ($group) => $group->map(fn (Permission $p) => [
                'id' => $p->id,
                'name' => $p->name,
            ])->values())
            ->toArray();

        $selectedRoleId = (int) $request->input('role', $roles->first()['id'] ?? 0);

        return Inertia::render('permissions/index', [
            'roles' => $roles->values(),
            'groupedPermissions' => $groupedPermissions,
            'totalPermissions' => $permissions->count(),
            'selectedRoleId' => $selectedRoleId,
            'canManagePermissions' => auth()->user()->can('manage permissions'),
        ]);
    }

    public function togglePermission(Request $request): RedirectResponse
    {
        abort_unless(auth()->user()->can('manage permissions'), 403);

        $validated = $request->validate([
            'role_id' => ['required', 'integer', 'exists:mysql.roles,id'],
            'permission_id' => ['required', 'integer', 'exists:mysql.permissions,id'],
        ]);

        $role = Role::findOrFail($validated['role_id']);
        if ($ditolak = $this->tolakJikaAdmin($role)) {
            return $ditolak;
        }
        $permission = $this->visiblePermissions()->findOrFail($validated['permission_id']);

        if ($role->permissions->contains('id', $permission->id)) {
            $role->revokePermissionTo($permission);
        } else {
            $role->givePermissionTo($permission);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return redirect()->back();
    }

    public function syncModule(Request $request): RedirectResponse
    {
        abort_unless(auth()->user()->can('manage permissions'), 403);

        $validated = $request->validate([
            'role_id' => ['required', 'integer', 'exists:mysql.roles,id'],
            'module' => ['required', 'string'],
            'action' => ['required', 'in:grant,revoke'],
        ]);

        $role = Role::findOrFail($validated['role_id']);
        if ($ditolak = $this->tolakJikaAdmin($role)) {
            return $ditolak;
        }

        $modulePermissions = $this->visiblePermissions()
            ->get()
            ->filter(function (Permission $p) use ($validated) {
                $parts = explode(' ', $p->name, 2);
                $mod = count($parts) > 1 ? ucwords($parts[1]) : 'Other';

                return $mod === $validated['module'];
            });

        if ($validated['action'] === 'grant') {
            foreach ($modulePermissions as $permission) {
                $role->givePermissionTo($permission);
            }
        } else {
            foreach ($modulePermissions as $permission) {
                $role->revokePermissionTo($permission);
            }
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return redirect()->back();
    }

    public function syncAll(Request $request): RedirectResponse
    {
        abort_unless(auth()->user()->can('manage permissions'), 403);

        $validated = $request->validate([
            'role_id' => ['required', 'integer', 'exists:mysql.roles,id'],
            'action' => ['required', 'in:grant,revoke'],
        ]);

        $role = Role::findOrFail($validated['role_id']);
        if ($ditolak = $this->tolakJikaAdmin($role)) {
            return $ditolak;
        }

        $visible = $this->visiblePermissions()->get();
        $kept = $role->permissions->diff($visible);
        $role->syncPermissions($validated['action'] === 'grant' ? $kept->merge($visible) : $kept);

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return redirect()->back();
    }

    /**
     * Role admin selalu memegang semua permission (central:sync-admin-permissions tiap
     * deploy). Mengubahnya di sini sia-sia dan berbahaya: mencabut `manage permissions`
     * dari admin mengunci semua admin keluar dari halaman ini.
     */
    private function tolakJikaAdmin(Role $role): ?RedirectResponse
    {
        return $role->name === 'admin'
            ? redirect()->back()->with('error', __('Role admin selalu memiliki semua hak akses dan tidak bisa diubah.'))
            : null;
    }

    public function destroy(Permission $permission): RedirectResponse
    {
        abort_unless(auth()->user()->can('manage permissions'), 403);
        abort_unless($this->visiblePermissions()->whereKey($permission->getKey())->exists(), 404);

        try {
            DB::transaction(function () use ($permission) {
                foreach ($permission->roles as $role) {
                    $role->revokePermissionTo($permission);
                }
                $permission->delete();
            });

            app(PermissionRegistrar::class)->forgetCachedPermissions();

            return redirect()->back()->with('success', __('Izin berhasil dihapus.'));
        } catch (\Exception $e) {
            return redirect()->back()->with('error', __('Gagal menghapus izin: :pesan', ['pesan' => $e->getMessage()]));
        }
    }
}
