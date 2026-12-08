import * as React from 'react';
import { Autocomplete } from '@ds';
export const card = { group: 'Formulir', height: 300 };
export default function Demo() {
    const [v, setV] = React.useState('B');
    return (
        <div className="max-w-sm">
            <Autocomplete label="Nama bank" value={v} onChange={setV} placeholder="Ketik atau pilih, mis. BCA"
                hint="Boleh mengetik nilai di luar daftar."
                options={[{ value: 'BCA', description: 'Bank Central Asia' }, { value: 'BNI' }, { value: 'BRI' }, { value: 'Bank Jago', keywords: ['jago'] }]} />
        </div>
    );
}
