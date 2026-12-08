import { Label, Switch } from '@ds';
export const card = { group: 'Formulir', height: 110 };
export default function Demo() {
    return (
        <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2"><Switch id="s1" /><Label htmlFor="s1">Mati</Label></div>
            <div className="flex items-center gap-2"><Switch id="s2" defaultChecked /><Label htmlFor="s2">Aktif</Label></div>
            <div className="flex items-center gap-2"><Switch id="s3" disabled /><Label htmlFor="s3">Nonaktif</Label></div>
        </div>
    );
}
