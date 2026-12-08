import { Calendar, FileText, TrendingUp } from 'lucide-react';
import * as React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { cn, formatCurrency } from '@/lib/utils';
import type { CashFlowStats } from '../types';
import { t } from '@/i18n';

interface Props {
    stats: CashFlowStats;
    period: string;
    primaryLabel: string;
    /** Tone for the main amount card. */
    primaryTone: 'green' | 'red' | 'purple';
}

const TONE = {
    green: { accent: 'bg-ob-pos', icon: 'text-ob-pos', value: 'text-ob-pos' },
    red: { accent: 'bg-ob-neg', icon: 'text-ob-neg', value: 'text-ob-neg' },
    purple: { accent: 'bg-ob-ink-3', icon: 'text-ob-ink-2', value: 'text-ob-ink-2' },
};

export function CashFlowStatsBar({ stats, period, primaryLabel, primaryTone }: Props) {
    const tone = TONE[primaryTone];
    return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="overflow-hidden">
                <div className={cn('h-1', tone.accent)} />
                <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-ob-ink-3 leading-none">
                            {primaryLabel}
                        </p>
                        <TrendingUp className={cn('w-5 h-5 shrink-0', tone.icon)} />
                    </div>
                    <p className={cn('text-2xl font-bold tabular-nums leading-none', tone.value)}>
                        {formatCurrency(stats.total_amount)}
                    </p>
                    <p className="text-xs text-ob-ink-3 mt-2">
                        {t('Total transaksi terfilter')}
                    </p>
                </CardContent>
            </Card>

            <Card className="overflow-hidden">
                <div className="h-1 bg-ob-act" />
                <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-ob-ink-3 leading-none">
                            {t('Jumlah Transaksi')}
                        </p>
                        <FileText className="w-5 h-5 text-ob-act shrink-0" />
                    </div>
                    <p className="text-2xl font-bold text-ob-ink tabular-nums leading-none">
                        {stats.total_count.toLocaleString('id-ID')}
                    </p>
                    <p className="text-xs text-ob-ink-3 mt-2">
                        {t('Catatan tersaring')}
                    </p>
                </CardContent>
            </Card>

            <Card className="overflow-hidden">
                <div className="h-1 bg-ob-pos" />
                <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-ob-ink-3 leading-none">
                            {t('Periode')}
                        </p>
                        <Calendar className="w-5 h-5 text-ob-pos shrink-0" />
                    </div>
                    <p className="text-2xl font-bold text-ob-ink leading-none truncate">
                        {period}
                    </p>
                    <p className="text-xs text-ob-ink-3 mt-2">
                        {t('Rentang aktif')}
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}
