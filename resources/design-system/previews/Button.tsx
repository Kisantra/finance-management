import { Button, Icons } from '@ds';
export const card = { group: 'Aksi', height: 190 };
export default function Demo() {
    const { Plus, Trash2 } = Icons;
    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
                <Button icon={<Plus className="h-4 w-4" />}>Tambah Klien</Button>
                <Button variant="outline">Batal</Button>
                <Button variant="ghost">Lewati</Button>
                <Button variant="link">Lihat semua</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
                <Button variant="red" icon={<Trash2 className="h-4 w-4" />}>Hapus</Button>
                <Button variant="green">Setujui</Button>
                <Button variant="yellow">Tinjau</Button>
                <Button loading>Menyimpan</Button>
                <Button disabled>Nonaktif</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
                <Button size="sm">sm 32</Button>
                <Button size="md">md 40</Button>
                <Button size="lg">lg 44</Button>
                <Button size="icon" variant="outline" aria-label="Tambah"><Plus className="h-4 w-4" /></Button>
            </div>
        </div>
    );
}
