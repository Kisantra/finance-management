<?php

namespace App\Http\Requests;

use App\Models\TransactionCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Terapkan grup L/R ke beberapa kategori sekaligus (dialog Saran grup Laba Rugi). Lebih ketat dari
 * updatePlGroup satuan: grup harus cocok dengan jenis kategorinya (PL_GROUP_JENIS), dan kategori
 * sistem tidak boleh diubah. Izin `manage categories` dipasang di rute.
 */
class TerapkanGrupLrRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1', 'max:200'],
            'items.*.id' => ['required', 'integer', 'distinct', 'exists:transaction_categories,id'],
            'items.*.pl_group' => ['required', Rule::in(TransactionCategory::PL_GROUPS)],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $kategori = TransactionCategory::query()
                ->whereIn('id', collect($this->input('items'))->pluck('id'))
                ->get(['id', 'type', 'system_key', 'label'])
                ->keyBy('id');

            foreach ($this->input('items') as $i => $item) {
                $k = $kategori[(int) $item['id']] ?? null;

                if ($k?->isSystem()) {
                    $validator->errors()->add("items.{$i}.id", __('Kategori sistem ":nama" tidak dapat diubah.', ['nama' => $k->label]));
                } elseif ((TransactionCategory::PL_GROUP_JENIS[$item['pl_group']] ?? null) !== $k?->type) {
                    $validator->errors()->add("items.{$i}.pl_group", __('Grup Laba Rugi untuk ":nama" tidak cocok dengan jenis kategorinya.', ['nama' => $k?->label]));
                }
            }
        });
    }
}
