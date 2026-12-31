<?php

namespace App\Http\Controllers;

use App\Http\Requests\DashboardChartRequest;
use App\Models\BankTransaction;
use App\Models\BankTransactionSplit;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payment;
use App\Services\DashboardStatsService;
use App\Services\TransactionAccess;
use App\Support\CompanyModuleCatalog;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /** Angka Ringkasan perusahaan aktif; satu instance per request (memo saldo & transfer). */
    private DashboardStatsService $angka;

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
        $from = $chart['from'] ?? $start;
        $to = $chart['to']?->copy()->endOfDay() ?? $end;
        $account = $chart['account'];
        $limited = TransactionAccess::restricted();
        $stats = fn () => once(fn () => $this->angka->stats($start, $end));

        return Inertia::render('dashboard', [
            'generatedAt' => Carbon::now()->format('H.i'),
            'period' => [
                'from' => $start->format('Y-m-d'),
                'to' => $today->format('Y-m-d'),
                'label' => $start->day.'–'.$today->translatedFormat('j M Y'),
            ],
            'ownTransactionsOnly' => TransactionAccess::ownOnly(),
            'accountSelectionLimited' => TransactionAccess::accounts() !== null,
            'financialOverview' => fn () => $limited ? null : $this->getFinancialOverview($stats()['pending_invoices_amount']),
            'stats' => $stats,
            'cashFlowChart' => fn () => $this->angka->cashFlowChart($chart),
            'accountOptions' => fn () => $this->angka->rekening()->sortBy('account_name')
                ->map(fn ($a) => ['id' => $a->id, 'label' => $a->bank_name.' · '.$a->account_name])
                ->values()
                ->toArray(),
            'expensesByCategory' => fn () => $this->getByCategory('debit', $from, $to, $account),
            'incomeByCategory' => fn () => $this->getByCategory('credit', $from, $to, $account),
            'categoryRows' => Inertia::optional(fn () => $this->getByCategory(
                $request->input('direction') === 'income' ? 'credit' : 'debit',
                $from, $to, $account, $request->integer('category_index', -1)
            )),
            'bankAccounts' => fn () => $this->getBankAccounts(),
            'pendingInvoices' => fn () => $limited ? [] : $this->getPendingInvoices(),
            'recentTransactions' => fn () => $this->getRecentTransactions($account),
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
     * Rangkum alokasi, bukan nominal induk ditambah rincian. Detail dibaca hanya saat
     * sebuah baris dibuka, dengan saringan yang sama dan tanpa menerima ID kategori dari klien.
     */
    private function getByCategory(string $type, Carbon $start, Carbon $end, ?int $account, ?int $detail = null): array
    {
        $allocations = BankTransactionSplit::allocations()
            ->leftJoin('transaction_categories as c', 'c.id', '=', 'bank_transactions.category_id')
            ->where('transaction_type', $type)
            ->whereBetween('transaction_date', [$start, $end])
            ->when($account, fn ($q) => $q->where('bank_account_id', $account),
                fn ($q) => $q->where(fn ($q) => $q->where('c.type', '!=', 'transfer')->orWhereNull('c.type')));

        $grouped = (clone $allocations)->groupBy('c.id', 'c.label')
            ->selectRaw('c.id, c.label as name, SUM(bank_transactions.amount) as total')
            ->orderBy('c.id')
            ->get()->keyBy('id');
        $uncategorized = $grouped->pull('');
        $grouped = $grouped->map(fn ($r) => ['name' => $r->name, 'value' => (int) $r->total, 'id' => $r->id])->values();

        // Semua rekening menetralkan transfer internal. Pada satu rekening, tiap kaki tetap mutasi.
        $transfers = [];
        foreach ($account ? [] : $this->angka->transferAntarAkun($start, $end) as $group) {
            $amount = ($type === 'debit' ? $group->debit : $group->credit) - $group->internal;
            if ($amount <= 0) {
                continue;
            }

            $fee = $type === 'debit' && $group->linked !== null && $group->credit > 0;
            $name = $fee ? __('Biaya admin transfer') : ($group->category ?? __('Lainnya'));
            $transfers[$name][] = ['date' => $group->date, 'description' => $name, 'amount' => $amount];
        }
        foreach ($transfers as $name => $rows) {
            $grouped->push(['name' => $name, 'value' => array_sum(array_column($rows, 'amount')), 'transfer' => $name]);
        }

        $payments = Payment::whereBetween('payment_date', [$start, $end])->when($account, fn ($q) => $q->where('bank_account_id', $account));
        if ($type === 'credit' && ($paid = (int) $payments->sum('amount')) > 0) {
            $grouped->push(['name' => __('Pembayaran invoice'), 'value' => $paid, 'payments' => true]);
        }

        $grouped = $grouped->sortByDesc('value')->values();
        $top = $grouped->take(4);
        $rest = $grouped->slice(4)->sum('value');
        if ($uncategorized) {
            $grouped->push(['id' => null, 'value' => (int) $uncategorized->total]);
        }
        if ($grouped->count() > $top->count()) {
            $top->push(['name' => $rest > 0 ? __('Lainnya') : __('Tanpa kategori'), 'value' => $rest + (int) $uncategorized?->total]);
        }

        if ($detail === null) {
            return $top->map(fn ($row) => ['name' => $row['name'], 'value' => $row['value']])->all();
        }
        if (! $top->has($detail)) {
            return [];
        }

        $selected = $grouped->slice($detail, $detail === 4 ? null : 1);
        $ids = $selected->filter(fn ($row) => array_key_exists('id', $row))->pluck('id');
        $rows = collect();
        if ($ids->isNotEmpty()) {
            $rows = $allocations
                ->where(fn ($q) => $q->whereIn('c.id', $ids)->when($ids->containsStrict(null), fn ($q) => $q->orWhereNull('c.id')))
                ->orderByDesc('transaction_date')->orderByDesc('bank_transactions.id')->take(8)
                ->get(['transaction_date as date', 'bank_transactions.description', 'c.label', 'bank_transactions.amount'])
                ->map(fn ($r) => ['date' => $r->date, 'description' => $r->description ?: ($r->label ?? __('Transaksi bank')), 'amount' => (int) $r->amount]);
        }
        if ($selected->contains('payments', true)) {
            foreach ($payments->with('invoice')->latest('payment_date')->latest('id')->take(8)->get() as $payment) {
                $rows->push(['date' => $payment->payment_date->toDateString(), 'description' => $payment->invoice?->invoice_number ?? __('Pembayaran invoice'), 'amount' => (int) $payment->amount]);
            }
        }
        foreach ($selected->pluck('transfer')->filter() as $name) {
            $rows = $rows->concat($transfers[$name]);
        }

        return $rows->sortByDesc('date')->take(8)->values()->all();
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
                'journal_name' => $a->journalName(),
                'balance' => (int) $a->balance,
            ])
            ->sortByDesc('balance')
            ->values()
            ->toArray();
    }

    private function getPendingInvoices(): array
    {
        $today = Carbon::today();

        return Invoice::with(['client:id,name', 'payments:id,invoice_id,amount,foreign_amount'])
            ->whereIn('status', Invoice::UNPAID_STATUSES)
            ->orderByRaw('due_date IS NULL')
            ->orderBy('due_date')
            ->orderBy('id')
            ->take(5)
            ->get()
            ->map(function ($invoice) use ($today) {
                $days = $invoice->due_date ? (int) $today->diffInDays($invoice->due_date, false) : null;

                return [
                    'id' => $invoice->id,
                    'invoice_number' => $invoice->invoice_number,
                    'client' => $invoice->client->name,
                    'total_amount' => (int) $invoice->total_amount,
                    'paid' => (int) $invoice->amount_paid,
                    'remaining' => max(0, (int) $invoice->amount_remaining),
                    'due_date' => $invoice->due_date?->format('Y-m-d'),
                    'status' => $days !== null && $days < 0 ? 'overdue' : $invoice->status,
                    'days_until_due' => $days,
                ];
            })
            ->toArray();
    }

    private function getFinancialOverview(int $outstanding): array
    {
        $totalIncome = Payment::sum('amount');

        $totalHpp = InvoiceItem::whereHas('invoice', fn ($q) => $q->whereIn('status', ['partially_paid', 'paid'])
        )->sum('cogs_amount');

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
            'total_outstanding' => $outstanding,
            'total_hpp' => (int) $totalHpp,
            'total_pp' => (int) round($ppBase * 0.005),
            'total_balance' => $this->angka->rekening()->sum(fn ($a) => $a->balance),
        ];
    }

    private function getRecentTransactions(?int $account): array
    {
        $bankTx = BankTransaction::with(['category', 'bankAccount'])
            ->when($account, fn ($q) => $q->where('bank_account_id', $account))
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->take(8)
            ->get()
            ->map(fn ($tx) => [
                'category' => $tx->category?->label,
                'reference' => $tx->reference_number,
                'date' => $tx->transaction_date?->format('Y-m-d'),
                'description' => $tx->description ?: ($tx->category->label ?? __('Transaksi bank')),
                'type' => $tx->transaction_type === 'credit' ? 'income' : 'expense',
                'amount' => (int) $tx->amount,
                'account' => $tx->bankAccount->account_name ?? '-',
            ]);

        $payments = Payment::with(['invoice.client', 'bankAccount'])
            ->when($account, fn ($q) => $q->where('bank_account_id', $account))
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->take(8)
            ->get()
            ->map(fn ($p) => [
                'reference' => $p->reference_number,
                'invoice_id' => $p->invoice_id,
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
