import * as React from 'react';
import { AttachmentPreviewButton, FilePreviewDialog } from '@ds';
export const card = { group: 'Overlay', height: 480 };
const svg = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><rect width="640" height="420" fill="#f1f1f4"/><text x="40" y="80" font-family="sans-serif" font-size="28" fill="#141416">Struk contoh</text><text x="40" y="130" font-family="sans-serif" font-size="20" fill="#52525c">Toko Contoh - Rp 125.000</text></svg>');
export default function Demo() {
    return (
        <div className="grid gap-4">
            <AttachmentPreviewButton url={svg} name="struk-contoh.png" label="Lihat struk" />
            <FilePreviewDialog open onOpenChange={() => {}} fileUrl={svg} fileName="struk-contoh.png" />
        </div>
    );
}
