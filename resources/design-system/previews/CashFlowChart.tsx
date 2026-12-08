import { CashFlowChart, CashFlowChartSkeleton } from '@ds';
export const card = { group: 'Keuangan', height: 360 };
export default function Demo() {
    return (
        <div className="grid max-w-xl gap-4">
            <div className="rounded-3xl border border-ob-line bg-ob-card p-[22px]">
                <CashFlowChart labels={['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun']} income={[12500000, 9800000, 15200000, 11000000, 17500000, 14200000]} expenses={[7200000, 8100000, 9400000, 6500000, 10100000, 8800000]} height={170} />
            </div>
            <CashFlowChartSkeleton height={60} />
        </div>
    );
}
