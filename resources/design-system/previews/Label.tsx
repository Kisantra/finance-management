import { Checkbox, Label, Switch } from '@ds';
export const card = { group: 'Formulir', height: 130 };
export default function Demo() {
    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2"><Checkbox id="l1" defaultChecked /><Label htmlFor="l1">Ingat saya selama 30 hari</Label></div>
            <div className="flex items-center gap-2"><Switch id="l2" /><Label htmlFor="l2">Kirim pengingat jatuh tempo</Label></div>
        </div>
    );
}
