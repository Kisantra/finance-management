<?php

namespace App\Console\Commands;

use App\Models\Company;
use App\Services\KesiapanDataService;
use Illuminate\Console\Command;

/**
 * Laporan kesiapan data per perusahaan sebelum fitur AI/analisis dipakai (Fase 0 fitur AI). HANYA
 * MEMBACA — aman dijalankan di produksi. Isinya dari KesiapanDataService.
 *
 *   php artisan keuangan:periksa-data                 # semua perusahaan aktif
 *   php artisan keuangan:periksa-data kisantra slu    # perusahaan tertentu (slug)
 */
class PeriksaDataKeuangan extends Command
{
    protected $signature = 'keuangan:periksa-data
        {perusahaan?* : Slug perusahaan; kosong = semua perusahaan aktif}
        {--min-bukti=500000 : Pengeluaran mulai nominal ini (Rupiah) dianggap wajib berlampiran}';

    protected $description = 'Periksa kesiapan data keuangan tiap perusahaan (invoice lewat tempo, transaksi belum diklasifikasi, pengeluaran tanpa bukti). Hanya membaca.';

    public function handle(KesiapanDataService $kesiapan): int
    {
        $slug = $this->argument('perusahaan');
        $perusahaan = Company::query()
            ->when($slug !== [], fn ($q) => $q->whereIn('id', $slug), fn ($q) => $q->where('status', 'active'))
            ->orderBy('name')
            ->get();

        if ($perusahaan->isEmpty()) {
            $this->warn('Tidak ada perusahaan yang cocok.');

            return self::FAILURE;
        }

        $minimal = max(0, (int) $this->option('min-bukti'));

        foreach ($perusahaan as $company) {
            $sebelumnya = tenant();

            try {
                tenancy()->initialize($company);
                $hasil = $kesiapan->periksa(minimalBukti: $minimal);
            } catch (\Throwable $e) {
                $this->error("{$company->name} ({$company->getTenantKey()}): gagal dibaca — {$e->getMessage()}");

                continue;
            } finally {
                $sebelumnya ? tenancy()->initialize($sebelumnya) : tenancy()->end();
            }

            $this->tampilkan($company, $hasil);
        }

        return self::SUCCESS;
    }

    /**
     * @param  array<string, mixed>  $h
     */
    private function tampilkan(Company $company, array $h): void
    {
        $rp = fn (int $n): string => 'Rp '.number_format($n, 0, ',', '.');
        $lewat = $h['lewat_tempo'];

        $this->newLine();
        $this->line("<options=bold>{$company->name}</> ({$company->getTenantKey()})");

        $baris = [
            ['Invoice belum dibayar', $h['invoice_belum_dibayar']['jumlah'], $rp($h['invoice_belum_dibayar']['sisa']), ''],
            ['  lewat jatuh tempo', $lewat['jumlah'], $rp($lewat['sisa']), $lewat['jatuh_tempo_tertua'] ? "tertua jatuh tempo {$lewat['jatuh_tempo_tertua']}" : ''],
        ];

        foreach ($lewat['umur'] as $label => $kelompok) {
            $baris[] = ["    {$label} hari", $kelompok['jumlah'], $rp($kelompok['sisa']), ''];
        }

        $baris[] = ['  lewat tempo TANPA pembayaran', $lewat['tanpa_pembayaran'], '', 'cek: pembayaran belum dicatat?'];
        $baris[] = ['Transaksi belum diklasifikasi', $h['belum_diklasifikasi']['jumlah'], $rp($h['belum_diklasifikasi']['nominal']), 'tidak masuk total Laba Rugi'];
        $baris[] = ['Transaksi tanpa kategori', $h['tanpa_kategori']['jumlah'], $rp($h['tanpa_kategori']['nominal']), ''];
        $baris[] = [
            'Pengeluaran tanpa bukti',
            $h['pengeluaran_tanpa_bukti']['jumlah'],
            $rp($h['pengeluaran_tanpa_bukti']['nominal']),
            'mulai '.$rp($h['pengeluaran_tanpa_bukti']['minimal']),
        ];

        $this->table(['Pemeriksaan', 'Jumlah', 'Nominal', 'Catatan'], $baris);
    }
}
