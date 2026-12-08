import { FormSection, Input } from '@ds';
export const card = { group: 'Formulir', height: 270 };
export default function Demo() {
    return (
        <div className="max-w-md">
            <FormSection title="Informasi dasar" description="Data utama klien untuk invoice.">
                <div className="grid gap-4">
                    <Input label="Nama klien *" defaultValue="PT Contoh Sejahtera" />
                    <Input label="Alias" defaultValue="CTH" hint="Dipakai pada nomor invoice." />
                </div>
            </FormSection>
        </div>
    );
}
