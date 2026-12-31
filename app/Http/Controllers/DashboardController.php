<?php

namespace App\Http\Controllers;

use App\Http\Requests\DashboardChartRequest;
use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\BankTransactionSplit;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payment;
use App\Services\DashboardStatsService;
use App\Support\CompanyModuleCatalog;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /** Angka Ringkasan perusahaan aktif; satu instance per request (memo saldo & transfer). */
    private DashboardStatsService $angka;

    private const PENDING = DashboardStatsService::PENDING;

    public function __invoke(DashboardChartRequest $request): Response|RedirectResponse
    {
        if (! auth()->user()?->can('view dashboard')) {
            return $this->redirectToFirstAllowedModule();
        }

        $this->angka = new DashboardStatsService;

        $today = Carbon::today();
        $start = $today->copy()->startOfMonth();
        $end = $today->copy()->endOfMonth();
        $chart = $request->chart();

        return Inertia::render('dashboard', [
            'generatedAt' => Carbon::now()->format('H.i'),
            'period' => [
                'from' => $start->format('Y-m-d'),
                'to' => $today->format('Y-m-d'),
                'label' => $start->day.'–'.$today->translatedFormat('j M Y'),
            ],
            'financialOverview' => $this->getFinancialOverview(),
            'stats' => $this->angka->stats($start, $end),
            // Lazy prop: partial reload dari pil periode / filter rekening hanya menghitung blok ini.
            'cashFlowChart' => fn () => $this->angka->cashFlowChart($chart),
            'accountOptions' => BankAccount::orderBy('account_name')->get(['id', 'account_name', 'bank_name'])
                ->map(fn ($a) => ['id' => $a->id, 'label' => $a->bank_name.' · '.$a->account_name])
                ->values()
                ->toArray(),
            'expensesByCategory' => $this->getByCategory('debit', $start, $end),
            'incomeByCategory' => $this->getByCategory('credit', $start, $end),
            'bankAccounts' => $this->getBankAccounts(),
            'pendingInvoices' => $this->getPendingInvoices(),
            'recentTransactions' => $this->getRecentTransactions(),
        ]);
    }

    /**
     * Urutan menu perusahaan dan pengaturan untuk pengguna tanpa Ringkasan.
     * Tambahkan menu baru di akhir agar tujuan pengguna lama tetap sama.
     *
     * @var list<array{0: string, 1: string}>
     */
    private const MODUL_PENDARATAN = [
        ['view expense', 'cash-flow.expenses'],
        ['view income', 'cash-flow.income'],
        ['view invoices', 'invoices.index'],
        ['view clients', 'clients'],
        ['view services', 'services'],
        ['view bank-accounts', 'bank-accounts.index'],
        ['view reimbursements', 'reimbursements.index'],
        ['view fund requests', 'fund-requests.index'],
        ['view receivables', 'receivables.index'],
        ['view loans', 'loans.index'],
        ['view profit-loss', 'reports.profit-loss'],
        ['view feedbacks', 'feedbacks.index'],
        ['view recurring-invoices', 'recurring-invoices.index'],
        ['view transfer', 'cash-flow.transfers'],
        ['view categories', 'transaction-categories.index'],
        ['view mining reports', 'reports.mining.index'],
        ['manage users', 'admin.users.index'],
        ['manage companies', 'admin.companies.index'],
        ['view permissions', 'admin.permissions.index'],
        ['manage company profile', 'settings.company'],
        ['manage invoice settings', 'settings.invoice-numbering'],
        ['manage pdf templates', 'settings.pdf-templates.index'],
        ['use claude', 'settings.claude'],
    ];

    private function redirectToFirstAllowedModule(): RedirectResponse
    {
        $user = auth()->user();
        $hidden = CompanyModuleCatalog::hiddenPermissions(tenant());

        foreach (self::MODUL_PENDARATAN as [$permission, $route]) {
            if (in_array($permission, $hidden, true) || ! $user?->can($permission)) {
                continue;
            }

            if ($route === 'admin.companies.index' && $user->companyAdministrationOrganizationId() === null) {
                continue;
            }

            return redirect()->route($route);
        }

        if ($user?->isPlatformAdmin()) {
            return redirect()->route('platform.features.index');
        }

        abort(403, __('Akun Anda belum memiliki akses ke modul mana pun. Hubungi administrator.'));
    }

    /**
     * Rincian per kategori untuk tab Pengeluaran (debit) / Pemasukan (kredit): 4 terbesar + "Lainnya".
     * Pemasukan menyertakan pembayaran invoice sebagai satu kategori, sama dengan rumus pemasukan
     * di kartu Arus Kas (kredit bank + pembayaran invoice).
     *
     * Kaki transfer (kategori bertipe transfer) tidak dijumlah per baris: dari tiap kelompok
     * transfer hanya sisanya setelah yang pindah antar akun dikurangkan — biaya admin pada transfer
     * bertautan menjadi irisan "Biaya admin transfer", kaki tanpa lawan tetap di kategorinya. Jumlah
     * irisan tetap sama dengan angka Pemasukan/Pengeluaran di kartu Arus Kas.
     *
     * @return list<array{name: string, value: int}>
     */
    private function getByCategory(string $type, Carbon $start, Carbon $end): array
    {
        $grouped = BankTransactionSplit::allocations()
            ->join('transaction_categories as c', 'c.id', '=', 'bank_transactions.category_id')
            ->where('transaction_type', $type)
            ->whereBetween('transaction_date', [$start, $end])
            ->where('c.type', '!=', 'transfer')
            ->groupBy('c.id', 'c.label')
            ->selectRaw('c.label as name, SUM(bank_transactions.amount) as total')
            ->get()->map(fn ($r) => ['name' => $r->name, 'value' => (int) $r->total]);

        $sisaTransfer = [];
        foreach ($this->angka->transferAntarAkun($start, $end) as $group) {
            $sisa = ($type === 'debit' ? $group->debit : $group->credit) - $group->internal;
            if ($sisa <= 0) {
                continue;
            }

            $biayaAdmin = $type === 'debit' && $group->linked !== null && $group->credit > 0;
            $nama = $biayaAdmin ? __('Biaya admin transfer') : ($group->category ?? __('Lainnya'));
            $sisaTransfer[$nama] = ($sisaTransfer[$nama] ?? 0) + $sisa;
        }
        foreach ($sisaTransfer as $nama => $nilai) {
            $grouped->push(['name' => $nama, 'value' => $nilai]);
        }

        if ($type === 'credit') {
            $payments = (int) Payment::whereBetween('payment_date', [$start, $end])->sum('amount');
            if ($payments > 0) {
                $grouped->push(['name' => __('Pembayaran invoice'), 'value' => $payments]);
            }
        }

        $grouped = $grouped->sortByDesc('value')->values();
        $top = $grouped->take(4);
        $rest = $grouped->slice(4)->sum('value');

        $uncategorized = (int) BankTransaction::where('transaction_type', $type)
            ->whereBetween('transaction_date', [$start, $end])
            ->whereNull('category_id')
            ->sum('amount');

        $other = $rest + $uncategorized;
        if ($other > 0) {
            $top->push(['name' => $rest > 0 ? __('Lainnya') : __('Tanpa kategori'), 'value' => $other]);
        }

        return $top->values()->toArray();
    }

    private function getBankAccounts(): array
    {
        return $this->angka->rekening()
            ->map(fn ($a) => [
                'id' => $a->id,
                'type' => $a->type,
                'name' => $a->account_name,
                'bank' => $a->bank_name,
                'account_number' => $a->account_number,
                'balance' => (int) $a->balance,
            ])
            ->sortByDesc('balance')
            ->values()
            ->toArray();
    }

    private function getPendingInvoices(): array
    {
        $today = Carbon::today();

        return Invoice::with('client')
            ->whereIn('status', self::PENDING)
            ->orderBy('due_date')
            ->take(5)
            ->get()
            ->map(function ($invoice) use ($today) {
                $paid = (int) Payment::where('invoice_id', $invoice->id)->sum('amount');
                $days = $invoice->due_date ? (int) $today->diffInDays($invoice->due_date, false) : null;

                return [
                    'id' => $invoice->id,
                    'invoice_number' => $invoice->invoice_number,
                    'client' => $invoice->client->name,
                    'total_amount' => (int) $invoice->total_amount,
                    'paid' => $paid,
                    'remaining' => (int) $invoice->total_amount - $paid,
                    'due_date' => $invoice->due_date?->format('Y-m-d'),
                    'status' => $days !== null && $days < 0 ? 'overdue' : $invoice->status,
                    'days_until_due' => $days,
                ];
            })
            ->toArray();
    }

    private function getFinancialOverview(): array
    {
        $totalIncome = Payment::sum('amount');

        $totalHpp = InvoiceItem::whereHas('invoice', fn ($q) => $q->whereIn('status', ['partially_paid', 'paid'])
        )->sum('cogs_amount');

        $pendingTotal = Invoice::whereIn('status', self::PENDING)->sum('total_amount');
        $pendingPaid = Payment::whereHas('invoice', fn ($q) => $q->whereIn('status', self::PENDING)
        )->sum('amount');

        $ppBase = InvoiceItem::whereHas('invoice', fn ($q) => $q->whereIn('status', ['partially_paid', 'paid'])
        )->where('is_tax_deposit', false)->sum('amount');

        // Titipan yang sudah ikut dibayar klien — titipan pajak / talangan Debit Note dulu, lalu PPN
        // (Invoice::allocatePayments, sama dengan Laba Rugi): uang yang hanya lewat, bukan laba.
        // Sebaliknya potongan PPh 23 yang ikut lunas tidak masuk rekening tetapi tetap laba.
        $koreksiLaba = Invoice::query()
            ->where(fn ($q) => $q->where('ppn_amount', '>', 0)->orWhere('pph_amount', '>', 0)->orWhereHas('items', fn ($items) => $items->where('is_tax_deposit', true)))
            ->withSum('payments', 'amount')
            ->withSum(['items as deposits_sum' => fn ($q) => $q->where('is_tax_deposit', true)], 'amount')
            ->get()
            ->sum(function (Invoice $inv): int {
                $bagian = Invoice::allocatePayments((int) $inv->payments_sum_amount, (int) $inv->deposits_sum, (int) $inv->ppn_amount, (int) $inv->pph_amount, (int) $inv->total_amount);

                return $bagian['tax_deposit'] + $bagian['ppn'] - $bagian['pph'];
            });

        return [
            'total_income' => (int) $totalIncome,
            'total_profit' => (int) ($totalIncome - $koreksiLaba - $totalHpp),
            'total_outstanding' => (int) max(0, $pendingTotal - $pendingPaid),
            'total_hpp' => (int) $totalHpp,
            'total_pp' => (int) round($ppBase * 0.005),
            'total_balance' => $this->angka->rekening()->sum(fn ($a) => $a->balance),
        ];
    }

    private function getRecentTransactions(): array
    {
        $bankTx = BankTransaction::with(['category', 'bankAccount'])
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->take(8)
            ->get()
            ->map(fn ($tx) => [
                'date' => $tx->transaction_date?->format('Y-m-d'),
                'description' => $tx->description ?: ($tx->category->label ?? __('Transaksi bank')),
                'type' => $tx->transaction_type === 'credit' ? 'income' : 'expense',
                'amount' => (int) $tx->amount,
                'account' => $tx->bankAccount->account_name ?? '-',
            ]);

        $payments = Payment::with(['invoice.client', 'bankAccount'])
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->take(8)
            ->get()
            ->map(fn ($p) => [
                'date' => $p->payment_date?->format('Y-m-d'),
                'description' => __('Pembayaran :nomor · :klien', ['nomor' => $p->invoice->invoice_number ?? __('tanpa nomor'), 'klien' => $p->invoice->client->name]),
                'type' => 'income',
                'amount' => (int) $p->amount,
                'account' => $p->bankAccount->account_name ?? '-',
            ]);

        return $bankTx->concat($payments)
            ->sortByDesc('date')
            ->take(8)
            ->values()
            ->toArray();
    }
}
