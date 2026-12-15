import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { Toaster } from 'sonner';
import { AppLink } from '@/components/app-link';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import { GroupShell } from '@/pages/group/components/shell';
import type { SharedProps } from '@/types';

export function PlatformShell({ tab, children }: { tab: 'features' | 'admins' | 'ownership'; children: ReactNode }) {
    const { auth, companies } = usePage<SharedProps>().props;
    const sections = [
        { key: 'features', label: t('Fitur perusahaan'), href: '/platform/features' },
        { key: 'admins', label: t('Akses platform'), href: '/platform/admins' },
    ];
    if (auth.user?.is_system_owner) {
        sections.push({ key: 'ownership', label: t('Kepemilikan Sistem'), href: '/platform/ownership' });
    }

    return (
        <GroupShell platform>
            <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <nav aria-label={t('Platform Admin')} className="inline-flex max-w-full flex-wrap gap-1 rounded-full border border-ob-line bg-ob-rail p-1">
                        {sections.map(({ key, label, href }) => (
                            <Button key={key} variant="ghost" size="sm" asChild className={cn(key === tab && 'bg-ob-invert text-ob-invert-ink hover:bg-ob-invert hover:text-ob-invert-ink')}>
                                <AppLink href={href} aria-current={key === tab ? 'page' : undefined}>{label}</AppLink>
                            </Button>
                        ))}
                    </nav>
                    {companies.length > 0 && (
                        <Button variant="ghost" size="sm" asChild>
                            <AppLink href="/choose-company">{t('Kembali ke perusahaan saya')}</AppLink>
                        </Button>
                    )}
                </div>
                {children}
            </div>
            <Toaster richColors closeButton position="top-right" containerAriaLabel={t('Notifikasi')} toastOptions={{ closeButtonAriaLabel: t('Tutup notifikasi') }} />
        </GroupShell>
    );
}
