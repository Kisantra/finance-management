<?php

namespace App\Services\Ai;

use App\Models\BankTransaction;
use App\Models\TransactionCategory;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Saran kategori untuk transaksi yang sedang dicatat (dialog Catat Pemasukan/Pengeluaran).
 *
 * 1. RIWAYAT dulu (gratis, tanpa AI): transaksi lama searah yang deskripsinya sama/mirip. Disarankan
 *    bila minimal 2 kecocokan dan ≥ 75% di antaranya berkategori sama.
 * 2. AI bila riwayat tidak cukup dan AI tersedia untuk pengguna ini: Claude memilih SATU kategori dari
 *    opsi pemilih yang sama dengan dialog (TransactionCategory::opsiPemilih) — dipatok lewat enum skema,
 *    jadi tidak bisa mengarang kategori — dengan contoh transaksi lama yang paling mirip.
 *
 * Hasilnya usulan; dialog menampilkannya dan pengguna menekan "Pakai".
 */
class SaranKategoriService
{
    public const FITUR = 'saran-kategori';

    /** Kata yang tidak membedakan kategori: kata hubung, bulan, kata "bayar/transfer" yang umum. */
    private const KATA_UMUM = [
        'dan', 'atau', 'ke', 'dari', 'untuk', 'utk', 'di', 'yang', 'dengan', 'dgn', 'via', 'oleh', 'atas', 'nama', 'per',
        'the', 'for', 'and', 'from', 'pembayaran', 'bayar', 'byr', 'biaya', 'tagihan', 'bulan', 'bln', 'tahun', 'thn',
        'januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember',
        'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'agu', 'agt', 'aug', 'sep', 'okt', 'oct', 'nov', 'des', 'dec',
    ];

    /** Berapa transaksi lama terakhir yang dibandingkan. */
    private const BATAS_RIWAYAT = 1000;

    public function __construct(private readonly AiGateway $ai) {}

    /**
     * @param  'credit'|'debit'  $tipe
     * @param  int|null  $sebelumId  hanya bandingkan dengan transaksi ber-id lebih kecil (pengukuran ai:uji-kategori)
     * @param  string  $fitur  kode fitur untuk AiGateway (log & penimpaan model)
     * @param  bool  $pakaiAi  false = hanya riwayat, AI tidak pernah dipanggil (ai:uji-kategori --tanpa-ai)
     * @return array{saran: array{kategori_id: int, sumber: 'riwayat'|'ai', cocok: int, contoh: ?string, alasan: ?string, keyakinan: ?string}|null, galat: ?string}
     */
    public function sarankan(string $deskripsi, string $tipe, int $jumlah = 0, ?User $pengguna = null, ?int $sebelumId = null, string $fitur = self::FITUR, bool $pakaiAi = true): array
    {
        $opsi = $this->opsi($tipe);
        $riwayat = $this->riwayat($tipe, $opsi->keys()->all(), $sebelumId);
        $mirip = $this->urutkanMirip($deskripsi, $riwayat);

        if ($dariRiwayat = $this->dariRiwayat($mirip)) {
            return ['saran' => $dariRiwayat, 'galat' => null];
        }

        if (! $pakaiAi || $opsi->isEmpty() || ! $this->ai->tersedia($pengguna)) {
            return ['saran' => null, 'galat' => null];
        }

        try {
            return ['saran' => $this->dariAi($deskripsi, $tipe, $jumlah, $opsi, $mirip, $riwayat, $pengguna, $fitur), 'galat' => null];
        } catch (AiTidakTersedia $e) {
            return ['saran' => null, 'galat' => $e->getMessage()];
        }
    }

    /** Deskripsi yang dinormalkan menjadi kumpulan kata pembeda (huruf kecil, tanpa angka/tanda baca/kata umum). */
    public static function kata(string $deskripsi): array
    {
        $teks = Str::of($deskripsi)->lower()->ascii()->replaceMatches('/[^a-z]+/', ' ')->squish()->value();

        return collect(explode(' ', $teks))
            ->filter(fn (string $kata) => strlen($kata) >= 3 && ! in_array($kata, self::KATA_UMUM, true))
            ->unique()
            ->values()
            ->all();
    }

    /**
     * Kategori yang boleh dipilih di dialog untuk arah ini, dengan jalur "Induk › Anak".
     *
     * @return Collection<int, array{id: int, nama: string}>
     */
    private function opsi(string $tipe): Collection
    {
        $induk = null;
        $hasil = collect();

        foreach (TransactionCategory::opsiPemilih($tipe) as $opsi) {
            if (! empty($opsi['disabled'])) {
                $induk = $opsi['label'];

                continue;
            }

            $nama = preg_replace('/^↳\s*/u', '', (string) $opsi['label']);
            $hasil->put((int) $opsi['value'], ['id' => (int) $opsi['value'], 'nama' => $induk ? "{$induk} › {$nama}" : $nama]);
        }

        return $hasil;
    }

    /**
     * @param  list<int>  $kategoriBoleh
     * @return Collection<int, BankTransaction>
     */
    private function riwayat(string $tipe, array $kategoriBoleh, ?int $sebelumId): Collection
    {
        if ($kategoriBoleh === []) {
            return collect();
        }

        return BankTransaction::query()
            ->where('transaction_type', $tipe)
            ->whereIn('category_id', $kategoriBoleh)
            ->when($sebelumId, fn ($q) => $q->where('id', '<', $sebelumId))
            ->latest('transaction_date')
            ->latest('id')
            ->limit(self::BATAS_RIWAYAT)
            ->get(['id', 'description', 'category_id', 'amount']);
    }

    /**
     * Transaksi lama dengan skor kemiripan > 0, paling mirip dulu. Skor = irisan/gabungan kata
     * pembeda (1 = kata pembedanya persis sama).
     *
     * @param  Collection<int, BankTransaction>  $riwayat
     * @return Collection<int, array{transaksi: BankTransaction, skor: float}>
     */
    private function urutkanMirip(string $deskripsi, Collection $riwayat): Collection
    {
        $kata = self::kata($deskripsi);

        if ($kata === []) {
            return collect();
        }

        return $riwayat
            ->map(function (BankTransaction $transaksi) use ($kata) {
                $lain = self::kata((string) $transaksi->description);
                $gabungan = count(array_unique([...$kata, ...$lain]));

                return ['transaksi' => $transaksi, 'skor' => $gabungan === 0 ? 0.0 : count(array_intersect($kata, $lain)) / $gabungan];
            })
            ->filter(fn (array $baris) => $baris['skor'] > 0)
            ->sortByDesc('skor')
            ->values();
    }

    /**
     * @param  Collection<int, array{transaksi: BankTransaction, skor: float}>  $mirip
     * @return array{kategori_id: int, sumber: 'riwayat', cocok: int, contoh: ?string, alasan: null, keyakinan: null}|null
     */
    private function dariRiwayat(Collection $mirip): ?array
    {
        $cocok = $mirip->filter(fn (array $baris) => $baris['skor'] >= 0.6);

        if ($cocok->count() < 2) {
            return null;
        }

        $perKategori = $cocok->groupBy(fn (array $baris) => $baris['transaksi']->category_id)->map->count()->sortDesc();
        $kategoriId = (int) $perKategori->keys()->first();
        $jumlah = (int) $perKategori->first();

        if ($jumlah < 2 || $jumlah / $cocok->count() < 0.75) {
            return null;
        }

        return [
            'kategori_id' => $kategoriId,
            'sumber' => 'riwayat',
            'cocok' => $jumlah,
            'contoh' => (string) $cocok->first(fn (array $baris) => $baris['transaksi']->category_id === $kategoriId)['transaksi']->description,
            'alasan' => null,
            'keyakinan' => null,
        ];
    }

    /**
     * @param  Collection<int, array{id: int, nama: string}>  $opsi
     * @param  Collection<int, array{transaksi: BankTransaction, skor: float}>  $mirip
     * @param  Collection<int, BankTransaction>  $riwayat
     * @return array{kategori_id: int, sumber: 'ai', cocok: int, contoh: null, alasan: string, keyakinan: string}|null
     *
     * @throws AiTidakTersedia
     */
    private function dariAi(string $deskripsi, string $tipe, int $jumlah, Collection $opsi, Collection $mirip, Collection $riwayat, ?User $pengguna, string $fitur): ?array
    {
        $kategori = TransactionCategory::query()->whereIn('id', $opsi->keys())->get(['id', 'type', 'pl_group'])->keyBy('id');

        // Contoh: yang paling mirip dulu, lalu yang terbaru, maksimal 12.
        $contoh = $mirip->pluck('transaksi')
            ->concat($riwayat)
            ->unique('id')
            ->take(12)
            ->map(fn (BankTransaction $t) => ['deskripsi' => $t->description, 'jumlah' => (int) $t->amount, 'kategori_id' => $t->category_id])
            ->values()
            ->all();

        $hasil = $this->ai->json(
            $fitur,
            'Pilih SATU kategori dari daftar `kategori` (di konteks perusahaan) yang paling tepat untuk `transaksi` baru ini. '
            .'Bila deskripsinya mirip `contoh` (transaksi lama perusahaan ini yang sudah berkategori), ikuti pola perusahaan itu. '
            .'Kategori berjenis financing (Pendanaan) hanya untuk setoran/penarikan modal pemilik, pokok pinjaman, setoran PPN atau titipan pajak klien, '
            .'dan biaya yang ditalangi untuk klien; bukan untuk biaya operasional. '
            .'Tulis `alasan` satu kalimat pendek (paling banyak 15 kata) yang menyebut petunjuk dari deskripsi. '
            .'Pilih keyakinan "rendah" bila deskripsinya terlalu umum untuk dipastikan.',
            [
                'transaksi' => [
                    'deskripsi' => $deskripsi,
                    'jumlah' => $jumlah,
                    'arah' => $tipe === 'credit' ? 'pemasukan' : 'pengeluaran',
                ],
                'contoh' => $contoh,
            ],
            [
                'type' => 'object',
                'properties' => [
                    'kategori_id' => ['type' => 'integer', 'enum' => $opsi->keys()->values()->all()],
                    'alasan' => ['type' => 'string'],
                    'keyakinan' => ['type' => 'string', 'enum' => ['tinggi', 'sedang', 'rendah']],
                ],
                'required' => ['kategori_id', 'alasan', 'keyakinan'],
                'additionalProperties' => false,
            ],
            pengguna: $pengguna,
            // Daftar kategori jarang berubah: blok sistem ber-cache, sehingga saran berikutnya dalam
            // 5 menit hanya membayar contoh & transaksi barunya.
            konteksTetap: [
                'arah' => $tipe === 'credit' ? 'pemasukan' : 'pengeluaran',
                'kategori' => $opsi->map(fn (array $k) => [
                    ...$k,
                    'jenis' => $kategori[$k['id']]->type ?? null,
                    'grup_lr' => $kategori[$k['id']]->pl_group ?? null,
                ])->values()->all(),
            ],
        );

        $kategoriId = (int) $hasil['kategori_id'];

        if (! $opsi->has($kategoriId)) {
            return null;
        }

        return [
            'kategori_id' => $kategoriId,
            'sumber' => 'ai',
            'cocok' => 0,
            'contoh' => null,
            'alasan' => Str::limit((string) $hasil['alasan'], 200),
            'keyakinan' => (string) $hasil['keyakinan'],
        ];
    }
}
