import { BankLogo } from '@ds';
export const card = { group: 'Keuangan', height: 170 };
export default function Demo() {
    const names = ['BCA', 'Mandiri', 'BNI', 'BRI', 'Bank Jago', 'CIMB Niaga', 'Permata', 'Maybank'];
    return (
        <div className="grid gap-4">
            <div className="flex flex-wrap gap-3">
                {names.map((n) => <BankLogo key={n} bankName={n} className="h-11 w-11 rounded-xl" />)}
            </div>
            <div className="flex items-center gap-3 text-sm text-ob-ink">
                <BankLogo bankName="Bank tidak dikenal" className="h-9 w-9 rounded-xl" fallback={<span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ob-chip text-xs font-bold text-ob-ink-2">?</span>} />
                <span>Nama tidak dikenali: memakai <code>fallback</code>.</span>
            </div>
        </div>
    );
}
