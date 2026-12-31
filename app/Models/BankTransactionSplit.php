<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class BankTransactionSplit extends Model
{
    protected $fillable = ['description', 'amount', 'category_id', 'note', 'attachment_path', 'attachment_name'];

    protected $hidden = ['attachment_path'];

    protected $casts = ['amount' => 'integer', 'category_id' => 'integer'];

    public function category(): BelongsTo
    {
        return $this->belongsTo(TransactionCategory::class);
    }

    // Kedua sisi memakai scope rekening dan pencatat sebelum digabung.
    public static function allocations(): Builder
    {
        $columns = ['bank_transactions.id', 'bank_transactions.transaction_type', 'bank_transactions.transaction_date', 'bank_transactions.bank_account_id'];
        $base = BankTransaction::query()->select($columns)
            ->addSelect('bank_transactions.category_id', 'bank_transactions.description', 'bank_transactions.category_corrected')
            ->selectRaw('bank_transactions.amount - COALESCE((SELECT SUM(s.amount) FROM bank_transaction_splits s WHERE s.bank_transaction_id = bank_transactions.id), 0) AS amount')
            ->toBase();
        $parts = BankTransaction::query()->join('bank_transaction_splits as part', 'part.bank_transaction_id', '=', 'bank_transactions.id')
            ->select($columns)->addSelect('part.category_id', 'part.description', DB::raw('0 as category_corrected'), 'part.amount')->toBase();

        return DB::query()->fromSub($base->unionAll($parts), 'bank_transactions')->where('bank_transactions.amount', '>', 0);
    }

    /** Hanya untuk baris yang sudah melalui scope BankTransaction. */
    public static function forRows(Collection $rows): Collection
    {
        $ids = $rows->reject(fn ($row) => ($row->source_type ?? null) === 'payment')->pluck('id')->filter();
        if ($ids->isEmpty()) {
            return collect();
        }

        return self::query()->whereIn('bank_transaction_id', $ids)
            ->join('transaction_categories as cat', 'cat.id', '=', 'bank_transaction_splits.category_id')
            ->select(['bank_transaction_splits.id', 'bank_transaction_id', 'description', 'amount', 'category_id', 'note', 'attachment_name', 'cat.label as category_label'])
            ->orderBy('bank_transaction_splits.id')->get()->groupBy('bank_transaction_id');
    }

    public function record(string $action): void
    {
        DB::table('transaction_split_events')->insert([
            'bank_transaction_id' => $this->bank_transaction_id,
            'user_id' => auth()->id(),
            'action' => $action,
            'snapshot' => json_encode([...$this->only('id', 'description', 'amount', 'category_id', 'note', 'attachment_name'), 'category_label' => $this->category->label], JSON_THROW_ON_ERROR),
            'created_at' => now(),
        ]);
    }

    public static function discard(?string $path): void
    {
        if ($path) {
            DB::afterCommit(fn () => Storage::disk('local')->delete($path));
        }
    }
}
