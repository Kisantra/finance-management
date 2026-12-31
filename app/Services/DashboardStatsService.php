<?php

namespace App\Services;

use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\Invoice;
use App\Models\Payment;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Collection as SupportCollection;

/**
 * Satu definisi angka Ringkasan untuk perusahaan yang sedang aktif: saldo, arus kas bulan
 * berjalan, invoice tertunda, dan grafik arus kas. Dipakai halaman Ringkasan
 * (DashboardController) dan lensa grup Semua perusahaan (GroupOverviewService), sehingga
 * angka di dua layar itu selalu sama. Lihat docs/module/dashboard.md.
 *
 * Satu instance = satu perusahaan: memo di bawah menyimpan hasil query database perusahaan
 * yang aktif saat dipanggil. Lensa grup membuat instance baru per perusahaan.
 */
class DashboardStatsService
{
    /**
     * Saldo seluruh rekening, dihitung sekali per instance. Dulu `BankAccount::all()`
     * dipanggil tiga kali dan accessor `balance` menjalankan tiga query agregat per
     * rekening — 3 x (1 + 3N) query hanya untuk saldo.
     *
     * @var Collection<int, BankAccount>|null
     */
    private ?Collection $rekening = null;

    /**
     * Kelompok transfer antar akun sendiri per rentang (BankTransaction::internalTransferGroups()),
     * dipakai kartu Arus Kas dan rincian kategori: dihitung sekali per rentang.
     *
     * @var array<string, SupportCollection<int, object>>
     */
    private array $transferAntarAkun = [];

    /** @return Collection<int, BankAccount> */
    public function rekening(): Collection
    {
        return $this->rekening ??= BankAccount::withBalance()->get();
    }

    /** @return SupportCollection<int, object{date: string, linked: string|null, category: string|null, credit: int, debit: int, internal: int}> */
    public function transferAntarAkun(Carbon $start, Carbon $end): SupportCollection
    {
        return $this->transferAntarAkun[$start->toDateTimeString().'|'.$end->toDateTimeString()]
            ??= BankTransaction::internalTransferGroups($start, $end);
    }

    /**
     * Invarian pemasukan (docs/module/dashboard.md): kredit bank + pembayaran invoice,
     * konsisten dengan rumus saldo rekening. Pengeluaran = debit bank. Transfer antar akun
     * sendiri dikurangkan dari kedua sisi (biaya adminnya tetap pengeluaran), sehingga
     * Pemasukan − Pengeluaran tetap = perubahan total saldo.
     *
     * @return array{total_balance: int, total_bank: int, total_cash: int, income_this_month: int, expenses_this_month: int, net_this_month: int, pending_invoices_count: int, pending_invoices_amount: int, overdue_count: int}
     */
    public function stats(Carbon $start, Carbon $end): array
    {
        $totalBalance = (int) $this->rekening()->sum(fn ($a) => $a->balance);
        // Rincian Kas & Bank dari koleksi yang sama (withBalance, tanpa query tambahan).
        $totalCash = (int) $this->rekening()->filter(fn (BankAccount $a) => $a->isCash())->sum(fn ($a) => $a->balance);

        $pindahAntarAkun = (int) $this->transferAntarAkun($start, $end)->sum('internal');

        $income = (int) BankTransaction::where('transaction_type', 'credit')
            ->whereBetween('transaction_date', [$start, $end])
            ->sum('amount')
            + (int) Payment::whereBetween('payment_date', [$start, $end])->sum('amount')
            - $pindahAntarAkun;

        $expenses = (int) BankTransaction::where('transaction_type', 'debit')
            ->whereBetween('transaction_date', [$start, $end])
            ->sum('amount')
            - $pindahAntarAkun;

        // Pemilik akses terbatas tidak boleh mendapat angka invoice dari subset pembayaran.
        $pending = ! TransactionAccess::restricted()
            ? Invoice::whereIn('status', Invoice::UNPAID_STATUSES)->toBase()->pluck('due_date', 'id')
            : collect();
        $today = Carbon::today()->toDateString();

        // Agregat SQL kembali sebagai string sedangkan hasil aritmetika PHP sebagai
        // integer; tanpa cast, satu objek yang sama mengirim dua tipe berbeda dan
        // perbandingan ketat di TypeScript berperilaku beda antar-field.
        return [
            'total_balance' => $totalBalance,
            'total_bank' => $totalBalance - $totalCash,
            'total_cash' => $totalCash,
            'income_this_month' => (int) $income,
            'expenses_this_month' => (int) $expenses,
            'net_this_month' => (int) ($income - $expenses),
            'pending_invoices_count' => $pending->count(),
            'pending_invoices_amount' => Invoice::outstandingTotal($pending->keys()),
            'overdue_count' => $pending->filter(fn ($date) => $date && $date < $today)->count(),
        ];
    }

    /**
     * Grafik arus kas dengan bucket adaptif. Satu query per sumber; penjumlahan per bucket
     * dilakukan di PHP supaya sama di MySQL dan SQLite.
     *
     * @param  array{period: string, from: Carbon|null, to: Carbon|null, account: int|null}  $chart
     * @return array{period: string, granularity: string, range: array{from: string, to: string}, account: array{id: int, label: string}|null, labels: list<string>, income: list<int>, expenses: list<int>}
     */
    public function cashFlowChart(array $chart): array
    {
        $today = Carbon::today();
        [$buckets, $granularity] = $this->chartBuckets($chart, $today);

        // Potong bucket tepi agar minggu atau bulan parsial tidak mengambil mutasi di luar pilihan.
        $from = $chart['from'] ?? $buckets[0]['from'];
        $to = $chart['to']?->copy()->endOfDay() ?? end($buckets)['to'];
        $account = $chart['account'];

        $credits = BankTransaction::query()
            ->where('transaction_type', 'credit')
            ->whereBetween('transaction_date', [$from, $to])
            ->when($account, fn ($q) => $q->where('bank_account_id', $account))
            ->get(['transaction_date', 'amount']);

        $debits = BankTransaction::query()
            ->where('transaction_type', 'debit')
            ->whereBetween('transaction_date', [$from, $to])
            ->when($account, fn ($q) => $q->where('bank_account_id', $account))
            ->get(['transaction_date', 'amount']);

        $payments = Payment::query()
            ->whereBetween('payment_date', [$from, $to])
            ->when($account, fn ($q) => $q->where('bank_account_id', $account))
            ->get(['payment_date', 'amount']);

        $income = array_fill(0, count($buckets), 0);
        $expenses = array_fill(0, count($buckets), 0);

        $place = function (Carbon $date, int $amount, array &$series) use ($buckets) {
            foreach ($buckets as $i => $b) {
                if ($date->betweenIncluded($b['from'], $b['to'])) {
                    $series[$i] += $amount;

                    return;
                }
            }
        };

        foreach ($credits as $row) {
            $place(Carbon::parse($row->transaction_date), (int) $row->amount, $income);
        }
        foreach ($payments as $row) {
            $place(Carbon::parse($row->payment_date), (int) $row->amount, $income);
        }
        foreach ($debits as $row) {
            $place(Carbon::parse($row->transaction_date), (int) $row->amount, $expenses);
        }

        // Semua rekening: transfer antar akun sendiri bukan pemasukan/pengeluaran (sama dengan kartu
        // Arus Kas). Dengan filter satu rekening transfer tetap dihitung: bagi rekening itu, uangnya
        // memang masuk/keluar.
        if (! $account) {
            foreach (BankTransaction::internalTransferGroups($from, $to) as $group) {
                $place(Carbon::parse($group->date), -$group->internal, $income);
                $place(Carbon::parse($group->date), -$group->internal, $expenses);
            }
        }

        $accountModel = $account ? BankAccount::find($account) : null;

        return [
            'period' => $chart['period'],
            'granularity' => $granularity,
            'range' => ['from' => $from->format('Y-m-d'), 'to' => $to->format('Y-m-d')],
            'account' => $accountModel
                ? ['id' => $accountModel->id, 'label' => $accountModel->bank_name.' · '.$accountModel->account_name]
                : null,
            'labels' => array_column($buckets, 'label'),
            'income' => $income,
            'expenses' => $expenses,
        ];
    }

    /**
     * @param  array{period: string, from: Carbon|null, to: Carbon|null, account: int|null}  $chart
     * @return array{0: list<array{from: Carbon, to: Carbon, label: string}>, 1: string}
     */
    private function chartBuckets(array $chart, Carbon $today): array
    {
        $year = $today->year;

        switch ($chart['period']) {
            case 'weekly':
                $start = $today->copy()->startOfWeek(Carbon::MONDAY)->subWeeks(11);

                return [$this->weekBuckets($start, $today->copy()->endOfWeek(Carbon::SUNDAY)), 'weekly'];

            case 'yearly':
                $buckets = [];
                for ($i = 4; $i >= 0; $i--) {
                    $y = $today->copy()->subYears($i);
                    $buckets[] = ['from' => $y->copy()->startOfYear(), 'to' => $y->copy()->endOfYear(), 'label' => (string) $y->year];
                }

                return [$buckets, 'yearly'];

            case 'range':
                $from = $chart['from'];
                $to = $chart['to']->copy()->endOfDay();
                $days = (int) $from->diffInDays($chart['to']) + 1;

                if ($days <= 31) {
                    $buckets = [];
                    foreach (CarbonPeriod::create($from, $chart['to']) as $day) {
                        $buckets[] = ['from' => $day->copy()->startOfDay(), 'to' => $day->copy()->endOfDay(), 'label' => $day->translatedFormat('j M')];
                    }

                    return [$buckets, 'daily'];
                }
                if ($days <= 26 * 7) {
                    return [$this->weekBuckets($from, $to), 'weekly'];
                }

                return [$this->monthBuckets($from->copy()->startOfMonth(), $to, $year), 'monthly'];

            default:
                return [$this->monthBuckets($today->copy()->startOfMonth()->subMonths(5), $today->copy()->endOfMonth(), $year), 'monthly'];
        }
    }

    /** @return list<array{from: Carbon, to: Carbon, label: string}> */
    private function weekBuckets(Carbon $start, Carbon $end): array
    {
        $buckets = [];
        for ($cursor = $start->copy(); $cursor->lte($end); $cursor = $weekEnd->copy()->addDay()->startOfDay()) {
            $weekEnd = $cursor->copy()->endOfWeek(Carbon::SUNDAY)->min($end);
            $label = $cursor->month === $weekEnd->month
                ? $cursor->day.'–'.$weekEnd->translatedFormat('j M')
                : $cursor->translatedFormat('j M').'–'.$weekEnd->translatedFormat('j M');
            $buckets[] = ['from' => $cursor->copy()->startOfDay(), 'to' => $weekEnd, 'label' => $label];
        }

        return $buckets;
    }

    /** @return list<array{from: Carbon, to: Carbon, label: string}> */
    private function monthBuckets(Carbon $start, Carbon $end, int $currentYear): array
    {
        $buckets = [];
        for ($cursor = $start->copy(); $cursor->lte($end); $cursor->addMonth()) {
            // Label lintas tahun memakai "Des 25" agar bulan lampau tidak tertukar.
            $label = $cursor->year === $currentYear
                ? $cursor->translatedFormat('M')
                : $cursor->translatedFormat('M y');
            $buckets[] = ['from' => $cursor->copy()->startOfMonth(), 'to' => $cursor->copy()->endOfMonth(), 'label' => $label];
        }

        return $buckets;
    }
}
