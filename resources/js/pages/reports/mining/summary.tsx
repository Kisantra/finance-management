import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

import { t } from '@/i18n';
import { cn, formatCurrency } from '@/lib/utils';
import type { ReportProps } from './report';

const highlights: Record<string, number[]> = {
    a: [22, 39, 46],
    b: [10, 11, 12, 31],
    c: [14, 18, 21],
    d: [25, 29, 38, 41],
    f: [16, 22, 23],
};

function Movement({ current, previous }: { current?: number; previous?: number }) {
    if (current == null || previous == null) return null;
    const difference = current - previous;
    const Arrow = difference > 0 ? ArrowUpRight : ArrowDownRight;
    return (
        <span className="flex items-center justify-end gap-1.5 text-xs font-medium tabular-nums text-ob-ink-2">
            {difference !== 0 && <Arrow className="size-3.5 shrink-0" aria-hidden="true" />}
            {difference > 0 ? '+' : difference < 0 ? '−' : ''}{formatCurrency(Math.abs(difference))}
        </span>
    );
}

function money(value: string | number | undefined) {
    return typeof value === 'number' ? formatCurrency(value) : '—';
}

export function PeriodMetrics({ report, className, compact = false }: { report: ReportProps; className: string; compact?: boolean }) {
    const { matrix, quarter } = report;
    const cashColumn = matrix.sheets.find(({ id }) => id === 'a')?.columns.find(({ period }) => period === quarter);
    const cash = cashColumn && matrix.values[`a${cashColumn.id}8`];
    const totals = [
        [t('Kas akhir triwulan'), money(cash)],
        [t('Pendapatan sejak Januari'), money(matrix.values.bJ10)],
        [t('Laba bersih sejak Januari'), money(matrix.values.bJ31)],
    ];

    return (
        <dl className={className}>
            {totals.map(([label, value]) => (
                <div key={label} className={cn('flex min-w-0 flex-col gap-0.5', compact && 'px-4 py-2.5')}>
                    <dt className="text-xs font-medium text-ob-ink-2">{label}</dt>
                    <dd className="text-lg leading-6 font-semibold tracking-tight text-ob-ink tabular-nums wrap-anywhere">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

export function ReportSummary({ report, activeSheet, className }: { report: ReportProps; activeSheet: string; className?: string }) {
    const { matrix, quarter } = report;
    const sheet = matrix.sheets.find(({ id }) => id === activeSheet) ?? matrix.sheets[0];
    const rows = sheet?.rows.filter((row) => highlights[sheet.id]?.includes(row.id)) ?? [];
    if (rows.length === 0) return null;

    const period = sheet.columns.find(({ period }) => period === quarter);
    const prior = quarter > 1 ? sheet.columns.find(({ period }) => period === quarter - 1) : undefined;
    const read = (column: string | undefined, row: number) => {
        const value = column && matrix.values[`${sheet.id}${column}${row}`];
        return typeof value === 'number' ? value : undefined;
    };
    const hasComparison = rows.some(({ id }) => read(period?.id, id) != null && read(prior?.id, id) != null);

    return (
        <section className={cn('flex flex-col gap-2', className)}>
            <div className="flex flex-col gap-0.5">
                <h3 className="text-base font-semibold">{sheet.title}</h3>
                {hasComparison && <p className="text-xs leading-relaxed text-ob-ink-2">{t('Nilai triwulan ini dan selisih dari triwulan lalu')}</p>}
            </div>
            <dl className="divide-y divide-ob-line-soft">
                {rows.map(({ id, label }) => {
                    const current = read(period?.id, id);
                    return (
                        <div key={id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2.5 text-sm last:pb-0">
                            <dt className="min-w-24 flex-1 text-[13px] text-ob-ink-2">{label}</dt>
                            <dd className="ml-auto flex min-w-0 flex-col gap-0.5 text-right font-semibold tabular-nums wrap-anywhere">
                                {money(current)}
                                <Movement current={current} previous={read(prior?.id, id)} />
                            </dd>
                        </div>
                    );
                })}
            </dl>
        </section>
    );
}
