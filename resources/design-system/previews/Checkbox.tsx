import { Checkbox, Label } from '@ds';
export const card = { group: 'Formulir', height: 130 };
export default function Demo() {
    return (
        <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2"><Checkbox id="c1" /><Label htmlFor="c1">Belum dicentang</Label></div>
            <div className="flex items-center gap-2"><Checkbox id="c2" defaultChecked /><Label htmlFor="c2">Tercentang</Label></div>
            <div className="flex items-center gap-2"><Checkbox id="c3" checked="indeterminate" /><Label htmlFor="c3">Sebagian</Label></div>
            <div className="flex items-center gap-2"><Checkbox id="c4" disabled /><Label htmlFor="c4">Nonaktif</Label></div>
        </div>
    );
}
