import { JournalBox, cashJournal, transferJournal } from '@ds';
export const card = { group: 'Keuangan', height: 420 };
export default function Demo() {
    return (
        <div className="grid max-w-md gap-4">
            <JournalBox mode="preview" lines={cashJournal('credit', 'Bank BCA Operasional', 1500000, 'Pendapatan Jasa')} />
            <JournalBox mode="saved" lines={transferJournal('Bank BCA Operasional', 'Kas Kecil', 2000000, 6500)} />
            <JournalBox mode="preview" lines={null} placeholder="Pilih kategori untuk melihat jurnalnya." />
        </div>
    );
}
