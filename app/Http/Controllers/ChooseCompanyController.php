<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ChooseCompanyController extends Controller
{
    /**
     * Pengarah pasca-login (central). Semua jalur masuk (login, verifikasi email,
     * konfirmasi sandi, tamu yang sudah login) berakhir di sini.
     * 0 perusahaan → 403; 1 perusahaan → langsung ke Ringkasan-nya;
     * >1 → Semua perusahaan (`/grup`), ringkasan lintas perusahaan.
     */
    public function __invoke(Request $request): RedirectResponse
    {
        $companies = $request->user()
            ->companies()
            ->where('status', 'active')
            ->get(['companies.id']);

        abort_if($companies->isEmpty(), 403, __('Akun Anda belum terdaftar di perusahaan mana pun. Hubungi administrator.'));

        if ($companies->count() === 1) {
            return redirect()->route('dashboard', ['company' => $companies->first()->getTenantKey()]);
        }

        return redirect()->route('group');
    }
}
