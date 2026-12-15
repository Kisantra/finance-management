import { Head, Link, useForm } from '@inertiajs/react';
import { ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { AuthIcon } from '@/components/auth/auth-form';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { t } from '@/i18n';
import AuthLayout from '@/layouts/auth-layout';
import { ownerClaimStage } from '@/lib/stage-owner-claim';

interface Props {
    available: boolean;
    account: { name: string; email: string; active: boolean } | null;
}

export default function ClaimSystemOwnership({ available, account }: Props) {
    const [stage, setStage] = useState<'pending' | 'invalid' | 'failed' | null>(ownerClaimStage ? 'pending' : null);
    const [requestFailed, setRequestFailed] = useState(false);
    const claim = useForm<{ confirm: boolean; owner?: string }>({ confirm: true });
    const switchAccount = useForm({});

    useEffect(() => {
        void ownerClaimStage?.then((result) => {
            if (result !== 'staged') setStage(result);
        });
    }, []);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setRequestFailed(false);
        claim.post('/platform/claim', {
            onNetworkError: () => {
                setRequestFailed(true);
                return false;
            },
        });
    }

    function useAnotherAccount() {
        setRequestFailed(false);
        switchAccount.post('/platform/claim/switch-account', {
            onNetworkError: () => {
                setRequestFailed(true);
                return false;
            },
        });
    }

    const unavailable = stage === 'invalid' || !available;
    const error = claim.errors.owner ?? claim.errors.confirm;

    return (
        <>
            <Head title={t('Aktifkan kepemilikan sistem')} />
            <AuthIcon><ShieldCheck className="size-5" /></AuthIcon>
            <PageHeader title={t('Aktifkan kepemilikan sistem')} />
            <div className="mt-4 flex flex-col gap-5">
                {stage === 'pending' ? (
                    <div className="flex flex-col gap-4" role="status">
                        <span className="sr-only">{t('Memeriksa tautan aktivasi…')}</span>
                        <Skeleton className="h-5 w-full" />
                        <Skeleton className="h-11 w-3/5" />
                    </div>
                ) : stage === 'failed' ? (
                    <p role="alert" className="text-sm leading-relaxed text-ob-late">
                        {t('Tautan belum dapat diperiksa. Buka kembali tautan untuk mencoba lagi.')}
                    </p>
                ) : unavailable ? (
                    <>
                        <p className="text-sm leading-relaxed text-ob-ink-2">
                            {t('Tautan ini tidak tersedia, sudah kedaluwarsa, atau sudah digunakan. Hubungi operator server untuk bantuan.')}
                        </p>
                        {error && <p role="alert" className="text-sm text-ob-late">{error}</p>}
                        <Button asChild variant="outline" className="self-start">
                            <Link href="/">{t('Kembali ke aplikasi')}</Link>
                        </Button>
                    </>
                ) : !account ? (
                    <>
                        <p className="text-sm leading-relaxed text-ob-ink-2">
                            {t('Masuk dengan akun aktif yang akan menjadi Pemilik Sistem. Setelah masuk, periksa akun sebelum mengaktifkan kepemilikan.')}
                        </p>
                        <Button asChild size="lg" className="self-start">
                            <Link href="/platform/claim/continue">{t('Masuk')}</Link>
                        </Button>
                    </>
                ) : (
                    <form onSubmit={submit} className="flex flex-col gap-4">
                        <Card className="flex flex-col gap-1 p-4">
                            <p className="text-xs font-medium text-ob-ink-3">{t('Akun yang digunakan')}</p>
                            <p className="wrap-break-word text-sm font-semibold text-ob-ink">{account.name}</p>
                            <p className="wrap-break-word text-sm text-ob-ink-2">{account.email}</p>
                        </Card>
                        <p className="text-sm leading-relaxed text-ob-ink-2">
                            {account.active
                                ? t('Akun ini akan memperoleh akses pengelolaan sistem dan semua perusahaan.')
                                : t('Akun ini tidak aktif. Masuk dengan akun aktif untuk melanjutkan.')}
                        </p>
                        {error && <p role="alert" className="text-sm text-ob-late">{error}</p>}
                        {requestFailed && (
                            <p role="alert" className="text-sm text-ob-late">
                                {t('Koneksi terganggu. Muat ulang untuk memeriksa hasil perubahan sebelum mencoba lagi.')}
                            </p>
                        )}
                        {account.active && (
                            <Button type="submit" size="lg" disabled={switchAccount.processing} loading={claim.processing}>
                                {t('Aktifkan kepemilikan')}
                            </Button>
                        )}
                        <Button type="button" variant="outline" size="lg" disabled={claim.processing} loading={switchAccount.processing} onClick={useAnotherAccount}>
                            {t('Masuk dengan akun lain')}
                        </Button>
                    </form>
                )}
            </div>
        </>
    );
}

ClaimSystemOwnership.layout = (page: ReactNode) => <AuthLayout>{page}</AuthLayout>;
