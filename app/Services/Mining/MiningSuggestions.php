<?php

namespace App\Services\Mining;

use App\Models\MiningReport;
use App\Models\TransactionCategory;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MiningSuggestions
{
    public function __construct(private MiningSources $sources, private MiningAdvisor $advisor) {}

    public function forDraft(MiningReport $draft): array
    {
        $categories = TransactionCategory::query()
            ->whereIn('type', ['income', 'expense', 'financing'])
            ->whereNotIn('id', array_keys($draft->mapping))
            ->get(['id', 'label', 'type', 'pl_group'])
            ->keyBy('id');

        // Satu pembacaan untuk nominal dan bukti. Batasi cuplikan di database,
        // tetapi hitung jumlah dan mutasi neto atas seluruh transaksi periode.
        $ranked = $this->sources->transactions($draft->year, $draft->quarter)
            ->whereIntegerNotInRaw('id', array_keys($draft->transaction_mapping ?? []))
            ->where(fn ($q) => $q->whereNull('category_id')->orWhereIn('category_id', $categories->keys()))
            ->select(['id', 'category_id', 'transaction_date'])
            ->selectRaw("CASE WHEN transaction_type = 'credit' THEN amount ELSE -amount END AS movement")
            ->selectRaw('COUNT(*) OVER (PARTITION BY category_id) AS total')
            ->selectRaw("SUM(CASE WHEN transaction_type = 'credit' THEN 1 ELSE 0 END) OVER (PARTITION BY category_id) AS credits")
            ->selectRaw("SUM(CASE WHEN transaction_type = 'credit' THEN amount ELSE -amount END) OVER (PARTITION BY category_id) AS net")
            ->selectRaw('ROW_NUMBER() OVER (PARTITION BY category_id ORDER BY transaction_date DESC, id DESC) AS position_in_category');

        $rows = DB::query()->fromSub($ranked, 'ranked')
            ->join('bank_transactions as tx', 'tx.id', '=', 'ranked.id')
            ->where('position_in_category', '<=', 3)
            ->orderBy('ranked.category_id')->orderBy('position_in_category')
            ->get(['ranked.*', 'tx.description']);

        $uncategorized = 0;
        $candidates = $details = [];
        foreach ($rows as $row) {
            $id = $row->category_id;
            if ($id === null) {
                $uncategorized = (int) $row->total;

                continue;
            }
            // Sama dengan batas nominal pada matriks, sebelum konversi ke integer dan JSON.
            if (abs((float) $row->net) > 999_999_999_999_999 || abs((float) $row->movement) > 999_999_999_999_999) {
                throw ValidationException::withMessages(['report' => __('Nilai laporan melebihi batas presisi Excel. Periksa kembali volume dan nominal.')]);
            }
            $candidates[$id] ??= [
                ...$categories[$id]->only(['id', 'label', 'type', 'pl_group']),
                'count' => (int) $row->total,
                'credits' => (int) $row->credits,
                'debits' => (int) $row->total - (int) $row->credits,
            ];
            $candidates[$id]['samples'][] = (string) $row->description;
            $details[$id] ??= ['categoryId' => $id, 'count' => (int) $row->total, 'net' => (int) $row->net];
            $details[$id]['evidence'][] = [
                'id' => $row->id,
                'date' => substr($row->transaction_date, 0, 10),
                'amount' => (int) $row->movement,
                'description' => (string) $row->description,
            ];
        }

        // Nominal dan bukti transaksi tetap di aplikasi.
        $targets = $this->sources->targets($draft->matrix['sheets']);
        $eligible = array_filter($candidates, fn ($category) => match ($category['type']) {
            'income' => $details[$category['id']]['net'] > 0,
            'expense' => $details[$category['id']]['net'] < 0,
            default => false,
        });
        $proposals = $this->advisor->suggest(array_values($eligible), $targets);
        $suggestions = [];
        foreach ($proposals as $id => $proposal) {
            $suggestions[] = $details[$id] + $proposal;
        }

        return [
            'suggestions' => $suggestions,
            'uncategorized' => $uncategorized,
            'unresolved' => array_keys(array_diff_key($candidates, $proposals)),
        ];
    }
}
