<?php

namespace App\Http\Requests\Admin;

use App\Models\Company;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class DestroyCompanyRequest extends FormRequest
{
    /**
     * Izin, satu organisasi, dan bukan perusahaan yang sedang dibuka dicek
     * SEBELUM validasi: pengguna lintas organisasi harus mendapat 403, bukan 422.
     */
    public function authorize(): bool
    {
        $target = $this->targetCompany();

        return $this->user()->can('manage companies')
            && $target->organization_id === $this->user()->companyAdministrationOrganizationId()
            && tenant()?->getTenantKey() !== $target->getTenantKey();
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'confirm_name' => [
                'required', 'string',
                function (string $attribute, mixed $value, Closure $fail): void {
                    if ($value !== $this->targetCompany()->name) {
                        $fail(__('Nama yang diketik tidak sama dengan nama perusahaan.'));
                    }
                },
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'confirm_name.required' => __('Ketik nama perusahaan untuk mengonfirmasi penghapusan.'),
        ];
    }

    private function targetCompany(): Company
    {
        return $this->route('targetCompany');
    }
}
