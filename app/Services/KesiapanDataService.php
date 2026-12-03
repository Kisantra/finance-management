<?php

namespace App\Services;

use App\Models\BankTransaction;
use App\Models\Invoice;
use Illuminate\Support\Carbon;

/**
 * Kesiapan data keuangan satu perusahaan (konteks tenant aktif) sebelum dianalisis — oleh orang
 * maupun AI. Hanya membaca. Dipakai perintah `keuangan:periksa-data` dan nanti sebagai "tingkat
 * keyakinan" laporan Analisis Keuangan (docs/module/ai.md).
 *
 * Yang diperiksa:
 * - invoice belum dibayar & lewat jatuh tempo, umur piutangnya, dan yang lewat tempo tanpa satu
 *   pembayaran pun (tanda pembayaran belum dicatat, mis. data hasil impor);
 * - transaksi berkategori pemasukan/pengeluaran tanpa grup L/R (tidak masuk total Laba Rugi);
 * - transaksi tanpa kategori;
 * - pengeluaran bernilai besar tanpa lampiran bukti.
 */
class KesiapanDataService
{
    /** Batas bawah umur piutang (hari lewat jatuh tempo) per kelompok. */
    public const UMUR = ['1-30' => 1, '31-60' => 31, '61-90' => 61, '>90' => 91];

    /**
     * @return array{
     *     invoice_belum_dibayar: array{jumlah: int, sisa: int},
     *     lewat_tempo: array{jumlah: int, sisa: int, tanpa_pembayaran: int, jatuh_tempo_tertua: ?string, umur: array<string, array{jumlah: int, sisa: int}>},
     *     belum_diklasifikasi: array{jumlah: int, nominal: int},
     *     tanpa_kategori: array{jumlah: int, nominal: int},
     *     pengeluaran_tanpa_bukti: array{jumlah: int, nominal: int, minimal: int}
     * }
     */
    public function periksa(?Carbon $hariIni = null, int $minimalBukti = 500_000): array
    {
        $hariIni = ($hariIni ?? Carbon::today())->copy()->startOfDay();

        $belumDibayar = Invoice::query()
            ->whereIn('status', DashboardStatsService::PENDING)
            ->get(['id', 'due_date']);

        $lewat = $belumDibayar->filter(fn (Invoice $invoice) => $invoice->due_date !== null && $invoice->due_date->lt($hariIni));

        $umur = [];
        $batas = array_values(self::UMUR);
        foreach (array_keys(self::UMUR) as $i => $label) {
            $kelompok = $lewat->filter(function (Invoice $invoice) use ($hariIni, $batas, $i) {
                $hari = (int) $invoice->due_date->diffInDays($hariIni);

                return $hari >= $batas[$i] && (! isset($batas[$i + 1]) || $hari < $batas[$i + 1]);
            });
            $umur[$label] = ['jumlah' => $kelompok->count(), 'sisa' => Invoice::outstandingTotal($kelompok->pluck('id'))];
        }

        $belumDiklasifikasi = BankTransaction::query()
            ->whereHas('category', fn ($q) => $q->whereIn('type', ['income', 'expense'])->whereNull('pl_group'));

        $tanpaBukti = BankTransaction::query()
            ->where('transaction_type', 'debit')
            ->where('amount', '>=', $minimalBukti)
            ->whereNull('attachment_path')
            ->whereHas('category', fn ($q) => $q->where('type', 'expense'));

        return [
            'invoice_belum_dibayar' => [
                'jumlah' => $belumDibayar->count(),
                'sisa' => Invoice::outstandingTotal($belumDibayar->pluck('id')),
            ],
            'lewat_tempo' => [
                'jumlah' => $lewat->count(),
                'sisa' => Invoice::outstandingTotal($lewat->pluck('id')),
                'tanpa_pembayaran' => Invoice::query()->whereIn('id', $lewat->pluck('id'))->whereDoesntHave('payments')->count(),
                'jatuh_tempo_tertua' => $lewat->min('due_date')?->toDateString(),
                'umur' => $umur,
            ],
            'belum_diklasifikasi' => [
                'jumlah' => (clone $belumDiklasifikasi)->count(),
                'nominal' => (int) (clone $belumDiklasifikasi)->sum('amount'),
            ],
            'tanpa_kategori' => [
                'jumlah' => BankTransaction::query()->whereNull('category_id')->count(),
                'nominal' => (int) BankTransaction::query()->whereNull('category_id')->sum('amount'),
            ],
            'pengeluaran_tanpa_bukti' => [
                'jumlah' => (clone $tanpaBukti)->count(),
                'nominal' => (int) (clone $tanpaBukti)->sum('amount'),
                'minimal' => $minimalBukti,
            ],
        ];
    }
}
