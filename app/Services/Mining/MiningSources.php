<?php

namespace App\Services\Mining;

use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\TransactionCategory;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\ValidationException;

class MiningSources
{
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

    /** @return array<string, 'finance'|'manual'|'override'|'unmapped'|'unavailable'> */
    public function cellSources(array $matrix, array $automatic, array $mapping, array $manual): array
    {
        $inputs = array_diff_key($matrix['inputs'] ?? [], $matrix['formulas'] ?? []);
        $mapped = array_fill_keys($mapping, true);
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
            ->whereBetween('transaction_date', [$start->toDateString(), $start->addQuarters($quarter)->subDay()->toDateString()])
            ->whereNull('transfer_group_id')
            ->where(fn ($q) => $q->whereNull('reference_number')->orWhere('reference_number', 'not like', 'TRF%'));
    }

    public function collect(int $year, int $quarter, array $mapping): array
    {
        $data = [];
        $start = CarbonImmutable::create($year, 1, 1);
        for ($q = 1; $q <= $quarter; $q++) {
            $end = $start->addQuarters($q)->subDay()->toDateString();
            $balances = BankAccount::balanceRange(null, $start->toDateString(), $end);
            $data['dF40'] = $balances['awal'];
            $data['a'.chr(68 + $q).'8'] = $balances['akhir'];
        }
        if ($mapping === []) {
            return $data;
        }

        // Agregasi per arah. Transaksi balik mengurangi nilai baris yang dipetakan.
        $rows = $this->transactions($year, $quarter)
            ->whereIn('category_id', array_keys($mapping))
            ->selectRaw("category_id, MONTH(transaction_date) AS bulan, SUM(CASE WHEN transaction_type = 'credit' THEN amount ELSE -amount END) AS net")
            ->groupBy('category_id', 'bulan')
            ->toBase()->get();

        foreach ($rows as $item) {
            $target = $mapping[$item->category_id];
            $sheet = $target[0];
            $column = $sheet === 'e'
                ? 68 + $item->bulan
                : ($sheet === 'b' ? 69 : 68) + intdiv($item->bulan + 2, 3);
            $key = $sheet.chr($column).substr($target, 1);
            $sign = in_array($target, ['b22', 'b23', 'b27'], true) ? 1 : -1;
            $data[$key] = ($data[$key] ?? 0) + $sign * (int) $item->net;
        }

        return $data;
    }
}
