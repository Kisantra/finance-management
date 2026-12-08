import { PersonAvatar, ReimbursementStatusPill } from '@ds';
export const card = { group: 'Domain', height: 110 };
export default function Demo() {
    return (
        <div className="grid gap-3">
            <div className="flex flex-wrap gap-2">{['draft', 'pending', 'approved', 'rejected', 'paid'].map((s) => <ReimbursementStatusPill key={s} status={s} />)}</div>
            <div className="flex items-center gap-2 text-sm text-ob-ink"><PersonAvatar name="Dewi Pratama" /> Dewi Pratama</div>
        </div>
    );
}
