import * as React from 'react';
import { Slider } from '@ds';
export const card = { group: 'Formulir', height: 150 };
export default function Demo() {
    const [v, setV] = React.useState(80);
    return (
        <div className="max-w-sm">
            <Slider label="Opasitas stempel" value={v} onChange={setV} min={0} max={100} step={1} suffix="%" />
        </div>
    );
}
