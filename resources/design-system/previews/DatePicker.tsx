import * as React from 'react';
import { DatePicker } from '@ds';
export const card = { group: 'Formulir', height: 470 };
export default function Demo() {
    const [d, setD] = React.useState<Date | null>(new Date(2026, 0, 14));
    const [r, setR] = React.useState<{ from: Date | null; to: Date | null }>({ from: new Date(2026, 0, 5), to: new Date(2026, 0, 20) });
    return (
        <div className="grid max-w-sm gap-4">
            <DatePicker label="Tanggal transaksi" value={d} onChange={setD} clearable={false} />
            <DatePicker mode="range" label="Rentang tanggal" value={r} onChange={setR} placeholder="Pilih rentang" clearable />
        </div>
    );
}
