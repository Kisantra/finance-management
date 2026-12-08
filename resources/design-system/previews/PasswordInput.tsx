import { AuthIcon, AuthLink, AuthStatus, PasswordInput, Icons } from '@ds';
export const card = { group: 'Domain', height: 280 };
export default function Demo() {
    const { Check } = Icons;
    return (
        <div className="grid max-w-sm gap-4">
            <AuthStatus>Tautan pengaturan ulang kata sandi telah dikirim.</AuthStatus>
            <PasswordInput label="Kata sandi" defaultValue="rahasia-contoh" />
            <div className="flex items-center gap-3"><AuthIcon><Check className="h-5 w-5" /></AuthIcon><AuthLink href="/forgot-password">Lupa kata sandi?</AuthLink></div>
        </div>
    );
}
