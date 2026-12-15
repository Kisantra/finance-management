<?php

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\User;
use App\Services\SystemOwnerService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Testing\PendingCommand;
use PHPUnit\Framework\Attributes\DataProvider;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

/**
 * Instalasi baru mentok: database pusat yang baru dimigrasi tidak punya user,
 * sehingga tidak ada yang bisa login, sementara satu-satunya jalan membuat
 * perusahaan menuntut admin yang sudah login. central:bootstrap memutus
 * lingkaran itu — ditemukan saat melatih jalur "server baru".
 */
class CentralBootstrapTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Role::findOrCreate('admin', 'web');
    }

    /**
     * @param  array<string, string|bool|null>  $tambahan
     */
    private function jalankan(array $tambahan = []): PendingCommand
    {
        return $this->artisan('central:bootstrap', array_merge([
            '--organization' => 'Nusantara Group',
            '--name' => 'Admin Nusantara',
            '--email' => 'admin@nusantara.test',
            '--password' => 'RahasiaBaru2026!',
        ], $tambahan));
    }

    public function test_membuat_organization_dan_admin_pertama(): void
    {
        $this->jalankan(['--quota' => '5'])->assertSuccessful();

        $organization = Organization::where('slug', 'nusantara-group')->firstOrFail();
        $this->assertSame(5, $organization->company_quota);

        $admin = User::where('email', 'admin@nusantara.test')->firstOrFail();
        $this->assertSame($organization->id, $admin->organization_id);
        $this->assertTrue($admin->isPlatformAdmin());
        $this->assertTrue(app(SystemOwnerService::class)->isOwner($admin));
        $this->assertDatabaseCount('platform_access_grants', 0);
        $this->assertTrue(
            Hash::check('RahasiaBaru2026!', $admin->password),
            'Admin pertama harus bisa login dengan sandi yang diberikan operator.'
        );
    }

    /** @return array<string, array{string}> */
    public static function lingkunganPengembangan(): array
    {
        return [
            'local' => ['local'],
            'development' => ['development'],
            'testing' => ['testing'],
        ];
    }

    #[DataProvider('lingkunganPengembangan')]
    public function test_memakai_kredensial_default_di_lingkungan_pengembangan(string $env): void
    {
        $this->app->detectEnvironment(fn () => $env);
        config(['app.url' => 'http://127.0.0.1:8263']);

        $this->jalankan(['--akun-qc' => true, '--email' => null, '--password' => null])
            ->doesntExpectOutputToContain('password')
            ->assertSuccessful();

        $this->app->detectEnvironment(fn () => 'testing');
        $admin = User::where('email', 'admin@gmail.com')->sole();
        $this->post('/login', ['email' => $admin->email, 'password' => 'password'])
            ->assertRedirect(route('choose-company', absolute: false));
        $this->assertAuthenticatedAs($admin);
    }

    public function test_email_kustom_tetap_meminta_sandi(): void
    {
        config(['app.url' => 'http://127.0.0.1:8263']);

        $this->jalankan(['--akun-qc' => true, '--password' => null])
            ->expectsQuestion('Sandi admin pertama', 'SandiKustom2026!')
            ->assertSuccessful();

        $admin = User::where('email', 'admin@nusantara.test')->sole();
        $this->assertTrue(Hash::check('SandiKustom2026!', $admin->password));
    }

    public function test_pengembangan_meminta_kredensial_tanpa_opsi_akun_qc(): void
    {
        $this->app->detectEnvironment(fn () => 'development');

        $this->jalankan(['--email' => null, '--password' => null])
            ->expectsQuestion('Email admin pertama', 'admin@nusantara.test')
            ->expectsQuestion('Sandi admin pertama', 'SandiPengembangan2026!')
            ->assertSuccessful();

        $admin = User::sole();
        $this->assertSame('admin@nusantara.test', $admin->email);
        $this->assertTrue(Hash::check('SandiPengembangan2026!', $admin->password));
    }

    /** @return array<string, array{string, string, string}> */
    public static function lingkunganBukanQcLokal(): array
    {
        return [
            'produksi' => ['production', 'http://127.0.0.1:8263', '127.0.0.1'],
            'staging' => ['staging', 'http://127.0.0.1:8263', '127.0.0.1'],
            'url eksternal' => ['development', 'https://staging.example.test', '127.0.0.1'],
            'db eksternal' => ['development', 'http://127.0.0.1:8263', 'database.example.test'],
        ];
    }

    #[DataProvider('lingkunganBukanQcLokal')]
    public function test_opsi_akun_qc_ditolak_di_luar_lingkungan_qc_lokal(string $env, string $url, string $host): void
    {
        $this->app->detectEnvironment(fn () => $env);
        $centralConnection = config('tenancy.database.central_connection');
        config([
            'app.url' => $url,
            'database.connections.penolakan_qc' => [
                'driver' => 'mysql',
                'host' => $host,
                'database' => 'qcfixture_central',
            ],
            'tenancy.database.central_connection' => 'penolakan_qc',
        ]);

        $this->jalankan(['--akun-qc' => true, '--email' => null, '--password' => null])
            ->expectsOutput('Opsi --akun-qc memerlukan lingkungan pengembangan, APP_URL loopback, dan koneksi database lokal.')
            ->assertFailed();

        config(['tenancy.database.central_connection' => $centralConnection]);
        $this->assertSame(0, User::count());
    }

    public function test_produksi_meminta_kedua_kredensial(): void
    {
        $this->app->detectEnvironment(fn () => 'production');

        $this->jalankan(['--email' => null, '--password' => null])
            ->expectsQuestion('Email admin pertama', 'admin@nusantara.test')
            ->expectsQuestion('Sandi admin pertama', 'SandiProduksi2026!')
            ->assertSuccessful();

        $admin = User::sole();
        $this->assertSame('admin@nusantara.test', $admin->email);
        $this->assertTrue(Hash::check('SandiProduksi2026!', $admin->password));
    }

    public function test_tanpa_admin_hanya_membuat_organization_dan_idempoten(): void
    {
        $opsi = ['--organization' => 'Kisantra Group', '--quota' => '3', '--tanpa-admin' => true];

        $this->artisan('central:bootstrap', $opsi)->assertSuccessful();
        $this->artisan('central:bootstrap', $opsi)->assertSuccessful();

        $this->assertSame(1, Organization::where('slug', 'kisantra-group')->count());
        $this->assertSame(3, Organization::where('slug', 'kisantra-group')->value('company_quota'));
        $this->assertSame(0, User::count(),
            'Cutover tidak boleh membuat akun: ID user lama harus tetap kosong untuk central:import-users.');
        $this->assertNull(app(SystemOwnerService::class)->ownerId());
    }

    public function test_menolak_jalan_bila_sudah_ada_user(): void
    {
        $existing = User::factory()->create(['email' => 'admin@gmail.com']);
        config(['app.url' => 'http://127.0.0.1:8263']);

        $this->jalankan()->assertFailed();
        $this->jalankan(['--akun-qc' => true, '--email' => null, '--password' => null])->assertFailed();

        $this->assertSame($existing->password, $existing->fresh()->password);
        $this->assertNull(User::where('email', 'admin@nusantara.test')->first(),
            'Database yang sudah terisi tidak boleh disentuh — itu jalur adopt-database, bukan bootstrap.');
    }

    public function test_menolak_bila_role_admin_belum_diseed(): void
    {
        Role::query()->delete();

        $this->jalankan()->assertFailed();

        $this->assertSame(0, Organization::where('slug', 'nusantara-group')->count(),
            'Gagal di tengah jalan lebih buruk daripada tidak mulai: organization tidak boleh terbentuk.');
    }

    public function test_sandi_lemah_ditolak(): void
    {
        $this->jalankan(['--password' => 'abc'])->assertFailed();

        $this->assertSame(0, User::count());
    }
}
