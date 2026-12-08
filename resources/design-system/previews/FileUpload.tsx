import * as React from 'react';
import { FileUpload } from '@ds';
export const card = { group: 'Formulir', height: 280 };
export default function Demo() {
    const [f, setF] = React.useState<File | null>(null);
    return (
        <div className="max-w-md">
            <FileUpload label="Lampiran bukti" value={f} onChange={setF} accept={['.pdf', '.jpg', '.png']} maxSizeMb={5} hint="PDF atau gambar, maksimal 5 MB." />
        </div>
    );
}
