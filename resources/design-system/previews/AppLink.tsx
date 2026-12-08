import { AppLink } from '@ds';
export const card = { group: 'Domain', height: 90 };
export default function Demo() {
    return <div className="flex gap-4 text-sm text-ob-act"><AppLink href="/invoices" className="underline">Buka daftar invoice</AppLink><AppLink href="/login" className="underline">Masuk</AppLink></div>;
}
