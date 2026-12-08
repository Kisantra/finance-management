import { Textarea } from '@ds';
export const card = { group: 'Formulir', height: 280 };
export default function Demo() {
    return (
        <div className="grid max-w-md gap-4">
            <Textarea label="Catatan" rows={3} hint="Opsional." defaultValue="Pembayaran termin pertama proyek contoh." />
            <Textarea label="Alasan penolakan" rows={2} error="Wajib diisi saat menolak." />
        </div>
    );
}
