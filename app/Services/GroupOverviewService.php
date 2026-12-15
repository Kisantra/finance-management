<?php

namespace App\Services;

use App\Models\Company;
use App\Models\CompanyProfile;
use App\Models\FundRequest;
use App\Models\Invoice;
use App\Models\Reimbursement;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Spatie\Permission\PermissionRegistrar;

/**
 * Lensa grup "Semua perusahaan": satu layar yang membaca beberapa perusahaan sekaligus
 * (docs/module/dashboard.md › Semua perusahaan).
 *
 * Dua tahap, sengaja dipisah:
 * - memberships(): siapa membuka apa — peran & izin per perusahaan. Spatie teams hidup di
 *   database PUSAT, jadi tahap ini tidak membuka database perusahaan dan halaman bisa
 *   langsung tampil.
 * - snapshot(): angka satu perusahaan, dibaca di database perusahaan itu. Dipanggil dari
 *   prop deferred per perusahaan, sehingga satu database yang lambat/gagal tidak menahan
 *   kartu lain.
 *
 * Peran bisa berbeda per perusahaan: angka keuangan hanya untuk perusahaan tempat pengguna
 * memegang `view dashboard` — aturan yang sama dengan halaman Ringkasan.
 */
class GroupOverviewService
{
    /**
     * Perusahaan aktif yang dapat dibuka pengguna, urut nama, beserta peran & izin
     * yang menentukan isi kartunya.
     *
     * @param  Collection<int, Company>  $companies  hasil companies()
     * @return Collection<int, array{slug: string, name: string, abbreviation: string|null, role: string|null, can: array{dashboard: bool, invoices: bool, reimbursements: bool, fund_requests: bool, act: bool}}>
     */
    public function memberships(User $user, Collection $companies): Collection
    {
        // Baca hak pemilik sekali untuk daftar ini. Prop angka yang ditunda
        // tetap memeriksa izin kembali di masing-masing perusahaan pada request-nya.
        $ownerPermissions = $user->isSystemOwner()
            ? app(PermissionRegistrar::class)->getPermissions(['guard_name' => 'web'])->pluck('name')
            : null;

        return $companies
            ->filter(fn (Company $company) => $company->isActive())
            ->map(fn (Company $company) => $this->dalamTim($user, $company, function () use ($user, $company, $ownerPermissions) {
                $permissions = $ownerPermissions ?? $user->getAssignedPermissions()->where('guard_name', 'web')->pluck('name');

                return [
                    'slug' => $company->getTenantKey(),
                    'name' => $company->name,
                    'abbreviation' => $company->abbreviation,
                    'role' => $user->getRoleNames()->first(),
                    'can' => [
                        'dashboard' => $permissions->contains('view dashboard'),
                        'invoices' => $permissions->contains('view invoices'),
                        'reimbursements' => $permissions->contains('view reimbursements'),
                        'fund_requests' => $permissions->contains('view fund requests'),
                        'act' => $permissions->intersect(ActionCountService::IZIN)->isNotEmpty(),
                    ],
                ];
            }))->values();
    }

    /** @return Collection<int, Company> */
    public function companies(User $user): Collection
    {
        return $user->accessibleCompanies()->orderBy('name')->get();
    }

    /**
     * Angka satu perusahaan untuk kartunya. `status`:
     * - `ok`        — angka terisi sesuai izin;
     * - `not_ready` — profil belum lengkap / nomor invoice lama belum ditinjau (gerbang
     *                 EnsureCompanyProfileComplete): perusahaan belum dipakai, angkanya tidak berarti.
     *
     * Exception TIDAK ditelan di sini; pemanggil (prop deferred) yang mengubahnya menjadi
     * state gagal per kartu. Konteks perusahaan & tim sudah pulih sebelum exception keluar.
     *
     * @return array<string, mixed>
     */
    public function snapshot(User $user, Company $company): array
    {
        return $this->dalamPerusahaan($user, $company, function () use ($user): array {
            if (! $this->siapDipakai()) {
                return ['status' => 'not_ready'];
            }

            $finance = $user->can('view dashboard');

            return [
                'status' => 'ok',
                ...($finance ? $this->keuangan() : ['finance' => null, 'invoices' => null]),
                'actions' => $finance && app(ActionCountService::class)->canAct($user)
                    ? app(ActionCountService::class)->forUser($user)
                    : null,
                // Pengajuan milik sendiri hanya untuk kartu tanpa angka keuangan (mis. Staff).
                'mine' => $finance ? null : $this->pengajuanSaya($user),
            ];
        });
    }

    /**
     * Rumus yang sama persis dengan halaman Ringkasan (DashboardStatsService): bulan berjalan,
     * transfer antar akun sendiri dinetralkan, grafik 6 bulan semua rekening.
     *
     * @return array{finance: array<string, mixed>, invoices: array{count: int, amount: int, overdue: int}}
     */
    private function keuangan(): array
    {
        $today = Carbon::today();
        $angka = new DashboardStatsService;
        $stats = $angka->stats($today->copy()->startOfMonth(), $today->copy()->endOfMonth());
        $chart = $angka->cashFlowChart(['period' => 'monthly', 'from' => null, 'to' => null, 'account' => null]);

        // Sama dengan baris "lewat tempo" kartu Invoice Belum Dibayar di Ringkasan: jatuh tempo < hari ini.
        $overdue = Invoice::whereIn('status', DashboardStatsService::PENDING)
            ->whereDate('due_date', '<', $today)
            ->count();

        return [
            'finance' => [
                'total_balance' => $stats['total_balance'],
                'total_bank' => $stats['total_bank'],
                'total_cash' => $stats['total_cash'],
                'income' => $stats['income_this_month'],
                'expenses' => $stats['expenses_this_month'],
                'net' => $stats['net_this_month'],
                'chart' => [
                    'labels' => $chart['labels'],
                    'income' => $chart['income'],
                    'expenses' => $chart['expenses'],
                ],
            ],
            'invoices' => [
                'count' => $stats['pending_invoices_count'],
                'amount' => $stats['pending_invoices_amount'],
                'overdue' => $overdue,
            ],
        ];
    }

    /**
     * Reimbursement & pengajuan dana milik pengguna yang masih berjalan: menunggu tinjauan
     * (pending) atau sudah disetujui tetapi belum dibayar/dicairkan (approved). Nominal
     * reimbursement = sisa yang belum dibayar (pembayaran bisa bertahap).
     *
     * @return array{reimbursements: array{pending: int, approved: int, amount: int}|null, fund_requests: array{pending: int, approved: int, amount: int}|null}
     */
    private function pengajuanSaya(User $user): array
    {
        $reimbursements = null;
        if ($user->can('view reimbursements')) {
            $rows = Reimbursement::query()
                ->where('user_id', $user->id)
                ->whereIn('status', ['pending', 'approved'])
                ->get(['status', 'amount', 'amount_paid']);

            $reimbursements = [
                'pending' => $rows->where('status', 'pending')->count(),
                'approved' => $rows->where('status', 'approved')->count(),
                'amount' => (int) $rows->sum(fn (Reimbursement $r) => max(0, $r->amount - $r->amount_paid)),
            ];
        }

        $fundRequests = null;
        if ($user->can('view fund requests')) {
            $rows = FundRequest::query()
                ->where('user_id', $user->id)
                ->whereIn('status', ['pending', 'approved'])
                ->get(['status', 'total_amount']);

            $fundRequests = [
                'pending' => $rows->where('status', 'pending')->count(),
                'approved' => $rows->where('status', 'approved')->count(),
                'amount' => (int) $rows->sum('total_amount'),
            ];
        }

        return ['reimbursements' => $reimbursements, 'fund_requests' => $fundRequests];
    }

    /** Cermin EnsureCompanyProfileComplete: perusahaan yang gerbangnya masih tertutup belum dipakai. */
    private function siapDipakai(): bool
    {
        if (! config('app.require_company_profile', true)) {
            return true;
        }

        $profil = CompanyProfile::current();

        return $profil !== null && $profil->missingFields() === [] && ! $profil->needsInvoiceReview();
    }

    /**
     * Jalankan $callback di database & tim Spatie perusahaan itu, lalu pulihkan konteks
     * sebelumnya — juga saat exception. JANGAN tenancy()->runForMultiple(): vendor
     * memulihkan konteks tanpa try/finally, sehingga satu kegagalan meninggalkan koneksi
     * default di database perusahaan terakhir (dikunci tests/Tenancy/LensaGrupTest.php).
     *
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T
     */
    private function dalamPerusahaan(User $user, Company $company, callable $callback): mixed
    {
        $sebelumnya = tenant();

        try {
            tenancy()->initialize($company);

            return $this->dalamTim($user, $company, $callback);
        } finally {
            if ($sebelumnya) {
                tenancy()->initialize($sebelumnya);
            } else {
                tenancy()->end();
            }
        }
    }

    /**
     * Izin Spatie dibaca per tim (= perusahaan). Relasi roles/permissions di-cache pada
     * model user, jadi wajib dilepas saat tim berganti (pola AksesClaude::dalamTim()).
     *
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T
     */
    private function dalamTim(User $user, Company $company, callable $callback): mixed
    {
        $sebelumnya = getPermissionsTeamId();
        setPermissionsTeamId($company->getTenantKey());
        $user->unsetRelation('roles')->unsetRelation('permissions');

        try {
            return $callback();
        } finally {
            setPermissionsTeamId($sebelumnya);
            $user->unsetRelation('roles')->unsetRelation('permissions');
        }
    }
}
