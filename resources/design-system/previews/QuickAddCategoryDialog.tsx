import { QuickAddCategoryDialog } from '@ds';
export const card = { group: 'Domain', height: 520 };
export default function Demo() {
    return (
        <QuickAddCategoryDialog open onOpenChange={() => {}} type="expense"
            parentOptions={[{ value: 1, label: 'Operasional' }, { value: 2, label: 'Gaji & Tunjangan' }]} onAdded={() => {}} />
    );
}
