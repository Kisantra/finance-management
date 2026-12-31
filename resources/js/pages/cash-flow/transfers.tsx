import { Head, router } from '@inertiajs/react';
import {
    ArrowDownLeft,
    ArrowLeftRight,
    ArrowRight,
    ArrowUpRight,
    Building2,
    Download,
    Filter,
    Plus,
    Scale,
    Search,
    Trash2,
    X,
} from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { useCan } from '@/hooks/use-can';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Tabs } from '@/components/ui/tabs';
import { StatsCard } from '@/components/shared/stats-card';
import { AttachmentPreviewButton } from '@/components/shared/file-preview-dialog';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { TutorialButton } from '@/components/tutorial/tutorial-button';
import { Pagination } from '@/components/shared/pagination';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import { cn, formatCurrency, formatDate, toLocalIso } from '@/lib/utils';
import * as cashFlowRoutes from '@/routes/cash-flow';
import { AdjustmentDialog } from './components/adjustment-dialog';
import { CashFlowStatsBar } from './components/cash-flow-stats';
import {
    TransactionDetailDialog,
    type CashFlowDialogData,
} from './components/transaction-detail-dialog';
import { TransferDialog } from '../bank-accounts/components/transfer-dialog';
import type { AccountPickerItem } from '../bank-accounts/types';
import type {
    AdjustmentRow,
    AdjustmentStats,
    CashFlowStats,
    FilterOption,
    PaginationMeta,
    TransferFilters,
    TransferRow,
} from './types';
import { t, Trans } from '@/i18n';

type TabKey = 'transfers' | 'adjustments';

interface Props {
    tab: TabKey;
    rows: TransferRow[];
    adjustments: AdjustmentRow[];
    adjustmentStats: AdjustmentStats | null;
    pagination: PaginationMeta;
    stats: CashFlowStats;
    filters: TransferFilters;
    bankAccountOptions: FilterOption[];
    accounts: AccountPickerItem[];
}

function isoOrNull(d: Date | null): string | null {
    return d ? toLocalIso(d) : null;
}
function parseIso(s: string | null): Date | null {
    return s ? new Date(s) : null;
}

export default function CashFlowTransfers({ tab, rows, adjustments, adjustmentStats, pagination, stats, filters, bankAccountOptions, accounts }: Props) {
    const { can } = useCan();
    const canCreate = can('create transfer');
    const isAdjustments = tab === 'adjustments';
    const [createOpen, setCreateOpen] = React.useState(false);
    const [adjustmentOpen, setAdjustmentOpen] = React.useState(false);
    const [adjustmentRow, setAdjustmentRow] = React.useState<AdjustmentRow | null>(null);
    const [selected, setSelected] = React.useState<number[]>([]);
    const [bulkDeleteOpen, setBulkDeleteOpen] = React.useState(false);
    const [deleteProcessing, setDeleteProcessing] = React.useState(false);
    const [search, setSearch] = React.useState(filters.search ?? '');
    const [dialogData, setDialogData] = React.useState<CashFlowDialogData | null>(null);

    const openRow = (row: TransferRow) => {
        setDialogData({
            kind: 'transfer',
            id: row.id,
            amount: row.amount,
            total_debit: row.total_debit,
            admin_fee: row.admin_fee,
            date: row.transaction_date,
            description: row.description,
            reference_number: row.reference_number,
            from_account: row.from_account,
            to_account: row.to_account,
            attachment_url: row.attachment_url,
            attachment_name: row.attachment_name,
            journal: row.journal,
        });
    };

    React.useEffect(() => {
        const timer = setTimeout(() => {
            if (search !== (filters.search ?? '')) apply({ search, page: 1 });
        }, 350);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search]);

    const openAdjustment = (row: AdjustmentRow | null) => {
        setAdjustmentRow(row);
        setAdjustmentOpen(true);
    };

    const apply = (patch: Partial<TransferFilters>) => {
        const next = { ...filters, ...patch };
        router.get(
            cashFlowRoutes.transfers.url(),
            {
                tab: isAdjustments ? 'adjustments' : undefined,
                search: next.search || undefined,
                date_from: next.date_from || undefined,
                date_to: next.date_to || undefined,
                bank_accounts: next.bank_accounts.length > 0 ? next.bank_accounts.join(',') : undefined,
                per_page: next.per_page,
                page: next.page,
            },
            {
                preserveScroll: true,
                preserveState: true,
                only: ['rows', 'adjustments', 'adjustmentStats', 'pagination', 'stats', 'filters'],
                replace: true,
            },
        );
    };

    const reset = () => {
        setSearch('');
        router.get(cashFlowRoutes.transfers.url(), { tab: isAdjustments ? 'adjustments' : undefined }, { preserveScroll: true });
    };

    const changeTab = (next: string) => {
        if (next === tab) return;
        setSelected([]);
        router.get(
            cashFlowRoutes.transfers.url(),
            {
                tab: next === 'adjustments' ? 'adjustments' : undefined,
                search: filters.search || undefined,
                date_from: filters.date_from || undefined,
                date_to: filters.date_to || undefined,
                bank_accounts: filters.bank_accounts.length > 0 ? filters.bank_accounts.join(',') : undefined,
                per_page: filters.per_page,
            },
            { preserveScroll: true, replace: true },
        );
    };

    const toggleAll = () => {
        if (selected.length === rows.length) setSelected([]);
        else setSelected(rows.map((r) => r.id));
    };
    const toggleOne = (id: number) =>
        setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

    const handleBulkDelete = () => {
        setDeleteProcessing(true);
        router.post(
            cashFlowRoutes.bulkDestroy.url(),
            { uids: selected.map((id) => `transaction-${id}`) },
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(t('{{count}} transfer berhasil dihapus', { count: selected.length }));
                    setSelected([]);
                    setBulkDeleteOpen(false);
                },
                onError: () => toast.error(t('Gagal menghapus')),
                onFinish: () => setDeleteProcessing(false),
            },
        );
    };

    const exportPdf = () => {
        const params = new URLSearchParams();
        params.set('section', 'transfers');
        if (filters.date_from) params.set('date_from', filters.date_from);
        if (filters.date_to) params.set('date_to', filters.date_to);
        if (filters.bank_accounts.length > 0) params.set('bank_accounts', filters.bank_accounts.join(','));
        window.open(companyUrl(`/cash-flow/export/pdf?${params.toString()}`), '_blank');
    };

    const activeFilterCount =
        (filters.search ? 1 : 0) +
        (filters.date_from && filters.date_to ? 1 : 0) +
        filters.bank_accounts.length;

    const allSelected = rows.length > 0 && selected.length === rows.length;
    const periodLabel =
        filters.date_from && filters.date_to
            ? `${formatDate(filters.date_from)} – ${formatDate(filters.date_to)}`
            : t('Semua waktu');

    return (
        <AppLayout>
            <Head title={t('Transfer & Penyesuaian', { context: 'menu' })} />

            <div className="@container/cash space-y-5">
                <PageHeader
                    title={t('Transfer & Penyesuaian', { context: 'menu' })}
                    description={
                        isAdjustments
                            ? t('Koreksi saldo rekening menurut rekening koran atau hitungan fisik kas. Tidak masuk Laba Rugi.')
                            : t('Riwayat transfer antar rekening internal Anda.')
                    }
                    action={
                        <div className="flex items-center gap-2">
                            <TutorialButton slug="cash-flow" />
                            {!isAdjustments && (
                                <Button variant="outline" size="md" onClick={exportPdf}>
                                    <Download className="w-4 h-4" />
                                    {t('Ekspor PDF')}
                                </Button>
                            )}
                            {!isAdjustments && canCreate && accounts.length > 1 && (
                                <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
                                    <Plus className="w-4 h-4" />
                                    {t('Catat Transfer')}
                                </Button>
                            )}
                            {isAdjustments && canCreate && accounts.length > 0 && (
                                <Button variant="primary" size="md" onClick={() => openAdjustment(null)}>
                                    <Plus className="w-4 h-4" />
                                    {t('Catat Penyesuaian')}
                                </Button>
                            )}
                        </div>
                    }
                />

                <Tabs
                    items={[
                        { value: 'transfers', label: t('Transfer'), icon: <ArrowLeftRight className="w-4 h-4" /> },
                        { value: 'adjustments', label: t('Penyesuaian'), icon: <Scale className="w-4 h-4" /> },
                    ]}
                    value={tab}
                    onChange={changeTab}
                />

                {isAdjustments ? (
                    adjustmentStats && (
                        <div className="grid grid-cols-1 gap-5 wrap-anywhere @3xl/cash:grid-cols-3">
                            <StatsCard
                                label={t('Total Menambah Saldo')}
                                value={formatCurrency(adjustmentStats.increase)}
                                icon={<ArrowDownLeft className="w-5 h-5" />}
                                color="green"
                                hint={periodLabel}
                            />
                            <StatsCard
                                label={t('Total Mengurangi Saldo')}
                                value={formatCurrency(adjustmentStats.decrease)}
                                icon={<ArrowUpRight className="w-5 h-5" />}
                                color="red"
                                hint={periodLabel}
                            />
                            <StatsCard
                                label={t('Jumlah Penyesuaian')}
                                value={adjustmentStats.count.toLocaleString('id-ID')}
                                icon={<Scale className="w-5 h-5" />}
                                color="blue"
                                hint={t('Catatan tersaring')}
                            />
                        </div>
                    )
                ) : (
                    <CashFlowStatsBar
                        stats={stats}
                        period={periodLabel}
                        primaryLabel={t('Total Transfer')}
                        primaryTone="purple"
                    />
                )}

                <Card className="flex flex-col gap-4 p-[22px]">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <DatePicker
                            mode="range"
                            label={t('Rentang Tanggal')}
                            value={{ from: parseIso(filters.date_from), to: parseIso(filters.date_to) }}
                            onChange={(r) => apply({ date_from: isoOrNull(r.from), date_to: isoOrNull(r.to), page: 1 })}
                            placeholder={t('Pilih rentang')}
                            clearable
                        />
                        <Combobox
                            label={t('Rekening Terkait')}
                            options={bankAccountOptions}
                            value={filters.bank_accounts[0] ?? null}
                            onChange={(v) => apply({ bank_accounts: v ? [Number(v)] : [], page: 1 })}
                            placeholder={t('Semua rekening')}
                            clearable
                        />
                        <Input
                            label={t('Cari')}
                            icon={<Search className="w-4 h-4" />}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={isAdjustments ? t('Keterangan...') : t('Deskripsi, referensi...')}
                        />
                    </div>

                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            {activeFilterCount > 0 && (
                                <Badge variant="default" className="gap-1">
                                    <Filter className="w-3 h-3" />
                                    {t('{{count}} filter aktif', { count: activeFilterCount })}
                                </Badge>
                            )}
                            <span className="text-sm text-ob-ink-3">
                                <Trans
                                    i18nKey="Menampilkan <b>{{shown}}</b> dari <b>{{count}}</b> hasil"
                                    count={pagination.total}
                                    values={{ shown: isAdjustments ? adjustments.length : rows.length }}
                                    components={{ b: <span className="tabular-nums" /> }}
                                />
                            </span>
                        </div>
                        {activeFilterCount > 0 && (
                            <Button variant="ghost" size="sm" onClick={reset}>
                                <X className="w-3.5 h-3.5" />
                                {t('Hapus filter')}
                            </Button>
                        )}
                    </div>

                    {isAdjustments ? (
                        <AdjustmentsTable rows={adjustments} pagination={pagination} onOpen={openAdjustment} onPageChange={(page) => apply({ page })} />
                    ) : (
                        <>
                            {rows.length === 0 ? (
                                <EmptyState
                                    icon={<ArrowLeftRight className="w-7 h-7" />}
                                    title={t('Belum ada transfer')}
                                    description={t('Buat transfer pertama Anda dari halaman Kas & Bank.')}
                                />
                            ) : (
                                <div className="overflow-x-auto">
                                    {/* desain-abaikan: tabel kustom (kepala terurut berfokus papan ketik, baris dapat dibuka); DataTable belum mendukung */}
                                    <table className="w-full text-sm">
                                        <thead className="bg-ob-inner border-b border-ob-line">
                                            <tr>
                                                <th className="w-10 px-4 py-3">
                                                    <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
                                                </th>
                                                <th className="px-3 py-3 text-left text-xs font-semibold text-ob-ink-3">
                                                    {t('Tanggal')}
                                                </th>
                                                <th className="px-3 py-3 text-left text-xs font-semibold text-ob-ink-3">
                                                    {t('Alur Transfer')}
                                                </th>
                                                <th className="px-3 py-3 text-left text-xs font-semibold text-ob-ink-3 hidden lg:table-cell">
                                                    {t('Deskripsi')}
                                                </th>
                                                <th className="px-3 py-3 text-right text-xs font-semibold text-ob-ink-3">
                                                    {t('Jumlah')}
                                                </th>
                                                <th className="px-3 py-3 text-right text-xs font-semibold text-ob-ink-3 hidden md:table-cell">
                                                    {t('Total Keluar')}
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-ob-line-soft">
                                            {rows.map((row) => (
                                                <tr
                                                    key={row.id}
                                                    onClick={() => openRow(row)}
                                                    className={cn(
                                                        'transition-colors cursor-pointer',
                                                        selected.includes(row.id)
                                                            ? 'bg-ob-act/12'
                                                            : 'hover:bg-ob-hover',
                                                    )}
                                                >
                                                    <td className="px-4 py-3 align-middle" onClick={(e) => e.stopPropagation()}>
                                                        <Checkbox
                                                            checked={selected.includes(row.id)}
                                                            onCheckedChange={() => toggleOne(row.id)}
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 align-middle whitespace-nowrap text-sm text-ob-ink">
                                                        <div>{formatDate(row.transaction_date)}</div>
                                                        {row.reference_number && (
                                                            <div className="text-[11px] text-ob-ink-3 font-mono mt-0.5">
                                                                {row.reference_number}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-middle">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <AccountChip account={row.from_account} tone="red" />
                                                            <ArrowRight className="w-3.5 h-3.5 text-ob-ink-2 shrink-0" />
                                                            <AccountChip account={row.to_account} tone="green" />
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 align-middle hidden lg:table-cell">
                                                        <div className="text-sm text-ob-ink truncate max-w-72">
                                                            {row.description || '—'}
                                                        </div>
                                                        {row.attachment_url && (
                                                            <AttachmentPreviewButton
                                                                url={row.attachment_url}
                                                                name={row.attachment_name}
                                                            />
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 align-middle text-right">
                                                        <span className="font-semibold text-ob-ink-2 tabular-nums">
                                                            {formatCurrency(row.amount)}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-3 align-middle text-right hidden md:table-cell">
                                                        <div className="text-sm font-semibold text-ob-ink tabular-nums">
                                                            {formatCurrency(row.total_debit)}
                                                        </div>
                                                        {row.admin_fee > 0 && (
                                                            <div className="text-[11px] text-ob-ink-3">
                                                                {t('+ admin {{amount}}', { amount: formatCurrency(row.admin_fee) })}
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {pagination.last_page > 1 && (
                                <div className="border-t border-ob-line pt-4">
                                    <Pagination meta={pagination} onPageChange={(page) => apply({ page })} />
                                </div>
                            )}
                        </>
                    )}
                </Card>
            </div>

            {selected.length > 0 && !isAdjustments && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 animate-in slide-in-from-bottom-4 duration-200">
                    <Card className="flex w-max max-w-[90vw] flex-wrap items-center justify-center gap-4 px-4 py-3">
                        <div className="flex items-center gap-2">
                            <Badge variant="default">{selected.length}</Badge>
                            <span className="text-sm font-medium text-ob-ink">
                                {t('transfer dipilih', { count: selected.length })}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button variant="zinc" size="sm" onClick={() => setSelected([])}>
                                {t('Batal')}
                            </Button>
                            <Button variant="red" size="sm" onClick={() => setBulkDeleteOpen(true)}>
                                <Trash2 className="w-3.5 h-3.5" />
                                {t('Hapus')}
                            </Button>
                        </div>
                    </Card>
                </div>
            )}

            <ConfirmDialog
                open={bulkDeleteOpen}
                onOpenChange={setBulkDeleteOpen}
                title={t('Hapus {{count}} transfer?', { count: selected.length })}
                description={t('Kedua sisi transfer (keluar dan masuk) akan ikut terhapus. Tindakan ini tidak dapat dibatalkan.')}
                confirmLabel={t('Hapus {{n}}', { n: selected.length })}
                loading={deleteProcessing}
                onConfirm={handleBulkDelete}
            />

            <TransactionDetailDialog
                open={!!dialogData}
                onOpenChange={(open) => { if (!open) setDialogData(null); }}
                data={dialogData}
                categoryOptions={[]}
            />

            <AdjustmentDialog
                open={adjustmentOpen}
                onOpenChange={(open) => {
                    setAdjustmentOpen(open);
                    if (!open) setAdjustmentRow(null);
                }}
                accounts={accounts}
                row={adjustmentRow}
            />

            {canCreate && accounts.length > 1 && (
                <TransferDialog
                    open={createOpen}
                    onOpenChange={(open) => {
                        setCreateOpen(open);
                        if (!open) router.reload({ only: ['rows', 'stats', 'pagination'] });
                    }}
                    accounts={accounts}
                />
            )}
        </AppLayout>
    );
}

/* ─── Tabel penyesuaian ─────────────────────────────────── */

interface AdjustmentsTableProps {
    rows: AdjustmentRow[];
    pagination: PaginationMeta;
    onOpen: (row: AdjustmentRow) => void;
    onPageChange: (page: number) => void;
}

function AdjustmentsTable({ rows, pagination, onOpen, onPageChange }: AdjustmentsTableProps) {
    if (rows.length === 0) {
        return (
            <EmptyState
                icon={<Scale className="w-7 h-7" />}
                title={t('Belum ada penyesuaian saldo')}
                description={t('Catat penyesuaian bila saldo di aplikasi berbeda dengan rekening koran atau hitungan fisik kas.')}
            />
        );
    }

    const head = 'px-3 py-3 text-left text-xs font-semibold text-ob-ink-3';

    return (
        <>
            <div className="overflow-x-auto">
                {/* desain-abaikan: tabel kustom (kepala terurut berfokus papan ketik, baris dapat dibuka); DataTable belum mendukung */}
                <table className="w-full text-sm">
                    <thead className="border-b border-ob-line bg-ob-inner">
                        <tr>
                            <th className={head}>{t('Tanggal')}</th>
                            <th className={head}>{t('Rekening')}</th>
                            <th className={cn(head, 'hidden lg:table-cell')}>{t('Keterangan')}</th>
                            <th className={head}>{t('Arah')}</th>
                            <th className={cn(head, 'text-right')}>{t('Jumlah')}</th>
                            <th className={cn(head, 'hidden md:table-cell')}>{t('Diinput oleh')}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-ob-line-soft">
                        {rows.map((row) => (
                            <tr key={row.id} onClick={() => onOpen(row)} className="cursor-pointer transition-colors hover:bg-ob-hover">
                                <td className="whitespace-nowrap px-3 py-3 align-middle text-ob-ink-2">{formatDate(row.transaction_date)}</td>
                                <td className="px-3 py-3 align-middle">
                                    <div className="font-medium text-ob-ink">{row.account.account_name}</div>
                                    <div className="text-xs text-ob-ink-3">{row.category_label}</div>
                                </td>
                                <td className="hidden px-3 py-3 align-middle lg:table-cell">
                                    <div className="max-w-72 truncate text-ob-ink-2">{row.description || '—'}</div>
                                </td>
                                <td className="px-3 py-3 align-middle">
                                    <Badge variant={row.transaction_type === 'credit' ? 'green' : 'red'}>
                                        {row.transaction_type === 'credit' ? t('Menambah saldo') : t('Mengurangi saldo')}
                                    </Badge>
                                </td>
                                <td className="px-3 py-3 text-right align-middle font-semibold tabular-nums text-ob-ink">
                                    {formatCurrency(row.amount)}
                                </td>
                                <td className="hidden px-3 py-3 align-middle text-ob-ink-2 md:table-cell">{row.created_by_name ?? '—'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {pagination.last_page > 1 && (
                <div className="border-t border-ob-line pt-4">
                    <Pagination meta={pagination} onPageChange={onPageChange} />
                </div>
            )}
        </>
    );
}

/* ─── Account chip ──────────────────────────────────────── */

interface AccountChipProps {
    account: { account_name: string; bank_name: string } | null;
    tone: 'red' | 'green';
}

function AccountChip({ account, tone }: AccountChipProps) {
    const toneMap = {
        red: 'border-ob-neg/30 bg-ob-neg/12 text-ob-neg',
        green: 'border-ob-pos/30 bg-ob-pos/12 text-ob-pos',
    };
    if (!account) {
        return <span className="text-xs text-ob-ink-3 italic">{t('tidak diketahui')}</span>;
    }
    return (
        <div className={cn('inline-flex items-center gap-1.5 px-2 py-1 rounded-full border text-xs min-w-0 max-w-44', toneMap[tone])}>
            <Building2 className="w-3 h-3 shrink-0" />
            <span className="truncate font-medium">{account.account_name}</span>
        </div>
    );
}
