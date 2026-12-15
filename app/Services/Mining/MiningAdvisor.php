<?php

namespace App\Services\Mining;

use App\Models\TransactionCategory;
use App\Services\Ai\AiGateway;

class MiningAdvisor
{
    public const FITUR = 'mining-mapping';

    private const MAX_CATEGORIES = 40;

    private const MAX_SAMPLES = 3;

    private const MAX_REASON_LENGTH = 200;

    private const CONFIDENCE = ['high', 'medium', 'low'];

    /**
     * Tanda kategori yang dipakai hanya sebagai kosakata lokal. Yang dikirim ke AI
     * adalah frasa baku di tabel ini, bukan cuplikan label kategori.
     *
     * @var array<string, array{list<string|null>, list<string>}>
     */
    private const TARGET_CUES = [
        'b14' => [['opex', null], ['beban eksplorasi', 'biaya eksplorasi']],
        'b15' => [['opex', null], ['beban penjualan', 'biaya pemasaran', 'komisi penjualan', 'iklan promosi']],
        'b16' => [['opex', null], ['beban umum', 'gaji karyawan', 'beban administrasi', 'administrasi umum', 'operasional umum', 'gaji upah', 'gaji dan upah', 'upah', 'sewa kantor', 'listrik kantor', 'perlengkapan kantor']],
        'b17' => [['opex', null], ['transportasi', 'angkutan penjualan', 'bahan bakar', 'bbm', 'solar', 'suku cadang']],
        'b21' => [['other_expense', null], ['beban bunga', 'bunga pinjaman', 'bunga utang', 'bunga bank']],
        'b22' => [['other_income', null], ['laba selisih kurs', 'keuntungan selisih kurs']],
        'b23' => [['other_income', null], ['pendapatan bunga', 'bunga piutang', 'jasa giro bank', 'bunga bank']],
        'b24' => [['other_expense', null], ['biaya lain lain', 'beban lain lain', 'administrasi bank', 'denda dan sanksi']],
        'b26' => [['other_expense', null], ['rugi selisih kurs', 'kerugian selisih kurs']],
        'b30' => [['tax', null], ['beban pajak penghasilan', 'pajak penghasilan badan']],
        'c8' => [['cogs', null], ['biaya kontraktor', 'kontraktor tambang', 'jasa penambangan', 'jasa vendor subkon', 'sewa alat berat']],
        'c9' => [['cogs', null], ['bahan dan material', 'bahan material', 'bahan baku', 'material tambang', 'bahan peledak']],
        'c10' => [['cogs', null], ['bahan bakar', 'bbm', 'solar']],
        'c11' => [['cogs', null], ['pemeliharaan alat berat', 'suku cadang']],
        'c12' => [['cogs', null], ['biaya produksi lain lain', 'gaji upah', 'gaji dan upah', 'upah', 'listrik produksi', 'sewa alat berat']],
        'c13' => [['cogs'], ['konsultan', 'konsultansi']],
        'e7' => [[null], ['pembelian bangunan', 'investasi bangunan', 'pembangunan fasilitas']],
        'e8' => [[null], ['pembangunan prasarana', 'pembangunan jalan tambang', 'investasi prasarana']],
        'e9' => [[null], ['pembelian mesin', 'investasi mesin']],
        'e10' => [[null], ['pembelian peralatan', 'investasi peralatan', 'pembelian alat berat']],
        'e11' => [[null], ['pembelian kapal', 'investasi kapal']],
        'e12' => [[null], ['pembelian kendaraan', 'investasi kendaraan']],
        'e13' => [[null], ['pembelian perabotan', 'investasi perabotan']],
        'e15' => [[null], ['investasi eksplorasi', 'aset eksplorasi']],
        'e16' => [[null], ['perolehan aset tidak berwujud', 'investasi aset tidak berwujud']],
        'f8' => [['opex', null], ['pph pasal 21', 'pph 21']],
        'f9' => [['opex', null], ['pph pasal 22', 'pph 22']],
        'f10' => [['opex', null], ['pph pasal 23', 'pph 23', 'pph pasal 26', 'pph 26']],
        'f11' => [['tax', null], ['pph pasal 25', 'pph 25']],
        'f12' => [['tax', null], ['pph pasal 29', 'pph 29']],
        'f15' => [['opex', null], ['pajak daerah']],
        'f18' => [['cogs', 'opex', null], ['iuran tetap']],
        'f19' => [['cogs', 'opex', null], ['spw3d']],
        'f20' => [['cogs', 'opex', null], ['pembayaran di muka pnbp', 'uang muka pnbp']],
        'f21' => [['cogs', 'opex', null], ['bea balik nama', 'bbn']],
    ];

    private const CONTEXT_CUES = [
        'tambang', 'penambangan', 'pengolahan', 'pemurnian', 'pasir', 'produksi', 'alat berat',
        'ekskavator', 'excavator', 'bulldozer', 'dump truck', 'genset', 'operator alat berat',
        'pemeliharaan', 'penggantian', 'sewa', 'pengadaan', 'kontrak', 'jasa operasi',
        'kantor', 'administrasi', 'karyawan kantor', 'kendaraan kantor', 'pengangkutan',
        'pengiriman', 'penjualan', 'perjalanan dinas', 'parkir', 'tol',
    ];

    private const CREDIT_TARGETS = ['b22', 'b23'];

    private const EXCLUDED_CUES = [
        'bukan', 'refund', 'retur', 'pengembalian', 'pembatalan', 'reversal', 'koreksi',
        'transfer', 'titipan', 'talangan', 'prive', 'setoran modal', 'penarikan modal',
        'pokok pinjaman', 'pokok utang', 'pokok piutang', 'ppn', 'bukti potong', 'bupot',
        'pph 4', 'pph pasal 4', 'depresiasi', 'amortisasi', 'bunga lainnya',
    ];

    /** Istilah tambahan untuk mutasi individual, tanpa mengubah aturan usulan kategori. */
    private const TRANSACTION_CUES = [
        'b16' => ['atk', 'alat tulis kantor', 'biaya kantor', 'internet kantor', 'konsumsi rapat', 'gaji administrasi'],
        'b17' => ['ongkos angkut', 'biaya angkut', 'ongkir', 'bensin truk', 'solar pengiriman', 'bbm pengiriman'],
        'b24' => ['biaya admin bank', 'biaya administrasi rekening', 'biaya materai'],
        'c8' => ['sewa excavator', 'sewa ekskavator', 'sewa bulldozer'],
        'c9' => ['bahan peledak tambang', 'material produksi'],
        'c10' => ['solar alat berat', 'bbm alat berat', 'bbm produksi', 'bbm genset'],
        'c11' => ['service excavator', 'servis excavator', 'service ekskavator', 'servis ekskavator', 'servis alat berat', 'service alat berat', 'servis bulldozer', 'service bulldozer', 'sparepart', 'spare part'],
        'c12' => ['upah produksi', 'gaji operator', 'upah operator', 'upah pekerja tambang'],
        'c13' => ['jasa konsultan tambang', 'konsultan produksi'],
        'e10' => ['pembelian excavator', 'pembelian ekskavator', 'pembelian bulldozer'],
    ];

    public function __construct(private readonly AiGateway $ai) {}

    /** Pilih kosakata baku per mutasi. Teks asli tetap di aplikasi. */
    public function transactionCues(string $description, string $categoryLabel, array $targetIds): array
    {
        $description = $this->normalize($description, 1000);
        $excluded = [...array_diff(self::EXCLUDED_CUES, ['transfer']), 'transfer internal', 'antar rekening sendiri'];
        if ($this->extractCues($description, $excluded) !== []) {
            return [];
        }

        $matches = $categoryHints = [];
        $categoryLabel = $this->normalize($categoryLabel);
        foreach ($targetIds as $target) {
            $terms = [...(self::TARGET_CUES[$target][1] ?? []), ...(self::TRANSACTION_CUES[$target] ?? [])];
            $descriptionTerms = $this->extractCues($description, $terms);
            if ($descriptionTerms !== []) {
                $matches[$target] = $descriptionTerms;
            }
            $categoryHints = [...$categoryHints, ...$this->extractCues($categoryLabel, $terms)];
        }

        return [
            'description_hints' => $matches,
            'context_hints' => $this->extractCues($description, self::CONTEXT_CUES),
            'category_hints' => array_values(array_unique($categoryHints)),
        ];
    }

    /**
     * @param  list<array{id: int, label: string, type: string, pl_group: ?string, count: int, credits: int, debits: int, samples?: list<string|null>}>  $categories
     * @param  list<array{id: string, label: string}>  $targets  Baris dari MiningSources::targets() dalam bahasa dokumen.
     * @return array<int, array{target: string, confidence: string, reason: string}>
     */
    public function suggest(array $categories, array $targets): array
    {
        $targets = array_intersect_key(array_column($targets, 'label', 'id'), self::TARGET_CUES);
        if ($targets === []) {
            return [];
        }

        $candidates = [];
        $local = [];
        $usedTargets = [];
        $targetIds = array_keys($targets);
        foreach ($categories as $category) {
            $matches = $this->match($category, $targetIds);
            if ($matches === []) {
                continue;
            }

            $alias = count($candidates) + 1;
            $choices = array_keys($matches);
            $local[$alias] = ['id' => $category['id'], 'targets' => $choices];
            $labelContext = $this->extractCues($this->normalize($category['label']), self::CONTEXT_CUES);
            foreach ($choices as $target) {
                $usedTargets[$target] = ['id' => $target, 'label' => $targets[$target]];
            }
            $candidates[] = [
                'category' => $alias,
                'type' => $category['type'],
                'pl_group' => $category['pl_group'],
                'count' => $category['count'],
                'credits' => $category['credits'],
                'debits' => $category['debits'],
                'hints' => array_values(array_unique([...array_merge(...array_values($matches)), ...$labelContext])),
                'sample_hints' => $this->sampleHints($category['samples'] ?? [], $choices),
                'targets' => $choices,
            ];

            if (count($candidates) === self::MAX_CATEGORIES) {
                break;
            }
        }

        if ($candidates === []) {
            return [];
        }

        $result = $this->ai->json(
            self::FITUR,
            <<<'PROMPT'
            Tinjau kecocokan kategori kas dengan baris matriks Laporan Pertambangan.
            Usulkan paling banyak satu baris per kategori, dari daftar targets kategori tersebut. Gunakan nomor category yang diberikan.
            Hints adalah istilah baku dari label kategori. Sample_hints adalah istilah baku dari beberapa transaksi terakhir, untuk membantu
            membedakan konteks. Sampel tidak mewakili seluruh transaksi kategori dan tidak boleh menjadi satu-satunya dasar klasifikasi.
            Pl_group adalah grup Laba Rugi aplikasi, bisa kosong.
            Credits menghitung transaksi kas masuk, debits menghitung transaksi kas keluar, dan count adalah jumlah keduanya.
            Arah minoritas mungkin pembalikan. Matriks menghitung pendapatan dari kredit dikurangi debit, dan baris lain dari debit dikurangi kredit.
            Lewati kategori bila bukti belum cukup atau ada konflik antara istilah, grup, dan arah kas. Daftar suggestions boleh kosong.
            Misalnya, bahan bakar operasi tambang bisa masuk biaya produksi, sedangkan bahan bakar kegiatan pengiriman masuk biaya transportasi.
            Upah operator produksi berbeda dari gaji administrasi. Jika keduanya tampak bercampur, lewati kategorinya.
            Gunakan medium atau low bila ada beberapa tujuan. Gunakan high hanya bila tujuan tunggal serta petunjuk, grup, dan arah kas selaras.
            Berikan reason satu kalimat maksimal 120 karakter berdasarkan istilah, grup atau arah kas yang tersedia. Jangan menyebut nama, nominal, transaksi,
            tanggal atau fakta perusahaan yang tidak tersedia. Jangan mengisi sel, menghitung nominal, atau mengubah data.
            PROMPT,
            ['categories' => $candidates, 'targets' => array_values($usedTargets)],
            [
                'type' => 'object',
                'properties' => [
                    'suggestions' => [
                        'type' => 'array',
                        'items' => [
                            'type' => 'object',
                            'properties' => [
                                'category' => ['type' => 'integer', 'enum' => array_keys($local)],
                                'target' => ['type' => 'string', 'enum' => array_keys($usedTargets)],
                                'confidence' => ['type' => 'string', 'enum' => self::CONFIDENCE],
                                'reason' => ['type' => 'string'],
                            ],
                            'required' => ['category', 'target', 'confidence', 'reason'],
                            'additionalProperties' => false,
                        ],
                    ],
                ],
                'required' => ['suggestions'],
                'additionalProperties' => false,
            ],
        );

        return $this->validateSuggestions($result['suggestions'] ?? null, $local);
    }

    /**
     * @param  array{type: string, pl_group: ?string, count: int, credits: int, debits: int, label: string}  $category
     * @param  list<string>  $targetIds
     * @return array<string, list<string>>
     */
    private function match(array $category, array $targetIds): array
    {
        $type = $category['type'];
        $group = $category['pl_group'];
        $credits = $category['credits'];
        $debits = $category['debits'];
        if (! in_array($type, ['income', 'expense'], true)
            || ($group !== null && (TransactionCategory::PL_GROUP_JENIS[$group] ?? null) !== $type)
            || $credits < 0 || $debits < 0 || $debits !== $category['count'] - $credits
            || ($type === 'income' ? $credits <= $debits : $debits <= $credits)) {
            return [];
        }

        $label = $this->normalize($category['label']);
        if ($this->extractCues($label, self::EXCLUDED_CUES) !== []) {
            return [];
        }

        $matches = [];
        foreach ($targetIds as $target) {
            [$groups, $cues] = self::TARGET_CUES[$target];
            $isCreditTarget = in_array($target, self::CREDIT_TARGETS, true);
            if (! in_array($group, $groups, true) || ($type === 'income') !== $isCreditTarget) {
                continue;
            }

            $found = $this->extractCues($label, $cues);
            if ($found !== []) {
                $matches[$target] = $found;
            }
        }

        // Satu istilah bisa memiliki beberapa arti (mis. solar untuk produksi atau angkutan).
        // Beberapa istilah yang mengarah ke baris berbeda mengindikasikan kategori campuran.
        if (count($matches) > 1 && array_intersect(...array_values($matches)) === []) {
            return [];
        }

        return $matches;
    }

    /**
     * @param  list<string|null>  $samples
     * @param  list<string>  $choices
     * @return list<string>
     */
    private function sampleHints(array $samples, array $choices): array
    {
        $vocabulary = self::CONTEXT_CUES;
        foreach ($choices as $target) {
            $vocabulary = [...$vocabulary, ...self::TARGET_CUES[$target][1]];
        }
        $vocabulary = array_unique($vocabulary);

        $hints = [];
        foreach (array_slice($samples, 0, self::MAX_SAMPLES) as $sample) {
            if ($sample === null) {
                continue;
            }

            $sample = $this->normalize($sample);
            if ($this->extractCues($sample, self::EXCLUDED_CUES) === []) {
                $hints = [...$hints, ...$this->extractCues($sample, $vocabulary)];
            }
        }

        return array_values(array_unique($hints));
    }

    private function normalize(string $label, int $length = 255): string
    {
        $label = mb_strtolower(mb_substr($label, 0, $length));

        return ' '.trim(preg_replace('/[^\p{L}\p{N}]+/u', ' ', $label) ?? '').' ';
    }

    /**
     * @param  array<int, string>  $vocabulary
     * @return list<string>
     */
    private function extractCues(string $label, array $vocabulary): array
    {
        return array_values(array_filter($vocabulary, fn (string $cue) => str_contains($label, " {$cue} ")));
    }

    /**
     * @param  array<int, array{id: int, targets: list<string>}>  $local
     * @return array<int, array{target: string, confidence: string, reason: string}>
     */
    private function validateSuggestions(mixed $items, array $local): array
    {
        if (! is_array($items) || ! array_is_list($items) || count($items) > self::MAX_CATEGORIES) {
            return [];
        }

        $suggestions = [];
        $seen = [];
        foreach ($items as $item) {
            $alias = is_array($item) ? ($item['category'] ?? null) : null;
            if (! is_int($alias) || ! isset($local[$alias])) {
                continue;
            }

            $id = $local[$alias]['id'];
            if (isset($seen[$id])) {
                unset($suggestions[$id]);

                continue;
            }
            $seen[$id] = true;

            $target = $item['target'] ?? null;
            $confidence = $item['confidence'] ?? null;
            $reason = $item['reason'] ?? null;
            $choices = $local[$alias]['targets'];
            if (! in_array($target, $choices, true)
                || ! in_array($confidence, self::CONFIDENCE, true)
                || ($confidence === 'high' && count($choices) > 1)
                || ! is_string($reason)) {
                continue;
            }

            $reason = trim(preg_replace('/\s+/u', ' ', $reason) ?? '');
            if ($reason === '' || mb_strlen($reason) > self::MAX_REASON_LENGTH) {
                continue;
            }

            $suggestions[$id] = ['target' => $target, 'confidence' => $confidence, 'reason' => $reason];
        }

        return $suggestions;
    }
}
