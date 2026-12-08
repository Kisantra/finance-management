import { DebitNoteChip, InvoiceStatusPill, OverdueChip, SumRow, InvoiceAvatar, rp } from '@ds';
export const card = { group: 'Domain', height: 260 };
export default function Demo() {
    return (
        <div className="grid max-w-md gap-4">
            <div className="flex flex-wrap items-center gap-2">
                {['draft', 'sent', 'partially_paid', 'paid'].map((s) => <InvoiceStatusPill key={s} status={s} />)}
                <DebitNoteChip /><OverdueChip label="Lewat 5 hari" />
            </div>
            <div className="flex items-center gap-3"><InvoiceAvatar name="PT Contoh Sejahtera" /><span className="text-sm text-ob-ink">PT Contoh Sejahtera</span></div>
            <div className="rounded-2xl bg-ob-inner p-4">
                <SumRow label="Subtotal" value={rp(10000000)} />
                <SumRow label="PPN 11%" value={rp(1100000)} />
                <SumRow label="Total" value={rp(11100000)} strong />
            </div>
        </div>
    );
}
