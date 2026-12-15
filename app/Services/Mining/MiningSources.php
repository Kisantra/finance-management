<?php

namespace App\Services\Mining;

use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\MiningReport;
use App\Models\TransactionCategory;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\ValidationException;

class MiningSources
{
    public const EXCLUDE_TRANSACTION = '__exclude';

    private const CREDIT_TARGETS = ['b22', 'b23', 'b27'];

    public const TRANSACTION_FIELDS = [
        'id', 'category_id', 'bank_account_id', 'transaction_date', 'transaction_type',
        'amount', 'description', 'attachment_path', 'attachment_name',
    ];

    public const TRANSACTION_CATEGORY = 'category:id,label,type,pl_group';

    // Satu kategori hanya boleh menyumbang ke satu baris agar tidak dihitung dua kali.
    private const ROWS = [
        'b' => [14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 30],
        'c' => [8, 9, 10, 11, 12, 13, 15, 16],
        'e' => [7, 8, 9, 10, 11, 12, 13, 15, 16],
        'f' => [8, 9, 10, 11, 12, 13, 14, 15, 18, 19, 20, 21],
    ];

    public function categories(): array
    {
        return TransactionCategory::query()
            ->whereIn('type', ['income', 'expense', 'financing'])
            ->orderBy('label')
            ->get(['id', 'label', 'type'])
            ->map(fn ($item) => ['id' => $item->id, 'name' => $item->label, 'type' => $item->type])
            ->all();
    }

    public function targets(array $sheets): array
    {
        $targets = [];
        foreach ($sheets as $sheet) {
            foreach ($sheet['rows'] as $row) {
                if (in_array($row['id'], self::ROWS[$sheet['id']] ?? [], true)) {
                    $targets[] = ['id' => $sheet['id'].$row['id'], 'label' => $row['label']];
                }
            }
        }

        return $targets;
    }

    public function transactionTargets(array $sheets, string $direction, ?string $categoryTarget = null, ?string $categoryType = null): array
    {
        return array_values(array_filter($this->targets($sheets), fn ($target) => $this->allowsDirection(
            $target['id'], $direction, $categoryTarget, $categoryType,
        )));
    }

    private function allowsDirection(string $target, string $direction, ?string $categoryTarget, ?string $categoryType): bool
    {
        $creditTarget = in_array($target, self::CREDIT_TARGETS, true);
        if ($creditTarget === ($direction === 'credit')) {
            return true;
        }

        // Koreksi boleh mengurangi pos asal yang sudah dipetakan untuk kategori tersebut.
        return $target === $categoryTarget && $categoryType === ($creditTarget ? 'income' : 'expense');
    }

    /** @return array<string, 'finance'|'manual'|'override'|'unmapped'|'unavailable'> */
    public function cellSources(array $matrix, array $automatic, array $mapping, array $manual, array $transactionMapping = []): array
    {
        $inputs = array_diff_key($matrix['inputs'] ?? [], $matrix['formulas'] ?? []);
        $mapped = array_fill_keys([...array_values($mapping), ...array_values($transactionMapping)], true);
        $sources = [];

        foreach ($matrix['sheets'] as $sheet) {
            $sheetId = $sheet['id'];
            foreach ($sheet['rows'] as $row) {
                $rowId = $row['id'];
                $target = $sheetId.$rowId;
                $canMap = in_array($rowId, self::ROWS[$sheetId] ?? [], true);

                foreach ($sheet['columns'] as $column) {
                    $cell = $sheetId.$column['id'].$rowId;
                    if (! isset($inputs[$cell])) {
                        continue;
                    }
                    if ($column['period'] === 0) {
                        $sources[$cell] = 'manual';

                        continue;
                    }

                    $hasBalance = ($sheetId === 'a' && $rowId === 8) || $cell === 'dF40';
                    $hasAutomatic = is_numeric($automatic[$cell] ?? null);
                    $hasManual = is_numeric($manual[$cell] ?? null);

                    // Angka revisi lama tetap bersumber dari FM meski pemetaan sudah terlepas.
                    $sources[$cell] = match (true) {
                        $hasManual && ($hasAutomatic || $hasBalance || $canMap) => 'override',
                        $hasAutomatic => 'finance',
                        $hasBalance || ($canMap && isset($mapped[$target])) => 'unavailable',
                        $canMap => 'unmapped',
                        default => 'manual',
                    };
                }
            }
        }

        return $sources;
    }

    public function validateMapping(array $mapping, array $sheets): void
    {
        $ids = array_column($this->categories(), 'id');
        $targets = array_column($this->targets($sheets), 'id');
        foreach ($mapping as $id => $target) {
            if (! in_array($id, $ids, true) || ! in_array($target, $targets, true)) {
                throw ValidationException::withMessages(['report' => __('Periksa kembali kategori dan baris tujuan pemetaan.')]);
            }
        }
    }

    /** Mutasi yang sama untuk bukti usulan dan realisasi saat draf disimpan. */
    public function transactions(int $year, int $quarter): Builder
    {
        $start = CarbonImmutable::create($year, 1, 1);

        return BankTransaction::query()
            ->where('transaction_date', '>=', $start->toDateString())
            ->where('transaction_date', '<', $start->addQuarters($quarter)->toDateString())
            ->whereIn('transaction_type', ['credit', 'debit'])
            ->whereNull('transfer_group_id')
            ->where(fn ($q) => $q->whereNull('reference_number')->orWhere('reference_number', 'not like', 'TRF%'))
            ->whereDoesntHave('category', fn ($q) => $q->whereIn('type', ['transfer', 'adjustment']));
    }

    public function transactionFingerprint(BankTransaction $transaction): string
    {
        if ($transaction->category_id !== null && ! $transaction->relationLoaded('category')) {
            $transaction->load(self::TRANSACTION_CATEGORY);
        }
        $category = $transaction->category_id !== null ? $transaction->getRelation('category') : null;

        return hash('sha256', json_encode([
            (int) $transaction->id,
            (int) $transaction->bank_account_id,
            $transaction->category_id === null ? null : (int) $transaction->category_id,
            $transaction->transaction_date->toDateString(),
            $transaction->transaction_type,
            $transaction->amount,
            $transaction->description,
            $transaction->attachment_path,
            $transaction->attachment_name,
            $category?->label,
            $category?->type,
            $category?->pl_group,
        ], JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE));
    }

    private function selectedTransactions(int $year, int $quarter, array $ids): Builder
    {
        return $this->transactions($year, $quarter)->whereIntegerInRaw('id', $ids)
            ->with(self::TRANSACTION_CATEGORY)->select(self::TRANSACTION_FIELDS);
    }

    /** @return array{mapping: array, fingerprints: array, changes: array} */
    public function patchTransactions(MiningReport $report, array $mapping, array $patch, array $evidence): array
    {
        $decisions = $report->transaction_mapping ?? [];
        $snapshot = $report->transaction_snapshot;
        $fingerprints = $snapshot['fingerprints'] ?? [];
        $targets = array_fill_keys(array_column($this->targets($report->matrix['sheets']), 'id'), true);
        $ids = [];
        foreach ($patch as $id => $target) {
            if (filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) === false
                || ($target !== null && (! is_string($target) || (! isset($targets[$target]) && $target !== self::EXCLUDE_TRANSACTION)))) {
                $this->invalidTransaction();
            }
            if ($target !== null) {
                $ids[] = $id;
            }
        }

        $selected = $ids === [] ? collect() : $this->selectedTransactions($report->year, $report->quarter, $ids)->get()->keyBy('id');
        $changes = [];
        foreach ($patch as $id => $target) {
            $before = $decisions[$id] ?? null;
            $beforeHash = $fingerprints[$id] ?? null;
            $hash = null;
            if ($target === null) {
                unset($decisions[$id], $fingerprints[$id]);
            } else {
                $transaction = $selected->get($id);
                $submitted = $evidence[$id] ?? null;
                if (! $transaction || ! is_string($submitted) || ! hash_equals($this->transactionFingerprint($transaction), $submitted)) {
                    $this->changedTransaction();
                }
                if ($target !== self::EXCLUDE_TRANSACTION && ! $this->allowsTarget($transaction, $target, $mapping)) {
                    $this->invalidTransaction();
                }
                $decisions[$id] = $target;
                $fingerprints[$id] = $hash = $submitted;
            }
            $confirmedAgain = $target !== null && ($snapshot['entries'][$id]['source'] ?? null) === 'stale';
            if ($target !== $before || $hash !== $beforeHash || $confirmedAgain) {
                $changes[$id] = ['before' => $before, 'after' => $target, 'before_hash' => $beforeHash, 'after_hash' => $hash];
            }
        }

        return ['mapping' => $decisions, 'fingerprints' => $fingerprints, 'changes' => $changes];
    }

    private function allowsTarget(BankTransaction $transaction, string $target, array $mapping): bool
    {
        $categoryId = $transaction->category_id;

        return $this->allowsDirection($target, $transaction->transaction_type, $categoryId !== null ? ($mapping[$categoryId] ?? null) : null, $transaction->category?->type);
    }

    private function staleReason(BankTransaction $transaction, string $target, array $mapping, ?string $approvedFingerprint, string $fingerprint): ?string
    {
        return match (true) {
            $approvedFingerprint !== $fingerprint => 'changed',
            $target !== self::EXCLUDE_TRANSACTION && ! $this->allowsTarget($transaction, $target, $mapping) => 'direction',
            default => null,
        };
    }

    public function isTransactionStale(BankTransaction $transaction, string $target, array $mapping, array $snapshot, ?string $fingerprint = null): bool
    {
        $id = $transaction->getKey();

        return ($snapshot['entries'][$id]['source'] ?? 'stale') === 'stale'
            || $this->staleReason(
                $transaction, $target, $mapping, $snapshot['fingerprints'][$id] ?? null,
                $fingerprint ?? $this->transactionFingerprint($transaction),
            ) !== null;
    }

    public function validateTransactionEvidence(MiningReport $report): void
    {
        $decisions = $report->transaction_mapping ?? [];
        if ($decisions === []) {
            return;
        }

        $snapshot = $report->transaction_snapshot;
        $mapping = $report->mapping;
        $seen = 0;
        foreach ($this->selectedTransactions($report->year, $report->quarter, array_keys($decisions))->lazyById() as $transaction) {
            $id = $transaction->getKey();
            if ($this->isTransactionStale($transaction, $decisions[$id], $mapping, $snapshot ?? [])) {
                $this->changedTransaction();
            }
            $seen++;
        }
        if ($seen !== count($decisions)) {
            $this->changedTransaction();
        }
    }

    private function invalidTransaction(): never
    {
        throw ValidationException::withMessages(['report' => __('Periksa kembali transaksi dan kesesuaian arah mutasi dengan pos tujuan.')]);
    }

    private function changedTransaction(): never
    {
        throw ValidationException::withMessages(['report' => __('Bukti transaksi telah berubah atau tidak tersedia. Periksa kembali pemetaan transaksi sebelum melanjutkan.')]);
    }

    /** @return array{automatic: array, snapshot: array} */
    public function collect(int $year, int $quarter, array $mapping, array $decisions = [], array $fingerprints = [], array $previousEntries = [], int $closedQuarter = 0): array
    {
        $data = [];
        $start = CarbonImmutable::create($year, 1, 1);
        for ($q = 1; $q <= $quarter; $q++) {
            $end = $start->addQuarters($q)->subSecond()->toDateTimeString();
            $balances = BankAccount::balanceRange(null, $start->toDateString(), $end);
            $data['dF40'] = $balances['awal'];
            $data['a'.chr(68 + $q).'8'] = $balances['akhir'];
        }

        $from = $start->addQuarters($closedQuarter)->toDateString();
        $entries = $closedQuarter > 0 ? $previousEntries : [];
        $rows = $this->transactions($year, $quarter)
            ->when($closedQuarter > 0, fn ($q) => $q->where('transaction_date', '>=', $from))
            ->with(self::TRANSACTION_CATEGORY)->select(self::TRANSACTION_FIELDS)->lazyById();
        foreach ($rows as $transaction) {
            $id = $transaction->getKey();
            if (isset($entries[$id])) {
                continue;
            }
            $categoryId = $transaction->category_id;
            $decision = $decisions[$id] ?? null;
            $target = $decision ?? ($categoryId !== null ? ($mapping[$categoryId] ?? null) : null);
            $hash = $this->transactionFingerprint($transaction);
            $reason = $decision !== null ? $this->staleReason($transaction, $decision, $mapping, $fingerprints[$id] ?? null, $hash) : null;
            $source = match (true) {
                $reason !== null => 'stale',
                $decision === self::EXCLUDE_TRANSACTION => 'excluded',
                $decision !== null => 'transaction',
                $target !== null => 'category',
                default => 'unmapped',
            };
            $date = $transaction->transaction_date;
            $cell = in_array($source, ['category', 'transaction'], true) ? $this->transactionCell($target, $date->month) : null;
            $contribution = null;
            if ($cell !== null) {
                $contribution = $this->transactionContribution($target, $transaction->transaction_type, $transaction->amount);
                $total = ($data[$cell] ?? 0) + $contribution;
                if (! is_int($total)) {
                    throw ValidationException::withMessages(['report' => __('Nilai laporan melebihi batas presisi Excel. Periksa kembali volume dan nominal.')]);
                }
                $data[$cell] = $total;
            }
            $entries[$id] = [
                'hash' => $hash, 'cell' => $cell, 'target' => $target, 'source' => $source,
                'amount' => $transaction->amount, 'type' => $transaction->transaction_type,
                'date' => $date->toDateString(), 'category_id' => $categoryId, 'reason' => $reason,
                'contribution' => $contribution,
            ];
        }

        foreach (array_diff_key($decisions, $entries) as $id => $target) {
            if (! isset($previousEntries[$id])) {
                $this->changedTransaction();
            }
            $entries[$id] = array_replace($previousEntries[$id], [
                'target' => $target, 'cell' => null, 'source' => 'stale', 'reason' => 'missing', 'contribution' => null,
            ]);
        }

        return [
            'automatic' => $data,
            'snapshot' => ['entries' => $entries, 'fingerprints' => $fingerprints, 'from' => $from],
        ];
    }

    private function transactionCell(string $target, int $month): string
    {
        $sheet = $target[0];
        $column = $sheet === 'e' ? 68 + $month : ($sheet === 'b' ? 69 : 68) + intdiv($month + 2, 3);

        return $sheet.chr($column).substr($target, 1);
    }

    private function transactionContribution(string $target, string $direction, int $amount): int|float
    {
        $positive = ($direction === 'credit') === in_array($target, self::CREDIT_TARGETS, true);

        return $positive ? $amount : -$amount;
    }

    public function transactionContributors(array $snapshot, string $cell): array
    {
        $contributors = [];
        foreach ($snapshot['entries'] as $id => $entry) {
            if ($entry['cell'] === $cell) {
                $contributors[] = [
                    'id' => (int) $id,
                    'date' => $entry['date'],
                    'direction' => $entry['type'],
                    'amount' => $entry['contribution'] ?? $this->transactionContribution($entry['target'], $entry['type'], $entry['amount']),
                    'method' => $entry['source'],
                    'target' => $entry['target'],
                ];
            }
        }
        usort($contributors, fn ($a, $b) => [$b['date'], $b['id']] <=> [$a['date'], $a['id']]);

        return $contributors;
    }

    public function transactionCoverage(array $snapshot): array
    {
        $counts = array_count_values(array_column($snapshot['entries'], 'source'));

        return [
            'total' => count($snapshot['entries']),
            'mapped' => ($counts['category'] ?? 0) + ($counts['transaction'] ?? 0),
            'overridden' => $counts['transaction'] ?? 0,
            'excluded' => $counts['excluded'] ?? 0,
            'unmapped' => $counts['unmapped'] ?? 0,
            'stale' => $counts['stale'] ?? 0,
            'from' => $snapshot['from'],
        ];
    }

    public function transactionCellCounts(array $snapshot): array
    {
        $counts = [];
        foreach ($snapshot['entries'] as ['cell' => $cell, 'source' => $source]) {
            if ($cell !== null) {
                $counts[$cell] ??= ['category' => 0, 'transaction' => 0];
                $counts[$cell][$source]++;
            }
        }

        return $counts;
    }
}
