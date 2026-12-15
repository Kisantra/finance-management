import { Head, router, useForm } from '@inertiajs/react';
import { Check, ChevronDown, Info, Loader2, MoreHorizontal, Plus, Power, RotateCcw, Trash2, UserPlus } from 'lucide-react';
import * as React from 'react';
import { AppLink } from '@/components/app-link';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import { t, tk, Trans } from '@/i18n';
import { suggestAbbreviation, suggestSlug } from '@/lib/company-name';
import { roleLabel } from '@/lib/roles';
import { cn, toastErrors } from '@/lib/utils';
import { CARD, initials, longDate } from '@/pages/invoices/components/ob';
import { CompanyFeatureSettings, type CompanyFeature } from '@/pages/platform/components/company-feature-settings';

interface Member {
    id: number;
    name: string;
    role: string | null;
}

interface CompanyRow {
    enabledFeatures: string[];
    slug: string;
    name: string;
    abbreviation: string;
    status: 'provisioning' | 'active' | 'inactive' | 'failed';
    members_count: number;
    members: Member[];
    created_at: string | null;
    is_current: boolean;
    is_member: boolean;
}

interface Preview {
    databasePrefix: string;
    databaseSuffix: string;
    invoiceFormat: string;
    invoicePadding: number;
}

interface Quota {
    used: number;
    total: number;
}

interface Props {
    organizationCompanies: CompanyRow[];
    quota: Quota;
    organizationName: string;
    preview: Preview;
    featureCatalog: CompanyFeature[];
    canAccessPlatformFeatures: boolean;
}

interface CompanyForm {
    name: string;
    slug: string;
    abbreviation: string;
}

const STATUS: Record<CompanyRow['status'], { label: string; variant: 'green' | 'yellow' | 'red' | 'zinc' }> = {
    active: { label: tk('Aktif'), variant: 'green' },
    inactive: { label: tk('Nonaktif'), variant: 'zinc' },
    provisioning: { label: tk('Sedang dibuat'), variant: 'yellow' },
    failed: { label: tk('Gagal dibuat'), variant: 'red' },
};

function labelPeran(role: string | null): string {
    if (!role) {
        return t('Tanpa peran');
    }

    return roleLabel(role).replace(/\b\w/g, (huruf) => huruf.toUpperCase());
}

/** Yang terjadi setelah "Buat perusahaan" — sesuai CompanyController::store, TenantDatabaseSeeder, dan gerbang profil. */
const LANGKAH = [
    {
        otomatis: true,
        judul: tk('Database dibuat'),
        rinci: tk('Lengkap dengan seluruh tabelnya. Butuh beberapa detik, dan halaman ini menunggu sampai selesai.'),
    },
    {
        otomatis: true,
        judul: tk('Data awal diisi'),
        rinci: tk('Template kategori transaksi yang sudah ber-grup Laba Rugi, plus profil berisi nama dan singkatan.'),
    },
    { otomatis: true, judul: tk('Anda menjadi Admin'), rinci: tk('Satu-satunya anggota. Pengguna lain belum bisa masuk.') },
    {
        otomatis: false,
        judul: tk('Lengkapi profil'),
        rinci: tk('Saat pertama dibuka: alamat, email, telepon, dan penanggung jawab keuangan wajib diisi sebelum menu lain terbuka.'),
    },
    { otomatis: false, judul: tk('Beri akses ke pengguna lain'), rinci: tk('Di Pengguna: ubah pengguna, centang perusahaan ini, lalu pilih peran.') },
];

const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/** Nomor invoice pertama perusahaan baru, dirakit seperti InvoiceNumberService::render(). */
function nomorInvoicePertama(format: string, padding: number, singkatan: string, tanggal: Date): string {
    const tahun = String(tanggal.getFullYear());
    const nilai: Record<string, string> = {
        '{NO}': '1'.padStart(padding, '0'),
        '{PT}': singkatan || 'ABC',
        '{KLIEN}': 'KLN',
        '{KODE}': 'INV',
        '{BLN_ROMAWI}': ROMAWI[tanggal.getMonth()],
        '{BLN}': String(tanggal.getMonth() + 1).padStart(2, '0'),
        '{THN}': tahun,
        '{THN2}': tahun.slice(2),
    };

    return format.replace(/\{[A-Z0-9_]+\}/g, (token) => nilai[token] ?? token);
}

export default function CompaniesIndex({ organizationCompanies: companies, quota, organizationName, preview, featureCatalog, canAccessPlatformFeatures }: Props) {
    const [createOpen, setCreateOpen] = React.useState(false);
    const [retryingSlug, setRetryingSlug] = React.useState<string | null>(null);
    const [busySlug, setBusySlug] = React.useState<string | null>(null);
    const [deactivateTarget, setDeactivateTarget] = React.useState<CompanyRow | null>(null);
    const [deleteTarget, setDeleteTarget] = React.useState<CompanyRow | null>(null);
    const quotaFull = quota.used >= quota.total;

    function retry(slug: string) {
        setRetryingSlug(slug);
        router.post(
            companyUrl(`/admin/companies/${slug}/retry`),
            {},
            {
                preserveScroll: true,
                onFinish: () => setRetryingSlug(null),
                onError: (errors) => toastErrors(errors),
            },
        );
    }

    function changeStatus(company: CompanyRow, action: 'activate' | 'deactivate') {
        setBusySlug(company.slug);
        router.post(
            companyUrl(`/admin/companies/${company.slug}/${action}`),
            {},
            {
                preserveScroll: true,
                onSuccess: () => setDeactivateTarget(null),
                onFinish: () => setBusySlug(null),
                onError: (errors) => toastErrors(errors),
            },
        );
    }

    return (
        <>
            <Head title={t('Perusahaan', { context: 'menu' })} />
            <div className="ob-motion flex flex-col gap-6 pt-1">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.01em] text-ob-ink">{t('Perusahaan', { context: 'menu' })}</h1>
                        <p className="text-[13px] text-ob-ink-2">
                            {t('{{name}} · {{used}} dari {{total}} perusahaan terpakai', { name: organizationName, used: quota.used, total: quota.total })}
                        </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                        <Button onClick={() => setCreateOpen(true)} disabled={quotaFull} icon={<Plus className="h-4 w-4" />}>
                            {t('Perusahaan baru')}
                        </Button>
                        {quotaFull && <span className="text-xs text-ob-ink-3">{t('Kuota grup sudah penuh')}</span>}
                    </div>
                </div>

                <section aria-label={t('Daftar perusahaan')} className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
                    {companies.map((company) => (
                        <CompanyCard
                            key={company.slug}
                            company={company}
                            featureCatalog={featureCatalog}
                            canAccessPlatformFeatures={canAccessPlatformFeatures}
                            retrying={retryingSlug === company.slug}
                            busy={busySlug === company.slug}
                            onRetry={() => retry(company.slug)}
                            onActivate={() => changeStatus(company, 'activate')}
                            onDeactivate={() => setDeactivateTarget(company)}
                            onDelete={() => setDeleteTarget(company)}
                        />
                    ))}
                </section>

                <AccessCard multiCompany={companies.length > 1} />
            </div>

            <CreateCompanyDialog open={createOpen} onOpenChange={setCreateOpen} quota={quota} preview={preview} />

            <ConfirmDialog
                open={deactivateTarget !== null}
                onOpenChange={(open) => !open && busySlug === null && setDeactivateTarget(null)}
                variant="warning"
                title={t('Nonaktifkan {{name}}?', { name: deactivateTarget?.name ?? '' })}
                description={t(
                    'Perusahaan ini tidak bisa dibuka siapa pun dan hilang dari pemilih perusahaan, halaman Semua perusahaan, dan pengalih perusahaan. Data dan akses anggota tetap tersimpan, jadi bisa diaktifkan kembali kapan saja.',
                )}
                confirmLabel={t('Nonaktifkan')}
                loading={busySlug !== null && deactivateTarget !== null}
                onConfirm={() => deactivateTarget && changeStatus(deactivateTarget, 'deactivate')}
            />

            <DeleteCompanyDialog company={deleteTarget} onClose={() => setDeleteTarget(null)} />
        </>
    );
}

CompaniesIndex.layout = (page: React.ReactNode) => <AppLayout>{page}</AppLayout>;

interface CardProps {
    company: CompanyRow;
    featureCatalog: CompanyFeature[];
    canAccessPlatformFeatures: boolean;
    retrying: boolean;
    busy: boolean;
    onRetry: () => void;
    onActivate: () => void;
    onDeactivate: () => void;
    onDelete: () => void;
}

function CompanyCard({ company, featureCatalog, canAccessPlatformFeatures, retrying, busy, onRetry, onActivate, onDeactivate, onDelete }: CardProps) {
    const [showMembers, setShowMembers] = React.useState(false);
    const status = STATUS[company.status];
    const titleId = `perusahaan-${company.slug}`;
    const listId = `anggota-${company.slug}`;
    const faces = company.members.slice(0, 5);
    const more = company.members_count - faces.length;
    const canOpen = company.status === 'active' && !company.is_current;
    const canManage = !company.is_current && ['active', 'inactive', 'failed'].includes(company.status);

    return (
        <article aria-labelledby={titleId} className={cn(CARD, 'flex flex-col gap-5')}>
            <div className="flex items-start gap-4">
                <span
                    aria-hidden="true"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-ob-chip text-sm font-bold text-ob-ink-2"
                >
                    {initials(company.name)}
                </span>
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 id={titleId} className="min-w-0 truncate text-base font-semibold text-ob-ink">
                            {company.name}
                        </h2>
                        <Badge variant={status.variant}>{t(status.label)}</Badge>
                        {company.is_current && <Badge variant="outline">{t('Sedang dibuka')}</Badge>}
                    </div>
                    <p className="mt-1 text-[13px] text-ob-ink-2">
                        <span className="font-mono">/c/{company.slug}</span>
                        <span aria-hidden="true"> · </span>
                        {t('Singkatan {{abbr}}', { abbr: company.abbreviation })}
                        {company.created_at && (
                            <>
                                <span aria-hidden="true"> · </span>
                                {t('Dibuat {{date}}', { date: longDate(company.created_at) })}
                            </>
                        )}
                    </p>
                </div>
                {canManage && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label={t('Aksi untuk {{name}}', { name: company.name })} disabled={busy}>
                                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                            {company.status === 'active' && (
                                <DropdownMenuItem onClick={onDeactivate}>
                                    <Power className="h-4 w-4" />
                                    {t('Nonaktifkan')}
                                </DropdownMenuItem>
                            )}
                            {company.status === 'inactive' && (
                                <DropdownMenuItem onClick={onActivate}>
                                    <Power className="h-4 w-4" />
                                    {t('Aktifkan kembali')}
                                </DropdownMenuItem>
                            )}
                            {company.status !== 'active' && (
                                <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem onClick={onDelete} className="text-ob-late focus:text-ob-late">
                                        <Trash2 className="h-4 w-4" />
                                        {t('Hapus permanen')}
                                    </DropdownMenuItem>
                                </>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>

            {company.status === 'active' && (canAccessPlatformFeatures || featureCatalog.length > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ob-inner p-4">
                    <h3 className="text-sm font-medium text-ob-ink">{t('Fitur tambahan')}</h3>
                    {canAccessPlatformFeatures ? (
                        <Button variant="outline" size="sm" asChild>
                            <AppLink href={`/platform/features?company=${encodeURIComponent(company.slug)}`} aria-label={t('Kelola fitur {{name}}', { name: company.name })}>
                                {t('Kelola fitur')}
                            </AppLink>
                        </Button>
                    ) : (
                        <CompanyFeaturesDialog company={company} features={featureCatalog} />
                    )}
                </div>
            )}

            {busy && company.status === 'inactive' && (
                <p role="status" className="flex items-center gap-2 rounded-2xl bg-ob-inner p-4 text-[13px] text-ob-ink-2">
                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                    {t('Memperbarui database perusahaan, lalu mengaktifkannya. Mohon tunggu.')}
                </p>
            )}

            {company.status === 'inactive' && (
                <p className="flex gap-2.5 rounded-2xl bg-ob-inner p-4 text-[13px] text-ob-ink-2">
                    <Info aria-hidden="true" className="mt-px h-4 w-4 shrink-0 text-ob-ink-3" />
                    <span>{t('Nonaktif: tidak bisa dibuka siapa pun. Data dan akses anggota tetap tersimpan sampai perusahaan diaktifkan kembali atau dihapus permanen.')}</span>
                </p>
            )}

            {company.status === 'failed' ? (
                <p className="rounded-2xl bg-ob-inner p-4 text-[13px] text-ob-ink-2">
                    <Trans
                        i18nKey="Pembuatan berhenti di tengah jalan, jadi perusahaan ini belum bisa dibuka. <b>Coba ulang</b> membuang database yang setengah jadi, lalu membuatnya dari awal."
                        components={{ b: <span className="font-semibold text-ob-ink" /> }}
                    />
                </p>
            ) : (
                <div className="rounded-2xl bg-ob-inner p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                            {faces.length > 0 && (
                                <div aria-hidden="true" className="flex shrink-0 -space-x-2">
                                    {faces.map((member) => (
                                        <Avatar key={member.id} className="h-8 w-8 ring-2 ring-ob-inner">
                                            <AvatarFallback className="text-[11px]">{initials(member.name)}</AvatarFallback>
                                        </Avatar>
                                    ))}
                                    {more > 0 && (
                                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ob-chip text-[11px] font-semibold text-ob-ink-2 ring-2 ring-ob-inner">
                                            +{more}
                                        </span>
                                    )}
                                </div>
                            )}
                            <span className="min-w-0 text-sm text-ob-ink-2">{t('{{count}} anggota bisa membuka perusahaan ini', { count: company.members_count })}</span>
                        </div>
                        {company.members_count > 0 && (
                            <Button
                                variant="ghost"
                                size="sm"
                                className="shrink-0 self-start sm:self-auto"
                                aria-expanded={showMembers}
                                aria-controls={listId}
                                onClick={() => setShowMembers((shown) => !shown)}
                            >
                                {showMembers ? t('Sembunyikan') : t('Lihat siapa saja')}
                                <ChevronDown
                                    aria-hidden="true"
                                    className={cn('h-3.5 w-3.5 transition-transform duration-150 motion-reduce:transition-none', showMembers && 'rotate-180')}
                                />
                            </Button>
                        )}
                    </div>
                    {showMembers && (
                        <ul id={listId} className="mt-3 max-h-72 divide-y divide-ob-line-soft overflow-y-auto">
                            {company.members.map((member) => (
                                <li key={member.id} className="flex items-center justify-between gap-3 py-2.5">
                                    <span className="flex min-w-0 items-center gap-2.5">
                                        <Avatar className="h-7 w-7">
                                            <AvatarFallback className="text-[10px]">{initials(member.name)}</AvatarFallback>
                                        </Avatar>
                                        <span className="truncate text-sm text-ob-ink">{member.name}</span>
                                    </span>
                                    <Badge variant={member.role ? 'default' : 'outline'}>{labelPeran(member.role)}</Badge>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}

            {(company.status === 'failed' || canOpen) && (
                <div className="flex flex-wrap items-center justify-end gap-3">
                    {company.status === 'failed' && (
                        <Button
                            onClick={onRetry}
                            disabled={retrying}
                            icon={retrying ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                        >
                            {retrying ? t('Membuat ulang…') : t('Coba ulang')}
                        </Button>
                    )}
                    {canOpen &&
                        (company.is_member ? (
                            <Button variant="outline" asChild>
                                {/* <a> biasa, bukan AppLink: tujuannya perusahaan LAIN, dan berpindah
                                    perusahaan memuat ulang halaman penuh (sama dengan pengalih di header). */}
                                <a href={`/c/${company.slug}/dashboard`}>{t('Buka perusahaan')}</a>
                            </Button>
                        ) : (
                            <span className="text-xs text-ob-ink-3">{t('Anda belum menjadi anggota perusahaan ini')}</span>
                        ))}
                </div>
            )}
        </article>
    );
}

function CompanyFeaturesDialog({ company, features }: { company: CompanyRow; features: CompanyFeature[] }) {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" aria-label={t('Kelola fitur {{name}}', { name: company.name })}>{t('Kelola fitur')}</Button>
            </DialogTrigger>
            <DialogContent size="lg">
                <DialogHeader>
                    <DialogTitle>{t('Fitur tambahan {{name}}', { name: company.name })}</DialogTitle>
                    <DialogDescription>{t('Pengguna membuka fitur aktif sesuai izin perannya di perusahaan ini.')}</DialogDescription>
                </DialogHeader>
                <div className="px-6 py-5">
                    <CompanyFeatureSettings
                        companyName={company.name}
                        features={features}
                        enabledFeatures={company.enabledFeatures}
                        updateUrl={(featureKey) => companyUrl(`/admin/companies/${encodeURIComponent(company.slug)}/features/${encodeURIComponent(featureKey)}`)}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
}

interface Summary {
    database: boolean;
    members: number;
    invoices: number | null;
    transactions: number | null;
    clients: number | null;
}

function DeleteCompanyDialog({ company, onClose }: { company: CompanyRow | null; onClose: () => void }) {
    const [summary, setSummary] = React.useState<Summary | null>(null);
    const [summaryFailed, setSummaryFailed] = React.useState(false);
    const [confirmName, setConfirmName] = React.useState('');
    const [processing, setProcessing] = React.useState(false);
    const [error, setError] = React.useState<string | undefined>();
    const slug = company?.slug;

    React.useEffect(() => {
        setSummary(null);
        setSummaryFailed(false);
        setConfirmName('');
        setError(undefined);

        if (!slug) {
            return;
        }

        const controller = new AbortController();
        fetch(companyUrl(`/admin/companies/${slug}/summary`), {
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
            credentials: 'same-origin',
            signal: controller.signal,
        })
            .then((response) => (response.ok ? (response.json() as Promise<Summary>) : Promise.reject(new Error(String(response.status)))))
            .then(setSummary)
            .catch((reason: unknown) => {
                if (!(reason instanceof DOMException && reason.name === 'AbortError')) {
                    setSummaryFailed(true);
                }
            });

        return () => controller.abort();
    }, [slug]);

    function close(open: boolean) {
        if (!open && !processing) {
            onClose();
        }
    }

    function submit(event: React.FormEvent) {
        event.preventDefault();
        if (!company) {
            return;
        }
        setProcessing(true);
        setError(undefined);
        router.delete(companyUrl(`/admin/companies/${company.slug}`), {
            data: { confirm_name: confirmName },
            preserveScroll: true,
            onSuccess: () => onClose(),
            onError: (errors) => {
                setError(errors.confirm_name);
                if (!errors.confirm_name) {
                    toastErrors(errors);
                }
            },
            onFinish: () => setProcessing(false),
        });
    }

    const number = (value: number | null) => (value === null ? '–' : new Intl.NumberFormat('id-ID').format(value));
    const matches = company !== null && confirmName === company.name;
    const rows: { label: string; value: number | null }[] = summary
        ? [
              { label: t('Invoice'), value: summary.invoices },
              { label: t('Transaksi'), value: summary.transactions },
              { label: t('Klien'), value: summary.clients },
              { label: t('Anggota'), value: summary.members },
          ]
        : [];
    const empty = summary !== null && summary.invoices === 0 && summary.transactions === 0 && summary.clients === 0;

    return (
        <Dialog open={company !== null} onOpenChange={close}>
            <DialogContent size="lg">
                {company && (
                    <form onSubmit={submit}>
                        <DialogHeader className="px-6 pt-6 pb-2">
                            <DialogTitle>{t('Hapus permanen {{name}}?', { name: company.name })}</DialogTitle>
                            <DialogDescription>
                                {t(
                                    'Database perusahaan ini dibuang dan tidak bisa dipulihkan dari aplikasi. Sebelumnya server mencadangkan database dan memindahkan berkas unggahannya ke satu folder; bila cadangan gagal, tidak ada yang dihapus.',
                                )}
                            </DialogDescription>
                        </DialogHeader>

                        <div className="flex flex-col gap-4 px-6 py-4">
                            <section aria-label={t('Isi perusahaan ini')} className="rounded-2xl bg-ob-inner p-4" aria-live="polite">
                                <h3 className="text-[13px] font-semibold text-ob-ink">{t('Isi perusahaan ini')}</h3>
                                {summaryFailed && <p className="mt-2 text-[13px] text-ob-ink-2">{t('Isi perusahaan tidak bisa dibaca saat ini.')}</p>}
                                {!summary && !summaryFailed && (
                                    <p className="mt-2 flex items-center gap-2 text-[13px] text-ob-ink-2">
                                        <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                                        {t('Memeriksa isi perusahaan…')}
                                    </p>
                                )}
                                {summary && (
                                    <>
                                        {summary.database ? (
                                            <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                                                {rows.map((row) => (
                                                    <div key={row.label}>
                                                        <dt className="text-xs text-ob-ink-3">{row.label}</dt>
                                                        <dd className="text-lg font-semibold text-ob-ink">{number(row.value)}</dd>
                                                    </div>
                                                ))}
                                            </dl>
                                        ) : (
                                            <p className="mt-2 text-[13px] text-ob-ink-2">
                                                {t('Database perusahaan ini tidak ada (penyiapannya tidak selesai), jadi tidak ada data bisnis yang hilang.')}
                                            </p>
                                        )}
                                        {empty && <p className="mt-3 text-[13px] text-ob-ink-2">{t('Perusahaan ini masih kosong: belum ada invoice, transaksi, maupun klien.')}</p>}
                                    </>
                                )}
                            </section>

                            <Input
                                label={t('Ketik nama perusahaan untuk mengonfirmasi')}
                                value={confirmName}
                                onChange={(event) => setConfirmName(event.target.value)}
                                error={error}
                                placeholder={company.name}
                                hint={t('Ketik persis: {{name}}', { name: company.name })}
                                autoComplete="off"
                                autoFocus
                            />
                        </div>

                        <DialogFooter className="border-t border-ob-line px-6 py-4">
                            <Button type="button" variant="outline" onClick={() => close(false)} disabled={processing}>
                                {t('Batal')}
                            </Button>
                            <Button type="submit" variant="red" disabled={!matches || processing} loading={processing}>
                                {processing ? t('Mencadangkan dan menghapus…') : t('Hapus permanen')}
                            </Button>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}

function AccessCard({ multiCompany }: { multiCompany: boolean }) {
    return (
        <section aria-labelledby="akses-judul" className={cn(CARD, 'flex flex-col gap-4 md:flex-row md:items-center md:justify-between')}>
            <div className="flex items-start gap-4">
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ob-chip text-ob-ink-2">
                    <UserPlus className="h-5 w-5" />
                </span>
                <div>
                    <h2 id="akses-judul" className="text-base font-semibold text-ob-ink">
                        {t('Mengatur siapa yang bisa masuk')}
                    </h2>
                    <p className="mt-1 max-w-2xl text-[13px] text-ob-ink-2">
                        {t('Akses diatur di halaman Pengguna: ubah pengguna, centang perusahaannya, lalu pilih peran. Peran itu berlaku di setiap perusahaan yang dicentang.')}
                        {!multiCompany && ` ${t('Pilihan perusahaan muncul di sana setelah grup punya lebih dari satu perusahaan.')}`}
                    </p>
                </div>
            </div>
            <Button variant="outline" className="shrink-0 self-start md:self-auto" asChild>
                <AppLink href="/admin/users">{t('Buka Pengguna')}</AppLink>
            </Button>
        </section>
    );
}

function CreateCompanyDialog({
    open,
    onOpenChange,
    quota,
    preview,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    quota: Quota;
    preview: Preview;
}) {
    const form = useForm<CompanyForm>({ name: '', slug: '', abbreviation: '' });
    const [slugTouched, setSlugTouched] = React.useState(false);
    const [abbreviationTouched, setAbbreviationTouched] = React.useState(false);
    const [created, setCreated] = React.useState<Pick<CompanyForm, 'name' | 'slug'> | null>(null);
    const host = window.location.host;

    function close(next: boolean) {
        // Pembuatan berjalan sinkron di server; menutup dialog tidak menghentikannya.
        if (form.processing) {
            return;
        }
        onOpenChange(next);
        if (!next) {
            setCreated(null);
            form.clearErrors();
        }
    }

    function changeName(name: string) {
        form.setData((data) => ({
            ...data,
            name,
            slug: slugTouched ? data.slug : suggestSlug(name),
            abbreviation: abbreviationTouched ? data.abbreviation : suggestAbbreviation(name),
        }));
    }

    function submit(event: React.FormEvent) {
        event.preventDefault();
        const snapshot = { name: form.data.name, slug: form.data.slug };
        form.post(companyUrl('/admin/companies'), {
            preserveScroll: true,
            onSuccess: () => {
                setCreated(snapshot);
                form.reset();
                setSlugTouched(false);
                setAbbreviationTouched(false);
            },
            onError: (errors) => toastErrors(errors),
        });
    }

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent size="4xl" className="overflow-hidden p-0">
                {created ? (
                    <CreatedView created={created} host={host} onClose={() => close(false)} />
                ) : (
                    <form onSubmit={submit}>
                        <DialogHeader className="px-6 pt-6 pb-2">
                            <DialogTitle>{t('Perusahaan baru')}</DialogTitle>
                            <DialogDescription>
                                {t('Setiap perusahaan punya database sendiri. Cukup isi tiga hal ini; sisanya dilengkapi saat perusahaan pertama kali dibuka.')}
                            </DialogDescription>
                        </DialogHeader>

                        <div className="grid max-h-[70vh] grid-cols-1 gap-6 overflow-y-auto px-6 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                            <div className="flex flex-col gap-4">
                                <Input
                                    label={t('Nama perusahaan')}
                                    value={form.data.name}
                                    onChange={(event) => changeName(event.target.value)}
                                    error={form.errors.name}
                                    placeholder={t('PT Semesta Raya')}
                                    autoFocus
                                />
                                <Input
                                    label={t('Kode URL (permanen)')}
                                    value={form.data.slug}
                                    onChange={(event) => {
                                        setSlugTouched(true);
                                        form.setData('slug', event.target.value.toLowerCase());
                                    }}
                                    error={form.errors.slug}
                                    placeholder={t('semesta-raya')}
                                    hint={t('Huruf kecil, angka, dan tanda hubung. Menjadi alamat perusahaan dan tidak bisa diubah.')}
                                />
                                <Input
                                    label={t('Singkatan')}
                                    value={form.data.abbreviation}
                                    onChange={(event) => {
                                        setAbbreviationTouched(true);
                                        form.setData('abbreviation', event.target.value.toUpperCase());
                                    }}
                                    error={form.errors.abbreviation}
                                    placeholder={t('SR')}
                                    maxLength={10}
                                    hint={t('Kode perusahaan di nomor invoice. Bisa diubah nanti di Profil Perusahaan.')}
                                />
                                <p className="flex gap-2.5 rounded-2xl bg-ob-inner p-3.5 text-xs text-ob-ink-2">
                                    <Info aria-hidden="true" className="mt-px h-4 w-4 shrink-0 text-ob-ink-3" />
                                    <span>{t('Kode URL tidak bisa diubah. Perusahaan yang tidak terpakai bisa dinonaktifkan, lalu dihapus permanen. Hindari membuat perusahaan percobaan.')}</span>
                                </p>
                            </div>

                            <PreviewPanel data={form.data} processing={form.processing} host={host} quota={quota} preview={preview} />
                        </div>

                        <DialogFooter className="border-t border-ob-line px-6 py-4">
                            <Button type="button" variant="outline" onClick={() => close(false)} disabled={form.processing}>
                                {t('Batal')}
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing}
                                icon={form.processing ? <Loader2 className="h-4 w-4 animate-spin" /> : undefined}
                            >
                                {form.processing ? t('Membuat perusahaan…') : t('Buat perusahaan')}
                            </Button>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}

function PreviewPanel({
    data,
    processing,
    host,
    quota,
    preview,
}: {
    data: CompanyForm;
    processing: boolean;
    host: string;
    quota: Quota;
    preview: Preview;
}) {
    const name = data.name.trim() || t('Nama perusahaan');
    const slug = data.slug || t('kode-url');

    return (
        <aside aria-label={t('Pratinjau perusahaan baru')} className="flex flex-col gap-5 rounded-2xl bg-ob-inner p-5">
            <div className="flex items-center gap-3">
                <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ob-chip text-[13px] font-bold text-ob-ink-2"
                >
                    {initials(name)}
                </span>
                <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ob-ink">{name}</p>
                    <p className="text-xs text-ob-ink-3">{t('Pratinjau, berubah mengikuti isian')}</p>
                </div>
            </div>

            <dl className="grid gap-3 text-[13px]">
                {/* i18n-abaikan: URL perusahaan, bukan teks */}
                <PreviewRow label={t('Alamat')} value={<span className="break-all font-mono">{`${host}/c/${slug}`}</span>} />
                <PreviewRow
                    label={t('Invoice pertama')}
                    value={
                        <span className="break-all font-mono">
                            {nomorInvoicePertama(preview.invoiceFormat, preview.invoicePadding, data.abbreviation, new Date())}
                        </span>
                    }
                    note={t('KLN diganti kode klien')}
                />
                <PreviewRow
                    label={t('Data')}
                    value={t('Database sendiri, terpisah dari perusahaan lain')}
                    note={`${preview.databasePrefix}${slug}${preview.databaseSuffix}`}
                    noteMono
                />
                <PreviewRow label={t('Akses awal')} value={t('Hanya Anda, sebagai Admin')} />
                <PreviewRow
                    label={t('Kuota grup')}
                    value={t('{{used}} dari {{total}} terpakai setelah dibuat', { used: Math.min(quota.used + 1, quota.total), total: quota.total })}
                />
            </dl>

            <div aria-live="polite">
                <h3 className="flex items-center gap-2 text-[13px] font-semibold text-ob-ink">
                    {processing && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-ob-ink-2" />}
                    {processing ? t('Sedang dibuat. Jangan tutup halaman ini.') : t('Setelah Anda klik Buat perusahaan')}
                </h3>
                <ol className="mt-3 flex flex-col gap-3">
                    {LANGKAH.map((langkah, index) => (
                        <li key={langkah.judul} className="flex gap-3">
                            <span
                                aria-hidden="true"
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ob-chip text-[11px] font-bold text-ob-ink-2"
                            >
                                {index + 1}
                            </span>
                            <div className="min-w-0">
                                <p className="text-[13px] font-semibold text-ob-ink">
                                    {t(langkah.judul)}{' '}
                                    <span className="font-normal text-ob-ink-3">· {langkah.otomatis ? t('otomatis') : t('oleh Anda')}</span>
                                </p>
                                <p className="text-xs text-ob-ink-2">{t(langkah.rinci)}</p>
                            </div>
                        </li>
                    ))}
                </ol>
            </div>
        </aside>
    );
}

function PreviewRow({ label, value, note, noteMono }: { label: string; value: React.ReactNode; note?: string; noteMono?: boolean }) {
    return (
        <div className="grid grid-cols-[104px_minmax(0,1fr)] gap-3">
            <dt className="text-ob-ink-3">{label}</dt>
            <dd className="min-w-0 text-ob-ink">
                {value}
                {note && <span className={cn('mt-0.5 block text-xs text-ob-ink-3', noteMono && 'break-all font-mono')}>{note}</span>}
            </dd>
        </div>
    );
}

function CreatedView({ created, host, onClose }: { created: Pick<CompanyForm, 'name' | 'slug'>; host: string; onClose: () => void }) {
    return (
        <>
            <div className="flex flex-col gap-6 px-6 pt-6 pb-4">
                <div className="flex items-start gap-4">
                    <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ob-pos/12 text-ob-pos">
                        <Check className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 space-y-1">
                        <DialogTitle>{t('{{name}} siap', { name: created.name })}</DialogTitle>
                        <DialogDescription>
                            <Trans
                                i18nKey="<kode>{{url}}</kode> sudah dibuat: database, data awal, dan akses Admin untuk Anda."
                                values={{ url: `${host}/c/${created.slug}` }}
                                components={{ kode: <span className="break-all font-mono" /> }}
                            />
                        </DialogDescription>
                    </div>
                </div>
                <ol className="flex flex-col gap-3">
                    <NextStep
                        number={1}
                        title={t('Buka perusahaan, lalu lengkapi profilnya')}
                        detail={t('Aplikasi langsung membuka Profil Perusahaan. Menu lain terbuka setelah profil disimpan.')}
                        action={
                            <Button asChild>
                                <a href={`/c/${created.slug}/dashboard`}>{t('Buka perusahaan')}</a>
                            </Button>
                        }
                    />
                    <NextStep
                        number={2}
                        title={t('Beri akses ke pengguna lain')}
                        detail={t('Di Pengguna: ubah pengguna, centang {{name}}, lalu pilih peran.', { name: created.name })}
                        action={
                            <Button variant="outline" asChild>
                                <AppLink href="/admin/users">{t('Buka Pengguna')}</AppLink>
                            </Button>
                        }
                    />
                </ol>
            </div>
            <DialogFooter className="border-t border-ob-line px-6 py-4">
                <Button variant="ghost" onClick={onClose}>
                    {t('Tutup')}
                </Button>
            </DialogFooter>
        </>
    );
}

function NextStep({ number, title, detail, action }: { number: number; title: string; detail: string; action: React.ReactNode }) {
    return (
        <li className="flex flex-col gap-3 rounded-2xl bg-ob-inner p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
                <span
                    aria-hidden="true"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ob-chip text-[11px] font-bold text-ob-ink-2"
                >
                    {number}
                </span>
                <div>
                    <p className="text-sm font-semibold text-ob-ink">{title}</p>
                    <p className="text-xs text-ob-ink-2">{detail}</p>
                </div>
            </div>
            <div className="shrink-0 pl-9 sm:pl-0">{action}</div>
        </li>
    );
}
