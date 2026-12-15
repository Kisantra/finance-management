<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Saat deploy, cache konfigurasi mungkin masih berasal dari rilis sebelumnya.
        $operatorIds = config('modules.legacy_operators', config('modules.operators', []));

        if ($operatorIds === []) {
            return;
        }

        DB::transaction(function () use ($operatorIds) {
            $users = DB::table('users')
                ->whereIn('id', $operatorIds)
                ->where('status', 'active')
                ->whereNotNull('organization_id')
                ->pluck('id');

            foreach ($users as $userId) {
                $added = DB::table('platform_access_grants')->insertOrIgnore([
                    'user_id' => $userId,
                    'role' => 'module_operator',
                ]);

                if ($added) {
                    DB::table('platform_audit_events')->insert([
                        'action' => 'module_operator.granted',
                        'subject_type' => 'user',
                        'subject_id' => (string) $userId,
                        'details' => json_encode(['source' => 'legacy_migration'], JSON_THROW_ON_ERROR),
                        'created_at' => now(),
                    ]);
                }
            }
        });
    }
};
