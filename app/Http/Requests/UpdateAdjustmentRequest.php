<?php

namespace App\Http\Requests;

use App\Models\BankTransaction;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Ubah penyesuaian saldo: tanggal, saldo seharusnya, keterangan, lampiran. Rekening & kategori
 * tetap. Hanya baris berkategori bertipe `adjustment`, dengan izin `edit transfer`.
 */
class UpdateAdjustmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        $transaction = $this->route('bankTransaction');

        return $transaction instanceof BankTransaction
            && $transaction->category?->type === 'adjustment'
            && ($this->user()?->can('edit transfer') ?? false);
    }

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return [
            'adjustment_date' => ['required', 'date'],
            'expected_balance' => ['required', 'integer'],
            'description' => ['required', 'string', 'max:255'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
            'remove_attachment' => ['nullable', 'boolean'],
        ];
    }

    /**
     * Label isian di formulir adalah "Keterangan / alasan", bukan "Deskripsi".
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['description' => __('keterangan')];
    }
}
