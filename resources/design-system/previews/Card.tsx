import { Button, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@ds';
export const card = { group: 'Tata letak', height: 260 };
export default function Demo() {
    return (
        <Card className="max-w-md">
            <CardHeader>
                <CardTitle>Ringkasan bulan ini</CardTitle>
                <CardDescription>Data diperbarui dari pembayaran terakhir.</CardDescription>
            </CardHeader>
            <CardContent><p className="text-sm text-ob-ink">12 invoice terbit, 9 sudah lunas.</p></CardContent>
            <CardFooter><Button size="sm">Lihat rincian</Button></CardFooter>
        </Card>
    );
}
