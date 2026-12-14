<?php

namespace App\Services\Mining;

use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\TransactionCategory;
use Carbon\CarbonImmutable;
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
        $rows = BankTransaction::query()
            ->whereIn('category_id', array_keys($mapping))
            ->whereBetween('transaction_date', [$start->toDateString(), $end])
            ->whereNull('transfer_group_id')
            ->where(fn ($q) => $q->whereNull('reference_number')->orWhere('reference_number', 'not like', 'TRF%'))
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
