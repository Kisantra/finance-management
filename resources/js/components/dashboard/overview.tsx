import { usePage } from '@inertiajs/react';
import {
    ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, ChartColumn, ChartSpline,
    ChevronRight, FileText, Info, Landmark, Layers, ReceiptText,
} from 'lucide-react';
import * as React from 'react';
import { AppLink } from '@/components/app-link';
import { StatsCard } from '@/components/shared/stats-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useCan } from '@/hooks/use-can';
import { formatTanggal, t } from '@/i18n';
import { resourceHref } from '@/lib/resource-modal';
import { cn, formatCurrency } from '@/lib/utils';
import { signedAmount } from './flow-ribbon';
import { HomeDialog } from './home-dialog';
import type { DashboardProps, PendingInvoice, RecentTransaction } from './types';

function deadline(days: number | null) {
    if (days === null) return t('Tanpa jatuh tempo');
    if (days < 0) return t('{{count}} hari lewat', { count: -days });
    if (days === 0) return t('Hari ini');
    if (days === 1) return t('Besok');
    return t('{{count}} hari lagi', { count: days });
}

function DueRow({ invoice, link }: { invoice: PendingInvoice; link: boolean }) {
    const { due_date: date, days_until_due: days } = invoice;
    const tone = days === 0 ? 'text-ob-wait' : days !== null && days < 0 ? 'text-ob-late' : 'text-ob-ink-2';
    const content = (
        <>
            <span className={cn('home-due-date', tone)}>
                <span className="font-bold">{date ? formatTanggal(date, { day: 'numeric' }) : '–'}</span>
                <span className="text-xs text-ob-ink-2">{formatTanggal(date, { month: 'short' })}</span>
            </span>
            <span className="home-client">
                <span className="block">{invoice.client}</span>
                <span className="home-sub">{invoice.invoice_number ?? t('Tanpa nomor')}</span>
            </span>
            <span className="home-due-amount" data-long-amount={invoice.remaining >= 1e10 || undefined}>
                <span className="tabular-nums">{formatCurrency(invoice.remaining)}</span>
                {invoice.paid > 0 && <span className="sr-only">{t('sisa dari {{amount}}', { amount: formatCurrency(invoice.total_amount) })}</span>}
                <span className={cn('mt-0.5 block text-xs font-medium', tone)}>{deadline(days)}</span>
            </span>
        </>
    );
    return (
        <li>
            {link
                ? <a className="home-due" href={resourceHref('invoice', invoice.id)}>{content}</a>
                : <div className="home-due">{content}</div>}
        </li>
    );
}

export function InvoiceQueue() {
    const { can } = useCan();
    const { pendingInvoices, stats } = usePage<DashboardProps>().props;
    const count = stats.pending_invoices_count;
    const view = can('view invoices');
    const single = count === 1;

    return (
        <Card className="home-invoices home-card">
            <div className="flex items-center justify-between gap-2">
                <h2 className="home-caption"><ReceiptText />{t('Invoice belum dibayar')}</h2>
                {view && (
                    <Button asChild size="icon-sm" variant="ghost" className="shrink-0 bg-ob-inner text-ob-ink">
                        <AppLink href="/invoices?status=unpaid&month=&sort=due_date&direction=asc" aria-label={t('Lihat semua invoice belum dibayar')}>
                            <ArrowUpRight className="size-4" />
                        </AppLink>
                    </Button>
                )}
            </div>
            {count === 0 ? (
                <div className="mt-3">
                    <p className="home-heading">{t('Belum ada tagihan')}</p>
                    <p className="mt-1 text-sm text-ob-ink-2">{t('Invoice yang belum lunas akan tampil di sini.')}</p>
                    {can('create invoices') && (
                        <Button asChild variant="link" size={null} className="mt-4"><AppLink href="/invoices/create">{t('Buat invoice')}<ArrowRight className="size-4" /></AppLink></Button>
                    )}
                </div>
            ) : (
                <>
                    {!single && (
                        <div className="home-due-summary">
                            <p className="home-total" data-long-amount={stats.pending_invoices_amount >= 1e10 || undefined}>{formatCurrency(stats.pending_invoices_amount)}</p>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-ob-ink-2">
                                <span>{t('{{count}} invoice', { count })}</span>
                                {stats.overdue_count > 0 && (
                                    <span className="font-semibold text-ob-late">
                                        {view ? (
                                            <AppLink href="/invoices?status=overdue" className="hover:underline">
                                                {t('{{count}} lewat jatuh tempo', { count: stats.overdue_count })}
                                            </AppLink>
                                        ) : t('{{count}} lewat jatuh tempo', { count: stats.overdue_count })}
                                    </span>
                                )}
                            </div>
                        </div>
                    )}
                    <ol className={cn('home-timeline', single && 'home-single')}>
                        {pendingInvoices.slice(0, 4).map(inv => <DueRow key={inv.id} invoice={inv} link={view} />)}
                    </ol>
                    {view && single && pendingInvoices[0] && (
                        <Button asChild variant="outline" className="mt-3 w-full">
                            <a href={resourceHref('invoice', pendingInvoices[0].id)}><ArrowUpRight className="size-4" />{t('Tinjau invoice')}</a>
                        </Button>
                    )}
                </>
            )}
        </Card>
    );
}

export function Performance() {
    const { can } = useCan();
    const { financialOverview: totals } = usePage<DashboardProps>().props;
    const [panel, setPanel] = React.useState<'values' | 'info' | null>(null);
    if (!totals) return null;

    const cards = (
        <div className="home-metrics">
            <StatsCard icon={<ChartSpline />} color={totals.total_profit < 0 ? 'red' : 'green'} label={t('Laba kotor')} value={totals.total_profit < 0 ? signedAmount(totals.total_profit) : formatCurrency(totals.total_profit)} />
            <StatsCard icon={<FileText />} label={t('Pendapatan')} value={formatCurrency(totals.total_income)} />
            <StatsCard icon={<Layers />} color="indigo" label={t('HPP')} value={formatCurrency(totals.total_hpp)} />
            <StatsCard icon={<Landmark />} color="indigo" label={t('Est. PPh final')} value={formatCurrency(totals.total_pp)} />
        </div>
    );
    const report = can('view profit-loss') && (
        <Button variant="outline" className="w-full" asChild><AppLink href="/reports/profit-loss">{t('Laporan laba rugi')}</AppLink></Button>
    );

    return (
        <>
            <section className="home-performance" aria-label={t('Kinerja')}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="home-heading">{t('Kinerja')}</h2>
                    <Button size={null} variant="ghost" className="py-1 text-xs font-medium" onClick={() => setPanel('info')}>
                        {t('Sepanjang waktu')} <Info className="size-4" />
                    </Button>
                </div>
                {cards}
                {report}
            </section>
            <Button variant="outline" className="home-mobile-performance" onClick={() => setPanel('values')}>
                <ChartColumn className="size-4" />{t('Kinerja')}
            </Button>
            {panel && (
                <HomeDialog title={t('Kinerja')} description={t('Sepanjang waktu')} onClose={() => setPanel(null)}>
                    <div className="flex flex-col gap-4">
                        {panel === 'values' && cards}
                        <dl className="grid gap-3 text-[13px] leading-relaxed text-ob-ink-2 [&_dt]:font-semibold [&_dt]:text-ob-ink">
                            <div><dt>{t('Pendapatan')}</dt><dd>{t('Jumlah pembayaran invoice yang sudah diterima.')}</dd></div>
                            <div><dt>{t('HPP')}</dt><dd>{t('Harga pokok item pada invoice yang sudah dibayar sebagian atau lunas.')}</dd></div>
                            <div><dt>{t('Laba kotor')}</dt><dd>{t('Pembayaran dikurangi titipan, talangan, PPN yang sudah dibayar, dan HPP, lalu ditambah PPh yang dipotong klien.')}</dd></div>
                            <div><dt>{t('Est. PPh final 0,5%')}</dt><dd>{t('Dihitung dari nilai item selain titipan pada invoice yang dibayar sebagian atau lunas.')}</dd></div>
                        </dl>
                        {report}
                    </div>
                </HomeDialog>
            )}
        </>
    );
}

export function RecentActivity({ compact }: { compact: boolean }) {
    const { can } = useCan();
    const { recentTransactions: rows, ownTransactionsOnly, cashFlowChart } = usePage<DashboardProps>().props;
    const [panel, setPanel] = React.useState<'all' | RecentTransaction | null>(null);
    const title = ownTransactionsOnly ? t('Transaksi Anda') : t('Transaksi terbaru');
    const list = (limit: number) => (
        <ul className="home-transactions">
            {rows.slice(0, limit).map((row, index) => {
                const incoming = row.type === 'income';
                return (
                    <li key={index}>
                        <Button variant="ghost" size={null} className="home-transaction" onClick={() => setPanel(row)}>
                            <span className={cn('home-icon', incoming ? 'bg-ob-pos/10 text-ob-pos' : 'bg-ob-neg/10 text-ob-neg')}>
                                {incoming ? <ArrowDownLeft /> : <ArrowUpRight />}
                            </span>
                            <span className="min-w-0">
                                <span className="block truncate">{row.description}</span>
                                <span className="home-sub truncate">
                                    <span className="home-narrow-date">{formatTanggal(row.date, 'pendek')} · </span>{row.account}
                                </span>
                            </span>
                            <span className="home-tx-date text-xs font-medium text-ob-ink-2">{formatTanggal(row.date, 'pendek')}</span>
                            <span className={cn('home-tx-value tabular-nums', incoming ? 'text-ob-pos' : 'text-ob-neg')}>
                                {signedAmount(incoming ? row.amount : -row.amount)}
                            </span>
                            <ChevronRight className="size-4 text-ob-ink-2" />
                        </Button>
                    </li>
                );
            })}
            {!rows.length && <li className="pt-3 text-sm text-ob-ink-2">{t('Belum ada transaksi pada rekening ini.')}</li>}
        </ul>
    );
    const link = can('view income') && can('view expense') ? 'all' : can('view income') ? 'income' : can('view expense') ? 'expenses' : null;
    const account = cashFlowChart.account;
    const all = link && (
        <Button variant="outline" asChild className="mt-4 w-full">
            <AppLink href={`/cash-flow/${link}${account ? '?bank_accounts=' + account.id : ''}`}>
                {link === 'all' ? t('Lihat arus kas') : link === 'income' ? t('Lihat pemasukan') : t('Lihat pengeluaran')}
                <ArrowRight className="size-4" />
            </AppLink>
        </Button>
    );

    return (
        <>
            <Card className={cn('home-card home-recent', compact && 'home-collapse')}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="home-heading">{title}</h2>
                    {rows.length > 0 && (
                        <Button variant="link" size={null} className="py-1 text-[13px]" onClick={() => setPanel('all')}>
                            {t('Lihat semua')}<ArrowRight className="size-4" />
                        </Button>
                    )}
                </div>
                {list(4)}
            </Card>
            {compact && (
                <Button variant="outline" className="home-mobile-activity" onClick={() => setPanel('all')}>
                    <ArrowLeftRight className="size-4" />{t('Transaksi')}
                </Button>
            )}
            {panel === 'all' ? (
                <HomeDialog title={title} description={account?.label ?? t('Semua rekening')} onClose={() => setPanel(null)}>
                    {list(rows.length)}
                    {all}
                </HomeDialog>
            ) : panel && (
                <HomeDialog title={panel.description} description={formatTanggal(panel.date, 'panjang')} onClose={() => setPanel(null)}>
                    <div className="grid gap-3 text-sm">
                        <p className={cn('text-2xl font-bold tracking-tight', panel.type === 'income' ? 'text-ob-pos' : 'text-ob-neg')}>
                            {signedAmount(panel.type === 'income' ? panel.amount : -panel.amount)}
                        </p>
                        <div className="home-pair"><span>{t('Rekening')}</span><strong>{panel.account}</strong></div>
                        {panel.category && <div className="home-pair"><span>{t('Kategori')}</span><strong>{panel.category}</strong></div>}
                        {panel.reference && <div className="home-pair"><span>{t('Nomor Referensi')}</span><strong>{panel.reference}</strong></div>}
                        {panel.invoice_id && can('view invoices') && (
                            <Button asChild variant="outline"><a href={resourceHref('invoice', panel.invoice_id)} onClick={() => setPanel(null)}>{t('Tinjau invoice')}</a></Button>
                        )}
                        <Button variant="outline" onClick={() => setPanel('all')}>{t('Kembali ke transaksi')}</Button>
                    </div>
                </HomeDialog>
            )}
        </>
    );
}
