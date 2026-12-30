<?php

namespace App\Http\Requests;

use App\Services\TransactionAccess;
use Illuminate\Foundation\Http\FormRequest;

class PayLoanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'bank_account_id' => ['required', TransactionAccess::accountRule()],
            'payment_date' => ['required', 'date', 'before_or_equal:today'],
            'principal_paid' => ['nullable', 'integer', 'min:0'],
            'interest_paid' => ['nullable', 'integer', 'min:0'],
            'reference_number' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
        ];
    }
}
