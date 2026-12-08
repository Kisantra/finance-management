import { ConfirmDialog } from '@ds';
export const card = { group: 'Overlay', height: 300 };
export default function Demo() {
    return (
        <ConfirmDialog open onOpenChange={() => {}} variant="danger" title="Hapus klien ini?"
            description="Data klien PT Contoh Sejahtera akan dihapus dan tidak dapat dikembalikan." confirmLabel="Hapus" onConfirm={() => {}} />
    );
}
