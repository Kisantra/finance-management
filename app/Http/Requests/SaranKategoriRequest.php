<?php

namespace App\Http\Requests;

use App\Models\BankTransaction;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Saran kategori untuk dialog Catat Pemasukan/Pengeluaran. Izinnya sama dengan mencatat transaksinya
 * (`create income` / `create expense`); bagian AI masih diperiksa AiGateway (izin `use ai`, sakelar).
 */
class SaranKategoriRequest extends FormRequest
{
    public function authorize(): bool
    {
        $type = $this->input('transaction_type');

        // Tipe tidak sah diserahkan ke validasi (422), bukan 403.
        if (! in_array($type, ['credit', 'debit'], true)) {
            return true;
        }

        return $this->user()?->can('create '.BankTransaction::featureForType($type)) ?? false;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'tahap' => ['sometimes', 'in:riwayat,profil,ai'],
            'transaction_type' => ['required', 'in:credit,debit'],
            'description' => ['required', 'string', 'min:3', 'max:255'],
            'amount' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
