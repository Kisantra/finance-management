import * as React from 'react';
import { ColorInput } from '@ds';
export const card = { group: 'Formulir', height: 180 };
export default function Demo() {
    const [c, setC] = React.useState('#2563eb');
    return (
        <div className="grid max-w-xs gap-4">
            <ColorInput label="Warna garis" value={c} onChange={setC} />
            <ColorInput label="Warna tidak valid" value="#ff0000" onChange={() => {}} error="Warna tidak boleh merah." />
        </div>
    );
}
