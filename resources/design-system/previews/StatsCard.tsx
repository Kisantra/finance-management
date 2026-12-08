import { Icons, StatsCard } from '@ds';
export const card = { group: 'Tata letak', height: 250 };
export default function Demo() {
    const { ArrowDownLeft, ArrowUpRight, Wallet, Receipt } = Icons;
    return (
        <div className="grid max-w-xl gap-3 sm:grid-cols-2">
            <StatsCard label="Total masuk" value="Rp 25.000.000" icon={<ArrowDownLeft />} color="green" hint="Termasuk pendanaan Rp 5.000.000" />
            <StatsCard label="Total keluar" value="Rp 9.750.000" icon={<ArrowUpRight />} color="orange" />
            <StatsCard label="Saldo" value="Rp 15.250.000" icon={<Wallet />} color="blue" />
            <StatsCard label="Belum dibayar" value="Rp 4.200.000" icon={<Receipt />} color="red" />
        </div>
    );
}
