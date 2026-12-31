import { Calendar, FileText, TrendingUp } from 'lucide-react';
import * as React from 'react';
import { StatsCard } from '@/components/shared/stats-card';
import { formatCurrency } from '@/lib/utils';
import type { CashFlowStats } from '../types';
import { t } from '@/i18n';

interface Props {
    stats: CashFlowStats;
    period: string;
    primaryLabel: string;
    /** Tone for the main amount card. */
    primaryTone: 'green' | 'red' | 'purple';
}

export function CashFlowStatsBar({ stats, period, primaryLabel, primaryTone }: Props) {
    return (
        <div className="grid grid-cols-1 gap-5 wrap-anywhere @3xl/cash:grid-cols-3">
            <StatsCard
                label={primaryLabel}
                value={formatCurrency(stats.total_amount)}
                icon={<TrendingUp />}
                color={primaryTone}
                hint={t('Total transaksi terfilter')}
            />
            <StatsCard
                label={t('Jumlah Transaksi')}
                value={stats.total_count.toLocaleString('id-ID')}
                icon={<FileText />}
                hint={t('Catatan tersaring')}
            />
            <StatsCard label={t('Periode')} value={period} icon={<Calendar />} color="indigo" hint={t('Rentang aktif')} />
        </div>
    );
}
