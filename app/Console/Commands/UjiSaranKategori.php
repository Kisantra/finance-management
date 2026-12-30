<?php

namespace App\Console\Commands;

use App\Models\AiRequest;
use App\Models\BankTransaction;
use App\Models\Company;
use App\Models\CompanyProfile;
use App\Models\TransactionCategory;
use App\Models\User;
use App\Services\Ai\AiGateway;
use App\Services\Ai\SaranKategoriService;
use Illuminate\Console\Command;

/**
 * Ukur akurasi saran kategori dengan transaksi LAMA yang sudah berkategori: kategorinya disembunyikan,
 * saran diminta seolah transaksi itu baru dicatat (riwayat hanya transaksi sebelumnya), lalu dibandingkan.
 * Tidak mengubah data; langkah AI memanggil API sungguhan (berbiaya, tercatat di ai_requests dengan fitur
 * `uji-kategori`). Dipakai untuk memilih model (AI_SARAN_KATEGORI_MODEL) dari angka, bukan tebakan.
 *
 *   php artisan ai:uji-kategori kisantra --pengguna=admin@contoh.co.id --sampel=50
 *   php artisan ai:uji-kategori kisantra --pengguna=… --model=claude-haiku-5-5
 *   php artisan ai:uji-kategori kisantra --tanpa-ai        # riwayat saja, tanpa biaya
 */
class UjiSaranKategori extends Command
{
    private const FITUR_UJI = 'uji-kategori';

    protected $signature = 'ai:uji-kategori
        {perusahaan : Slug perusahaan}
        {--sampel=50 : Jumlah transaksi berkategori yang diuji (acak)}
        {--pengguna= : Email pengguna pemegang izin "use ai" di perusahaan itu (wajib untuk langkah AI)}
        {--model= : Timpa model untuk pengukuran ini, mis. claude-haiku-5-5}
        {--tanpa-ai : Hanya uji saran dari riwayat (tanpa memanggil API)}
        {--force : Jangan minta konfirmasi biaya}';

    protected $description = 'Ukur akurasi saran kategori dengan transaksi lama yang sudah berkategori (hanya membaca; langkah AI berbiaya).';

    public function handle(SaranKategoriService $saran): int
    {
        $company = Company::find($this->argument('perusahaan'));

        if (! $company) {
            $this->error('Perusahaan tidak ditemukan.');

            return self::FAILURE;
        }

        $pengguna = null;
        if (! $this->option('tanpa-ai')) {
            $pengguna = User::where('email', (string) $this->option('pengguna'))->first();

            if (! $pengguna) {
                $this->error('Isi --pengguna dengan email pemegang izin "use ai", atau pakai --tanpa-ai.');

                return self::FAILURE;
            }
        }

        // Model & effort fitur sungguhan, disalin ke kode fitur uji supaya lognya terpisah.
        $pengaturan = config('ai.fitur.'.SaranKategoriService::FITUR, []);
        if ($this->option('model')) {
            $pengaturan['model'] = (string) $this->option('model');
        }
        config(['ai.fitur.'.self::FITUR_UJI => $pengaturan]);

        $sebelumnya = tenant();
        $timSebelumnya = getPermissionsTeamId();

        try {
            tenancy()->initialize($company);
            setPermissionsTeamId($company->getTenantKey());
            $pengguna?->unsetRelation('roles')->unsetRelation('permissions');

            return $this->ukur($saran, $pengguna);
        } finally {
            setPermissionsTeamId($timSebelumnya);
            $sebelumnya ? tenancy()->initialize($sebelumnya) : tenancy()->end();
        }
    }

    private function ukur(SaranKategoriService $saran, ?User $pengguna): int
    {
        $sah = TransactionCategory::query()->whereIn('type', ['income', 'expense', 'financing'])->pluck('id');
        $sampel = BankTransaction::query()
            ->whereIn('category_id', $sah)
            ->whereRaw('CHAR_LENGTH(description) >= 3')
            ->inRandomOrder()
            ->limit(max(1, (int) $this->option('sampel')))
            ->get(['id', 'description', 'category_id', 'amount', 'transaction_type']);

        if ($sampel->isEmpty()) {
            $this->warn('Belum ada transaksi berkategori untuk diuji.');

            return self::SUCCESS;
        }

        $model = AiGateway::model(self::FITUR_UJI, CompanyProfile::current());
        if ($pengguna && ! $this->option('force') && ! $this->confirm(sprintf(
            'Menguji %d transaksi; yang tidak terjawab riwayat memanggil %s (perkiraan ≤ USD %s). Lanjut?',
            $sampel->count(),
            $model,
            number_format($sampel->count() * 0.012, 2, ',', '.'),
        ), true)) {
            return self::FAILURE;
        }

        $mulaiLog = (int) AiRequest::max('id');
        $hasil = ['riwayat' => [0, 0], 'ai' => [0, 0], 'kosong' => 0];
        $salah = [];
        $durasi = [];

        $this->withProgressBar($sampel, function (BankTransaction $t) use ($saran, $pengguna, &$hasil, &$salah, &$durasi) {
            $mulai = microtime(true);
            $jawab = $saran->sarankan((string) $t->description, $t->transaction_type, (int) $t->amount, $pengguna, sebelumId: $t->id, fitur: self::FITUR_UJI, pakaiAi: $pengguna !== null);
            $durasi[] = microtime(true) - $mulai;

            $s = $jawab['saran'];
            if ($s === null) {
                $hasil['kosong']++;

                return;
            }

            $benar = $s['kategori_id'] === $t->category_id;
            $hasil[$s['sumber']][$benar ? 0 : 1]++;

            if (! $benar && count($salah) < 10) {
                $salah[] = [$t->description, $this->nama($t->category_id), $this->nama($s['kategori_id']), $s['sumber']];
            }
        });

        $this->newLine(2);
        $persen = fn (int $benar, int $total): string => $total === 0 ? '-' : round($benar / $total * 100).'%';
        $log = AiRequest::query()->where('id', '>', $mulaiLog)->where('fitur', self::FITUR_UJI);
        sort($durasi);

        $this->table(['Sumber', 'Benar', 'Salah', 'Akurasi'], [
            ['Riwayat (gratis)', $hasil['riwayat'][0], $hasil['riwayat'][1], $persen($hasil['riwayat'][0], array_sum($hasil['riwayat']))],
            ["AI ({$model})", $hasil['ai'][0], $hasil['ai'][1], $persen($hasil['ai'][0], array_sum($hasil['ai']))],
            ['Tanpa saran', $hasil['kosong'], '', ''],
        ]);

        $total = $sampel->count();
        $this->line(sprintf(
            'Total: %d transaksi · benar %s · median waktu %.1f dtk · panggilan AI %d · biaya USD %s',
            $total,
            $persen($hasil['riwayat'][0] + $hasil['ai'][0], $total),
            $durasi[intdiv(count($durasi), 2)] ?? 0,
            (clone $log)->count(),
            number_format(((int) (clone $log)->sum('biaya_mikro_usd')) / 1_000_000, 4, ',', '.'),
        ));

        if ($salah !== []) {
            $this->newLine();
            $this->line('Contoh saran yang berbeda dari kategori tersimpan:');
            $this->table(['Deskripsi', 'Tersimpan', 'Disarankan', 'Sumber'], $salah);
        }

        return self::SUCCESS;
    }

    private function nama(?int $id): string
    {
        $kategori = $id ? TransactionCategory::with('parent')->find($id) : null;

        return $kategori ? trim(($kategori->parent?->label ? $kategori->parent->label.' › ' : '').$kategori->label) : '-';
    }
}
