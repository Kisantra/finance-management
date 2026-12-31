import type { SortingState } from '@tanstack/react-table';
import { ArrowUpRight, Check, Download, Eye, FileText, Lock, Plus, Search, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { DataTable as CatalogDataTable, type ColumnDef } from '@/components/shared/data-table';
import { Pagination as CatalogPagination } from '@/components/shared/pagination';
import { Badge } from '@/components/ui/badge';
import { Button as CatalogButton, type ButtonProps } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs as CatalogTabs, TabsPanel } from '@/components/ui/tabs';
import StatsDemo from '../previews/StatsCard';
import { t, tk } from '@/i18n';
import { formatCurrency } from '@/lib/utils';

const invoiceStatuses = {
    paid: { label: tk('Lunas'), variant: 'green' },
    sent: { label: tk('Terbit'), variant: 'blue' },
    partially_paid: { label: tk('Sebagian'), variant: 'yellow' },
    overdue: { label: tk('Lewat jatuh tempo'), variant: 'red' },
} as const;

type Invoice = {
    number: string;
    client: string;
    total: number;
    status: keyof typeof invoiceStatuses;
};

const invoices: Invoice[] = [
    { number: '001/INV/CTH-CRD/XI/2026', client: 'PT Cendana Reka Demo', total: 12_500_000, status: 'paid' },
    { number: '002/INV/CTH-BND/XI/2026', client: 'CV Bayu Niaga Demo', total: 4_200_000, status: 'sent' },
    { number: '003/INV/CTH-ALD/XI/2026', client: 'PT Angkasa Logistik Demo', total: 8_750_000, status: 'partially_paid' },
    { number: '004/INV/CTH-MAD/XI/2026', client: 'PT Mentari Agung Demo', total: 25_300_000, status: 'overdue' },
    { number: '005/INV/CTH-SJD/XI/2026', client: 'CV Sawit Jaya Demo', total: 1_275_000, status: 'paid' },
    { number: '006/INV/CTH-PUD/XI/2026', client: 'PT Puspa Utama Demo', total: 6_815_000, status: 'sent' },
    { number: '007/INV/CTH-TMD/XI/2026', client: 'PT Tirta Mandiri Demo', total: 18_400_000, status: 'paid' },
    { number: '008/INV/CTH-RSD/XI/2026', client: 'CV Rimba Sentosa Demo', total: 9_560_000, status: 'partially_paid' },
];

const invoiceCollator = new Intl.Collator('id-ID', { numeric: true });

function paginationMeta(page: number, perPage: number, total: number) {
    return {
        current_page: page,
        last_page: Math.ceil(total / perPage),
        per_page: perPage,
        total,
        from: (page - 1) * perPage + 1,
        to: Math.min(page * perPage, total),
    };
}

function sortedInvoices(sorting: SortingState) {
    return [...invoices].sort((a, b) => {
        for (const { id, desc } of sorting) {
            const key = id as keyof Invoice;
            const result = key === 'status'
                ? invoiceCollator.compare(t(invoiceStatuses[a.status].label), t(invoiceStatuses[b.status].label))
                : invoiceCollator.compare(String(a[key]), String(b[key]));

            if (result !== 0) {
                return desc ? -result : result;
            }
        }

        return 0;
    });
}

export function DataTable() {
    const [page, setPage] = useState(1);
    const [sorting, setSorting] = useState<SortingState>([]);
    const meta = paginationMeta(page, 3, invoices.length);
    const columns: ColumnDef<Invoice>[] = [
        {
            accessorKey: 'number',
            header: t('Nomor invoice'),
            cell: ({ row }) => <span className="whitespace-nowrap font-mono text-xs">{row.original.number}</span>,
        },
        {
            accessorKey: 'client',
            header: t('Klien'),
            cell: ({ row }) => <span className="block min-w-36">{row.original.client}</span>,
        },
        {
            accessorKey: 'total',
            header: t('Total'),
            cell: ({ row }) => <span className="block whitespace-nowrap text-right font-medium tabular-nums">{formatCurrency(row.original.total)}</span>,
        },
        {
            accessorKey: 'status',
            header: t('Status'),
            cell: ({ row }) => {
                const status = invoiceStatuses[row.original.status];
                return <Badge variant={status.variant} className="whitespace-nowrap">{t(status.label)}</Badge>;
            },
        },
    ];

    return (
        <CatalogDataTable
            className="min-w-0"
            columns={columns}
            data={sortedInvoices(sorting).slice(meta.from - 1, meta.to)}
            sorting={sorting}
            onSortingChange={(next) => {
                setSorting(next);
                setPage(1);
            }}
            pagination={meta}
            onPageChange={setPage}
        />
    );
}

export function Pagination() {
    const [page, setPage] = useState(3);

    return (
        <CatalogPagination
            className="flex-wrap [&>div]:flex-wrap [&>div]:justify-center"
            meta={paginationMeta(page, 10, 118)}
            onPageChange={setPage}
        />
    );
}

export function Tabs() {
    const [flow, setFlow] = useState('all');
    const [report, setReport] = useState('income');
    return (
        <div className="grid justify-items-start gap-4 text-sm">
            <CatalogTabs id="flow" aria-label={t('Transaksi')} value={flow} onChange={setFlow}
                items={[
                    { value: 'all', label: t('Semua') },
                    { value: 'in', label: t('Masuk') },
                    { value: 'out', label: t('Keluar'), badge: 3 },
                ]} />
            <TabsPanel tabsId="flow" value="all" activeValue={flow}>{t('Semua transaksi bulan ini.')}</TabsPanel>
            <TabsPanel tabsId="flow" value="in" activeValue={flow}>{t('Hanya pemasukan.')}</TabsPanel>
            <TabsPanel tabsId="flow" value="out" activeValue={flow}>{t('Hanya pengeluaran.')}</TabsPanel>
            <CatalogTabs id="report" variant="underline" aria-label={t('Laporan')} value={report} onChange={setReport}
                items={[
                    { value: 'income', label: t('Laba rugi'), caption: t('Sebagian') },
                    { value: 'balance', label: t('Neraca'), caption: t('Lengkap') },
                ]} />
            <TabsPanel tabsId="report" value="income" activeValue={report}>{t('Biaya produksi perlu diisi manual.')}</TabsPanel>
            <TabsPanel tabsId="report" value="balance" activeValue={report}>{t('Semua nilai tersedia dari transaksi.')}</TabsPanel>
        </div>
    );
}

const buttonVariants = [
    { variant: 'primary', label: tk('Buat Invoice'), icon: Plus },
    { variant: 'zinc', label: tk('Simpan Draft'), icon: FileText },
    { variant: 'red', label: tk('Hapus'), icon: Trash2 },
    { variant: 'green', label: tk('Setujui'), icon: Check },
    { variant: 'yellow', label: tk('Tinjau'), icon: Search },
    { variant: 'blue', label: tk('Unduh PDF'), icon: Download },
    { variant: 'outline', label: tk('Batal'), icon: X },
    { variant: 'ghost', label: tk('Pratinjau'), icon: Eye },
    { variant: 'link', label: tk('Detail invoice'), icon: ArrowUpRight },
] as const satisfies ReadonlyArray<{ variant: ButtonProps['variant']; label: string; icon: typeof Plus }>;

const textButtonSizes = ['sm', 'md', 'lg', 'xl'] as const;
const iconButtonSizes = ['icon', 'icon-sm'] as const;
const buttonExampleClass = 'flex min-w-0 flex-col items-start gap-2';
const buttonCodeClass = 'font-mono text-xs text-ob-ink-3';

function showButtonFeedback(label: string) {
    toast(label, { id: 'playground-button', duration: 2200 });
}

export function Button() {
    const previewLabel = t('Pratinjau');
    const addLabel = t('Tambah');

    return (
        <div className="grid gap-5">
            <div className="grid gap-3">
                <p className="text-xs font-medium text-ob-ink-2">{t('Varian')}</p>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,148px),1fr))] gap-x-4 gap-y-5">
                    {buttonVariants.map(({ variant, label, icon: Icon }) => (
                        <div key={variant} className={buttonExampleClass}>
                            <div className="flex min-h-10 items-center">
                                <CatalogButton type="button" variant={variant} icon={<Icon aria-hidden="true" className="size-4" />} onClick={() => showButtonFeedback(t(label))}>
                                    {t(label)}
                                </CatalogButton>
                            </div>
                            <code className={buttonCodeClass}>{variant}</code>
                        </div>
                    ))}
                </div>
            </div>

            <div className="grid gap-3 border-t border-ob-line-soft pt-4">
                <p className="text-xs font-medium text-ob-ink-2">{t('Ukuran')}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-3">
                    {textButtonSizes.map((size) => (
                        <div key={size} className={buttonExampleClass}>
                            <div className="flex min-h-12 items-center">
                                <CatalogButton type="button" size={size} variant="outline" onClick={() => showButtonFeedback(previewLabel)}>
                                    {previewLabel}
                                </CatalogButton>
                            </div>
                            <code className={buttonCodeClass}>{size}</code>
                        </div>
                    ))}
                    {iconButtonSizes.map((size) => (
                        <div key={size} className={buttonExampleClass}>
                            <div className="flex min-h-12 items-center">
                                <CatalogButton type="button" size={size} variant="outline" aria-label={addLabel} onClick={() => showButtonFeedback(addLabel)}>
                                    <Plus aria-hidden="true" className="size-4" />
                                </CatalogButton>
                            </div>
                            <code className={buttonCodeClass}>{size}</code>
                        </div>
                    ))}
                </div>
            </div>

            <div className="grid gap-3 border-t border-ob-line-soft pt-4">
                <p className="text-xs font-medium text-ob-ink-2">{t('Status')}</p>
                <div className="flex flex-wrap items-center gap-3">
                    <CatalogButton type="button" loading aria-busy="true">{t('Menyimpan...')}</CatalogButton>
                    <CatalogButton type="button" variant="outline" disabled icon={<Lock aria-hidden="true" className="size-4" />}>{t('Nonaktif')}</CatalogButton>
                </div>
            </div>
        </div>
    );
}

export function StatsCard() {
    const [mode, setMode] = useState('mixed');
    const [inModal, setInModal] = useState(false);
    const [open, setOpen] = useState(false);
    const unpaid = invoices[1];
    const trigger = useRef<HTMLButtonElement>(null);

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('Keterangan kartu')}>
                    {[
                        ['mixed', t('Campuran')],
                        ['all', t('Semua dengan keterangan')],
                        ['none', t('Tanpa keterangan')],
                    ].map(([key, label]) => (
                        <CatalogButton key={key} type="button" size="sm" aria-pressed={mode === key}
                            variant={mode === key ? 'primary' : 'outline'} onClick={() => setMode(key)}>
                            {label}
                        </CatalogButton>
                    ))}
                </div>
                <CatalogButton type="button" size="sm" aria-pressed={inModal}
                    variant={inModal ? 'primary' : 'outline'} onClick={() => setInModal(!inModal)}>
                    {t('Dalam dialog')}
                </CatalogButton>
            </div>
            <StatsDemo mode={mode} inModal={inModal} onUnpaid={(event) => {
                trigger.current = event.currentTarget;
                setOpen(true);
            }} />
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent size="sm" onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    trigger.current?.focus();
                }}>
                    <DialogHeader>
                        <DialogTitle>{t('Belum dibayar')}</DialogTitle>
                        <DialogDescription>{unpaid.number}</DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-wrap justify-between gap-2 p-6 text-sm">
                        <span>{unpaid.client}</span>
                        <strong>{formatCurrency(unpaid.total)}</strong>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
