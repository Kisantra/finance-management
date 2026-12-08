import * as React from 'react';
import { Combobox } from '@ds';
export const card = { group: 'Formulir', height: 420 };
const options = [
    { value: 1, label: 'PT Contoh Sejahtera', description: 'Klien tetap' },
    { value: 2, label: 'CV Nusantara Contoh' },
    { value: 3, label: 'Budi Santoso (perorangan)' },
    { value: 4, label: 'PT Maju Bersama Contoh' },
];
export default function Demo() {
    const [v, setV] = React.useState<string | number | null>(1);
    const [w, setW] = React.useState<string | number | null>(null);
    return (
        <div className="grid max-w-sm gap-4">
            <Combobox label="Klien" options={options} value={v} onChange={setV} create={{ label: 'Klien baru', onCreate: () => {} }} />
            <Combobox label="Klien (kosong)" options={options} value={w} onChange={setW} placeholder="Pilih klien" hint="Ketik untuk mencari." />
        </div>
    );
}
