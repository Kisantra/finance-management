<?php

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    private const PERMISSIONS = ['view mining reports', 'edit mining reports', 'finalize mining reports'];

    public function up(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        foreach (self::PERMISSIONS as $name) {
            Permission::firstOrCreate(['name' => $name]);
            Role::where('name', 'admin')->first()?->givePermissionTo($name);
            if ($name !== 'finalize mining reports') {
                Role::where('name', 'finance manager')->first()?->givePermissionTo($name);
            }
        }
    }

    public function down(): void
    {
        Permission::whereIn('name', self::PERMISSIONS)->get()->each->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
