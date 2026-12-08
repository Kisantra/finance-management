import * as React from 'react';
import { CurrencyInput } from '@ds';
export const card = { group: 'Formulir', height: 270 };
export default function Demo() {
    const [a, setA] = React.useState<number | ''>(1500000);
    const [b, setB] = React.useState<number | ''>(1250.5);
    return (
        <div className="grid max-w-sm gap-4">
            <CurrencyInput label="Nominal" value={a} onChange={setA} hint="Disimpan sebagai bilangan bulat." />
            <CurrencyInput label="Nominal USD" prefix="USD" decimals={2} value={b} onChange={setB} />
            <CurrencyInput label="Jumlah" value={0} onChange={() => {}} error="Jumlah harus lebih dari 0." />
        </div>
    );
}
