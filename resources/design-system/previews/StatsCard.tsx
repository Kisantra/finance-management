import { Icons, StatsCard, type StatsCardProps, t } from '@ds';

export const card = { group: 'Tata letak', height: 280 };

export default function Demo({ mode = 'mixed', inModal = false, onUnpaid }: { mode?: string; inModal?: boolean; onUnpaid?: StatsCardProps['onClick'] }) {
    const { ArrowDownLeft, ArrowUpRight, Wallet, Receipt } = Icons;
    const all = mode === 'all';
    return (
        <div className="@container">
            <div className="grid gap-5 @lg:grid-cols-2">
                <StatsCard
                    label={t('Total masuk')}
                    value="Rp 25.000.000"
                    icon={<ArrowDownLeft />}
                    color="green"
                    hint={mode !== 'none' && t('Termasuk pendanaan')}
                    hintValue="Rp 5.000.000"
                    inModal={inModal}
                />
                <StatsCard label={t('Total keluar')} value="Rp 9.750.000" icon={<ArrowUpRight />} color="orange"
                    hint={all && t('Beban + Pendanaan')} inModal={inModal} />
                <StatsCard label={t('Saldo')} value="Rp 15.250.000" icon={<Wallet />}
                    hint={all && t('Total masuk dikurangi total keluar')} inModal={inModal} />
                <StatsCard label={t('Belum dibayar')} value="Rp 4.200.000" icon={<Receipt />} color="red"
                    hint={all && t('Total tagihan yang belum dilunasi')} inModal={inModal}
                    valueClassName="text-ob-late" onClick={onUnpaid} />
            </div>
        </div>
    );
}
