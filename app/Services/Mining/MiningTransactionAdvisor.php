<?php

namespace App\Services\Mining;

use App\Models\BankTransaction;
use App\Models\TransactionCategory;
use App\Services\Ai\AiGateway;
use Illuminate\Database\Eloquent\Collection;

class MiningTransactionAdvisor
{
    public const BATCH_SIZE = 25;

    public const FITUR = 'mining-transaction-classification';

    private const CONFIDENCE = ['high', 'medium', 'low'];

    public function __construct(private AiGateway $ai, private MiningSources $sources, private MiningAdvisor $evidence) {}

    /** @param Collection<int, BankTransaction> $transactions */
    public function suggest(Collection $transactions, array $sheets): array
    {
        $targetsByDirection = [];
        foreach (['credit', 'debit'] as $direction) {
            $targetsByDirection[$direction] = array_column($this->sources->transactionTargets($sheets, $direction), 'label', 'id');
        }

        $local = $candidates = $labels = [];
        foreach ($transactions as $row) {
            $direction = $row->transaction_type;
            $categoryType = $row->category?->type;
            if ($row->amount <= 0 || ($categoryType !== null && $categoryType !== BankTransaction::featureForType($direction))) {
                continue;
            }

            $targets = $targetsByDirection[$direction];
            $cues = $this->evidence->transactionCues((string) $row->description, (string) $row->category?->label, array_keys($targets));
            $choices = array_keys($cues['description_hints'] ?? []);
            if ($choices === []) {
                continue;
            }
            // Istilah yang sama bisa berarti beberapa baris, misalnya solar. Tanpa pembeda, lewati.
            if (count($choices) > 1 && $cues['context_hints'] === []
                && count(array_unique(array_map('serialize', $cues['description_hints']))) === 1) {
                continue;
            }

            $alias = count($local) + 1;
            $local[$alias] = ['row' => $row, 'targets' => $choices];
            $labels += array_intersect_key($targets, array_fill_keys($choices, true));
            $group = $row->category?->pl_group;
            $candidates[] = [
                'transaction' => $alias,
                'direction' => $direction,
                'category_type' => $categoryType,
                'pl_group' => $group !== null && isset(TransactionCategory::PL_GROUP_JENIS[$group]) ? $group : null,
                ...$cues,
            ];
        }

        if ($candidates === []) {
            return [];
        }

        $result = $this->ai->json(
            self::FITUR,
            <<<'PROMPT'
            Tinjau mutasi kas untuk Matriks Laporan Pertambangan. Nilai setiap mutasi secara terpisah, meski kategori sama.
            Untuk setiap transaction yang bisa diklasifikasikan, pilih maksimal satu target dari kunci description_hints milik mutasi tersebut.
            Description_hints dan context_hints adalah istilah baku yang ditemukan di uraian mutasi. Category_hints berasal dari label kategori.
            Direction = credit untuk kas masuk, debit untuk kas keluar. Pl_group adalah grup laba rugi kategori dan bisa kosong atau kurang spesifik.
            Utamakan bukti pada mutasi. Pakai kategori sebagai petunjuk tambahan; kategori umum bisa berisi banyak jenis kegiatan.
            Perawatan ekskavator untuk produksi berbeda dari perlengkapan kantor. BBM untuk produksi berbeda dari BBM untuk pengiriman.
            Lewati mutasi yang belum jelas tujuannya, tampak campuran, berisi koreksi, atau bukti dan arah kasnya bertentangan. Jangan menebak.
            Gunakan high hanya jika tersedia satu tujuan dan bukti jelas, atau medium/low bila masih ada ketidakpastian yang dapat dijelaskan.
            Tulis reason sebagai satu kalimat singkat berdasarkan petunjuk yang diberikan. Jangan menambahkan fakta, identitas, angka, atau tanggal.
            Daftar suggestions boleh kosong. Ini usulan untuk ditinjau pengguna; jangan menghitung atau mengubah laporan.
            PROMPT,
            ['transactions' => $candidates, 'targets' => $labels],
            [
                'type' => 'object',
                'properties' => [
                    'suggestions' => [
                        'type' => 'array',
                        'items' => [
                            'type' => 'object',
                            'properties' => [
                                'transaction' => ['type' => 'integer', 'enum' => array_keys($local)],
                                'target' => ['type' => 'string', 'enum' => array_keys($labels)],
                                'confidence' => ['type' => 'string', 'enum' => self::CONFIDENCE],
                                'reason' => ['type' => 'string'],
                            ],
                            'required' => ['transaction', 'target', 'confidence', 'reason'],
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

    private function validateSuggestions(mixed $items, array $local): array
    {
        if (! is_array($items) || ! array_is_list($items) || count($items) > self::BATCH_SIZE) {
            return [];
        }

        $suggestions = $seen = [];
        foreach ($items as $item) {
            $alias = is_array($item) ? ($item['transaction'] ?? null) : null;
            if (! is_int($alias) || ! isset($local[$alias])) {
                continue;
            }
            if (isset($seen[$alias])) {
                unset($suggestions[$alias]);

                continue;
            }
            $seen[$alias] = true;

            $choices = $local[$alias]['targets'];
            $target = $item['target'] ?? null;
            $confidence = $item['confidence'] ?? null;
            $reason = $item['reason'] ?? null;
            if (! in_array($target, $choices, true) || ! in_array($confidence, self::CONFIDENCE, true)
                || ($confidence === 'high' && count($choices) > 1) || ! is_string($reason)) {
                continue;
            }
            $reason = trim(preg_replace('/[\s\p{C}]+/u', ' ', $reason) ?? '');
            if ($reason === '' || mb_strlen($reason) > 200) {
                continue;
            }

            $row = $local[$alias]['row'];
            $suggestions[$alias] = [
                'id' => $row->id,
                'target' => $target,
                'confidence' => $confidence,
                'reason' => $reason,
                'fingerprint' => $this->sources->transactionFingerprint($row),
            ];
        }

        return array_values($suggestions);
    }
}
