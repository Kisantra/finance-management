<?php

namespace App\Http\Requests;

use App\Services\TransactionAccess;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Catat penyesuaian saldo (koreksi saldo rekening). Pengguna mengisi SALDO SEHARUSNYA per tanggal;
 * selisihnya dihitung ulang server dari saldo tercatat (BankAccount::balanceAsOf), tidak pernah
 * dipercaya dari klien. Memakai izin menu Transfer & Penyesuaian.
 */
class StoreAdjustmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create transfer') ?? false;
    }

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return [
            'bank_account_id' => ['required', TransactionAccess::accountRule()],
            'adjustment_date' => ['required', 'date'],
            'expected_balance' => ['required', 'integer'],
            'description' => ['required', 'string', 'max:255'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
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
