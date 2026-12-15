import { Fragment } from 'react';
import { Badge, Button, Icons } from '@ds';
export const card = { group: 'Domain', height: 330 };
/* Rendisi statis: komponen asli memanggil endpoint AI aplikasi (tidak ada di Design System). */
export default function Demo() {
    const { ScanText, Sparkles, X } = Icons;
    const rows: [string, string][] = [['Tanggal', '14 Januari 2026'], ['Jumlah', 'Rp 125.000'], ['Penjual', 'Toko Contoh'], ['Keterangan', 'Alat tulis kantor'], ['Kategori', 'Operasional › Perlengkapan']];
    return (
        <div className="max-w-md">
            <p className="mb-2 text-[11px] uppercase tracking-wide text-ob-ink-3">Rendisi statis</p>
            <div className="flex flex-col gap-2.5 rounded-2xl border border-ob-line bg-ob-inner px-3.5 py-3">
                <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ob-chip text-ob-ink-2"><ScanText className="h-4 w-4" /></span>
                    <span className="text-[13px] font-semibold text-ob-ink">Terbaca dari struk</span>
                    <Badge variant="outline" size="sm" className="gap-1"><Sparkles className="h-3 w-3" />Saran AI</Badge>
                    <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label="Tutup"><X className="h-4 w-4" /></Button>
                </div>
                <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs">
                    {rows.map(([k, v]) => (
                        <Fragment key={k}>
                            <dt className="text-ob-ink-3">{k}</dt>
                            <dd className="m-0 text-ob-ink">{v}</dd>
                        </Fragment>
                    ))}
                </dl>
                <div className="flex gap-2"><Button size="sm">Terapkan ke formulir</Button><Button size="sm" variant="ghost">Abaikan</Button></div>
            </div>
        </div>
    );
}
