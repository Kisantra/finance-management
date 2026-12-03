<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Baca struk untuk formulir pengeluaran. Hanya untuk yang boleh mengisi formulir pemakainya
 * (`untuk`: reimbursement, Catat Pemasukan, atau Catat Pengeluaran; tanpa `untuk` cukup salah
 * satunya); bagian AI tetap diperiksa AiGateway (izin `use ai`, sakelar, kuota). Jenis & ukuran
 * berkas sama dengan lampiran formulir itu.
 */
class BacaStrukRequest extends FormRequest
{
    /** Formulir pemakai => izin untuk mengisinya. */
    public const UNTUK = [
        'reimbursement' => 'create reimbursements',
        'pemasukan' => 'create income',
        'pengeluaran' => 'create expense',
    ];

    public function authorize(): bool
    {
        $pengguna = $this->user();

        if ($pengguna === null) {
            return false;
        }

        $untuk = $this->input('untuk');

        return is_string($untuk) && isset(self::UNTUK[$untuk])
            ? $pengguna->can(self::UNTUK[$untuk])
            : $pengguna->canAny(array_values(self::UNTUK));
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'berkas' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
            'untuk' => ['nullable', 'string', 'in:'.implode(',', array_keys(self::UNTUK))],
        ];
    }
}
