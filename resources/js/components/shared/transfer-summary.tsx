import { ArrowLeftRight, ArrowUpRight, Landmark } from 'lucide-react';
import { StatsCard } from '@/components/shared/stats-card';
import { t } from '@/i18n';
import { formatCurrency } from '@/lib/utils';

interface Props {
    label: string;
    amount: number;
    fee: number;
    total: number;
}

export function TransferSummary({ label, amount, fee, total }: Props) {
    return (
        <div className="@container">
            <div className="ob-stats-grid @[34rem]:grid-cols-3">
                <StatsCard inModal icon={<ArrowLeftRight />} label={label} value={formatCurrency(amount)} />
                <StatsCard inModal icon={<Landmark />} color="indigo" label={t('Biaya Admin')} value={formatCurrency(fee)} />
                <StatsCard
                    inModal icon={<ArrowUpRight />} color="red"
                    label={t('Total Keluar')} value={formatCurrency(total)} valueClassName="text-ob-neg"
                    className="col-span-full @[34rem]:col-span-1"
                />
            </div>
        </div>
    );
}
