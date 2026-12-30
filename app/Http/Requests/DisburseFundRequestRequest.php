<?php

namespace App\Http\Requests;

use App\Services\TransactionAccess;
use Illuminate\Foundation\Http\FormRequest;

class DisburseFundRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'bank_account_id' => ['required', TransactionAccess::accountRule()],
            'disbursement_date' => ['required', 'date', 'before_or_equal:today'],
            'disbursement_notes' => ['nullable', 'string', 'max:500'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ];
    }
}
