import { Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input } from '@ds';
export const card = { group: 'Overlay', height: 420 };
export default function Demo() {
    return (
        <Dialog open modal={false}>
            <DialogContent size="md">
                <DialogHeader>
                    <DialogTitle>Tambah klien</DialogTitle>
                    <DialogDescription>Isi data dasar klien baru.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 px-6 py-5">
                    <Input label="Nama klien" defaultValue="PT Contoh Sejahtera" />
                </div>
                <DialogFooter>
                    <DialogClose asChild><Button variant="outline">Batal</Button></DialogClose>
                    <Button>Simpan</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
