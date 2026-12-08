<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Pemindai `tests/design-check.mjs` harus menolak pola yang melanggar design system Obsidian
 * dan meloloskan pemakaian yang sah, diuji pada berkas contoh di tests/Fixtures/design-pemindai.
 */
class PemindaiDesainTest extends TestCase
{
    /**
     * @return array{0: int, 1: string}
     */
    private function jalankanPemindai(string $argumen = ''): array
    {
        $akar = dirname(__DIR__, 2);
        $keluaran = [];
        $kode = 0;
        exec(
            'cd '.escapeshellarg($akar).' && node tests/design-check.mjs --root tests/Fixtures/design-pemindai '.$argumen.' 2>&1',
            $keluaran,
            $kode,
        );

        return [$kode, implode("\n", $keluaran)];
    }

    /**
     * Bagian keluaran untuk satu berkas contoh (dari judulnya sampai berkas berikutnya).
     */
    private function bagianBerkas(string $keluaran, string $berkas): string
    {
        $mulai = strpos($keluaran, 'resources/js/'.$berkas);
        if ($mulai === false) {
            return '';
        }
        $sisa = substr($keluaran, $mulai + 1);
        $akhir = strpos($sisa, "\nresources/js/");
        $akhirRingkasan = strpos($sisa, "\nDipindai:");

        return substr($sisa, 0, min($akhir === false ? PHP_INT_MAX : $akhir, $akhirRingkasan === false ? PHP_INT_MAX : $akhirRingkasan));
    }

    public function test_setiap_aturan_menolak_pola_terlarang(): void
    {
        [$kode, $keluaran] = $this->jalankanPemindai();
        $this->assertSame(1, $kode, $keluaran);

        $bagian = $this->bagianBerkas($keluaran, 'pages/pelanggaran.tsx');
        $harapan = [
            'D1-dark', 'D2-palet', 'D3-hex', 'D4-radius',
            'D5-select', 'D5-date', 'D5-file', 'D5-color', 'D5-range', 'D5-checkbox', 'D5-radio',
            'D5-input', 'D5-textarea', 'D5-button', 'D5-hr', 'D5-table', 'D5-label', 'D5-title',
        ];
        foreach ($harapan as $aturan) {
            $this->assertStringContainsString($aturan, $bagian, "Aturan {$aturan} tidak menangkap contohnya");
        }
        $this->assertStringContainsString('`text-zinc-500`', $bagian);
        $this->assertStringContainsString('`bg-white`', $bagian);
        $this->assertStringContainsString('`rounded-t-[10px]`', $bagian);
        $this->assertStringContainsString('Combobox (@/components/ui/combobox)', $bagian);
    }

    public function test_pemakaian_sah_tidak_memicu_galat(): void
    {
        [, $keluaran] = $this->jalankanPemindai();

        $this->assertSame('', $this->bagianBerkas($keluaran, 'pages/sah.tsx'), 'Pemakaian sah ikut ditolak');
    }

    public function test_komponen_ui_boleh_elemen_mentah_tetapi_token_tetap_berlaku(): void
    {
        [, $keluaran] = $this->jalankanPemindai();
        $bagian = $this->bagianBerkas($keluaran, 'components/ui/primitif.tsx');

        $this->assertStringContainsString('D4-radius', $bagian);
        $this->assertStringNotContainsString('D5-', $bagian);
    }

    public function test_pembungkus_tabel_dikecualikan_tetapi_berkas_shared_lain_tidak(): void
    {
        [, $keluaran] = $this->jalankanPemindai();

        $this->assertSame('', $this->bagianBerkas($keluaran, 'components/shared/data-table.tsx'));
        $this->assertStringContainsString('D5-table', $this->bagianBerkas($keluaran, 'components/shared/lain.tsx'));
    }

    public function test_pengecualian_tanpa_alasan_adalah_galat(): void
    {
        [, $keluaran] = $this->jalankanPemindai();

        $this->assertStringContainsString('D0-abaikan', $this->bagianBerkas($keluaran, 'pages/tanpa-alasan.tsx'));
    }

    public function test_halaman_panduan_ikut_dipindai(): void
    {
        [, $keluaran] = $this->jalankanPemindai();

        $this->assertStringContainsString('D1-dark', $this->bagianBerkas($keluaran, 'pages/guide/panduan.tsx'));
    }

    public function test_baseline_membekukan_pelanggaran_lama_dan_menolak_yang_melebihinya(): void
    {
        $akar = dirname(__DIR__, 2);
        $baseline = tempnam(sys_get_temp_dir(), 'dsb');
        $this->assertNotFalse($baseline);

        try {
            $jalankan = function (int $dibekukan) use ($akar, $baseline): int {
                file_put_contents($baseline, json_encode(['versi' => 1, 'berkas' => ['pages/guide/panduan.tsx' => ['D1-dark' => $dibekukan]]]));
                $keluaran = [];
                $kode = 0;
                exec('cd '.escapeshellarg($akar).' && node tests/design-check.mjs --root tests/Fixtures/design-pemindai --baseline '.escapeshellarg($baseline).' --scope pages/guide 2>&1', $keluaran, $kode);

                return $kode;
            };

            $this->assertSame(0, $jalankan(1), 'Pelanggaran yang dibekukan tidak boleh menggagalkan');
            $this->assertSame(1, $jalankan(0), 'Pelanggaran di luar baseline harus gagal');
        } finally {
            unlink($baseline);
        }
    }

    public function test_perbarui_baseline_menolak_menaikkan_angka(): void
    {
        $akar = dirname(__DIR__, 2);
        $baseline = tempnam(sys_get_temp_dir(), 'dsb');
        $this->assertNotFalse($baseline);
        file_put_contents($baseline, json_encode(['versi' => 1, 'berkas' => ['pages/sah.tsx' => ['D1-dark' => 1]]]));

        try {
            $keluaran = [];
            $kode = 0;
            exec('cd '.escapeshellarg($akar).' && node tests/design-check.mjs --root tests/Fixtures/design-pemindai --baseline '.escapeshellarg($baseline).' --perbarui-baseline 2>&1', $keluaran, $kode);
            $this->assertSame(1, $kode, implode("\n", $keluaran));
        } finally {
            unlink($baseline);
        }
    }
}
