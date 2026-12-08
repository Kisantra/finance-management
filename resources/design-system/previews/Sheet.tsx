import { Button, Sheet, SheetBody, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@ds';
export const card = { group: 'Overlay', height: 420 };
export default function Demo() {
    return (
        <Sheet open modal={false}>
            <SheetContent size="md">
                <SheetHeader>
                    <SheetTitle>Detail pinjaman</SheetTitle>
                    <SheetDescription>Pinjaman contoh kepada karyawan.</SheetDescription>
                </SheetHeader>
                <SheetBody><p className="text-sm text-ob-ink">Pokok Rp 10.000.000 dengan jadwal angsuran 10 bulan.</p></SheetBody>
                <SheetFooter>
                    <SheetClose asChild><Button variant="outline">Tutup</Button></SheetClose>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
