import { Separator } from '@ds';
export const card = { group: 'Tata letak', height: 150 };
export default function Demo() {
    return (
        <div className="max-w-sm text-sm text-ob-ink">
            <p>Invoice</p>
            <Separator className="my-3" />
            <p>Pembayaran</p>
            <div className="mt-3 flex h-5 items-center gap-3">
                <span>Draft</span><Separator orientation="vertical" /><span>Terbit</span><Separator orientation="vertical" /><span>Lunas</span>
            </div>
        </div>
    );
}
