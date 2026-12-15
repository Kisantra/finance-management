import { toast } from 'sonner';
import { t } from '@/i18n';
import { router as stub } from '../stubs/inertia';

export { Head, Link, useForm, usePage } from '../stubs/inertia';

export const router = {
    ...stub,
    post(url: string, _data: unknown, options?: { onError?: () => void }) {
        if (url === '/language') {
            toast(t('Perubahan bahasa hanya tersedia di aplikasi.'));
            options?.onError?.();
        }
    },
};
