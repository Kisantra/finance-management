import { Button, EmptyState, Icons } from '@ds';
export const card = { group: 'Umpan balik', height: 250 };
export default function Demo() {
    const { Banknote } = Icons;
    return (
        <div className="max-w-md">
            <EmptyState icon={<Banknote className="h-7 w-7" />} title="Belum ada pembayaran"
                description="Pembayaran invoice yang dialokasikan ke rekening ini akan muncul di sini."
                action={<Button size="sm">Catat pembayaran</Button>} />
        </div>
    );
}
