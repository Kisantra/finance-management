import { Badge, Button, Icons } from '@ds';
export const card = { group: 'Domain', height: 200 };
/* Rendisi statis: komponen asli memanggil riwayat transaksi dan AI di server aplikasi. */
export default function Demo() {
    const { History, X } = Icons;
    return (
        <div className="max-w-md">
            <p className="mb-2 text-[11px] uppercase tracking-wide text-ob-ink-3">Rendisi statis</p>
            <div className="flex items-start gap-3 rounded-2xl border border-ob-line bg-ob-inner px-3.5 py-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ob-chip text-ob-ink-2"><History className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-ob-ink">Operasional › Perlengkapan</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ob-ink-2">
                        <Badge variant="outline" size="sm">Dari riwayat</Badge>
                        <span>Sama dengan 4 transaksi sebelumnya, mis. "Beli alat tulis".</span>
                    </div>
                </div>
                <div className="flex shrink-0 items-center gap-1"><Button size="sm">Pakai</Button><Button variant="ghost" size="icon-sm" aria-label="Tutup saran"><X className="h-4 w-4" /></Button></div>
            </div>
        </div>
    );
}
