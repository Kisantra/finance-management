import { Head, router, usePage } from '@inertiajs/react';
import { endOfMonth, endOfYear, format as formatDateFns, startOfMonth, startOfYear, subMonths, subYears } from 'date-fns';
import { CheckCircle2, Download, FileBarChart, Sparkles } from 'lucide-react';
import * as React from 'react';

import { StatusPill, Widget } from '@/components/dashboard/widget';
import { PageHeader } from '@/components/shared/page-header';
import { TutorialButton } from '@/components/tutorial/tutorial-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useCan } from '@/hooks/use-can';
import { formatTanggal, t, tk, Trans } from '@/i18n';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import { cn, formatCurrency } from '@/lib/utils';
import type { SharedProps } from '@/types';
import { SaranGrupLrDialog } from './components/saran-grup-lr-dialog';

/* ──────────────────────────────────────────────────────────────── types ── */

interface CategoryRow {
    category_id: number | null;
    category_label: string;
    amount: number;
}

interface GroupBlock {
    by_category: CategoryRow[];
    total: number;
}

interface Report {
    period: { start: string; end: string };
    revenue: { invoice: number; non_invoice: number; non_invoice_by_category: CategoryRow[]; total: number };
    cogs: { invoice: number; manual: number; manual_by_category: CategoryRow[]; total: number };
    gross_profit: number;
    opex: GroupBlock;
    operating_profit: number;
    other_income: GroupBlock;
    other_expense: GroupBlock;
    pre_tax_profit: number;
    tax: GroupBlock;
    net_profit: number;
    ppn_output: number;
    /** PPh 23 dipotong klien atas invoice yang dibayar: sudah termasuk pendapatan, tidak masuk rekening. */
    pph_withheld: number;
    unclassified: { income: GroupBlock; expense: GroupBlock };
}

interface Props extends SharedProps {
    report: Report;
    unclassifiedTypes: Record<string, 'income' | 'expense'>;
    filters: { start_date: string; end_date: string };
    companyProfile: { name: string; address: string | null; npwp: string | null } | null;
}

const PL_GROUP_OPTIONS: Record<'income' | 'expense', { value: string; label: string }[]> = {
    income: [
        { value: 'revenue', label: tk('Pendapatan Usaha') },
        { value: 'other_income', label: tk('Pendapatan Lain') },
    ],
    expense: [
        { value: 'cogs', label: tk('Harga Pokok Penjualan (HPP)') },
        { value: 'opex', label: tk('Beban Operasional') },
        { value: 'other_expense', label: tk('Beban Lain') },
        { value: 'tax', label: tk('Pajak Perusahaan') },
    ],
};

/* ─────────────────────────────────────────────────────────────── helpers ── */

function fmtPeriod(start: string, end: string): string {
    return `${formatTanggal(start, 'panjang')} — ${formatTanggal(end, 'panjang')}`;
}


/** "10 November 2026 16.05 WITA" menurut bahasa aktif, dalam zona waktu aplikasi. */
function stempelWaktu(nilai: Date, zona: string): string {
    const tanggal = formatTanggal(nilai, { day: 'numeric', month: 'long', year: 'numeric', timeZone: zona });
    const jam = formatTanggal(nilai, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zona, timeZoneName: 'short' });
    return `${tanggal} ${jam}`;
}

type PresetKey = 'this_month' | 'last_month' | 'ytd' | 'last_year';

function presetRange(key: PresetKey): { start: Date; end: Date } {
    const today = new Date();
    switch (key) {
        case 'this_month': return { start: startOfMonth(today), end: today };
        case 'last_month': {
            const lm = subMonths(today, 1);
            return { start: startOfMonth(lm), end: endOfMonth(lm) };
        }
        case 'ytd': return { start: startOfYear(today), end: today };
        case 'last_year': {
            const ly = subYears(today, 1);
            return { start: startOfYear(ly), end: endOfYear(ly) };
        }
    }
}

function detectPreset(start: string, end: string): PresetKey | null {
    const today = formatDateFns(new Date(), 'yyyy-MM-dd');
    const presets: PresetKey[] = ['this_month', 'last_month', 'ytd', 'last_year'];
    for (const key of presets) {
        const r = presetRange(key);
        const ps = formatDateFns(r.start, 'yyyy-MM-dd');
        const pe = (key === 'this_month' || key === 'ytd') ? today : formatDateFns(r.end, 'yyyy-MM-dd');
        if (ps === start && pe === end) return key;
    }
    return null;
}

/* ─────────────────────────────────────────────────────── document primitives ── */

interface DocRowProps {
    label: string;
    amount: number;
    indent?: boolean;
    weight?: 'normal' | 'medium' | 'bold';
    rule?: 'none' | 'top' | 'top-double';
    muted?: boolean;
    parens?: boolean;
}

function DocRow({ label, amount, indent = false, weight = 'normal', rule = 'none', muted = false, parens = false }: DocRowProps) {
    const isLoss = amount < 0;
    return (
        <div
            className={cn(
                'flex justify-between items-baseline gap-6',
                rule === 'none' && 'py-1',
                rule === 'top' && 'border-t border-ob-line-strong pt-2 mt-1 py-1',
                rule === 'top-double' && 'border-t-2 border-ob-ink pt-3 mt-3 pb-3 mb-1 border-b-[3px] border-double border-b-ob-ink',
                weight === 'medium' && 'font-medium',
                weight === 'bold' && 'font-bold uppercase tracking-wider text-ob-ink',
                muted && 'text-ob-ink-3 italic',
            )}
        >
            <span className={cn(indent && 'pl-5', !muted && 'text-ob-ink-2', weight === 'bold' && 'text-ob-ink')}>{label}</span>
            <span className={cn('tabular-nums shrink-0', isLoss && 'text-ob-late')}>
                {parens ? `(${formatCurrency(Math.abs(amount))})` : formatCurrency(amount)}
            </span>
        </div>
    );
}

function DocSectionTitle({ children }: { children: React.ReactNode }) {
    return (
        <h3 className="mt-7 mb-2 text-[10px] font-bold uppercase tracking-[0.15em] text-ob-ink-3 border-b border-ob-line pb-1.5">
            {children}
        </h3>
    );
}

/* ────────────────────────────────────────────────────────── document view ── */

function PdfDocument({ report, company }: { report: Report; company: Props['companyProfile'] }) {
    const { timezone } = usePage<SharedProps>().props;
    return (
        <article
            className={cn(
                // paper feel: .ob-light memaksa token terang di kedua tema, generous padding, A4 max-width
                'ob-light mx-auto bg-ob-card text-ob-ink shadow-2xl shadow-black/10',
                'w-full max-w-[840px]',
                'px-10 sm:px-14 lg:px-16 py-12 lg:py-14',
                'print:shadow-none print:max-w-none print:px-0 print:py-0',
            )}
            style={{ fontFamily: '"Inter", "Helvetica", Arial, sans-serif' }}
        >
            {/* Document header */}
            <header className="text-center pb-5 mb-7 border-b-2 border-ob-ink">
                <div className="text-base font-bold uppercase tracking-[0.18em] text-ob-ink">
                    {company?.name ?? t('Perusahaan')}
                </div>
                {company && (company.address || company.npwp) && (
                    <div className="mt-1.5 text-[11px] text-ob-ink-3">
                        {company.address}
                        {company.address && company.npwp ? <span className="mx-2">·</span> : null}
                        {company.npwp ? <>{t('NPWP: {{npwp}}', { npwp: company.npwp })}</> : null}
                    </div>
                )}
            </header>

            {/* Title block */}
            <div className="text-center mb-8">
                <h1 className="text-base font-bold uppercase tracking-[0.35em] text-ob-ink">
                    {t('Laporan Laba Rugi')}
                </h1>
                <div className="mt-1.5 text-xs italic text-ob-ink-2">
                    {t('Periode: {{period}}', { period: fmtPeriod(report.period.start, report.period.end) })}
                </div>
            </div>

            {/* Body */}
            <div className="text-[13px] leading-relaxed">

                <DocSectionTitle>{t('Pendapatan')}</DocSectionTitle>
                <DocRow indent label={t('Pendapatan dari Invoice (kas)')} amount={report.revenue.invoice} />
                {report.revenue.non_invoice_by_category.map((r) => (
                    <DocRow key={`rev-${r.category_id}`} indent label={r.category_label} amount={r.amount} />
                ))}
                <DocRow label={t('Total Pendapatan')} amount={report.revenue.total} weight="medium" rule="top" />

                <DocSectionTitle>{t('Harga Pokok Penjualan (HPP)')}</DocSectionTitle>
                <DocRow indent label={t('HPP Invoice (pemulihan biaya)')} amount={report.cogs.invoice} />
                {report.cogs.manual_by_category.map((r) => (
                    <DocRow key={`cogs-${r.category_id}`} indent label={r.category_label} amount={r.amount} />
                ))}
                <DocRow label={t('Total HPP')} amount={report.cogs.total} weight="medium" rule="top" />

                <DocRow label={t('Laba Kotor')} amount={report.gross_profit} weight="bold" rule="top-double" />

                <DocSectionTitle>{t('Beban Operasional')}</DocSectionTitle>
                {report.opex.by_category.length === 0 ? (
                    <DocRow indent label={t('(tidak ada)')} amount={0} muted />
                ) : (
                    report.opex.by_category.map((r) => (
                        <DocRow key={`opex-${r.category_id}`} indent label={r.category_label} amount={r.amount} />
                    ))
                )}
                <DocRow label={t('Total Beban Operasional')} amount={report.opex.total} weight="medium" rule="top" />

                <DocRow label={t('Laba Usaha')} amount={report.operating_profit} weight="bold" rule="top-double" />

                {(report.other_income.total > 0 || report.other_expense.total > 0) && (
                    <>
                        <DocSectionTitle>{t('Pendapatan & Beban Lain')}</DocSectionTitle>
                        {report.other_income.by_category.map((r) => (
                            <DocRow key={`oi-${r.category_id}`} indent label={r.category_label} amount={r.amount} />
                        ))}
                        {report.other_expense.by_category.map((r) => (
                            <DocRow key={`oe-${r.category_id}`} indent label={r.category_label} amount={r.amount} parens />
                        ))}
                        <DocRow
                            label={t('Total Pendapatan/Beban Lain (netto)')}
                            amount={report.other_income.total - report.other_expense.total}
                            weight="medium"
                            rule="top"
                        />
                    </>
                )}

                <DocRow label={t('Laba Sebelum Pajak')} amount={report.pre_tax_profit} weight="bold" rule="top-double" />

                {report.tax.total > 0 && (
                    <>
                        <DocSectionTitle>{t('Pajak Perusahaan')}</DocSectionTitle>
                        {report.tax.by_category.map((r) => (
                            <DocRow key={`tax-${r.category_id}`} indent label={r.category_label} amount={r.amount} />
                        ))}
                        <DocRow label={t('Total Pajak Perusahaan')} amount={report.tax.total} weight="medium" rule="top" />
                    </>
                )}

                <DocRow label={t('Laba Bersih')} amount={report.net_profit} weight="bold" rule="top-double" />

                {(report.ppn_output > 0 || report.pph_withheld > 0) && (
                    <>
                        <DocSectionTitle>{t('Catatan')}</DocSectionTitle>
                        {report.ppn_output > 0 && (
                            <DocRow indent label={t('PPN Keluaran diterima (titipan negara, tidak termasuk pendapatan)')} amount={report.ppn_output} />
                        )}
                        {report.pph_withheld > 0 && (
                            <DocRow indent label={t('PPh 23 dipotong klien (kredit pajak, sudah termasuk pendapatan)')} amount={report.pph_withheld} />
                        )}
                    </>
                )}
            </div>

            {/* Document footer */}
            <footer className="mt-10 pt-3 border-t border-ob-line flex justify-between text-[10px] text-ob-ink-3">
                <span>{t('Dicetak: {{time}}', { time: stempelWaktu(new Date(), timezone) })}</span>
                <span>{t('Basis: kas · HPP pemulihan biaya')}</span>
            </footer>
        </article>
    );
}

/* ────────────────────────────────────────────────────── uncategorized panel ── */

interface UncatRowProps {
    row: CategoryRow;
    type: 'income' | 'expense' | null; // null = orphan (no category)
    onSelect: (categoryId: number, plGroup: string) => void;
    processing: boolean;
}

function UncatRow({ row, type, onSelect, processing }: UncatRowProps) {
    if (row.category_id === null || type === null) {
        // Transaksi tanpa kategori — tidak bisa diklasifikasi di sini, arahkan ke halaman transaksi.
        return (
            <li className="flex flex-col gap-1 border-t border-ob-line-soft py-3 first:border-t-0 first:pt-0">
                <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 truncate text-[13px] font-semibold text-ob-ink">{row.category_label}</span>
                    <span className="shrink-0 text-[13px] font-semibold tabular-nums text-ob-ink">{formatCurrency(row.amount)}</span>
                </div>
                <p className="text-xs text-ob-ink-3">
                    <Trans
                        i18nKey="Transaksi tanpa kategori — beri kategori lewat halaman <tautan>Transaksi</tautan>."
                        components={{ tautan: <a href={companyUrl('/bank-accounts')} className="font-medium text-ob-act underline-offset-4 hover:underline" /> }}
                    />
                </p>
            </li>
        );
    }

    const options = PL_GROUP_OPTIONS[type].map((o) => ({ ...o, label: t(o.label) }));

    return (
        <li className="flex flex-col gap-2 border-t border-ob-line-soft py-3 first:border-t-0 first:pt-0">
            <div className="flex items-start justify-between gap-3">
                <TooltipProvider delayDuration={300}>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span className="min-w-0 truncate text-[13px] font-semibold text-ob-ink">{row.category_label}</span>
                        </TooltipTrigger>
                        <TooltipContent>{row.category_label}</TooltipContent>
                    </Tooltip>
                </TooltipProvider>
                <span className="shrink-0 text-[13px] font-semibold tabular-nums text-ob-ink">{formatCurrency(row.amount)}</span>
            </div>
            {/* Satu hue satu makna: pemasukan = ob-pos, pengeluaran = ob-neg (merah = lewat tempo). */}
            <Badge variant={type === 'income' ? 'green' : 'orange'} size="sm" className="self-start">
                {type === 'income' ? t('Pemasukan') : t('Pengeluaran')}
            </Badge>
            <Combobox
                options={options}
                value={null}
                onChange={(v) => v && onSelect(row.category_id!, String(v))}
                placeholder={processing ? t('Menyimpan...') : t('Pilih grup L/R →')}
                disabled={processing}
            />
        </li>
    );
}

function UncatSection({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-ob-ink-3">{title}</h3>
            <ul className="m-0 flex list-none flex-col p-0">{children}</ul>
        </div>
    );
}

function UncategorizedPanel({
    report,
    unclassifiedTypes,
}: {
    report: Report;
    unclassifiedTypes: Record<string, 'income' | 'expense'>;
}) {
    const [processingId, setProcessingId] = React.useState<number | null>(null);
    const [saranOpen, setSaranOpen] = React.useState(false);
    const { can } = useCan();

    const incomeRows = report.unclassified.income.by_category;
    const expenseRows = report.unclassified.expense.by_category;
    const totalCount = incomeRows.length + expenseRows.length;
    const totalAmount = report.unclassified.income.total + report.unclassified.expense.total;

    function handleSelect(categoryId: number, plGroup: string) {
        setProcessingId(categoryId);
        router.patch(companyUrl(`/transaction-categories/${categoryId}/pl-group`), { pl_group: plGroup }, {
            preserveScroll: true,
            preserveState: true,
            onFinish: () => setProcessingId(null),
        });
    }

    // Semua sudah diklasifikasi
    if (totalCount === 0) {
        return (
            <section className="flex items-start gap-3 rounded-3xl border border-ob-line bg-ob-card p-[22px]">
                <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ob-chip">
                    <CheckCircle2 className="h-4 w-4 text-ob-pos" />
                </span>
                <div className="min-w-0">
                    <h2 className="text-base font-semibold text-ob-ink">{t('Semua sudah diklasifikasi')}</h2>
                    <p className="mt-0.5 text-[13px] text-ob-ink-2">{t('Tidak ada transaksi yang terlewat dari Laba Rugi pada periode ini.')}</p>
                </div>
            </section>
        );
    }

    return (
        <Widget
            title={t('Perlu Diklasifikasi')}
            count={String(totalCount)}
            action={<StatusPill tone="wait">{t('Belum masuk laporan')}</StatusPill>}
            bodyClassName="gap-4"
        >
            <p className="text-[13px] text-ob-ink-2">
                <Trans
                    i18nKey="Total <b>{{amount}}</b> belum masuk laporan. Pilih grup L/R untuk masing-masing kategori."
                    values={{ amount: formatCurrency(totalAmount) }}
                    components={{ b: <span className="font-semibold tabular-nums text-ob-ink" /> }}
                />
            </p>

            {/* Saran sekaligus: ikut induk (gratis) lalu AI; menerapkan butuh izin kelola kategori. */}
            {can('manage categories') && (
                <>
                    <Button type="button" onClick={() => setSaranOpen(true)} className="w-full gap-1.5">
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        {t('Sarankan semua')}
                    </Button>
                    <SaranGrupLrDialog open={saranOpen} onOpenChange={setSaranOpen} />
                </>
            )}

            {incomeRows.length > 0 && (
                <UncatSection title={t('Pemasukan')}>
                    {incomeRows.map((r) => (
                        <UncatRow
                            key={`ui-${r.category_id ?? 'orphan'}`}
                            row={r}
                            type={r.category_id ? unclassifiedTypes[String(r.category_id)] ?? 'income' : null}
                            onSelect={handleSelect}
                            processing={processingId === r.category_id}
                        />
                    ))}
                </UncatSection>
            )}

            {expenseRows.length > 0 && (
                <UncatSection title={t('Pengeluaran')}>
                    {expenseRows.map((r) => (
                        <UncatRow
                            key={`ue-${r.category_id ?? 'orphan'}`}
                            row={r}
                            type={r.category_id ? unclassifiedTypes[String(r.category_id)] ?? 'expense' : null}
                            onSelect={handleSelect}
                            processing={processingId === r.category_id}
                        />
                    ))}
                </UncatSection>
            )}
        </Widget>
    );
}

/* ─────────────────────────────────────────────────────────────── main page ── */

export default function ProfitLossIndex() {
    const { report, unclassifiedTypes, filters, companyProfile: company } = usePage<Props>().props;

    const [start, setStart] = React.useState<Date>(new Date(filters.start_date + 'T00:00:00'));
    const [end, setEnd] = React.useState<Date>(new Date(filters.end_date + 'T00:00:00'));

    const activePreset = detectPreset(filters.start_date, filters.end_date);

    function navigate(s: Date, e: Date) {
        router.get(companyUrl('/reports/profit-loss'), {
            start_date: formatDateFns(s, 'yyyy-MM-dd'),
            end_date: formatDateFns(e, 'yyyy-MM-dd'),
        }, { preserveState: false });
    }

    function applyPreset(key: PresetKey) {
        const r = presetRange(key);
        setStart(r.start);
        setEnd(r.end);
        navigate(r.start, r.end);
    }

    const pdfUrl = companyUrl(`/reports/profit-loss/pdf?start_date=${filters.start_date}&end_date=${filters.end_date}`);

    const presets: { key: PresetKey; label: string }[] = [
        { key: 'this_month', label: t('Bulan ini') },
        { key: 'last_month', label: t('Bulan lalu') },
        { key: 'ytd', label: t('Tahun berjalan') },
        { key: 'last_year', label: t('Tahun lalu') },
    ];

    return (
        <>
            <Head title={t('Laporan Laba Rugi', { context: 'menu' })} />

            <div className="space-y-6">
                {/* Header */}
                <div className="print:hidden">
                    <PageHeader
                        title={t('Laporan Laba Rugi', { context: 'menu' })}
                        description={t('Ringkasan pendapatan, modal, beban, dan laba bersih perusahaan')}
                        action={(
                            <div className="flex items-center gap-2">
                                <TutorialButton slug="profit-loss" />
                                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                                    <Button variant="primary" size="sm" icon={<Download className="h-4 w-4" />}>
                                        {t('Unduh PDF')}
                                    </Button>
                                </a>
                            </div>
                        )}
                    />
                </div>

                {/* Filter bar */}
                <Card className="print:hidden">
                    <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center gap-4">
                        <div className="flex flex-wrap items-center gap-2">
                            {presets.map((p) => (
                                <Button
                                    key={p.key}
                                    variant={activePreset === p.key ? 'primary' : 'outline'}
                                    size="sm"
                                    onClick={() => applyPreset(p.key)}
                                >
                                    {p.label}
                                </Button>
                            ))}
                            {activePreset === null && (
                                <Badge variant="blue" className="text-[10px]">{t('Periode khusus')}</Badge>
                            )}
                        </div>

                        <div className="hidden lg:block w-px h-6 bg-ob-line" />

                        <div className="flex items-end gap-2 flex-1">
                            <div className="flex-1 min-w-0 sm:max-w-xs">
                                <DatePicker
                                    mode="range"
                                    value={{ from: start, to: end }}
                                    onChange={(v) => {
                                        if (v && 'from' in v) {
                                            if (v.from) setStart(v.from);
                                            if (v.to) setEnd(v.to);
                                        }
                                    }}
                                />
                            </div>
                            <Button variant="primary" size="sm" onClick={() => navigate(start, end)}>
                                {t('Terapkan')}
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Document + panel */}
                <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6 print:block">
                    {/* PDF preview */}
                    <div className="min-w-0">
                        <PdfDocument report={report} company={company} />
                    </div>

                    {/* Side panel — sticky on desktop, hidden on print */}
                    <aside className="print:hidden xl:sticky xl:top-6 xl:self-start">
                        <UncategorizedPanel report={report} unclassifiedTypes={unclassifiedTypes} />

                        {/* Quick reference card */}
                        <Card className="mt-4 hidden xl:block">
                            <CardContent className="flex flex-col gap-2 p-[22px] text-[13px] text-ob-ink-2">
                                <div className="flex items-center gap-2 text-ob-ink">
                                    <FileBarChart className="h-4 w-4 text-ob-ink-2" aria-hidden="true" />
                                    <span className="font-semibold">{t('Tentang laporan ini')}</span>
                                </div>
                                <p>
                                    <Trans i18nKey="Basis <b>kas</b>: pendapatan dihitung saat uang masuk." components={{ b: <strong /> }} />
                                </p>
                                <p>
                                    <Trans i18nKey="HPP dari invoice pakai metode <b>pemulihan biaya</b> — uang masuk menutup modal dulu, baru sisanya jadi laba." components={{ b: <strong /> }} />
                                </p>
                            </CardContent>
                        </Card>
                    </aside>
                </div>
            </div>
        </>
    );
}

ProfitLossIndex.layout = (page: React.ReactNode) => <AppLayout>{page}</AppLayout>;
