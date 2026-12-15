<?php

namespace App\Http\Requests;

use App\Http\Middleware\RedirectToFirstRunSetup;
use App\Rules\DatabasePerusahaanBelumAda;
use App\Services\SetupToken;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class SetupRequest extends FormRequest
{
    /** Hanya pemegang tautan sekali pakai dari deploy.sh (lihat SetupController::unlock). */
    public function authorize(): bool
    {
        return RedirectToFirstRunSetup::isPending()
            && app(SetupToken::class)->matches($this->session()->get('setup_token_digest'));
    }

    /**
     * Slug mengikuti aturan form Tambah perusahaan (StoreCompanyRequest): permanen, menjadi
     * alamat /c/{slug}, nama database (awalan instalasi + slug), dan folder berkas.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'admin_name' => ['required', 'string', 'max:255'],
            'admin_email' => ['required', 'email', 'max:255', 'unique:mysql.users,email'],
            'admin_password' => ['required', 'confirmed', Password::min(8)],
            'company_name' => ['required', 'string', 'max:100'],
            'slug' => [
                'required', 'string', 'min:3', 'max:'.min(40, 64 - strlen((string) config('tenancy.database.prefix'))),
                'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/',
                'unique:mysql.companies,id',
                new DatabasePerusahaanBelumAda,
            ],
            'abbreviation' => ['required', 'string', 'min:2', 'max:10', 'alpha:ascii'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'slug.regex' => __('Kode URL hanya boleh huruf kecil, angka, dan strip (mis. pt-kinara).'),
            'abbreviation.alpha' => __('Singkatan hanya boleh huruf, mis. KSN.'),
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'slug' => strtolower(trim((string) $this->input('slug'))),
            'abbreviation' => strtoupper(trim((string) $this->input('abbreviation'))),
            'admin_email' => strtolower(trim((string) $this->input('admin_email'))),
        ]);
    }
}
