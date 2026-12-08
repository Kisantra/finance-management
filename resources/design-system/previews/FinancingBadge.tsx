import { FinancingBadge, FinancingHint, ManagedByNote, Combobox, withFinancingGroup } from '@ds';
export const card = { group: 'Keuangan', height: 400 };
const cats = [
    { value: 1, label: 'Pendapatan Jasa', disabled: true },
    { value: 2, label: 'Jasa konsultasi' },
    { value: 3, label: 'Pinjaman', disabled: true, financing: true },
    { value: 4, label: 'Terima pinjaman', financing: true },
];
export default function Demo() {
    return (
        <div className="grid max-w-md gap-4">
            <div className="flex items-center gap-3 text-sm text-ob-ink"><span>Terima pinjaman</span><FinancingBadge /></div>
            <Combobox label="Kategori" options={withFinancingGroup(cats)} value={4} onChange={() => {}} />
            <FinancingHint direction="credit" accountName="Bank BCA Operasional" amount={5000000} />
            <ManagedByNote managedBy={{ module: 'loans', label: 'Utang', search: null }} />
        </div>
    );
}
