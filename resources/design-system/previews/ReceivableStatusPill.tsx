import { ReceivableStatusPill } from '@ds';
export const card = { group: 'Domain', height: 90 };
export default function Demo() {
    return <div className="flex flex-wrap gap-2">{['draft', 'pending_approval', 'active', 'paid_off', 'rejected'].map((s) => <ReceivableStatusPill key={s} status={s as any} />)}</div>;
}
