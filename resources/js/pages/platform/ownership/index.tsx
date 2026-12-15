import { Head, useForm } from '@inertiajs/react';
import { History, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PasswordInput } from '@/components/auth/auth-form';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { formatTanggal, t, tk } from '@/i18n';
import { PlatformShell } from '@/pages/platform/components/platform-shell';

interface Identity {
    name: string;
    email: string;
}

interface Candidate extends Identity {
    id: number;
}

interface OwnershipEvent {
    event: 'claimed' | 'transferred' | 'recovered';
    from: string | null;
    to: string;
    at: string;
}

interface Props {
    owner: Identity;
    history: OwnershipEvent[];
}

const EVENTS = {
    claimed: tk('Kepemilikan diaktifkan'),
    transferred: tk('Kepemilikan dialihkan'),
    recovered: tk('Kepemilikan dipulihkan'),
};

export default function SystemOwnership({ owner, history }: Props) {
    return (
        <PlatformShell tab="ownership">
            <Head title={t('Kepemilikan Sistem')} />
            <PageHeader
                title={t('Kepemilikan Sistem')}
                description={t('Lihat akun pemilik dan riwayat perubahan kepemilikan.')}
            />
            <div className="grid gap-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <Card>
                    <CardHeader>
                        <h2 className="text-base font-semibold">{t('Pemilik saat ini')}</h2>
                        <CardDescription>{t('Akun ini dapat mengelola sistem dan membuka semua perusahaan aktif.')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-3 rounded-2xl bg-ob-inner p-4">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ob-chip text-ob-act">
                                <ShieldCheck aria-hidden="true" className="size-5" />
                            </span>
                            <IdentityLabel identity={owner} />
                        </div>
                    </CardContent>
                </Card>
                <Card className="flex flex-col">
                    <CardHeader className="flex-1">
                        <h2 className="text-base font-semibold">{t('Alihkan kepemilikan')}</h2>
                        <CardDescription>{t('Pilih akun aktif yang akan mengambil alih akses Pemilik Sistem.')}</CardDescription>
                    </CardHeader>
                    <CardContent><TransferDialog /></CardContent>
                </Card>
            </div>
            <Card>
                <CardHeader>
                    <h2 className="text-base font-semibold">{t('Riwayat kepemilikan')}</h2>
                </CardHeader>
                <CardContent>
                    {history.length === 0 ? (
                        <EmptyState
                            icon={<History aria-hidden="true" />}
                            title={t('Belum ada perubahan kepemilikan')}
                            description={t('Aktivasi, pengalihan, dan pemulihan akan tercatat di sini.')}
                        />
                    ) : (
                        <ol className="divide-y divide-ob-line-soft">
                            {history.map(({ event, from, to, at }, index) => (
                                <li key={`${event}-${at}-${index}`} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold">{t(EVENTS[event])}</p>
                                        <p className="wrap-break-word text-sm text-ob-ink-2">
                                            {from ? t('{{from}} ke {{to}}', { from, to }) : to}
                                        </p>
                                    </div>
                                    <time dateTime={at} className="shrink-0 text-xs text-ob-ink-3">
                                        {formatTanggal(at, 'waktu')}
                                    </time>
                                </li>
                            ))}
                        </ol>
                    )}
                </CardContent>
            </Card>
        </PlatformShell>
    );
}

function IdentityLabel({ identity }: { identity: Identity }) {
    return (
        <div className="min-w-0">
            <p className="wrap-break-word text-sm font-semibold">{identity.name}</p>
            <p className="wrap-break-word text-xs text-ob-ink-2">{identity.email}</p>
        </div>
    );
}

function TransferDialog() {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [results, setResults] = useState<Candidate[] | null>(null);
    const [searching, setSearching] = useState(false);
    const [searchFailed, setSearchFailed] = useState(false);
    const [requestFailed, setRequestFailed] = useState(false);
    const [recipient, setRecipient] = useState<Candidate | null>(null);
    const searchRequest = useRef<AbortController | null>(null);
    const passwordInput = useRef<HTMLInputElement>(null);
    const form = useForm<{ user_id: number; password: string; owner?: string }>({ user_id: 0, password: '' });

    useEffect(() => () => searchRequest.current?.abort(), []);

    useEffect(() => {
        if (recipient) passwordInput.current?.focus();
    }, [recipient]);

    function onOpenChange(next: boolean) {
        if (form.processing) return;
        if (!next) {
            searchRequest.current?.abort();
            setSearch('');
            setResults(null);
            setSearching(false);
            setSearchFailed(false);
            setRequestFailed(false);
            setRecipient(null);
            form.resetAndClearErrors();
        }
        setOpen(next);
    }

    async function searchAccounts(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const query = search.trim();
        if (query.length < 2 || searching) return;

        const controller = new AbortController();
        searchRequest.current = controller;
        setSearching(true);
        setSearchFailed(false);
        setResults(null);

        try {
            const params = new URLSearchParams({ search: query });
            const response = await fetch(`/platform/ownership/candidates?${params}`, {
                headers: { Accept: 'application/json' },
                signal: controller.signal,
            });
            if (!response.ok) {
                setSearchFailed(true);
                return;
            }
            setResults(await response.json() as Candidate[]);
        } catch {
            if (!controller.signal.aborted) setSearchFailed(true);
        } finally {
            if (!controller.signal.aborted) setSearching(false);
        }
    }

    function selectRecipient(account: Candidate) {
        setRecipient(account);
        form.setData({ user_id: account.id, password: '' });
        form.clearErrors();
        setRequestFailed(false);
    }

    function submitTransfer(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setRequestFailed(false);
        form.post('/platform/ownership/transfer', {
            onNetworkError: () => {
                setRequestFailed(true);
                return false;
            },
            onFinish: () => form.reset('password'),
        });
    }

    const transferError = form.errors.owner ?? form.errors.user_id;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogTrigger asChild>
                <Button variant="outline">{t('Alihkan kepemilikan')}</Button>
            </DialogTrigger>
            <DialogContent size="md" hideClose={form.processing}>
                <DialogHeader>
                    <DialogTitle>{recipient ? t('Konfirmasi pengalihan') : t('Pilih pemilik baru')}</DialogTitle>
                    <DialogDescription>
                        {recipient
                            ? t('Akses Pemilik Sistem untuk akun Anda berakhir segera setelah pengalihan berhasil.')
                            : t('Cari nama atau email akun aktif yang akan menerima kepemilikan.')}
                    </DialogDescription>
                </DialogHeader>
                {recipient ? (
                    <form onSubmit={submitTransfer}>
                        <div className="flex flex-col gap-4 px-6 py-5">
                            <div className="flex flex-col items-start gap-2 rounded-2xl bg-ob-inner p-4">
                                <p className="text-xs font-medium text-ob-ink-3">{t('Pemilik baru')}</p>
                                <IdentityLabel identity={recipient} />
                                <Button
                                    type="button"
                                    variant="link"
                                    disabled={form.processing}
                                    onClick={() => {
                                        setRecipient(null);
                                        form.resetAndClearErrors();
                                    }}
                                >
                                    {t('Ganti akun penerima')}
                                </Button>
                            </div>
                            <PasswordInput
                                ref={passwordInput}
                                label={t('Kata sandi Anda')}
                                value={form.data.password}
                                onChange={(event) => form.setData('password', event.target.value)}
                                autoComplete="current-password"
                                error={form.errors.password}
                                disabled={form.processing}
                                required
                            />
                            {transferError && <p role="alert" className="text-sm text-ob-late">{transferError}</p>}
                            {requestFailed && (
                                <p role="alert" className="text-sm text-ob-late">
                                    {t('Koneksi terganggu. Muat ulang untuk memeriksa hasil perubahan sebelum mencoba lagi.')}
                                </p>
                            )}
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" disabled={form.processing} onClick={() => onOpenChange(false)}>
                                {t('Batal')}
                            </Button>
                            <Button type="submit" variant="red" loading={form.processing} disabled={!form.data.password}>
                                {t('Alihkan kepemilikan')}
                            </Button>
                        </DialogFooter>
                    </form>
                ) : (
                    <div className="flex flex-col gap-4 px-6 py-5">
                        <form onSubmit={searchAccounts} className="flex items-end gap-2">
                            <Input
                                label={t('Nama atau email')}
                                value={search}
                                onChange={(event) => {
                                    setSearch(event.target.value);
                                    setResults(null);
                                    setSearchFailed(false);
                                }}
                                disabled={searching}
                                minLength={2}
                                maxLength={100}
                                autoComplete="off"
                                required
                            />
                            <Button type="submit" disabled={search.trim().length < 2 || searching}>{t('Cari')}</Button>
                        </form>
                        <div aria-live="polite">
                            {searching && (
                                <div className="flex flex-col gap-2">
                                    <span className="sr-only">{t('Mencari akun…')}</span>
                                    <Skeleton className="h-12" />
                                    <Skeleton className="h-12" />
                                </div>
                            )}
                            {searchFailed && (
                                <p role="alert" className="text-sm text-ob-late">
                                    {t('Pencarian akun gagal. Coba lagi.')}
                                </p>
                            )}
                            {results?.length === 0 && (
                                <EmptyState title={t('Tidak ada akun yang cocok')} description={t('Coba nama atau email lain.')} />
                            )}
                            {results && results.length > 0 && (
                                <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto p-1">
                                    {results.map((account) => (
                                        <li key={account.id}>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                className="h-auto w-full justify-start rounded-xl px-3 py-2 text-left whitespace-normal"
                                                onClick={() => selectRecipient(account)}
                                            >
                                                <IdentityLabel identity={account} />
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
