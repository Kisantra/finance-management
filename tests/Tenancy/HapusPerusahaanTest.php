<?php

namespace Tests\Tenancy;

use App\Models\Company;
use App\Models\Organization;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Services\DatabaseDumper;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Tests\TenancyTestCase;

/**
 * Nonaktifkan / aktifkan kembali / hapus permanen perusahaan dengan tenancy
 * SUNGGUHAN: database benar-benar dibuat dan di-drop, folder unggahan benar-benar
 * dipindahkan. Cadangan memakai pengganti DatabaseDumper (mysqldump belum tentu ada
 * di mesin), kecuali satu test yang memakai mysqldump asli bila tersedia.
 *
 * $transactCentral = false: CREATE/DROP DATABASE memicu implicit commit MySQL.
 */
class HapusPerusahaanTest extends TenancyTestCase
{
    protected bool $transactCentral = false;

    /** @var list<string> */
    private array $dibuat = [];

    /** @var list<int> */
    private array $penggunaDibuat = [];

    protected function tearDown(): void
    {
        $this->endTenancy();

        foreach ($this->dibuat as $slug) {
            DB::connection('mysql')->statement("DROP DATABASE IF EXISTS `tenant_{$slug}`");
            DB::connection('mysql')->table('company_user')->where('company_id', $slug)->delete();
            DB::connection('mysql')->table('model_has_roles')->where('company_id', $slug)->delete();
            DB::connection('mysql')->table('companies')->where('id', $slug)->delete();
            File::deleteDirectory(base_path('storage/tenant'.$slug));

            foreach (glob(base_path("storage/app/backups/hapus-{$slug}-*")) ?: [] as $folder) {
                File::deleteDirectory($folder);
            }
        }

        if ($this->penggunaDibuat !== []) {
            DB::connection('mysql')->table('company_user')->whereIn('user_id', $this->penggunaDibuat)->delete();
            DB::connection('mysql')->table('model_has_roles')->whereIn('model_id', $this->penggunaDibuat)->delete();
            DB::connection('mysql')->table('users')->whereIn('id', $this->penggunaDibuat)->delete();
        }

        parent::tearDown();
    }

    public function test_hapus_permanen_membuang_database_dan_memindahkan_unggahan_ke_cadangan(): void
    {
        $this->pakaiPengumpul();
        $slug = $this->buatPerusahaan('hps-ok', 'inactive', migrasi: true);
        $database = 'tenant_'.$slug;

        self::connectionFor($slug)->table('clients')->insert(['name' => 'Klien Satu', 'type' => 'company', 'created_at' => now(), 'updated_at' => now()]);
        File::ensureDirectoryExists(base_path("storage/tenant{$slug}/app/public/logo"));
        File::put(base_path("storage/tenant{$slug}/app/public/logo/logo.txt"), 'isi logo');

        $admin = $this->adminOrganisasi();
        $staf = $this->member($slug);
        $this->penggunaDibuat[] = $staf->id;
        $this->giveRole($staf, $slug, 'staff');

        $this->actingAs($admin)
            ->getJson("/c/{$this->slug(0)}/admin/companies/{$slug}/summary")
            ->assertOk()
            ->assertJsonPath('database', true)
            ->assertJsonPath('members', 1)
            ->assertJsonPath('clients', 1)
            ->assertJsonPath('invoices', 0);

        $this->actingAs($admin)
            ->delete("/c/{$this->slug(0)}/admin/companies/{$slug}", ['confirm_name' => 'PT Hps-ok'])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success');

        $this->assertNull(
            DB::connection('mysql')->selectOne('SELECT 1 FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?', [$database]),
            'Database perusahaan harus ikut di-drop.'
        );
        $this->assertFalse(DB::connection('mysql')->table('companies')->where('id', $slug)->exists());
        $this->assertFalse(DB::connection('mysql')->table('company_user')->where('company_id', $slug)->exists());
        $this->assertFalse(DB::connection('mysql')->table('model_has_roles')->where('company_id', $slug)->exists());
        $this->assertTrue(DB::connection('mysql')->table('company_user')->where('company_id', $this->slug(0))->exists(), 'Keanggotaan perusahaan lain tidak boleh tersentuh.');

        $folder = glob(base_path("storage/app/backups/hapus-{$slug}-*"))[0] ?? null;
        $this->assertNotNull($folder);
        $this->assertGreaterThan(0, filesize("{$folder}/{$database}.sql.gz"));
        $this->assertFileExists("{$folder}/pusat-{$slug}.json");
        $this->assertSame('isi logo', file_get_contents("{$folder}/unggahan/app/public/logo/logo.txt"));
        $this->assertDirectoryDoesNotExist(base_path("storage/tenant{$slug}"), 'Folder unggahan harus dipindahkan, bukan disalin.');
    }

    public function test_cadangan_gagal_membatalkan_semuanya(): void
    {
        $this->pakaiPengumpul(gagal: true);
        $slug = $this->buatPerusahaan('hps-gagal', 'inactive');
        $database = 'tenant_'.$slug;
        File::ensureDirectoryExists(base_path("storage/tenant{$slug}/app"));
        File::put(base_path("storage/tenant{$slug}/app/penting.txt"), 'jangan hilang');
        $anggota = $this->member($slug);
        $this->penggunaDibuat[] = $anggota->id;

        $this->actingAs($this->adminOrganisasi())
            ->delete("/c/{$this->slug(0)}/admin/companies/{$slug}", ['confirm_name' => 'PT Hps-gagal'])
            ->assertSessionHasErrors('company');

        $this->assertNotNull(DB::connection('mysql')->selectOne('SELECT 1 FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?', [$database]));
        $this->assertTrue(DB::connection('mysql')->table('companies')->where('id', $slug)->exists());
        $this->assertTrue(DB::connection('mysql')->table('company_user')->where('company_id', $slug)->exists());
        $this->assertFileExists(base_path("storage/tenant{$slug}/app/penting.txt"));
        $this->assertSame([], glob(base_path("storage/app/backups/hapus-{$slug}-*")) ?: [], 'Folder cadangan parsial harus dibuang.');
    }

    public function test_berkas_cadangan_kosong_dianggap_gagal(): void
    {
        $this->pakaiPengumpul(kosong: true);
        $slug = $this->buatPerusahaan('hps-kosong', 'failed');

        $this->actingAs($this->adminOrganisasi())
            ->delete("/c/{$this->slug(0)}/admin/companies/{$slug}", ['confirm_name' => 'PT Hps-kosong'])
            ->assertSessionHasErrors('company');

        $this->assertTrue(DB::connection('mysql')->table('companies')->where('id', $slug)->exists());
        $this->assertNotNull(DB::connection('mysql')->selectOne('SELECT 1 FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?', ['tenant_'.$slug]));
    }

    public function test_hapus_permanen_dengan_mysqldump_asli_bila_tersedia(): void
    {
        if ((new DatabaseDumper)->binary() === null) {
            $this->markTestSkipped('mysqldump tidak tersedia di mesin ini.');
        }

        $slug = $this->buatPerusahaan('hps-dump', 'failed');
        self::connectionFor($slug)->statement('CREATE TABLE contoh (id INT)');

        $this->actingAs($this->adminOrganisasi())
            ->delete("/c/{$this->slug(0)}/admin/companies/{$slug}", ['confirm_name' => 'PT Hps-dump'])
            ->assertSessionHasNoErrors();

        $folder = glob(base_path("storage/app/backups/hapus-{$slug}-*"))[0];
        $isi = (string) gzdecode((string) file_get_contents("{$folder}/tenant_{$slug}.sql.gz"));
        $this->assertStringContainsString('CREATE TABLE `contoh`', $isi);
    }

    public function test_aktifkan_kembali_menyusul_migrasi_yang_tertinggal(): void
    {
        $slug = $this->buatPerusahaan('hps-hidup', 'inactive');
        $this->assertFalse(self::connectionFor($slug)->getSchemaBuilder()->hasTable('migrations'));

        $this->actingAs($this->adminOrganisasi())
            ->post("/c/{$this->slug(0)}/admin/companies/{$slug}/activate")
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success');

        $this->assertSame('active', DB::connection('mysql')->table('companies')->where('id', $slug)->value('status'));
        $this->assertGreaterThan(50, self::connectionFor($slug)->table('migrations')->count());
    }

    public function test_aktifkan_kembali_gagal_bila_database_hilang_dan_tidak_membuatnya(): void
    {
        $slug = $this->buatPerusahaan('hps-hilang', 'inactive');
        DB::connection('mysql')->statement("DROP DATABASE `tenant_{$slug}`");

        $this->actingAs($this->adminOrganisasi())
            ->post("/c/{$this->slug(0)}/admin/companies/{$slug}/activate")
            ->assertSessionHasErrors('company');

        $this->assertSame('inactive', DB::connection('mysql')->table('companies')->where('id', $slug)->value('status'));
        $this->assertNull(DB::connection('mysql')->selectOne('SELECT 1 FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?', ['tenant_'.$slug]));
    }

    public function test_cadangan_rutin_tetap_mencakup_database_perusahaan_nonaktif(): void
    {
        $this->pakaiPengumpul();
        $slug = $this->buatPerusahaan('hps-rutin', 'inactive');
        $dir = base_path('storage/app/backups/testing-nonaktif-'.bin2hex(random_bytes(3)));

        try {
            $this->artisan('central:backup', ['--dir' => $dir])->assertExitCode(0);
            $this->assertFileExists("{$dir}/tenant_{$slug}.sql.gz", 'central:backup melewati database perusahaan nonaktif.');
        } finally {
            File::deleteDirectory($dir);
        }
    }

    // ------------------------------------------------------------------

    private function pakaiPengumpul(bool $gagal = false, bool $kosong = false): void
    {
        $this->app->instance(DatabaseDumper::class, new class($gagal, $kosong) extends DatabaseDumper
        {
            public function __construct(private bool $gagal, private bool $kosong) {}

            public function binary(): ?string
            {
                return 'mysqldump-palsu';
            }

            public function dump(string $database, string $path): ?string
            {
                if ($this->gagal) {
                    return 'disk penuh (simulasi)';
                }

                file_put_contents($path, $this->kosong ? '' : gzencode("-- cadangan palsu {$database}\n"));

                return null;
            }
        });
    }

    /** Perusahaan dengan database sungguhan; migrasi penuh hanya bila diminta (~6 detik). */
    private function buatPerusahaan(string $dasar, string $status, bool $migrasi = false): string
    {
        $slug = $dasar.'-'.bin2hex(random_bytes(2));
        $this->dibuat[] = $slug;
        self::trackSlug($slug);

        $company = Company::withoutEvents(fn () => Company::create([
            'id' => $slug,
            'organization_id' => $this->organisasi()->id,
            'name' => 'PT '.ucfirst($dasar),
            'abbreviation' => 'HP',
            'status' => $status,
        ]));
        // Nama dipakai di konfirmasi ketik: tanpa akhiran acak.
        $company->database()->manager()->createDatabase($company);

        if ($migrasi) {
            Artisan::call('tenants:migrate', ['--tenants' => [$slug], '--force' => true]);
            $this->endTenancy();
        }

        return $slug;
    }

    private function organisasi(): Organization
    {
        return Organization::firstOrCreate(
            ['slug' => 'tenancy-real-org'],
            ['name' => 'Tenancy Real Org', 'company_quota' => 100]
        );
    }

    private function adminOrganisasi(): User
    {
        $sebelumnya = getPermissionsTeamId();
        setPermissionsTeamId(null);
        Role::firstOrCreate(['name' => 'admin'])
            ->givePermissionTo(Permission::firstOrCreate(['name' => 'manage companies']));
        Role::firstOrCreate(['name' => 'staff']);
        setPermissionsTeamId($sebelumnya);

        $admin = User::factory()->create(['organization_id' => $this->organisasi()->id]);
        $this->penggunaDibuat[] = $admin->id;
        $admin->companies()->syncWithoutDetaching([$this->slug(0)]);
        $this->giveRole($admin, $this->slug(0), 'admin');

        return $admin;
    }
}
