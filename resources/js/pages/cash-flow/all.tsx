import { SplitLink, SplitWorkspace } from './components/transaction-splits';
import { Head, router } from '@inertiajs/react';
import { ArrowDownLeft, ArrowUpRight, FileSpreadsheet, FileText, Filter, Plus, Scale, Search, X } from 'lucide-react';
import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { AttachmentPreviewButton } from '@/components/shared/file-preview-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { FinancingBadge, ManagedByNote, withFinancingGroup } from '@/components/shared/financing';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { StatsCard } from '@/components/shared/stats-card';
import { TutorialButton } from '@/components/tutorial/tutorial-button';
import { useCan } from '@/hooks/use-can';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import { cn, formatCurrency, formatDate, toLocalIso } from '@/lib/utils';
import * as cashFlowRoutes from '@/routes/cash-flow';
import { CashFlowTabs } from './components/cash-flow-tabs';
import { HEAD_ROW, InputByText, SortableTh, StopRowClick, TABLE_SCROLL, TH } from './components/table-parts';
import {
    TransactionDetailDialog,
    type CashFlowDialogData,
} from './components/transaction-detail-dialog';
import { TransactionFormDialog } from '../bank-accounts/components/transaction-form-dialog';
import { bankNameLabel, type AccountPickerItem } from '../bank-accounts/types';
import type { CombinedFilters, CombinedRow, CombinedStats, FilterOption, PaginationMeta } from './types';
import { t, Trans } from '@/i18n';

interface Props {
    rows: CombinedRow[];
    pagination: PaginationMeta;
    stats: CombinedStats;
    filters: CombinedFilters;
    /** Dialog ubah transaksi masuk: kategori pemasukan + grup Pendanaan. */
    incomeCategoryOptions: FilterOption[];
    /** Dialog ubah transaksi keluar: kategori pengeluaran + grup Pendanaan. */
    expenseCategoryOptions: FilterOption[];
    /** Filter: pemasukan + pengeluaran + grup Pendanaan (termasuk pokok utang/piutang). */
    filterCategoryOptions: FilterOption[];
    bankAccountOptions: FilterOption[];
    inputByOptions: FilterOption[];
    accounts: AccountPickerItem[];
}

function isoOrNull(d: Date | null): string | null {
    return d ? toLocalIso(d) : null;
}

function parseIso(s: string | null): Date | null {
    return s ? new Date(s) : null;
}

/** Selisih bertanda: arah uang lewat tanda, warna hanya redundansi. */
function signedCurrency(value: number): string {
    if (value === 0) return formatCurrency(0);
    return `${value > 0 ? '+' : '−'}${formatCurrency(Math.abs(value))}`;
}

/** Baris tab Semua → data dialog rincian, dipetakan sama dengan tab Pemasukan dan Pengeluaran. */
function toDialogData(row: CombinedRow): CashFlowDialogData {
    if (row.source_type === 'payment') {
        return {
            kind: 'payment',
            amount: row.amount,
            date: row.date,
            invoice_number: row.invoice_number,
            client_name: row.client_name,
            reference_number: row.reference_number,
            attachment_url: row.attachment_url,
            attachment_name: row.attachment_name,
            journal: row.journal,
        };
    }
    return {
        kind: row.direction === 'in' ? 'income' : 'expense',
        id: row.id,
        amount: row.amount,
        date: row.date,
        description: row.description,
        splits: row.splits,
        category_id: row.category_id,
        category_label: row.category_label,
        is_financing: row.is_financing,
        reference_number: row.reference_number,
        attachment_url: row.attachment_url,
        attachment_name: row.attachment_name,
        journal: row.journal,
        // Pokok utang/piutang: dialog dibuka hanya-lihat (jurnal tetap terlihat), server tetap menolak ubah/hapus.
        managed_by: row.managed_by,
    };
}

export default function CashFlowAll({
    rows,
    pagination,
    stats,
    filters,
    incomeCategoryOptions,
    expenseCategoryOptions,
    filterCategoryOptions,
    bankAccountOptions,
    inputByOptions,
    accounts,
}: Props) {
    const { can } = useCan();
    const [splitId, setSplitId] = React.useState<number | null>(null);
    const splitRow = rows.find(row => row.id === splitId && row.splits);
    React.useEffect(() => {
        if (!splitRow && splitId !== null) setSplitId(null);
    }, [splitRow, splitId]);
    const selectSplit = (id: number | null) => {
        const previous = splitId;
        setSplitId(id);
        if (id === null) requestAnimationFrame(() => document.getElementById('split-'+previous)?.focus());
    };
    const canCreateIncome = can('create income') && accounts.length > 0;
    const canCreateExpense = can('create expense') && accounts.length > 0;
    const [createType, setCreateType] = React.useState<'credit' | 'debit' | null>(null);
    const [dialogData, setDialogData] = React.useState<CashFlowDialogData | null>(null);
    const [search, setSearch] = React.useState(filters.search ?? '');

    // Filter memakai daftar gabungan dari server (satu grup Pendanaan); dialog ubah hanya kategori searah.
    const categoryOptions = React.useMemo(() => withFinancingGroup(filterCategoryOptions), [filterCategoryOptions]);
    // Selisih tanpa pendanaan = selisih yang berasal dari pemasukan & beban saja.
    const netWithoutFinancing = stats.net - (stats.financing_in - stats.financing_out);

    React.useEffect(() => {
        const timer = setTimeout(() => {
            if (search !== (filters.search ?? '')) apply({ search, page: 1 });
        }, 350);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search]);

    const apply = (patch: Partial<CombinedFilters>) => {
        const next = { ...filters, ...patch };
        router.get(
            cashFlowRoutes.all.url(),
            {
                unfinished: next.unfinished ? 1 : undefined,
                search: next.search || undefined,
                date_from: next.date_from || undefined,
                date_to: next.date_to || undefined,
                bank_accounts: next.bank_accounts.length > 0 ? next.bank_accounts.join(',') : undefined,
                categories: next.categories.length > 0 ? next.categories.join(',') : undefined,
                input_by: next.input_by ?? undefined,
                sort: next.sort,
                direction: next.direction,
                per_page: next.per_page,
                page: next.page,
            },
            { preserveScroll: true, preserveState: true, only: ['rows', 'pagination', 'stats', 'filters'], replace: true },
        );
    };

    const reset = () => {
        setSearch('');
        router.get(cashFlowRoutes.all.url(), {}, { preserveScroll: true });
    };

    const onSort = (column: string) => {
        const direction: 'asc' | 'desc' = filters.sort === column && filters.direction === 'desc' ? 'asc' : 'desc';
        apply({ sort: column, direction, page: 1 });
    };

    const exportExcel = () => {
        const params = new URLSearchParams();
        if (filters.date_from) params.set('date_from', filters.date_from);
        if (filters.date_to) params.set('date_to', filters.date_to);
        if (filters.bank_accounts.length > 0) params.set('bank_accounts', filters.bank_accounts.join(','));
        if (filters.categories.length > 0) params.set('categories', filters.categories.join(','));
        if (filters.input_by) params.set('input_by', String(filters.input_by));
        if (filters.unfinished) params.set('unfinished','1');
        if (filters.search) params.set('search', filters.search);
        const query = params.toString();
        window.open(companyUrl(`/cash-flow/all/export/excel${query ? `?${query}` : ''}`), '_blank');
    };

    const closeCreate = () => {
        setCreateType(null);
        router.reload({ only: ['rows', 'stats', 'pagination', 'inputByOptions'] });
    };

    const activeFilterCount =
        (filters.search ? 1 : 0) +
        (filters.date_from && filters.date_to ? 1 : 0) +
        filters.bank_accounts.length +
        filters.categories.length +
        (filters.input_by ? 1 : 0);

    const periodLabel =
        filters.date_from && filters.date_to
            ? `${formatDate(filters.date_from)} – ${formatDate(filters.date_to)}`
            : t('Semua waktu');

    return (
        <AppLayout showFloatingFeedbackButton={!splitRow}>
            <Head title={t('Pemasukan & Pengeluaran', { context: 'menu' })} />

            <div className="@container/cash flex flex-col gap-5">
                <PageHeader
                    title={t('Pemasukan & Pengeluaran', { context: 'menu' })}
                    description={t('Pemasukan (pembayaran invoice & transaksi langsung) dan pengeluaran dalam satu daftar, termasuk pendanaan yang ditandai dan tidak masuk Laba Rugi. Transfer antar rekening tidak termasuk.')}
                    action={
                        <div className="flex flex-wrap items-center gap-2">
                            <TutorialButton slug="cash-flow" />
                            <Button variant="outline" size="md" onClick={exportExcel}>
                                <FileSpreadsheet className="h-4 w-4" />
                                {t('Ekspor Excel')}
                            </Button>
                            {canCreateIncome && (
                                <Button variant="green" size="md" onClick={() => setCreateType('credit')}>
                                    <Plus className="h-4 w-4" />
                                    {t('Catat Pemasukan')}
                                </Button>
                            )}
                            {canCreateExpense && (
                                <Button variant="red" size="md" onClick={() => setCreateType('debit')}>
                                    <Plus className="h-4 w-4" />
                                    {t('Catat Pengeluaran')}
                                </Button>
                            )}
                        </div>
                    }
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <CashFlowTabs active="all" />
                    <Button type="button" size="sm" variant={filters.unfinished?'primary':'outline'} aria-pressed={!!filters.unfinished}
                        onClick={()=>apply({unfinished:!filters.unfinished,page:1})}>
                        {filters.unfinished?t('Tampilkan semua'):t('Belum selesai dirincikan')}
                    </Button>
                </div>

                {/* Total memuat pendanaan (tidak masuk Laba Rugi); porsinya selalu disebut di bawah angka. */}
                <div className="grid grid-cols-1 gap-5 wrap-anywhere @3xl/cash:grid-cols-3">
                    <StatsCard
                        label={t('Total masuk')}
                        value={formatCurrency(stats.total_in)}
                        icon={<ArrowDownLeft />}
                        color="green"
                        hint={t('Termasuk pendanaan')}
                        hintValue={formatCurrency(stats.financing_in)}
                    />
                    <StatsCard
                        label={t('Total keluar')}
                        value={formatCurrency(stats.total_out)}
                        icon={<ArrowUpRight />}
                        color="orange"
                        hint={t('Termasuk pendanaan')}
                        hintValue={formatCurrency(stats.financing_out)}
                    />
                    <StatsCard
                        label={t('Selisih')}
                        value={signedCurrency(stats.net)}
                        icon={<Scale />}
                        color={stats.net < 0 ? 'orange' : 'green'}
                        hint={t('Tanpa pendanaan')}
                        hintValue={signedCurrency(netWithoutFinancing)}
                    />
                </div>

                <Card role="region" aria-label={t('Daftar pemasukan dan pengeluaran')} className="flex flex-col gap-4 p-[22px]">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                        <DatePicker
                            mode="range"
                            label={t('Rentang Tanggal')}
                            value={{ from: parseIso(filters.date_from), to: parseIso(filters.date_to) }}
                            onChange={(r) => apply({ date_from: isoOrNull(r.from), date_to: isoOrNull(r.to), page: 1 })}
                            placeholder={t('Pilih rentang')}
                            clearable
                        />
                        <Combobox
                            label={t('Rekening')}
                            options={bankAccountOptions}
                            value={filters.bank_accounts[0] ?? null}
                            onChange={(v) => apply({ bank_accounts: v ? [Number(v)] : [], page: 1 })}
                            placeholder={t('Semua rekening')}
                            clearable
                        />
                        <Combobox
                            label={t('Kategori')}
                            options={categoryOptions}
                            value={filters.categories[0] ?? null}
                            onChange={(v) => apply({ categories: v ? [Number(v)] : [], page: 1 })}
                            placeholder={t('Semua kategori')}
                            hint={filters.categories.length > 0 ? t('Pembayaran invoice tidak berkategori, jadi ikut tersembunyi.') : undefined}
                            clearable
                        />
                        <Combobox
                            label={t('Diinput oleh')}
                            options={inputByOptions}
                            value={filters.input_by}
                            onChange={(v) => apply({ input_by: v ? Number(v) : null, page: 1 })}
                            placeholder={t('Semua pengguna')}
                            emptyText={t('Belum ada pencatat.')}
                            clearable
                        />
                        <Input
                            label={t('Cari')}
                            icon={<Search className="h-4 w-4" />}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={t('Invoice, klien, deskripsi...')}
                        />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3">
                            {activeFilterCount > 0 && (
                                <Badge variant="default" className="gap-1">
                                    <Filter className="h-3 w-3" />
                                    {t('{{count}} filter aktif', { count: activeFilterCount })}
                                </Badge>
                            )}
                            <span className="text-[13px] text-ob-ink-2">
                                <Trans
                                    i18nKey="Menampilkan <b>{{shown}}</b> dari <b>{{count}}</b> hasil · {{period}}"
                                    count={pagination.total}
                                    values={{ shown: rows.length, period: periodLabel }}
                                    components={{ b: <span className="tabular-nums" /> }}
                                />
                            </span>
                        </div>
                        {activeFilterCount > 0 && (
                            <Button variant="ghost" size="sm" onClick={reset}>
                                <X className="h-3.5 w-3.5" />
                                {t('Hapus filter')}
                            </Button>
                        )}
                    </div>

                    {!splitRow && (<>
                    {rows.length === 0 ? (
                        <EmptyState
                            icon={<Scale className="h-7 w-7" />}
                            title={t('Tidak ada transaksi')}
                            description={
                                activeFilterCount > 0
                                    ? t('Coba sesuaikan filter atau periode pencarian.')
                                    : t('Pemasukan dan pengeluaran yang dicatat akan tampil di sini.')
                            }
                        />
                    ) : (
                        <div className={TABLE_SCROLL}>
                            {/* desain-abaikan: tabel kustom (kepala terurut berfokus papan ketik, baris dapat dibuka); DataTable belum mendukung */}
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className={HEAD_ROW}>
                                        <SortableTh
                                            label={t('Tanggal')}
                                            column="date"
                                            current={filters.sort}
                                            direction={filters.direction}
                                            onSort={onSort}
                                            className="hidden sm:table-cell"
                                        />
                                        <th scope="col" className={cn(TH, 'hidden md:table-cell')}>{t('Jenis')}</th>
                                        <th scope="col" className={TH}>{t('Keterangan')}</th>
                                        <th scope="col" className={cn(TH, 'hidden xl:table-cell')}>{t('Kategori')}</th>
                                        <th scope="col" className={cn(TH, 'hidden lg:table-cell')}>{t('Diinput oleh')}</th>
                                        <SortableTh
                                            label={t('Jumlah')}
                                            column="amount"
                                            current={filters.sort}
                                            direction={filters.direction}
                                            onSort={onSort}
                                            align="right"
                                        />
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row) => {
                                        const masuk = row.direction === 'in';
                                        const isPayment = row.source_type === 'payment';
                                        // Pokok utang/piutang membuka rincian hanya-lihat (dengan jurnalnya), bukan dialog ubah.
                                        const open = () => setDialogData(toDialogData(row));
                                        return (
                                            <tr
                                                key={row.uid}
                                                onClick={open}
                                                className="cursor-pointer border-b border-ob-line-soft transition-colors duration-150 last:border-0 hover:bg-ob-hover"
                                            >
                                                <td className="hidden whitespace-nowrap px-3 py-3 align-top text-ob-ink-2 sm:table-cell">
                                                    {formatDate(row.date)}
                                                </td>
                                                <td className="hidden px-3 py-3 align-top md:table-cell">
                                                    <div className="flex flex-col items-start gap-1">
                                                        <Badge variant={masuk ? 'green' : 'orange'}>{masuk ? t('Masuk', { context: 'arah' }) : t('Keluar', { context: 'arah' })}</Badge>
                                                        {row.is_financing && <FinancingBadge className="xl:hidden" />}
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 align-top">
                                                    {/* Baris <tr> tidak terjangkau Tab; tombol ini jalan masuk papan ketik ke rincian. */}
                                                    <Button
                                                        variant={null}
                                                        size={null}
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            open();
                                                        }}
                                                        className="block max-w-72 truncate rounded-lg text-left font-medium text-ob-ink"
                                                    >
                                                        {(isPayment ? row.client_name : row.description) || '—'}
                                                    </Button>
                                                    <span className="flex min-w-0 items-center gap-1 text-xs text-ob-ink-3">
                                                        <span className="shrink-0 sm:hidden">{formatDate(row.date)} ·</span>
                                                        {isPayment && <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />}
                                                        <span className="truncate">
                                                            {isPayment ? (
                                                                <>
                                                                    <span className="font-mono">{row.invoice_number ?? t('Pembayaran invoice')}</span>
                                                                    {' · '}
                                                                    {bankNameLabel(row.bank_name, row.account_type)}
                                                                </>
                                                            ) : (
                                                                bankNameLabel(row.bank_name, row.account_type)
                                                            )}
                                                        </span>
                                                    </span>
                                                    {row.is_financing && <FinancingBadge className="mt-1 md:hidden" />}
                                                    {row.managed_by && <ManagedByNote managedBy={row.managed_by} className="mt-1" />}
                                                <SplitLink row={row} onOpen={selectSplit} />
                                                    {row.attachment_url && (
                                                        <StopRowClick>
                                                            <AttachmentPreviewButton url={row.attachment_url} name={row.attachment_name} />
                                                        </StopRowClick>
                                                    )}
                                                </td>
                                                <td className="hidden px-3 py-3 align-top xl:table-cell">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        {row.is_financing && <FinancingBadge />}
                                                        {row.splits?.length ? <span className="text-xs text-ob-ink-2">{[...new Set(row.splits.map(part => part.category_label))].join(', ')}</span> : row.category_label ? (
                                                            <Badge variant="zinc">{row.category_label}</Badge>
                                                        ) : (
                                                            <span className="text-xs text-ob-ink-3">—</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="hidden px-3 py-3 align-top lg:table-cell">
                                                    <InputByText name={row.input_by} />
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-3 text-right align-top">
                                                    <span className={cn('font-semibold tabular-nums', masuk ? 'text-ob-pos' : 'text-ob-neg')}>
                                                        <span className="sr-only">{(masuk ? t('masuk') : t('keluar')) + ' '}</span>
                                                        {masuk ? '+' : '−'}
                                                        {formatCurrency(row.amount)}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {pagination.last_page > 1 && (
                        <div className="border-t border-ob-line pt-4">
                            <Pagination meta={pagination} onPageChange={(page) => apply({ page })} />
                        </div>
                    )}
                    </>)}
                </Card>
                {splitRow && (
                    <SplitWorkspace row={splitRow} rows={rows} options={splitRow.category_type === 'income' ? incomeCategoryOptions : expenseCategoryOptions} select={selectSplit} />
                )}
            </div>

            <TransactionDetailDialog
                open={!!dialogData}
                onOpenChange={(open) => {
                    if (!open) setDialogData(null);
                }}
                data={dialogData}
                categoryOptions={dialogData?.kind === 'expense' ? expenseCategoryOptions : incomeCategoryOptions}
            />

            {canCreateIncome && (
                <TransactionFormDialog
                    open={createType === 'credit'}
                    onOpenChange={(open) => {
                        if (!open) closeCreate();
                    }}
                    accountId={accounts[0].id}
                    accounts={accounts}
                    type="credit"
                />
            )}
            {canCreateExpense && (
                <TransactionFormDialog
                    open={createType === 'debit'}
                    onOpenChange={(open) => {
                        if (!open) closeCreate();
                    }}
                    accountId={accounts[0].id}
                    accounts={accounts}
                    type="debit"
                />
            )}
        </AppLayout>
    );
}
