import { Lock } from 'lucide-react';
import { useDonutRamp } from '@/components/dashboard/donut-chart';
import { Widget } from '@/components/dashboard/widget';
import { Skeleton } from '@/components/ui/skeleton';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import type { CompanyFinance, GroupPeriod, InvoiceSummary } from '../types';
import { FlowFigures, rp } from './company-card';

/*
 * Gabungan perusahaan yang angkanya boleh dibaca pengguna. Hanya penjumlahan kartu di bawahnya
 * (tidak ada query sendiri), jadi selalu cocok dengan kartu per perusahaan. Perusahaan yang
 * tidak ikut dihitung disebut namanya beserta alasannya.
 */

export interface AggregateEntry {
    name: string;
    finance: CompanyFinance;
    invoices: InvoiceSummary | null;
}

export interface Excluded {
    /** Peran tanpa akses Ringkasan. */
    access: string[];
    notReady: string[];
    error: string[];
}

function AggregateSkeleton() {
    return (
        <div className="grid gap-7 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                    <Skeleton className="h-10 w-80 max-w-full" />
                    <Skeleton className="h-3.5 w-72 max-w-full" />
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => (
                        <div key={i} className="flex flex-col gap-1.5">
                            <Skeleton className="h-3 w-24" />
                            <Skeleton className="h-4 w-32" />
                        </div>
                    ))}
                </div>
            </div>
            <div className="flex flex-col gap-3.5 border-t border-ob-line pt-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-2.5 w-full rounded-full" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-full" />
            </div>
        </div>
    );
}

export function AggregateCard({
    entries,
    total,
    loading,
    excluded,
    period,
}: {
    entries: AggregateEntry[];
    /** Jumlah semua perusahaan pengguna (penyebut "x dari y"). */
    total: number;
    loading: boolean;
    excluded: Excluded;
    period: GroupPeriod;
}) {
    const ramp = useDonutRamp();
    const sum = (pick: (e: AggregateEntry) => number) => entries.reduce((s, e) => s + pick(e), 0);

    const balance = sum((e) => e.finance.total_balance);
    const income = sum((e) => e.finance.income);
    const expenses = sum((e) => e.finance.expenses);
    const invoiceAmount = sum((e) => e.invoices?.amount ?? 0);
    const invoiceCount = sum((e) => e.invoices?.count ?? 0);
    const overdue = sum((e) => e.invoices?.overdue ?? 0);

    // Komposisi hanya dari saldo positif: saldo minus tidak punya "porsi".
    const shares = entries
        .map((e) => ({ name: e.name, value: Math.max(0, e.finance.total_balance) }))
        .sort((a, b) => b.value - a.value);
    const shareTotal = shares.reduce((s, x) => s + x.value, 0);
    const color = (i: number) => ramp[Math.min(i, ramp.length - 1)];

    const notes = [
        excluded.access.length > 0 && t('Tidak dihitung karena peran Anda tidak punya akses Ringkasan: {{names}}.', { names: excluded.access.join(', ') }),
        excluded.notReady.length > 0 && t('Tidak dihitung karena belum siap dipakai: {{names}}.', { names: excluded.notReady.join(', ') }),
        excluded.error.length > 0 && t('Tidak dihitung karena datanya gagal dimuat: {{names}}.', { names: excluded.error.join(', ') }),
    ].filter(Boolean) as string[];

    return (
        <Widget
            title={t('Gabungan')}
            count={loading ? undefined : t('{{included}} dari {{total}} perusahaan', { included: entries.length, total })}
            action={<span className="text-[13px] font-medium text-ob-ink-2">{period.label}</span>}
            bodyClassName="gap-5"
        >
            {loading ? (
                <AggregateSkeleton />
            ) : (
                <div className="grid gap-7 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
                    <div className="flex min-w-0 flex-col gap-5">
                        <div className="flex flex-col gap-2">
                            <span className="text-[30px] font-semibold leading-tight tracking-[-0.02em] text-ob-ink sm:text-[40px]">{rp(balance)}</span>
                            <p className="m-0 text-[13px] text-ob-ink-2">
                                {t('Total saldo · Bank {{bank}} · Kas {{cash}}', {
                                    bank: rp(sum((e) => e.finance.total_bank)),
                                    cash: rp(sum((e) => e.finance.total_cash)),
                                })}
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)] sm:gap-4">
                            <FlowFigures income={income} expenses={expenses} net={income - expenses} month={period.month} />
                            <dl className="m-0 flex min-w-0 items-center justify-between gap-1 sm:flex-col sm:items-start sm:justify-start">
                                <dt className="whitespace-nowrap text-xs text-ob-ink-2">{t('Invoice belum dibayar')}</dt>
                                <dd className="m-0 flex flex-col items-end gap-0.5 sm:items-start">
                                    <span className="whitespace-nowrap text-[15px] font-semibold text-ob-ink">{rp(invoiceAmount)}</span>
                                    <span className="whitespace-nowrap text-xs text-ob-ink-3">
                                        {t('{{count}} invoice', { count: invoiceCount })}
                                        {overdue > 0 && (
                                            <>
                                                {' · '}
                                                <span className="text-ob-late">{t('{{count}} lewat tempo', { count: overdue })}</span>
                                            </>
                                        )}
                                    </span>
                                </dd>
                            </dl>
                        </div>
                    </div>

                    {shareTotal > 0 && (
                        <div className="flex min-w-0 flex-col gap-3.5 border-t border-ob-line pt-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
                            <div className="flex items-baseline justify-between gap-3">
                                <span className="text-[13px] font-semibold text-ob-ink">{t('Komposisi saldo')}</span>
                                <span className="text-xs text-ob-ink-2">{t('per perusahaan')}</span>
                            </div>
                            <div aria-hidden="true" className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
                                {shares.map((s, i) =>
                                    s.value > 0 ? (
                                        <span key={s.name} style={{ width: `${(s.value / shareTotal) * 100}%`, background: color(i) }} />
                                    ) : null,
                                )}
                            </div>
                            <ul className="m-0 flex list-none flex-col p-0" aria-label={t('Komposisi saldo per perusahaan')}>
                                {shares.map((s, i) => (
                                    <li key={s.name} className="grid h-[34px] grid-cols-[10px_minmax(0,1fr)_auto_auto] items-center gap-2.5 text-[13px]">
                                        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: color(i) }} />
                                        <span className="truncate font-medium text-ob-ink">{s.name}</span>
                                        <span className="w-9 text-right text-xs text-ob-ink-3">{Math.round((s.value / shareTotal) * 100)}%</span>
                                        <span className="text-right font-semibold text-ob-ink">{rp(s.value)}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}

            {!loading && notes.length > 0 && (
                <div className={cn('flex items-start gap-2 border-t border-ob-line-soft pt-3.5 text-xs text-ob-ink-3')}>
                    <Lock aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <div className="flex flex-col gap-1">
                        {notes.map((n) => (
                            <p key={n} className="m-0">{n}</p>
                        ))}
                    </div>
                </div>
            )}
        </Widget>
    );
}
