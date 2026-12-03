<?php

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    /**
     * Izin memakai fitur AI (Claude API) — bawaannya admin & finance manager. Setiap panggilan
     * memakan biaya, jadi peran lain (mis. staff untuk baca struk) diberi lewat Izin & Peran atau
     * migrasi fitur yang membutuhkannya. Migration central.
     */
    public function up(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        Permission::firstOrCreate(['name' => 'use ai']);

        foreach (['admin', 'finance manager'] as $nama) {
            Role::where('name', $nama)->first()?->givePermissionTo('use ai');
        }
    }

    public function down(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        foreach (['admin', 'finance manager'] as $nama) {
            Role::where('name', $nama)->first()?->revokePermissionTo('use ai');
        }

        Permission::where('name', 'use ai')->delete();
    }
};
