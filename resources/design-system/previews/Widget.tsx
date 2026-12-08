import { ScrollList, StatusPill, Widget, WidgetEmpty, WidgetError, WidgetLink, Button } from '@ds';
export const card = { group: 'Domain', height: 520 };
export default function Demo() {
    return (
        <div className="grid max-w-md gap-4">
            <Widget title="Invoice jatuh tempo" count="3 dari 5" action={<WidgetLink href="/invoices">Lihat semua</WidgetLink>}>
                <ScrollList label="Invoice jatuh tempo" height={132}>
                    {[['PT Contoh Sejahtera', 'late', 'Lewat 5 hari'], ['CV Nusantara Contoh', 'wait', '2 hari lagi'], ['PT Maju Bersama Contoh', 'act', 'Terkirim']].map(([n, tone, s]) => (
                        <li key={n} className="flex h-11 items-center justify-between border-b border-ob-line-soft text-sm text-ob-ink"><span>{n}</span><StatusPill tone={tone as any}>{s}</StatusPill></li>
                    ))}
                </ScrollList>
            </Widget>
            <Widget title="Reimbursement"><WidgetEmpty title="Belum ada pengajuan" description="Pengajuan yang menunggu persetujuan muncul di sini." action={<Button size="sm" variant="outline">Ajukan</Button>} /></Widget>
            <Widget title="Arus kas"><WidgetError title="Gagal memuat arus kas" description="Coba lagi sebentar lagi." onRetry={() => {}} /></Widget>
        </div>
    );
}
