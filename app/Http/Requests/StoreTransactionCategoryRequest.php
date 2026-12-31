<?php

namespace App\Http\Requests;

use App\Models\TransactionCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTransactionCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $target = $this->route('transactionCategory');
        $hasChildren = $target && $target->children()->exists();
        $type = is_string($this->input('type')) ? $this->input('type') : '';
        $groups = array_keys(TransactionCategory::PL_GROUP_JENIS, $type, true);

        return [
            'type' => ['required', 'in:income,expense,financing,transfer,adjustment',
                Rule::when($hasChildren, Rule::in([$target?->type]))],
            'pl_group' => ['nullable', Rule::in($groups)],
            'label' => ['required', 'string', 'max:255'],
            'parent_id' => [
                'nullable', 'integer', Rule::notIn([$target?->id]),
                Rule::prohibitedIf($hasChildren),
                Rule::exists('transaction_categories', 'id')->whereNull('parent_id')->where('type', $type)->whereNull('system_key'),
            ],
        ];
    }
}
