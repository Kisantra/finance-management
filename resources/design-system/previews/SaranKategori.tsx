import { Badge, Button, Icons } from '@ds';
export const card = { group: 'Domain', height: 200 };
/* Rendisi statis: komponen asli memanggil riwayat transaksi dan AI di server aplikasi. */
export default function Demo() {
    const { Sparkles, X } = Icons;
    return (
        <div className="max-w-md space-y-2 rounded-2xl border border-ob-line bg-ob-inner px-3.5 py-3 text-xs text-ob-ink-2">
            <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-ob-act" />
                <Badge variant="outline" size="sm">Saran AI</Badge>
                <span>Selesai 100%</span>
                <Button variant="ghost" className="ml-auto" size="icon-sm" aria-label="Tutup saran"><X className="size-4" /></Button>
            </div>
            <p className="text-sm font-semibold text-ob-ink">Pendidikan › Kursus daring</p>
            <p>Subkategori baru · Beban Operasional</p>
            <p>Pelatihan untuk karyawan.</p>
            <Button size="sm">Buat &amp; gunakan</Button>
        </div>
    );
}
