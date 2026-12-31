<?php

namespace App\Services;

use App\Models\BankTransaction;
use App\Models\BankTransactionSplit;
use App\Models\TransactionCategory;
use Illuminate\Validation\ValidationException;

class TransactionSplits
{
    public static function rules(string $prefix = ''): array
    {
        return [
            $prefix.'description' => ['required', 'string', 'max:255'],
            $prefix.'category_id' => ['required', 'integer'],
            $prefix.'amount' => ['required', 'integer', 'min:1', 'max:9007199254740991'],
            $prefix.'note' => ['nullable', 'string', 'max:2000'],
            $prefix.'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
            $prefix.'remove_attachment' => ['sometimes', 'boolean'],
        ];
    }

    public static function checkParent(BankTransaction $parent, int $sum, ?int $categoryId = null, ?int $amount = null): void
    {
        $category = TransactionCategory::find($categoryId ?? $parent->category_id);
        if (! $category || $category->type !== BankTransaction::featureForType($parent->transaction_type)
            || $category->isSystem() || $parent->transfer_group_id || $parent->permissionFeature() === 'transfer' || $parent->managingModule()) {
            throw ValidationException::withMessages(['category_id' => __('Hanya transaksi pemasukan atau pengeluaran manual yang bisa dirincikan.')]);
        }
        if ($sum > ($amount ?? $parent->amount)) {
            throw ValidationException::withMessages(['amount' => __('Total rincian melebihi nominal transaksi.')]);
        }
    }

    public static function saveParts(BankTransaction $parent, array $items, ?BankTransactionSplit $editing = null): void
    {
        $other = $parent->splits()->when($editing, fn ($q) => $q->whereKeyNot($editing->id));
        self::checkParent($parent, (int) $other->sum('amount') + array_sum(array_column($items, 'amount')));
        $categories = TransactionCategory::whereIn('id', array_column($items, 'category_id'))
            ->where('type', BankTransaction::featureForType($parent->transaction_type))
            ->whereNull('system_key')->doesntHave('children')->lockForUpdate()->pluck('id');
        foreach ($items as $item) {
            if (! $categories->contains((int) $item['category_id'])) {
                throw ValidationException::withMessages(['category_id' => __('Pilih kategori rincian yang sesuai dengan jenis transaksi.')]);
            }
        }
        foreach ($items as $item) {
            $part = $editing ?? $parent->splits()->make();
            $part->fill(collect($item)->only(['description', 'category_id', 'amount', 'note'])->all());
            $file = $item['attachment'] ?? null;
            if ($file || ($item['remove_attachment'] ?? false)) {
                BankTransactionSplit::discard($part->attachment_path);
                $part->attachment_path = $file?->store('transaction-splits', 'local');
                if ($file && ! $part->attachment_path) {
                    throw ValidationException::withMessages(['attachment' => __('Bukti rincian gagal disimpan.')]);
                }
                $part->attachment_name = $file ? mb_substr($file->getClientOriginalName(), 0, 255) : null;
            }
            $part->save();
            $part->record($editing ? 'edit' : 'add');
        }
    }
}
