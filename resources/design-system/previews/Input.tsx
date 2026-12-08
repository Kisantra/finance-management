import { Input, Icons } from '@ds';
export const card = { group: 'Formulir', height: 330 };
export default function Demo() {
    const { Search } = Icons;
    return (
        <div className="grid max-w-md gap-4">
            <Input label="Nama klien" defaultValue="PT Contoh Sejahtera" />
            <Input label="Cari invoice" placeholder="Nomor atau klien" icon={<Search className="h-4 w-4" />} />
            <Input label="Email" type="email" hint="Dipakai untuk mengirim invoice." defaultValue="keuangan@contoh.test" />
            <Input label="NPWP" defaultValue="12.345" error="Format NPWP harus 15 digit." />
        </div>
    );
}
