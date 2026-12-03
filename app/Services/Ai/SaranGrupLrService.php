<?php

namespace App\Services\Ai;

use App\Models\BankTransaction;
use App\Models\TransactionCategory;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Saran grup Laba Rugi untuk kategori pemasukan/pengeluaran yang belum punya grup (panel "Perlu
 * Diklasifikasi" Laba Rugi). Transaksi kategori tanpa grup tidak masuk total mana pun.
 *
 * 1. IKUT INDUK (gratis): induk sejenis yang sudah punya grup → grup induk.
 * 2. AI untuk sisanya, SATU panggilan untuk semua kategori, dengan contoh deskripsi transaksinya.
 *    Grup dipatok per jenis di server (PL_GROUP_JENIS); kategori yang tampak salah jenis (mis.
 *    pinjaman tercatat sebagai pemasukan) menjadi "periksa" — tidak diberi grup.
 *
 * Hanya mengusulkan; penerapan lewat TransactionCategoryController::terapkanGrupLr setelah pengguna
 * mencentang.
 */
class SaranGrupLrService
{
    public const FITUR = 'saran-grup-lr';

    public const PERIKSA = 'periksa';

    private const CONTOH_PER_KATEGORI = 5;

    public function __construct(private readonly AiGateway $ai) {}

    /**
     * @return array{baris: list<array{kategori_id: int, nama: string, jenis: string, transaksi: int, total: int, contoh: list<string>, grup: ?string, sumber: ?string, alasan: ?string, keyakinan: ?string}>, galat: ?string}
     */
    public function sarankan(?User $pengguna = null): array
    {
        $baris = $this->kandidat();
        $galat = null;

        $sisa = $baris->filter(fn (array $b) => $b['grup'] === null);

        if ($sisa->isNotEmpty() && $this->ai->tersedia($pengguna)) {
            try {
                $dariAi = $this->dariAi($sisa, $pengguna);
                $baris = $baris->map(fn (array $b) => $b['grup'] === null && isset($dariAi[$b['kategori_id']]) ? [...$b, ...$dariAi[$b['kategori_id']]] : $b);
            } catch (AiTidakTersedia $e) {
                $galat = $e->getMessage();
            }
        }

        return ['baris' => $baris->values()->all(), 'galat' => $galat];
    }

    /**
     * Kategori pemasukan/pengeluaran tanpa grup yang punya transaksi (grup berlaku surut, jadi
     * semua periode), beserta saran "ikut induk" bila ada.
     *
     * @return Collection<int, array<string, mixed>>
     */
    private function kandidat(): Collection
    {
        $kategori = TransactionCategory::query()
            ->whereIn('type', ['income', 'expense'])
            ->whereNull('pl_group')
            ->whereHas('transactions')
            ->withCount('transactions')
            ->withSum('transactions', 'amount')
            ->with('parent:id,label,type,pl_group')
            ->orderBy('type')
            ->orderBy('label')
            ->get();

        return $kategori->map(function (TransactionCategory $k) {
            $induk = $k->parent;
            $ikutInduk = $induk && $induk->type === $k->type ? $induk->pl_group : null;

            return [
                'kategori_id' => $k->id,
                'nama' => $induk ? "{$induk->label} › {$k->label}" : $k->label,
                'jenis' => $k->type,
                'transaksi' => (int) $k->transactions_count,
                'total' => (int) $k->transactions_sum_amount,
                'contoh' => BankTransaction::query()
                    ->where('category_id', $k->id)
                    ->latest('transaction_date')
                    ->limit(self::CONTOH_PER_KATEGORI)
                    ->pluck('description')
                    ->map(fn ($d) => Str::limit((string) $d, 80))
                    ->all(),
                'grup' => $ikutInduk,
                'sumber' => $ikutInduk ? 'induk' : null,
                'alasan' => null,
                'keyakinan' => null,
            ];
        })->values();
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $sisa
     * @return array<int, array{grup: string, sumber: 'ai', alasan: string, keyakinan: string}>
     *
     * @throws AiTidakTersedia
     */
    private function dariAi(Collection $sisa, ?User $pengguna): array
    {
        $ids = $sisa->pluck('kategori_id')->all();

        $hasil = $this->ai->json(
            self::FITUR,
            'Untuk setiap kategori di `kategori`, pilih grup Laba Rugi yang tepat berdasarkan nama, jenis, dan contoh deskripsi transaksinya. '
            .'Kategori pemasukan (income): revenue (pendapatan dari usaha/jasa utama) atau other_income (bunga, sewa, refund, pendapatan di luar usaha utama). '
            .'Kategori pengeluaran (expense): cogs (biaya langsung untuk menghasilkan jasa/barang yang ditagihkan, mis. subkon per proyek), '
            .'opex (biaya operasional rutin), other_expense (bunga pinjaman, biaya admin bank, denda), atau tax (pajak penghasilan perusahaan sendiri). '
            .'Pilih "periksa" bila isinya tampak bukan pemasukan/pengeluaran sama sekali (pinjaman, setoran modal, prive, transfer antar rekening, '
            .'setoran titipan pajak klien) — itu Pendanaan atau transfer dan tidak boleh diberi grup. '
            .'Tulis `alasan` satu kalimat pendek (paling banyak 15 kata). Satu entri per kategori.',
            ['kategori' => $sisa->map(fn (array $b) => [
                'kategori_id' => $b['kategori_id'],
                'nama' => $b['nama'],
                'jenis' => $b['jenis'],
                'jumlah_transaksi' => $b['transaksi'],
                'total' => $b['total'],
                'contoh_deskripsi' => $b['contoh'],
            ])->values()->all()],
            [
                'type' => 'object',
                'properties' => [
                    'saran' => [
                        'type' => 'array',
                        'items' => [
                            'type' => 'object',
                            'properties' => [
                                'kategori_id' => ['type' => 'integer', 'enum' => $ids],
                                'grup' => ['type' => 'string', 'enum' => [...TransactionCategory::PL_GROUPS, self::PERIKSA]],
                                'alasan' => ['type' => 'string'],
                                'keyakinan' => ['type' => 'string', 'enum' => ['tinggi', 'sedang', 'rendah']],
                            ],
                            'required' => ['kategori_id', 'grup', 'alasan', 'keyakinan'],
                            'additionalProperties' => false,
                        ],
                    ],
                ],
                'required' => ['saran'],
                'additionalProperties' => false,
            ],
            pengguna: $pengguna,
        );

        $jenis = $sisa->pluck('jenis', 'kategori_id');
        $saran = [];

        foreach ($hasil['saran'] as $s) {
            $id = (int) $s['kategori_id'];

            if (! $jenis->has($id) || isset($saran[$id])) {
                continue;
            }

            // Grup harus cocok dengan jenis kategorinya; selain itu (atau "periksa") tidak diberi grup.
            // Alasan AI untuk grup yang salah jenis justru membela grup itu, jadi dibuang (dialog menampilkan
            // kalimat bakunya); alasan "periksa" dari AI sendiri tetap dipakai.
            $cocok = (TransactionCategory::PL_GROUP_JENIS[$s['grup']] ?? null) === $jenis[$id];

            $saran[$id] = [
                'grup' => $cocok ? $s['grup'] : self::PERIKSA,
                'sumber' => 'ai',
                'alasan' => $cocok || $s['grup'] === self::PERIKSA ? Str::limit((string) $s['alasan'], 200) : null,
                'keyakinan' => (string) $s['keyakinan'],
            ];
        }

        return $saran;
    }
}
