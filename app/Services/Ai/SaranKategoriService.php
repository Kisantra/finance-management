<?php

namespace App\Services\Ai;

use App\Models\BankTransaction;
use App\Models\BankTransactionSplit;
use App\Models\CompanyProfile;
use App\Models\TransactionCategory;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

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
    public function sarankan(string $deskripsi, string $tipe, int $jumlah = 0, ?User $pengguna = null, ?int $sebelumId = null, string $fitur = self::FITUR, bool $pakaiAi = true, bool $interaktif = false): array
    {
        $opsi = $this->opsi($tipe);
        $riwayat = $this->riwayat($tipe, $opsi->keys()->all(), $sebelumId);
        $mirip = $this->urutkanMirip($deskripsi, $riwayat);

        $koreksi = $riwayat->first(fn ($t) => Str::lower(Str::squish($t->description ?? '')) === Str::lower(Str::squish($deskripsi)));
        if ($koreksi?->category_corrected) {
            return ['saran' => ['kategori_id' => (int) $koreksi->category_id, 'sumber' => 'riwayat', 'cocok' => 1, 'contoh' => $koreksi->description, 'alasan' => null, 'keyakinan' => null], 'galat' => null];
        }

        if ($dariRiwayat = $this->dariRiwayat($mirip)) {
            return ['saran' => $dariRiwayat, 'galat' => null];
        }

        $baru = $interaktif && $pengguna && UsulanKategori::boleh($pengguna);
        if (! $pakaiAi || (! $baru && $opsi->isEmpty()) || ! $this->ai->tersedia($pengguna)) {
            return ['saran' => null, 'galat' => null];
        }

        try {
            return ['saran' => $this->dariAi($deskripsi, $tipe, $jumlah, $opsi, $mirip, $riwayat, $pengguna, $fitur, $baru, $interaktif), 'galat' => null];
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

        return BankTransaction::hydrate(BankTransactionSplit::allocations()
            ->where('transaction_type', $tipe)
            ->whereIn('category_id', $kategoriBoleh)
            ->when($sebelumId, fn ($q) => $q->where('id', '<', $sebelumId))
            ->latest('transaction_date')
            ->latest('id')
            ->limit(self::BATAS_RIWAYAT)
            ->get(['id', 'description', 'category_id', 'amount', 'category_corrected'])->all());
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
    private function dariAi(string $deskripsi, string $tipe, int $jumlah, Collection $opsi, Collection $mirip, Collection $riwayat, ?User $pengguna, string $fitur, bool $baru, bool $interaktif): ?array
    {
        $kategori = TransactionCategory::query()->whereIn('id', $opsi->keys())->get(['id', 'type', 'pl_group'])->keyBy('id');

        // Formulir hanya mengirim empat contoh yang relevan. Pengukuran historis tetap memakai sampel lama.
        $contoh = $mirip->pluck('transaksi')
            ->concat($interaktif ? [] : $riwayat)
            ->unique('id')
            ->take($interaktif ? 4 : 12)
            ->map(fn (BankTransaction $t) => ['deskripsi' => ProfilBisnis::bersihkan($t->description ?? ''), 'jumlah' => (int) $t->amount, 'kategori_id' => $t->category_id])
            ->values()
            ->all();

        $jenis = $tipe === 'credit' ? 'income' : 'expense';
        $profil = $interaktif ? CompanyProfile::current()?->ai_business : null;
        $kode = $opsi->keys()->values()->all();
        if ($interaktif) {
            $kode[] = 0;
        }
        $tambahan = $baru ? UsulanKategori::skema($jenis) : [];
        $instruksi = $interaktif ? 'Utamakan kategori yang sudah relevan meskipun namanya berbeda. Gunakan kategori_id 0 jika tidak ada yang sesuai atau transaksi ambigu. ' : '';
        if ($baru) {
            $instruksi .= 'Hanya jika belum ada yang cocok dan maksud jelas, gunakan 0 dan isi utama, subkategori, grup. Gunakan kembali nama kategori utama yang sesuai. Nama singkat dan generik, tanpa identitas. Jangan usulkan kategori baru untuk transfer atau pendanaan. Selain itu isi ketiganya dengan string kosong. ';
        }
        $konteks = [
            'bidang_usaha' => ($profil['manual'] ?? false) || ($pengguna && ProfilBisnis::bolehOtomatis($pengguna)) ? ($profil['text'] ?? '') : '',
            'utama_tersedia' => $baru ? TransactionCategory::whereType($jenis)->whereNull('parent_id')->pluck('label')->all() : [],
            'arah' => $tipe === 'credit' ? 'pemasukan' : 'pengeluaran',
            'kategori' => $opsi->map(fn (array $k) => [
                ...$k,
                'jenis' => $kategori[$k['id']]->type ?? null,
                'grup_lr' => $kategori[$k['id']]->pl_group ?? null,
            ])->values()->all(),
        ];
        $kirim = fn () => $this->ai->json(
            $fitur,
            $instruksi.'Pilih paling banyak satu kategori dari daftar `kategori` (di konteks perusahaan) yang paling tepat untuk `transaksi` baru ini. '
            .'Bila deskripsinya mirip `contoh` (transaksi lama perusahaan ini yang sudah berkategori), ikuti pola perusahaan itu. '
            .'Kategori berjenis financing (Pendanaan) hanya untuk setoran/penarikan modal pemilik, pokok pinjaman, setoran PPN atau titipan pajak klien, '
            .'dan biaya yang ditalangi untuk klien; bukan untuk biaya operasional. '
            .'Tulis `alasan` satu kalimat pendek (paling banyak 15 kata) yang menyebut petunjuk dari deskripsi. '
            .'Pilih keyakinan "rendah" bila deskripsinya terlalu umum untuk dipastikan.',
            [
                'transaksi' => [
                    'deskripsi' => ProfilBisnis::bersihkan($deskripsi),
                    'jumlah' => $jumlah,
                    'arah' => $tipe === 'credit' ? 'pemasukan' : 'pengeluaran',
                ],
                'contoh' => $contoh,
            ],
            [
                'type' => 'object',
                'properties' => [
                    'kategori_id' => ['type' => 'integer', 'enum' => $kode],
                    ...$tambahan,
                    'alasan' => ['type' => 'string'],
                    'keyakinan' => ['type' => 'string', 'enum' => ['tinggi', 'sedang', 'rendah']],
                ],
                'required' => ['kategori_id', 'alasan', 'keyakinan', ...array_keys($tambahan)],
                'additionalProperties' => false,
            ],
            pengguna: $pengguna,
            // Daftar kategori jarang berubah: blok sistem ber-cache, sehingga saran berikutnya dalam
            // 5 menit hanya membayar contoh & transaksi barunya.
            konteksTetap: $konteks,
        );

        // Simpan jawaban model saja. Periksa ulang kategori dan terbitkan token baru setiap kali.
        if ($interaktif) {
            $key = hash('sha256', serialize([tenant('id'), $pengguna->id, app()->getLocale(), $tipe, $deskripsi, $jumlah, $konteks, $contoh, $baru]));
            $hasil = Cache::remember('saran-kategori:'.$key, now()->addMinutes(10), $kirim);
        } else {
            $hasil = $kirim();
        }

        if (! is_int($hasil['kategori_id']) || ! is_string($hasil['alasan']) || ! in_array($hasil['keyakinan'], ['rendah', 'sedang', 'tinggi'], true)) {
            return null;
        }
        $kategoriId = $hasil['kategori_id'];
        if ($kategoriId === 0 && $baru && $hasil['keyakinan'] !== 'rendah') {
            $usulan = UsulanKategori::usulkan($pengguna, $tipe, $hasil);
            if ($usulan && ! $usulan['id']) {
                return ['sumber' => 'ai', 'kategori_id' => 0, 'usulan' => $usulan, 'alasan' => Str::limit($hasil['alasan'], 200), 'keyakinan' => $hasil['keyakinan'], 'contoh' => null, 'cocok' => 0];
            }
            $kategoriId = $usulan['id'] ?? 0;
        }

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
