import { LoanStatusPill } from '@ds';
export const card = { group: 'Domain', height: 90 };
export default function Demo() {
    return <div className="flex gap-2"><LoanStatusPill status="active" /><LoanStatusPill status="paid_off" /></div>;
}
