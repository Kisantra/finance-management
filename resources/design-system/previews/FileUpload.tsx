import * as React from 'react';
import { t, FilePicker, FileUpload } from '@ds';
export const card = { group: 'Formulir', height: 280 };
export default function Demo() {
    const [font, setFont] = React.useState<File | null>(null);
    const [f, setF] = React.useState<File | null>(null);
    return (
        <div className="max-w-md">
            <FileUpload label="Lampiran bukti" value={f} onChange={setF} accept={['.pdf', '.jpg', '.png']} maxSizeMb={5} hint="PDF atau gambar, maksimal 5 MB." />
            <div className="mt-4">
                <FilePicker label={t('File .ttf *')} accept=".ttf" onSelectFile={setFont} />
                {font && <p className="text-xs text-ob-ink-2">{font.name}</p>}
            </div>
        </div>
    );
}
