<?php

namespace App\Http\Controllers;

use App\Models\Company;
use App\Services\GroupOverviewService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class GroupOverviewController extends Controller
{
    /**
     * Semua perusahaan (`/grup`): halaman pertama setelah masuk bagi anggota ≥ 2 perusahaan.
     * Anggota satu perusahaan tidak punya grup untuk dirangkum → kembali ke pengarah
     * pasca-login, yang membawanya langsung ke Ringkasan perusahaannya.
     *
     * Kartu langsung tampil dari database pusat (nama, peran, izin); angka tiap perusahaan
     * menyusul lewat prop deferred `snapshot_{slug}`, satu grup per perusahaan, sehingga
     * dimuat paralel dan bisa dimuat ulang sendiri-sendiri ("Coba lagi").
     */
    public function __invoke(Request $request, GroupOverviewService $grup): RedirectResponse|Response
    {
        $user = $request->user();
        $companies = $grup->companies($user);

        if ($companies->count() < 2) {
            return redirect()->route('choose-company');
        }

        $now = Carbon::now();

        $props = [
            'memberships' => $grup->memberships($user, $companies),
            'generatedAt' => $now->format('H.i'),
            'greeting' => match (true) {
                $now->hour < 11 => 'pagi',
                $now->hour < 15 => 'siang',
                $now->hour < 18 => 'sore',
                default => 'malam',
            },
            'period' => [
                'label' => $now->translatedFormat('F Y'),
                'month' => $now->translatedFormat('M'),
            ],
        ];

        foreach ($companies as $company) {
            $props['snapshot_'.$company->getTenantKey()] = Inertia::defer(
                fn () => $this->snapshotAman($grup, $request, $company),
                $company->getTenantKey(),
            );
        }

        return Inertia::render('group/index', $props);
    }

    /**
     * Kegagalan satu perusahaan (database mati, migrasi tertinggal) menjadi state gagal di
     * kartunya saja — bukan error halaman. Exception tetap dilaporkan ke log & Watchpost.
     *
     * @return array<string, mixed>
     */
    private function snapshotAman(GroupOverviewService $grup, Request $request, Company $company): array
    {
        try {
            return $grup->snapshot($request->user(), $company);
        } catch (Throwable $e) {
            report($e);

            return ['status' => 'error'];
        }
    }
}
