import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { t, tk } from '@/i18n';
import { PlatformShell } from '@/pages/platform/components/platform-shell';
import type { Flash, SharedProps } from '@/types';

interface Account {
    id: number;
    name: string;
    email: string;
}

interface PlatformAdmin extends Account {
    canRevoke: boolean;
}

interface Props {
    admins: PlatformAdmin[];
    candidates: Account[];
}

const NETWORK_RETRY_MESSAGE = tk('Koneksi terganggu. Muat ulang untuk memeriksa hasil perubahan sebelum mencoba lagi.');

export default function PlatformAdmins({ admins, candidates }: Props) {
    const { auth } = usePage<SharedProps>().props;
    const [revokeTarget, setRevokeTarget] = useState<PlatformAdmin | null>(null);
    const [revoking, setRevoking] = useState(false);
    const [revokeError, setRevokeError] = useState<string | null>(null);
    const isSelf = revokeTarget !== null && revokeTarget.id === auth.user?.id;

    function revoke() {
        if (!revokeTarget) return;

        setRevoking(true);
        setRevokeError(null);
        router.delete(`/platform/admins/${revokeTarget.id}`, {
            preserveScroll: true,
            onSuccess: ({ props }) => {
                const flash = props.flash as Flash | undefined;

                if (flash?.error) {
                    setRevokeError(flash.error);
                    return;
                }

                if (flash?.success) toast.success(flash.success);
                setRevokeTarget(null);
            },
            onError: (errors) => setRevokeError(Object.values(errors)[0] ?? t('Akses belum dicabut.')),
            onNetworkError: () => {
                setRevokeError(t(NETWORK_RETRY_MESSAGE));
                return false;
            },
            onFinish: () => setRevoking(false),
        });
    }

    return (
        <PlatformShell tab="admins">
            <Head title={t('Akses platform')} />
            <PageHeader
                title={t('Akses platform')}
                description={t('Platform Admin dapat mengelola fitur semua perusahaan dan memberikan atau mencabut akses Platform Admin. Akses ke data perusahaan mengikuti keanggotaan dan izin pengguna.')}
                action={candidates.length > 0 ? <GrantAccessDialog candidates={candidates} /> : undefined}
            />

            <Card>
                <CardHeader>
                    <h2 className="text-lg font-semibold text-ob-ink">{t('Pemegang akses Platform Admin')}</h2>
                    {candidates.length === 0 && <CardDescription>{t('Tidak ada akun aktif lain untuk diberi akses.')}</CardDescription>}
                </CardHeader>
                <CardContent>
                    {admins.length > 0 ? (
                        <ul className="divide-y divide-ob-line-soft">
                            {admins.map((admin) => (
                                <li key={admin.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="break-words text-sm font-semibold text-ob-ink">{admin.name}</span>
                                            {admin.id === auth.user?.id && <Badge variant="outline">{t('Anda')}</Badge>}
                                        </div>
                                        <p className="mt-1 break-all text-[13px] text-ob-ink-2">{admin.email}</p>
                                    </div>
                                    {admin.canRevoke ? (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="shrink-0"
                                            onClick={() => {
                                                setRevokeTarget(admin);
                                                setRevokeError(null);
                                            }}
                                            aria-label={t('Cabut akses {{name}}', { name: admin.name })}
                                        >
                                            {t('Cabut akses')}
                                        </Button>
                                    ) : (
                                        <span className="text-xs text-ob-ink-2">{t('Admin aktif terakhir')}</span>
                                    )}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState title={t('Belum ada pemegang akses')} />
                    )}
                </CardContent>
            </Card>

            <ConfirmDialog
                open={revokeTarget !== null}
                onOpenChange={(open) => !open && !revoking && setRevokeTarget(null)}
                variant="warning"
                title={t('Cabut akses {{name}}?', { name: revokeTarget?.name ?? '' })}
                description={revokeError ?? (isSelf
                    ? t('Anda akan keluar dari panel Platform Admin setelah akses Anda dicabut.')
                    : t('Akun ini akan kehilangan akses ke fitur semua perusahaan dan pengaturan akses Platform Admin.'))}
                confirmLabel={t('Cabut akses')}
                loading={revoking}
                onConfirm={revoke}
            />
        </PlatformShell>
    );
}

function GrantAccessDialog({ candidates }: { candidates: Account[] }) {
    const [open, setOpen] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const form = useForm<{ user_id: number | null }>({ user_id: null });
    const selectedAccount = candidates.find(({ id }) => id === form.data.user_id);

    function close(next: boolean) {
        if (form.processing) return;

        setOpen(next);
        if (!next) {
            form.resetAndClearErrors();
            setSubmitError(null);
        }
    }

    function grant(event: FormEvent) {
        event.preventDefault();
        if (!selectedAccount || form.processing) return;

        setSubmitError(null);
        form.clearErrors('user_id');
        form.post('/platform/admins', {
            preserveScroll: true,
            onSuccess: ({ props }) => {
                const flash = props.flash as Flash | undefined;

                if (flash?.error) {
                    setSubmitError(flash.error);
                    return;
                }

                if (flash?.success) toast.success(flash.success);
                setOpen(false);
                form.resetAndClearErrors();
            },
            onNetworkError: () => {
                setSubmitError(t(NETWORK_RETRY_MESSAGE));
                return false;
            },
        });
    }

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogTrigger asChild><Button>{t('Berikan akses')}</Button></DialogTrigger>
            <DialogContent size="md" hideClose={form.processing}>
                <DialogHeader>
                    <DialogTitle>{t('Berikan akses Platform Admin')}</DialogTitle>
                    <DialogDescription>{t('Akun yang dipilih dapat mengelola fitur semua perusahaan serta memberikan dan mencabut akses Platform Admin.')}</DialogDescription>
                </DialogHeader>
                <form onSubmit={grant}>
                    <div className="flex flex-col gap-3 px-6 py-5">
                        <Combobox
                            label={t('Akun pengguna')}
                            options={candidates.map(({ id, name, email }) => ({ value: id, label: name, description: email }))}
                            value={form.data.user_id}
                            onChange={(value) => {
                                form.setData('user_id', value === null ? null : Number(value));
                                form.clearErrors('user_id');
                                setSubmitError(null);
                            }}
                            disabled={form.processing}
                            placeholder={t('Pilih akun aktif')}
                            searchPlaceholder={t('Cari nama atau email...')}
                            emptyText={t('Tidak ada akun yang cocok')}
                            hint={selectedAccount?.email}
                            error={form.errors.user_id ?? submitError ?? undefined}
                        />
                    </div>
                    <DialogFooter className="pt-4">
                        <Button type="button" variant="outline" onClick={() => close(false)} disabled={form.processing}>{t('Batal')}</Button>
                        <Button type="submit" disabled={!selectedAccount} loading={form.processing}>{t('Berikan akses')}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
