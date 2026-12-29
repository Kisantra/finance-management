<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;
use Symfony\Component\Process\Process;

/**
 * deploy.sh berhenti sebelum menulis apa pun bila dijalankan root di folder milik akun lain, atau bila ada
 * folder yang tidak bisa ditulisi akun yang menjalankannya.
 *
 * Kejadian 2026-12-03: deploy sebelumnya dijalankan root, folder baru menjadi milik root, lalu deploy sebagai
 * akun situs gagal di `git merge` ("unable to unlink old ...: Permission denied") saat situs sudah maintenance.
 */
class PenjagaAkunDeployTest extends TestCase
{
    private string $sandbox;

    protected function setUp(): void
    {
        parent::setUp();

        if (PHP_OS_FAMILY !== 'Linux') {
            $this->markTestSkipped('Izin berkas POSIX dan GNU find hanya ada di Linux.');
        }
        if (posix_geteuid() === 0) {
            $this->markTestSkipped('Root selalu boleh menulis, jadi penjaga tidak bisa diuji sebagai root.');
        }

        $this->sandbox = sys_get_temp_dir().'/deploy-penjaga-'.bin2hex(random_bytes(4));
        mkdir($this->sandbox.'/resources/js/pages/group/components', 0755, true);
        mkdir($this->sandbox.'/deploy');
        copy(dirname(__DIR__, 2).'/deploy/deploy.sh', $this->sandbox.'/deploy/deploy.sh');
        touch($this->sandbox.'/artisan');
        file_put_contents(
            $this->sandbox.'/.env',
            "DB_CONNECTION=mysql\nDB_HOST=127.0.0.1\nDB_PORT=1\nDB_DATABASE=tidak_ada\nDB_USERNAME=tidak_ada\nDB_PASSWORD=\n",
        );
    }

    protected function tearDown(): void
    {
        if (isset($this->sandbox) && is_dir($this->sandbox)) {
            (new Process(['chmod', '-R', 'u+w', $this->sandbox]))->run();
            (new Process(['rm', '-rf', $this->sandbox]))->run();
        }

        parent::tearDown();
    }

    public function test_folder_yang_tidak_bisa_ditulis_menghentikan_deploy_sebelum_apa_pun_berubah(): void
    {
        chmod($this->sandbox.'/resources/js/pages/group/components', 0555);

        $deploy = $this->deploy();
        $keluaran = $deploy->getOutput().$deploy->getErrorOutput();

        $this->assertSame(1, $deploy->getExitCode(), $keluaran);
        $this->assertStringContainsString('./resources/js/pages/group/components', $keluaran);
        $this->assertStringContainsString('chown -R', $keluaran);
        $this->assertDirectoryDoesNotExist($this->sandbox.'/storage/logs', 'Penjaga harus berhenti sebelum log dibuat.');
    }

    public function test_folder_yang_bisa_ditulis_melewati_penjaga(): void
    {
        $deploy = $this->deploy();
        $keluaran = $deploy->getOutput().$deploy->getErrorOutput();

        $this->assertStringNotContainsString('tidak bisa menulis', $keluaran);
        $this->assertStringNotContainsString('sebagai root', $keluaran);
        $this->assertStringContainsString('Tidak bisa memeriksa database', $keluaran, 'Skrip harus sampai ke pemeriksaan database.');
    }

    public function test_root_ditolak_bila_folder_aplikasi_milik_akun_lain(): void
    {
        mkdir($this->sandbox.'/bin');
        file_put_contents(
            $this->sandbox.'/bin/id',
            "#!/bin/sh\nif [ \"\$1\" = \"-u\" ]; then echo 0; else exec /usr/bin/id \"\$@\"; fi\n",
        );
        chmod($this->sandbox.'/bin/id', 0755);
        $pemilik = posix_getpwuid(fileowner($this->sandbox))['name'];

        $deploy = $this->deploy(['PATH' => $this->sandbox.'/bin:'.getenv('PATH')]);
        $keluaran = $deploy->getOutput().$deploy->getErrorOutput();

        $this->assertSame(1, $deploy->getExitCode(), $keluaran);
        $this->assertStringContainsString("su - {$pemilik}", $keluaran);
        $this->assertDirectoryDoesNotExist($this->sandbox.'/storage/logs', 'Penjaga harus berhenti sebelum log dibuat.');
    }

    /**
     * Jalankan salinan deploy.sh di folder percobaan. DEPLOY_SELF_UPDATED mematikan pembaruan mandiri
     * (folder percobaan bukan repo git).
     *
     * @param  array<string, string>  $env
     */
    private function deploy(array $env = []): Process
    {
        $deploy = new Process(['bash', 'deploy.sh', '--yes'], $this->sandbox.'/deploy', ['DEPLOY_SELF_UPDATED' => '1'] + $env);
        $deploy->setTimeout(60);
        $deploy->run();

        return $deploy;
    }
}
