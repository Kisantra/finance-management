import * as React from 'react';
import { SegmentedControl } from '@ds';
export const card = { group: 'Formulir', height: 260 };
export default function Demo() {
    const [a, setA] = React.useState('credit');
    const [b, setB] = React.useState('sebulan');
    return (
        <div className="grid max-w-md gap-5">
            <SegmentedControl label="Jenis" columns={2} value={a} onChange={setA}
                options={[{ value: 'credit', label: 'Pemasukan' }, { value: 'debit', label: 'Pengeluaran' }]} />
            <SegmentedControl label="Periode" layout="inline" value={b} onChange={setB}
                options={[{ value: 'sebulan', label: 'Bulan ini' }, { value: 'sekuartal', label: 'Kuartal' }, { value: 'setahun', label: 'Tahun' }]} />
        </div>
    );
}
