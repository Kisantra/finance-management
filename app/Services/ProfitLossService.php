<?php

namespace App\Services;

use App\Models\BankTransactionSplit;
use App\Models\Invoice;
use App\Models\Payment;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Generates the Profit & Loss (Laporan Laba Rugi) report.
 *
 * Policy (final, see docs/design/laba-rugi.md):
 *  - Cash basis: revenue recognized when payment received.
 *  - "Titipan dulu" allocation: incoming payments first cover any client tax
 *    deposit (invoice_items.is_tax_deposit=true) before being recognized as
 *    revenue. The tax-deposit portion is a passthrough — money the consultant
 *    holds in trust to remit to the tax authority on the client's behalf —
 *    and never appears in the P&L on the inflow side.
 *  - Cost-recovery HPP timing: the post-titipan revenue portion first covers
 *    invoice COGS until it is fully recovered, then the remainder is profit.
 *  - HPP also accepts MANUAL transactions (pl_group=cogs) for non-invoice
 *    sales. Anti-double-count rule is a data-entry discipline.
 *  - Categories drive expense/non-invoice income classification via pl_group.
 *  - financing/transfer category types are excluded entirely (this is where
 *    tax-deposit disbursements should be categorized — e.g. "Titipan Pajak
 *    Klien" with type=financing).
 *  - Unclassified income/expense surface in a separate bucket — they are NOT
 *    rolled into totals, so the user is forced to classify rather than
 *    silently mis-categorize.
 */
class ProfitLossService
{
    /**
     * Build the full P&L report for the period [start, end] (inclusive).
     *
     * @return array<string, mixed>
     */
    public function generate(Carbon $start, Carbon $end): array
    {
        $invoiceContrib = $this->invoiceContributions($start, $end);
        $invoiceRevenue = $invoiceContrib['revenue'];
        $invoiceCogs = $invoiceContrib['cogs'];

        $nonInvoiceRevenue = $this->transactionsByGroup('revenue', 'credit', $start, $end);
        $revenueTotal = $invoiceRevenue + $nonInvoiceRevenue['total'];

        $manualCogs = $this->transactionsByGroup('cogs', 'debit', $start, $end);
        $cogsTotal = $invoiceCogs + $manualCogs['total'];

        $grossProfit = $revenueTotal - $cogsTotal;

        $opex = $this->transactionsByGroup('opex', 'debit', $start, $end);
        $operatingProfit = $grossProfit - $opex['total'];

        // Selisih kurs tagihan USD (Rupiah yang masuk − nilainya dengan kurs invoice): laba kurs = pendapatan
        // lain, rugi kurs = beban lain, satu baris tanpa kategori di masing-masing kelompok.
        $exchangeDifference = $invoiceContrib['fx'];
        $otherIncome = $this->withRow($this->transactionsByGroup('other_income', 'credit', $start, $end), __('Laba selisih kurs'), max(0, $exchangeDifference));
        $otherExpense = $this->withRow($this->transactionsByGroup('other_expense', 'debit', $start, $end), __('Rugi selisih kurs'), max(0, -$exchangeDifference));
        $preTaxProfit = $operatingProfit + $otherIncome['total'] - $otherExpense['total'];

        $tax = $this->transactionsByGroup('tax', 'debit', $start, $end);
        $netProfit = $preTaxProfit - $tax['total'];

        return [
            'period' => [
                'start' => $start->toDateString(),
                'end' => $end->toDateString(),
            ],
            'revenue' => [
                'invoice' => $invoiceRevenue,
                'non_invoice' => $nonInvoiceRevenue['total'],
                'non_invoice_by_category' => $nonInvoiceRevenue['by_category'],
                'total' => $revenueTotal,
            ],
            'cogs' => [
                'invoice' => $invoiceCogs,
                'manual' => $manualCogs['total'],
                'manual_by_category' => $manualCogs['by_category'],
                'total' => $cogsTotal,
            ],
            'gross_profit' => $grossProfit,
            'opex' => $opex,
            'operating_profit' => $operatingProfit,
            'other_income' => $otherIncome,
            'other_expense' => $otherExpense,
            'pre_tax_profit' => $preTaxProfit,
            'tax' => $tax,
            'net_profit' => $netProfit,
            // Memo: PPN Keluaran yang ikut diterima dari pembayaran invoice — titipan negara, tidak ikut laba.
            'ppn_output' => $invoiceContrib['ppn'],
            // Memo: PPh 23 yang dipotong klien atas invoice yang dibayar — tidak masuk rekening, tetapi
            // sudah termasuk pendapatan (kredit pajak, bukan biaya).
            'pph_withheld' => $invoiceContrib['pph'],
            // Selisih kurs tagihan USD dalam periode (positif = laba), sudah termasuk pendapatan/beban lain.
            'fx_difference' => $exchangeDifference,
            'unclassified' => [
                'income' => $this->unclassified('credit', $start, $end),
                'expense' => $this->unclassified('debit', $start, $end),
            ],
        ];
    }

    /**
     * Per-invoice contribution to revenue and cost recovery in [start, end].
     *
     * Algorithm (see laba-rugi.md):
     *   For each invoice that received a payment in the period:
     *     paid_e     = SUM(payments WHERE payment_date <= end)
     *     paid_s     = SUM(payments WHERE payment_date <  start)
     *     titipan    = SUM(items WHERE is_tax_deposit=true).amount + ppn_amount
     *     revenue_e  = MAX(0, paid_e + pph_e − titipan) // titipan-dulu (PPN reported as ppn_output)
     *     pph_e      = bagian potongan PPh 23 yang ikut lunas bersama paid_e (proporsional)
     *     revenue_s  = MAX(0, paid_s − titipan)
     *     cogs_e     = MIN(revenue_e, total_cogs)      // cost-recovery
     *     cogs_s     = MIN(revenue_s, total_cogs)
     *     +revenue_in_period = revenue_e − revenue_s
     *     +cogs_in_period    = cogs_e    − cogs_s
     *
     * Invoices fully paid before the period contribute 0 (deltas collapse).
     * Invoices with no titipan reduce to the simple cost-recovery formula
     * (revenue_e == paid_e), so behavior is backward compatible.
     *
     * Tagihan USD: "titipan dulu" berjalan atas Rupiah yang tertutup DINILAI DENGAN KURS INVOICE
     * (Invoice::settledAtInvoiceRate dari USD yang diterima), sehingga PPN, PPh, dan pendapatan sama
     * dengan tagihannya; Rupiah yang masuk di atas/di bawah nilai itu = selisih kurs (`fx`).
     *
     * @return array{revenue: int, cogs: int, ppn: int, pph: int, fx: int}
     */
    private function invoiceContributions(Carbon $start, Carbon $end): array
    {
        $invoiceIds = Payment::query()
            ->whereBetween('payment_date', [$start->toDateString(), $end->toDateString()])
            ->distinct()
            ->pluck('invoice_id');

        if ($invoiceIds->isEmpty()) {
            return ['revenue' => 0, 'cogs' => 0, 'ppn' => 0, 'pph' => 0, 'fx' => 0];
        }

        $invoices = Invoice::query()->whereIn('id', $invoiceIds)->with('items')->get();

        /**
         * Dua jumlah pembayaran per invoice, diambil dalam SATU query.
         *
         * Sebelumnya tiap invoice memanggil Payment::sum() dua kali di dalam
         * loop — 2N query. Pada laporan laba rugi dengan 200 invoice itu 297
         * query dan 130 ms waktu database, dan ia adalah satu-satunya beban
         * performa nyata yang tersisa di aplikasi ini (biaya tenancy sendiri
         * cuma +3 query / +2,33 ms per request; dashboard branch ini bahkan 44
         * query lebih sedikit daripada main).
         *
         * Batas atas `<= end` aman untuk KEDUA jumlah: start <= end, sehingga
         * pembayaran `< start` adalah himpunan bagian dari `<= end`, dan yang
         * kedua cukup dihitung dengan CASE WHEN di dalam agregat yang sama.
         * Batas bawahnya sengaja TIDAK ada — invoice yang dibayar sebagian
         * sebelum periode harus tetap membawa pembayaran lamanya, karena yang
         * diakui sebagai pendapatan periode ini adalah SELISIH kedua jumlah.
         */
        $pembayaran = Payment::query()
            ->whereIn('invoice_id', $invoiceIds)
            ->where('payment_date', '<=', $end->toDateString())
            ->groupBy('invoice_id')
            ->selectRaw('invoice_id')
            ->selectRaw('COALESCE(SUM(amount), 0) as through_end')
            ->selectRaw(
                'COALESCE(SUM(CASE WHEN payment_date < ? THEN amount ELSE 0 END), 0) as through_start_prev',
                [$start->toDateString()]
            )
            ->selectRaw('COALESCE(SUM(foreign_amount), 0) as foreign_through_end')
            ->selectRaw(
                'COALESCE(SUM(CASE WHEN payment_date < ? THEN foreign_amount ELSE 0 END), 0) as foreign_through_start_prev',
                [$start->toDateString()]
            )
            ->get()
            ->keyBy('invoice_id');

        $totalRevenue = 0;
        $totalCogs = 0;
        $totalPpn = 0;
        $totalPph = 0;
        $totalFx = 0;

        foreach ($invoices as $invoice) {
            $taxDeposit = (int) $invoice->items->where('is_tax_deposit', true)->sum('amount');
            $ppn = (int) $invoice->ppn_amount;
            $invoiceCogs = (int) $invoice->total_cogs;

            $baris = $pembayaran->get($invoice->id);

            $paidThroughEnd = (int) ($baris->through_end ?? 0);
            $paidThroughStartPrev = (int) ($baris->through_start_prev ?? 0);

            if ($invoice->isForeign()) {
                $settledThroughEnd = $invoice->settledAtInvoiceRate($baris->foreign_through_end ?? 0);
                $settledThroughStartPrev = $invoice->settledAtInvoiceRate($baris->foreign_through_start_prev ?? 0);
                $totalFx += ($paidThroughEnd - $settledThroughEnd) - ($paidThroughStartPrev - $settledThroughStartPrev);
                [$paidThroughEnd, $paidThroughStartPrev] = [$settledThroughEnd, $settledThroughStartPrev];
            }

            // "Titipan dulu": cover the client tax deposit, then PPN Keluaran (owed to the
            // state, not revenue), before recognizing revenue. Satu rumus dengan jurnal
            // pembayaran invoice (JournalService), lewat Invoice::allocatePayments().
            // Potongan PPh 23 ikut lunas bersama pembayaran dan tetap pendapatan (kredit pajak).
            $sampaiAkhir = Invoice::allocatePayments($paidThroughEnd, $taxDeposit, $ppn, (int) $invoice->pph_amount, (int) $invoice->total_amount);
            $sebelumAwal = Invoice::allocatePayments($paidThroughStartPrev, $taxDeposit, $ppn, (int) $invoice->pph_amount, (int) $invoice->total_amount);

            $totalPpn += $sampaiAkhir['ppn'] - $sebelumAwal['ppn'];
            $totalPph += $sampaiAkhir['pph'] - $sebelumAwal['pph'];

            $revenueThroughEnd = $sampaiAkhir['revenue'];
            $revenueThroughStartPrev = $sebelumAwal['revenue'];

            $totalRevenue += $revenueThroughEnd - $revenueThroughStartPrev;

            if ($invoiceCogs > 0) {
                $totalCogs += min($revenueThroughEnd, $invoiceCogs) - min($revenueThroughStartPrev, $invoiceCogs);
            }
        }

        return ['revenue' => $totalRevenue, 'cogs' => $totalCogs, 'ppn' => $totalPpn, 'pph' => $totalPph, 'fx' => $totalFx];
    }

    /**
     * Tambah satu baris tanpa kategori ke kelompok (mis. selisih kurs) bila jumlahnya > 0.
     *
     * @param  array{by_category: list<array{category_id: ?int, category_label: string, amount: int}>, total: int}  $group
     * @return array{by_category: list<array{category_id: ?int, category_label: string, amount: int}>, total: int}
     */
    private function withRow(array $group, string $label, int $amount): array
    {
        if ($amount <= 0) {
            return $group;
        }

        $group['by_category'][] = ['category_id' => null, 'category_label' => $label, 'amount' => $amount];
        $group['total'] += $amount;

        return $group;
    }

    /**
     * Aggregate BankTransaction rows filtered by category pl_group + direction.
     *
     * @return array{by_category: list<array{category_id:int, category_label:string, amount:int}>, total: int}
     */
    private function transactionsByGroup(string $plGroup, string $direction, Carbon $start, Carbon $end): array
    {
        $rows = BankTransactionSplit::allocations()
            ->join('transaction_categories', 'bank_transactions.category_id', '=', 'transaction_categories.id')
            ->where('transaction_categories.pl_group', $plGroup)
            ->where('bank_transactions.transaction_type', $direction)
            ->whereBetween('bank_transactions.transaction_date', [$start->toDateString(), $end->toDateString()])
            ->groupBy('transaction_categories.id', 'transaction_categories.label')
            ->orderBy('transaction_categories.label')
            ->select(
                'transaction_categories.id as category_id',
                'transaction_categories.label as category_label',
                DB::raw('SUM(bank_transactions.amount) as total')
            )
            ->get();

        return [
            'by_category' => $rows->map(fn ($r) => [
                'category_id' => (int) $r->category_id,
                'category_label' => $r->category_label === '(Tanpa Kategori)' ? __('(Tanpa Kategori)') : (string) $r->category_label,
                'amount' => (int) $r->total,
            ])->all(),
            'total' => (int) $rows->sum('total'),
        ];
    }

    /**
     * Transactions that cannot be placed in the P&L yet — surfaced separately
     * so the user can fix the classification. Includes:
     *   - transactions with no category at all
     *   - transactions whose category is income/expense type but has no pl_group
     * Financing/transfer-typed categories are excluded entirely (intentional).
     *
     * @return array{by_category: list<array{category_id:?int, category_label:string, amount:int}>, total: int}
     */
    private function unclassified(string $direction, Carbon $start, Carbon $end): array
    {
        $matchingType = $direction === 'credit' ? 'income' : 'expense';

        $rows = BankTransactionSplit::allocations()
            ->leftJoin('transaction_categories', 'bank_transactions.category_id', '=', 'transaction_categories.id')
            ->where('bank_transactions.transaction_type', $direction)
            ->whereBetween('bank_transactions.transaction_date', [$start->toDateString(), $end->toDateString()])
            ->where(function ($q) use ($matchingType) {
                $q->whereNull('transaction_categories.id')
                    ->orWhere(function ($q2) use ($matchingType) {
                        // Kategori income/expense yang belum diklasifikasi ATAU
                        // yang tipenya tidak cocok dengan arah transaksinya.
                        //
                        // Syarat lama menuntut tipe kategori = arah transaksi,
                        // sehingga transaksi salah-arah (mis. credit berkategori
                        // expense) lolos dari SEMUA baris laporan sekaligus dari
                        // bucket ini — uangnya hilang diam-diam. Jaring pengaman
                        // justru harus menangkap kasus itu, bukan melewatkannya.
                        $q2->whereIn('transaction_categories.type', ['income', 'expense'])
                            ->where(function ($q3) use ($matchingType) {
                                $q3->whereNull('transaction_categories.pl_group')
                                    ->orWhere('transaction_categories.type', '!=', $matchingType);
                            });
                    });
            })
            ->groupBy('transaction_categories.id', 'transaction_categories.label')
            ->orderByRaw('transaction_categories.label IS NULL DESC')
            ->orderBy('transaction_categories.label')
            ->select(
                'transaction_categories.id as category_id',
                DB::raw("COALESCE(transaction_categories.label, '(Tanpa Kategori)') as category_label"),
                DB::raw('SUM(bank_transactions.amount) as total')
            )
            ->get();

        return [
            'by_category' => $rows->map(fn ($r) => [
                'category_id' => $r->category_id !== null ? (int) $r->category_id : null,
                'category_label' => $r->category_label === '(Tanpa Kategori)' ? __('(Tanpa Kategori)') : (string) $r->category_label,
                'amount' => (int) $r->total,
            ])->all(),
            'total' => (int) $rows->sum('total'),
        ];
    }
}
