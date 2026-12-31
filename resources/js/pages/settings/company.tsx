import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    Building2,
    FileImage,
    Image as ImageIcon,
    Info,
    Mail,
    MapPin,
    Phone,
    Plus,
    Receipt,
    Stamp,
    Trash2,
    UserCog,
} from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { BankLogo } from '@/components/shared/bank-logo';
import { Autocomplete, type AutocompleteOption } from '@/components/ui/autocomplete';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FileUpload } from '@/components/shared/file-upload';
import { FormSection } from '@/components/shared/form-section';
import { AppLayout } from '@/layouts/app-layout';
import { SettingsLayout } from '@/layouts/settings-layout';
import { api } from '@/lib/api';
import { BANKS, bankDescription } from '@/lib/banks';
import { companyUrl } from '@/lib/company';
import { cn } from '@/lib/utils';
import type { SharedProps } from '@/types';
import { intlLocale, t, tk, Trans } from '@/i18n';

/**
 * Rekening tujuan transfer yang tercetak di invoice (`company_profiles.bank_accounts`). Rekening USD tercetak di
 * tagihan USD (dengan cabang & Swift untuk transfer luar negeri), rekening Rupiah di tagihan Rupiah.
 */
interface BankAccountRow {
    bank: string;
    account_number: string;
    account_name: string;
    currency: 'IDR' | 'USD';
    branch: string;
    swift: string;
}

function emptyBankAccount(): BankAccountRow {
    return { bank: '', account_number: '', account_name: '', currency: 'IDR', branch: '', swift: '' };
}

interface Company {
    id: number;
    name: string;
    abbreviation: string;
    address: string;
    email: string;
    phone: string;
    is_pkp: boolean;
    npwp: string | null;
    ppn_rate: number;
    /** Klien memotong PPh 23: sakelar PPh 23 tampil di editor invoice, dengan tarif bawaan ini. */
    pph_enabled: boolean;
    pph_rate: number;
    /** Bisa menagih dalam USD: editor invoice menampilkan mata uang tagihan, kurs, dan harga USD. */
    foreign_currency_enabled: boolean;
    /** Menerbitkan Debit Note: editor invoice menampilkan jenis dokumen Invoice / Debit Note. */
    debit_note_enabled: boolean;
    /** Fitur AI dinyalakan untuk perusahaan ini. */
    ai_enabled: boolean;
    finance_manager_name: string;
    finance_manager_position: string;
    signature_city: string;
    bank_accounts: Array<Partial<Omit<BankAccountRow, 'branch' | 'swift'>> & { branch?: string | null; swift?: string | null }>;
    logo_path: string | null;
    letter_head_path: string | null;
    signature_path: string | null;
    stamp_path: string | null;
    logo_url: string | null;
    letter_head_url: string | null;
    signature_url: string | null;
    stamp_url: string | null;
}

interface Props extends SharedProps {
    companyProfile: Company | null;
    missingFields: string[];
    lastInvoiceNumber: string | null;
    /** Perusahaan punya template Debit Note: sakelar Debit Note ditampilkan. */
    debitNoteTemplate: boolean;
    /** Penyedia, status kunci dan pemakaian bulan berjalan. */
    ai: { model: string; effort: string | null; business: string; manual: boolean; updated: string | null; provider: string; company_key: boolean; server_key: boolean; permintaan: number; biaya_usd: number; batas_usd: number } | null;
}

interface CompanyFormData {
    business: string;
    edit_business: boolean;
    name: string;
    abbreviation: string;
    address: string;
    email: string;
    phone: string;
    is_pkp: boolean;
    npwp: string;
    ppn_rate: string;
    pph_enabled: boolean;
    pph_rate: string;
    foreign_currency_enabled: boolean;
    debit_note_enabled: boolean;
    ai_enabled: boolean;
    finance_manager_name: string;
    finance_manager_position: string;
    signature_city: string;
    bank_accounts: BankAccountRow[];
    logo: File | null;
    letter_head: File | null;
    signature: File | null;
    stamp: File | null;
}

type AssetKey = 'logo' | 'letter_head' | 'signature' | 'stamp';

const ASSET_META: Record<AssetKey, { label: string; description: string; icon: React.ComponentType<{ className?: string }>; color: string }> = {
    logo: { label: tk('Logo Perusahaan'), description: tk('Tampil di header invoice dan navigasi'), icon: ImageIcon, color: 'blue' },
    letter_head: { label: tk('Kop Surat'), description: tk('Tampil di header dokumen formal'), icon: FileImage, color: 'purple' },
    signature: { label: tk('Tanda Tangan'), description: tk('Tampil di area tanda tangan PDF invoice'), icon: UserCog, color: 'green' },
    stamp: { label: tk('Stempel'), description: tk('Tampil di samping tanda tangan PDF invoice'), icon: Stamp, color: 'orange' },
};

const FIELD_LABEL: Record<string, string> = {
    name: tk('nama perusahaan'),
    abbreviation: tk('singkatan'),
    address: tk('alamat'),
    email: tk('email'),
    phone: tk('telepon'),
    finance_manager_name: tk('nama finance manager'),
    finance_manager_position: tk('jabatan'),
};

/** Biaya AI dalam USD, angka format Indonesia seperti nominal lain: "USD 0,08". */
const formatUsd = (nilai: number) => 'USD ' + nilai.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Maksimal rekening di profil; sama dengan validasi server (UpdateCompanyRequest). */
const MAX_BANK_ACCOUNTS = 5;

/* Saran Nama Bank dari katalog (sama seperti form Kas & Bank); nama di luar daftar tetap boleh diketik. */
const bankOptions = (): AutocompleteOption[] =>
    BANKS.map((bank) => ({
        value: bank.name,
        description: bankDescription(bank),
        keywords: bank.aliases,
        icon: <BankLogo bankName={bank.name} className="h-8 w-8 rounded-lg" />,
    }));

const COLOR_MAP: Record<string, { bg: string; text: string }> = {
    blue: { bg: 'bg-ob-chip', text: 'text-ob-ink-2' },
    purple: { bg: 'bg-ob-chip', text: 'text-ob-ink-2' },
    green: { bg: 'bg-ob-chip', text: 'text-ob-ink-2' },
    orange: { bg: 'bg-ob-chip', text: 'text-ob-ink-2' },
};

type ModelList = Record<string, { label: string; efforts: string[]; input: number; output: number }>;

function OpenAiKey({ ai, pending, onDisableAi }: { pending: boolean; ai: NonNullable<Props['ai']>; onDisableAi: () => void }) {
    const input = React.useRef<HTMLInputElement>(null);
    const [dialog, setDialog] = React.useState<'edit' | 'delete' | null>(null);
    const [busy, setBusy] = React.useState(false);
    const [loading, setLoading] = React.useState<'list' | 'test' | null>(null);
    const [models, setModels] = React.useState<ModelList | null>(null);
    const [model, setModel] = React.useState(ai.model);
    const [effort, setEffort] = React.useState(ai.effort);
    const selected = models?.[model];
    const changed = !!selected && (model !== ai.model || effort !== ai.effort);
    const testing = loading !== null;
    const hasKey = ai.company_key || ai.server_key;
    const [result, setResult] = React.useState<{ ok: boolean; text: string; model?: string } | null>(null);

    async function check(mode: 'list' | 'test') {
        if (testing || busy) return;
        setLoading(mode);
        setResult(null);
        try {
            const response = mode === 'list'
                ? await api('/settings/company/openai-models', { cache: 'no-store' })
                : await api('/settings/company/openai-key/test', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(changed ? { model, effort } : {}),
                });
            if (!response.ok) {
                const message = response.status === 403 ? t('Tes memerlukan izin mengelola profil perusahaan dan memakai fitur AI.')
                    : [401, 419].includes(response.status) ? t('Sesi berakhir. Muat ulang halaman dan masuk kembali.')
                    : response.status === 429 ? t('Terlalu banyak tes di aplikasi. Tunggu satu menit lalu coba lagi.')
                    : t('Server aplikasi mengembalikan HTTP {{status}}. Periksa log aplikasi.', { status: response.status });
                setResult({ ok: false, text: message });
                return;
            }
            const data = await response.json().catch(() => null);
            if (mode === 'list') {
                setModels(data?.models ?? null);
                setModel(data?.models?.[ai.model] ? ai.model : '');
                setEffort(ai.effort);
                if (!data?.models) setResult({ ok: false, text: data?.reason || t('Respons tes dari server aplikasi tidak valid. Muat ulang halaman.') });
                return;
            }
            if (data?.ok === true) setResult({ ok: true, text: changed ? t('Tes berhasil. Pilihan tersimpan untuk perusahaan ini.') : t('Koneksi berhasil. Model menjawab permintaan tes.'), model: data.model });
            else setResult({ ok: false, text: data?.reason || t('Respons tes dari server aplikasi tidak valid. Muat ulang halaman.'), model: data?.model });
            router.reload({ only: ['ai'] });
        } catch {
            setResult({ ok: false, text: t('Browser tidak menerima respons dari server aplikasi. Periksa jaringan lalu coba lagi.') });
        } finally {
            setLoading(null);
        }
    }

    const action = ai.company_key ? t('Ganti kunci') : t('Tambah kunci');

    async function save() {
        if (busy) return;
        const remove = dialog === 'delete';
        setBusy(true);
        try {
            const response = await api('/settings/company/openai-key', {
                method: remove ? 'DELETE' : 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: remove ? undefined : JSON.stringify({ openai_api_key: input.current?.value.trim() }),
                redirect: 'error',
            });
            if (response.status === 422) {
                toast.error(t('Periksa format kunci API OpenAI. Kunci harus diawali sk-.'));
                return;
            }
            if (!response.ok || (await response.json()).saved !== !remove) throw new Error();
            setResult(null);
            setModels(null);
            if (remove || !ai.company_key) onDisableAi();
            setDialog(null);
            toast.success(remove ? t('Kunci dihapus dan fitur AI dimatikan.') : t('Kunci API OpenAI tersimpan.'));
            router.reload({ only: ['ai', 'companyProfile', 'aiAktif'] });
        } catch {
            toast.error(t('Gagal memperbarui kunci API. Muat ulang halaman dan coba lagi.'));
        } finally {
            if (input.current) input.current.value = '';
            setBusy(false);
        }
    }

    return (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-ob-inner p-3">
            <div className="mr-auto">
                <p className="text-sm font-semibold text-ob-ink">{t('Kunci API OpenAI')}</p>
                <p className="text-[13px] text-ob-ink-2">
                    {ai.company_key ? t('Kunci perusahaan tersimpan') : ai.server_key ? t('Kunci server {{provider}} tersedia', { provider: ai.provider }) : t('Tambahkan kunci untuk mengaktifkan AI.')}
                </p>
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                <Button type="button" disabled={testing} className="flex-1 sm:flex-none" size="sm" variant={ai.company_key ? 'outline' : 'primary'} onClick={() => setDialog('edit')}>{action}</Button>
                {ai.company_key && (
                    <Button type="button" size="sm" variant="red" className="flex-1 sm:flex-none" disabled={testing} onClick={() => setDialog('delete')}>{t('Hapus kunci')}</Button>
                )}
            </div>
            {ai.provider === 'OpenAI' && hasKey && (
                <div className="w-full min-w-0 space-y-3 border-t border-ob-line pt-3 text-[13px] text-ob-ink-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <p>{t('Model aktif')}</p>
                            <p className="font-semibold text-ob-ink">{ai.model}{ai.effort && ' · ' + ai.effort}</p>
                        </div>
                        <Button type="button" size="sm" variant="outline" disabled={testing || busy} loading={loading === 'list'} onClick={() => check('list')}>
                            {loading === 'list' ? t('Memeriksa model…') : models ? t('Perbarui daftar') : t('Cek Model')}
                        </Button>
                    </div>
                    {models ? (
                        <>
                            {!models[ai.model] && <p className="text-ob-wait">{t('Model aktif tidak tercantum untuk kunci ini. Pilih model lain.')}</p>}
                            <div className="grid gap-3 sm:grid-cols-2">
                                <Combobox
                                    label={t('Model OpenAI')} value={model || null} clearable={false} disabled={testing}
                                    options={Object.entries(models).map(([value, item]) => ({ value, label: item.label }))}
                                    onChange={(value) => {
                                        const id = String(value);
                                        const levels = models[id].efforts;
                                        setModel(id);
                                        setEffort(effort && levels.includes(effort) ? effort : levels.includes('low') ? 'low' : null);
                                        setResult(null);
                                    }}
                                />
                                {!!selected?.efforts.length && (
                                    <Combobox
                                        label={t('Tingkat penalaran (effort)')} value={effort} clearable={false} disabled={testing}
                                        options={selected.efforts.map((value) => ({ value, label: value }))}
                                        onChange={(value) => { setEffort(String(value)); setResult(null); }}
                                    />
                                )}
                            </div>
                            {selected && <p>{t('Tarif standar per 1 juta token · input USD {{input}} · output USD {{output}}', { input: selected.input, output: selected.output })}</p>}
                            {changed && <p>{t('Pilihan berlaku untuk semua fitur AI setelah tes berhasil.')} {!!selected?.efforts.length && t('Effort lebih tinggi bisa menambah waktu dan biaya.')}</p>}
                        </>
                    ) : <p>{t('Cek Model menampilkan pilihan yang cocok dengan aplikasi dan tersedia untuk kunci ini.')}</p>}
                    <Button type="button" size="sm" loading={loading === 'test'} disabled={pending || busy || testing || (!!models && !selected)} onClick={() => check('test')}>
                        {loading === 'test' ? t('Menguji koneksi…') : changed ? t('Tes & gunakan') : t('Tes Koneksi OpenAI')}
                    </Button>
                    <p>{pending ? t('Simpan perubahan pengaturan AI sebelum menjalankan tes.') : t('Tes memakai sedikit token API tanpa mengirim data transaksi.')}</p>
                    {!pending && result && (
                        <div role="status" className="rounded-xl bg-ob-card px-3 py-2.5">
                            <p className={result.ok ? 'font-semibold text-ob-pos' : 'font-semibold text-ob-late'}>
                                {result.ok ? result.text : t('Tes belum berhasil')}
                                {result.model && <span className="ml-2 text-xs text-ob-ink-2">{result.model}</span>}
                            </p>
                            {!result.ok && <p className="mt-1">{result.text}</p>}
                        </div>
                    )}
                </div>
            )}
            <Dialog open={dialog === 'edit'} onOpenChange={(open) => !open && !busy && setDialog(null)}>
                <DialogContent size="sm">
                    <DialogHeader>
                        <DialogTitle>{action}</DialogTitle>
                        <DialogDescription>{t('Kunci disimpan terenkripsi dan tidak ditampilkan kembali. Setelah menambah kunci pertama, aktifkan OpenAI di profil perusahaan.')}</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-2 px-6 py-4">
                        <Label htmlFor="openai-key">{t('Kunci API OpenAI')}</Label>
                        <Input id="openai-key" ref={input} type="password" autoComplete="new-password" spellCheck={false}
                            disabled={busy} maxLength={512} onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    void save();
                                }
                            }} />
                        <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer" className="text-sm text-ob-act hover:underline">
                            {t('Buat kunci di OpenAI')}
                        </a>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={busy} onClick={() => setDialog(null)}>{t('Batal')}</Button>
                        <Button type="button" loading={busy} onClick={save}>{t('Simpan kunci')}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <ConfirmDialog open={dialog === 'delete'} onOpenChange={(open) => !open && !busy && setDialog(null)}
                title={t('Hapus kunci API OpenAI?')} description={t('Fitur AI perusahaan akan dimatikan. Kunci tetap berlaku di OpenAI.')}
                loading={busy} onConfirm={save} />
        </div>
    );
}

export default function CompanySettings() {
    const { companyProfile: company, missingFields, lastInvoiceNumber, debitNoteTemplate, ai } = usePage<Props>().props;

    const { data, setData, post, processing, errors, recentlySuccessful } = useForm<CompanyFormData>({
        name: company?.name ?? '',
        abbreviation: company?.abbreviation ?? '',
        address: company?.address ?? '',
        email: company?.email ?? '',
        phone: company?.phone ?? '',
        is_pkp: company?.is_pkp ?? false,
        npwp: company?.npwp ?? '',
        ppn_rate: String(company?.ppn_rate ?? 11),
        pph_enabled: company?.pph_enabled ?? false,
        pph_rate: String(company?.pph_rate ?? 2),
        foreign_currency_enabled: company?.foreign_currency_enabled ?? false,
        debit_note_enabled: company?.debit_note_enabled ?? false,
        business: ai?.business ?? '',
        edit_business: false,
        ai_enabled: ai && !ai.company_key && !ai.server_key ? false : company?.ai_enabled ?? false,
        finance_manager_name: company?.finance_manager_name ?? '',
        finance_manager_position: company?.finance_manager_position ?? '',
        signature_city: company?.signature_city ?? '',
        bank_accounts: (company?.bank_accounts ?? []).map((row) => ({
            bank: row.bank ?? '',
            account_number: row.account_number ?? '',
            account_name: row.account_name ?? '',
            currency: row.currency ?? 'IDR',
            branch: row.branch ?? '',
            swift: row.swift ?? '',
        })),
        logo: null,
        letter_head: null,
        signature: null,
        stamp: null,
    });

    // Galat per baris rekening berkunci `bank_accounts.{i}.{field}`.
    const fieldErrors = errors as Record<string, string | undefined>;

    const updateBankAccount = (index: number, field: keyof BankAccountRow, value: string) =>
        setData(
            'bank_accounts',
            data.bank_accounts.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
        );

    const [previewAsset, setPreviewAsset] = React.useState<AssetKey | null>(null);
    const [deletingAsset, setDeletingAsset] = React.useState<AssetKey | null>(null);
    const [deleteProcessing, setDeleteProcessing] = React.useState(false);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(companyUrl('/settings/company'), {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                toast.success(t('Profil perusahaan berhasil diperbarui.'));
                setData({
                    ...data,
                    edit_business: false,
                    logo: null,
                    letter_head: null,
                    signature: null,
                    stamp: null,
                });
            },
            onError: () => toast.error(t('Periksa kembali isian form.')),
        });
    };

    const confirmDeleteAsset = () => {
        if (!deletingAsset) return;
        setDeleteProcessing(true);
        router.delete(companyUrl(`/settings/company/assets/${deletingAsset}`), {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(t('File berhasil dihapus.'));
                setDeletingAsset(null);
            },
            onError: () => toast.error(t('Gagal menghapus file.')),
            onFinish: () => setDeleteProcessing(false),
        });
    };

    return (
        <>
            <Head title={t('Profil Perusahaan')} />

            <SettingsLayout
                title={t('Profil Perusahaan')}
                description={t('Atur identitas perusahaan yang tampil di invoice, dokumen, dan komunikasi formal')}
            >
                <form onSubmit={submit} className="space-y-6">
                    {missingFields.length > 0 && (
                        <div
                            role="alert"
                            className="rounded-2xl border border-ob-wait/35 bg-ob-wait/10 p-4 flex items-start gap-3"
                        >
                            <Info className="w-4 h-4 text-ob-wait shrink-0 mt-0.5" />
                            <div className="text-sm text-ob-ink">
                                <p className="font-semibold">{t('Lengkapi profil perusahaan sebelum melanjutkan')}</p>
                                <p className="mt-1">
                                    {t('Perusahaan ini belum bisa dipakai siapa pun sampai profilnya disimpan. Yang masih kosong: {{fields}}.', {
                                        fields: new Intl.ListFormat(intlLocale(), { style: 'long', type: 'conjunction' }).format(missingFields.map((field) => (FIELD_LABEL[field] ? t(FIELD_LABEL[field]) : field))),
                                    })}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Section: Identitas */}
                    <FormSection title={t('Identitas Perusahaan')} description={t('Nama, alamat, dan informasi kontak utama')}>
                        <div className="grid grid-cols-1 sm:grid-cols-[1fr_12rem] gap-4">
                            <Input
                                label={t('Nama Perusahaan *')}
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                error={errors.name}
                                icon={<Building2 className="w-4 h-4" />}
                                placeholder={t('PT. Nama Perusahaan')}
                            />
                            <Input
                                label={t('Singkatan *')}
                                value={data.abbreviation}
                                onChange={(e) => setData('abbreviation', e.target.value.toUpperCase())}
                                error={errors.abbreviation}
                                maxLength={10}
                                placeholder={t('mis. KSN')}
                            />
                        </div>
                        <p className="text-xs text-ob-ink-3 -mt-2">
                            {t('Singkatan menjadi kode perusahaan di nomor invoice ({{token}}) dan nomor pengajuan dana, 2-10 huruf.', { token: '{PT}' })}
                            {lastInvoiceNumber && (
                                <>
                                    {' '}
                                    <Trans
                                        i18nKey="Nomor invoice terakhir: <kode>{{number}}</kode>. Samakan kodenya supaya nomor berikutnya tetap bersambung."
                                        values={{ number: lastInvoiceNumber }}
                                        components={{ kode: <span className="font-mono text-ob-ink-2" /> }}
                                    />
                                </>
                            )}
                        </p>
                        <Textarea
                            label={t('Alamat *')}
                            value={data.address}
                            onChange={(e) => setData('address', e.target.value)}
                            error={errors.address}
                            rows={3}
                            placeholder={t('Alamat lengkap perusahaan')}
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Input
                                label={t('Email *')}
                                type="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                error={errors.email}
                                icon={<Mail className="w-4 h-4" />}
                                placeholder="info@perusahaan.com"
                            />
                            <Input
                                label={t('Telepon *')}
                                value={data.phone}
                                onChange={(e) => setData('phone', e.target.value)}
                                error={errors.phone}
                                icon={<Phone className="w-4 h-4" />}
                                placeholder="021-xxxxxxx"
                            />
                        </div>
                    </FormSection>

                    {/* Section: Finance Manager */}
                    <FormSection title={t('Penanggung Jawab Keuangan')} description={t('Nama yang tertera pada tanda tangan invoice')}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Input
                                label={t('Nama Finance Manager *')}
                                value={data.finance_manager_name}
                                onChange={(e) => setData('finance_manager_name', e.target.value)}
                                error={errors.finance_manager_name}
                                placeholder={t('Nama lengkap')}
                            />
                            <Input
                                label={t('Jabatan *')}
                                value={data.finance_manager_position}
                                onChange={(e) => setData('finance_manager_position', e.target.value)}
                                error={errors.finance_manager_position}
                                placeholder={t('Misal: Finance Manager')}
                            />
                            <Input
                                label={t('Kota Tanda Tangan')}
                                value={data.signature_city}
                                onChange={(e) => setData('signature_city', e.target.value)}
                                error={errors.signature_city}
                                icon={<MapPin className="w-4 h-4" />}
                                placeholder={t('mis. Samarinda')}
                                hint={t('Tercetak sebelum tanggal di bagian tanda tangan invoice. Boleh dikosongkan.')}
                            />
                        </div>
                    </FormSection>

                    {/* Section: Tagihan valuta asing */}
                    <FormSection
                        title={t('Tagihan USD')}
                        description={t('Untuk klien yang membayar dalam USD. Pembukuan tetap Rupiah dengan kurs yang diisi manual di tiap invoice.')}
                    >
                        <div className="flex flex-col gap-1.5">
                            <Label className="flex items-center gap-3 cursor-pointer leading-normal">
                                <Checkbox
                                    checked={data.foreign_currency_enabled}
                                    onCheckedChange={(c) => setData('foreign_currency_enabled', Boolean(c))}
                                />
                                <span className="text-sm text-ob-ink">
                                    <Trans i18nKey="Perusahaan ini bisa <b>menagih dalam USD</b>" components={{ b: <strong /> }} />
                                </span>
                            </Label>
                            <p className="pl-7 text-[13px] text-ob-ink-2">
                                {t('Editor invoice menampilkan mata uang tagihan, kurs, dan harga USD per baris; pembayaran tagihan USD dicatat dalam USD dengan kurs saat diterima. Mematikannya tidak mengubah invoice yang sudah ber-USD.')}
                            </p>
                        </div>
                    </FormSection>

                    {/* Section: Debit Note (hanya perusahaan bertemplate Debit Note) */}
                    {debitNoteTemplate && (
                        <FormSection
                            title={t('Debit Note')}
                            description={t('Dokumen tagihan selain invoice, mis. untuk menagih kembali biaya yang dibayar atas nama klien.')}
                        >
                            <div className="flex flex-col gap-1.5">
                                <Label className="flex items-center gap-3 cursor-pointer leading-normal">
                                    <Checkbox
                                        checked={data.debit_note_enabled}
                                        onCheckedChange={(c) => setData('debit_note_enabled', Boolean(c))}
                                    />
                                    <span className="text-sm text-ob-ink">
                                        <Trans i18nKey="Perusahaan ini menerbitkan <b>Debit Note</b>" components={{ b: <strong /> }} />
                                    </span>
                                </Label>
                                <p className="pl-7 text-[13px] text-ob-ink-2">
                                    {t('Editor invoice menampilkan pilihan jenis dokumen Invoice / Debit Note. Selama mati, dokumen baru selalu invoice; Debit Note yang sudah ada tetap bisa dibuka dan diubah.')}
                                </p>
                            </div>
                        </FormSection>
                    )}

                    {/* Fitur AI */}
                    {ai && (
                        <FormSection
                            title={t('Fitur AI')}
                            description={t('Saran dan analisis dari AI untuk perusahaan ini. AI hanya mengusulkan; semua perubahan data tetap disetujui pengguna.')}
                        >
                            {company && data.ai_enabled && (
                                <div className="space-y-1.5">
                                    <Textarea
                                        label={t('Profil bisnis untuk saran kategori')}
                                        rows={3}
                                        maxLength={500}
                                        value={data.business}
                                        placeholder={t('Contoh: Jasa akuntansi dan konsultasi perpajakan')}
                                        onChange={(e) => setData({ ...data, business: e.target.value, edit_business: true })}
                                        error={errors.business}
                                    />
                                    <p className="text-xs text-ob-ink-2">
                                        {ai.updated && <span className="mr-1">{t('Diperbarui {{date}}.', { date: ai.updated })}</span>}
                                        {(data.edit_business ? data.business.trim() : ai.manual)
                                            ? t('Profil manual dipakai bersama oleh pengguna AI. Kosongkan untuk kembali ke mode otomatis.')
                                            : t('Dibuat saat AI diperlukan dan diperbarui setelah 1.000 transaksi baru. Edit untuk memakai profil manual.')}
                                    </p>
                                </div>
                            )}
                            {company && <OpenAiKey ai={ai} pending={data.ai_enabled !== company.ai_enabled} onDisableAi={() => setData('ai_enabled', false)} />}
                            <div className="flex flex-col gap-1.5">
                                <Label className="flex items-center gap-3 cursor-pointer leading-normal">
                                    <Checkbox disabled={!ai.company_key && !ai.server_key} checked={data.ai_enabled} onCheckedChange={(c) => setData('ai_enabled', Boolean(c))} />
                                    <span className="text-sm text-ob-ink">
                                        <Trans i18nKey="Nyalakan <b>fitur AI</b> untuk perusahaan ini" components={{ b: <strong /> }} />
                                    </span>
                                </Label>
                                <p className="pl-7 text-[13px] text-ob-ink-2">
                                    {t('Data yang diperlukan dikirim ke penyedia AI ({{provider}}) saat fitur dipakai, sebisa mungkin dalam bentuk ringkasan. Hanya peran berizin "Pakai fitur AI" yang bisa memakainya.', { provider: ai.provider })}
                                </p>
                                <p className="pl-7 text-[13px] text-ob-ink-3">
                                    {ai.batas_usd > 0
                                        ? t('Pemakaian bulan ini: {{count}} permintaan · {{cost}} dari batas {{limit}}.', {
                                              count: ai.permintaan,
                                              cost: formatUsd(ai.biaya_usd),
                                              limit: formatUsd(ai.batas_usd),
                                          })
                                        : t('Pemakaian bulan ini: {{count}} permintaan · {{cost}}.', { count: ai.permintaan, cost: formatUsd(ai.biaya_usd) })}
                                </p>
                            </div>
                        </FormSection>
                    )}

                    {/* Section: Rekening pembayaran */}
                    <FormSection
                        title={t('Rekening Pembayaran')}
                        description={t('Rekening tujuan transfer yang tercetak di invoice, sesuai urutan di sini.')}
                    >
                        {data.bank_accounts.length === 0 && (
                            <p className="text-sm text-ob-ink-2">
                                {t('Belum ada rekening. Invoice tercetak tanpa rekening tujuan transfer.')}
                            </p>
                        )}
                        {data.bank_accounts.map((row, index) => (
                            <div key={index} className="flex flex-col gap-3">
                            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)_auto] gap-3 items-start">
                                <Autocomplete
                                    label={t('Nama Bank *')}
                                    value={row.bank}
                                    onChange={(v) => updateBankAccount(index, 'bank', v)}
                                    options={bankOptions()}
                                    placeholder={t('Ketik atau pilih, mis. BCA')}
                                    icon={
                                        <BankLogo
                                            bankName={row.bank}
                                            className="h-6 w-6 rounded-lg"
                                            fallback={<Building2 className="h-4 w-4 text-ob-ink-3" />}
                                        />
                                    }
                                    error={fieldErrors[`bank_accounts.${index}.bank`]}
                                />
                                <Input
                                    label={t('Nomor Rekening *')}
                                    value={row.account_number}
                                    onChange={(e) => updateBankAccount(index, 'account_number', e.target.value)}
                                    error={fieldErrors[`bank_accounts.${index}.account_number`]}
                                    placeholder="1234567890"
                                />
                                <Input
                                    label={t('Atas Nama *')}
                                    value={row.account_name}
                                    onChange={(e) => updateBankAccount(index, 'account_name', e.target.value)}
                                    error={fieldErrors[`bank_accounts.${index}.account_name`]}
                                    placeholder={t('PT. Nama Perusahaan')}
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="sm:mt-6"
                                    aria-label={t('Hapus rekening')}
                                    onClick={() => setData('bank_accounts', data.bank_accounts.filter((_, i) => i !== index))}
                                >
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            </div>
                            {(data.foreign_currency_enabled || row.currency !== 'IDR') && (
                                <div className="grid grid-cols-1 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] gap-3 items-start sm:pr-12">
                                    <SegmentedControl
                                        variant="pill"
                                        label={t('Mata uang rekening')}
                                        options={[
                                            { value: 'IDR' as const, label: t('Rupiah') },
                                            { value: 'USD' as const, label: 'USD' }, // i18n-abaikan: kode mata uang
                                        ]}
                                        value={row.currency}
                                        onChange={(v) => updateBankAccount(index, 'currency', v)}
                                        error={fieldErrors[`bank_accounts.${index}.currency`]}
                                        className="w-auto"
                                    />
                                    <Input
                                        label={t('Cabang')}
                                        value={row.branch}
                                        onChange={(e) => updateBankAccount(index, 'branch', e.target.value)}
                                        error={fieldErrors[`bank_accounts.${index}.branch`]}
                                        placeholder={t('Opsional, mis. Samarinda Sempaja Branch')}
                                    />
                                    <Input
                                        label={t('Kode Swift')}
                                        value={row.swift}
                                        onChange={(e) => updateBankAccount(index, 'swift', e.target.value.toUpperCase())}
                                        error={fieldErrors[`bank_accounts.${index}.swift`]}
                                        placeholder={t('Opsional, mis. BMRIIDJA')}
                                        maxLength={20}
                                    />
                                </div>
                            )}
                            </div>
                        ))}
                        {errors.bank_accounts && <p className="text-xs text-ob-late">{errors.bank_accounts}</p>}
                        {data.bank_accounts.length < MAX_BANK_ACCOUNTS && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                icon={<Plus className="w-4 h-4" />}
                                onClick={() =>
                                    setData('bank_accounts', [...data.bank_accounts, emptyBankAccount()])
                                }
                            >
                                {t('Tambah rekening')}
                            </Button>
                        )}
                    </FormSection>

                    {/* Section: PKP & Pajak */}
                    <FormSection
                        title={t('Status PKP & Pajak')}
                        description={t('Selama PKP aktif, invoice baru bisa ditagih PPN (sakelar di editor invoice). Mematikan PKP tidak mengubah invoice yang sudah ber-PPN; tarif tersimpan di tiap invoice.')}
                    >
                        <Label className="flex items-center gap-3 cursor-pointer leading-normal">
                            <Checkbox
                                checked={data.is_pkp}
                                onCheckedChange={(c) => setData('is_pkp', Boolean(c))}
                            />
                            <span className="text-sm text-ob-ink">
                                <Trans i18nKey="Perusahaan adalah <b>Pengusaha Kena Pajak (PKP)</b>" components={{ b: <strong /> }} />
                            </span>
                        </Label>

                        {data.is_pkp && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Input
                                    label={t('NPWP')}
                                    value={data.npwp}
                                    onChange={(e) => setData('npwp', e.target.value)}
                                    error={errors.npwp}
                                    icon={<Receipt className="w-4 h-4" />}
                                    placeholder="XX.XXX.XXX.X-XXX.XXX"
                                />
                                <Input
                                    label={t('Tarif PPN (%) *')}
                                    type="number"
                                    step="0.01"
                                    value={data.ppn_rate}
                                    onChange={(e) => setData('ppn_rate', e.target.value)}
                                    error={errors.ppn_rate}
                                    placeholder="11"
                                />
                            </div>
                        )}

                        <div className="flex flex-col gap-1.5">
                            <Label className="flex items-center gap-3 cursor-pointer leading-normal">
                                <Checkbox
                                    checked={data.pph_enabled}
                                    onCheckedChange={(c) => setData('pph_enabled', Boolean(c))}
                                />
                                <span className="text-sm text-ob-ink">
                                    <Trans i18nKey="Klien memotong <b>PPh 23</b> dari invoice perusahaan ini" components={{ b: <strong /> }} />
                                </span>
                            </Label>
                            <p className="pl-7 text-[13px] text-ob-ink-2">
                                {t('Editor invoice menampilkan sakelar PPh 23 dan memotongnya otomatis; pilihan per klien diingat. Mematikannya tidak mengubah invoice yang sudah dipotong.')}
                            </p>
                        </div>

                        {data.pph_enabled && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Input
                                    label={t('Tarif PPh 23 bawaan (%) *')}
                                    type="number"
                                    step="0.01"
                                    value={data.pph_rate}
                                    onChange={(e) => setData('pph_rate', e.target.value)}
                                    error={errors.pph_rate}
                                    placeholder="2"
                                />
                            </div>
                        )}
                    </FormSection>

                    {/* Section: Visual Assets */}
                    <FormSection title={t('Aset Visual')} description={t('Logo, kop surat, tanda tangan, dan stempel untuk dokumen')}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {(Object.keys(ASSET_META) as AssetKey[]).map((key) => {
                                const meta = ASSET_META[key];
                                const Icon = meta.icon;
                                const colors = COLOR_MAP[meta.color];
                                const currentUrl = company?.[`${key}_url` as keyof Company] as string | null;
                                const file = data[key];

                                return (
                                    <div
                                        key={key}
                                        className="rounded-2xl border border-ob-line bg-ob-inner p-4 space-y-3"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={cn('h-10 w-10 rounded-xl flex items-center justify-center shrink-0', colors.bg)}>
                                                <Icon className={cn('w-5 h-5', colors.text)} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <h4 className="text-sm font-semibold text-ob-ink">{t(meta.label)}</h4>
                                                <p className="text-xs text-ob-ink-3 truncate">{t(meta.description)}</p>
                                            </div>
                                        </div>

                                        {currentUrl && (
                                            <div className="rounded-xl bg-ob-chip p-2 flex items-center justify-between gap-2">
                                                <Button
                                                    type="button"
                                                    variant="link"
                                                    onClick={() => setPreviewAsset(key)}
                                                    className="min-w-0 justify-start gap-2 text-xs"
                                                >
                                                    <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                                                    <span className="truncate">{t('Lihat file saat ini')}</span>
                                                </Button>
                                                <TooltipProvider delayDuration={300}>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            variant="red"
                                                            size="icon-sm"
                                                            onClick={() => setDeletingAsset(key)}
                                                            className="h-7 w-7 shrink-0"
                                                            aria-label={t('Hapus file')}
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </Button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>{t('Hapus file')}</TooltipContent>
                                                </Tooltip>
                                                </TooltipProvider>
                                            </div>
                                        )}

                                        <FileUpload
                                            value={file}
                                            onChange={(f) => setData(key, f)}
                                            accept={['.jpg', '.jpeg', '.png']}
                                            maxSizeMb={2}
                                            error={errors[key]}
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    </FormSection>

                    {company?.logo_url && (
                        <div className="rounded-2xl border border-ob-act/30 bg-ob-act/10 p-4 flex items-start gap-3">
                            <Info className="w-4 h-4 text-ob-act shrink-0 mt-0.5" />
                            <div className="flex-1 text-xs text-ob-ink">
                                <p className="font-semibold mb-1">{t('Buat Ulang Favicon')}</p>
                                <p className="mb-2">{t('Setelah mengganti logo, jalankan perintah berikut untuk membuat ulang favicon:')}</p>
                                <code className="block px-3 py-2 bg-ob-card rounded-xl text-xs font-mono text-ob-ink-2 border border-ob-line">
                                    php artisan favicon:generate
                                </code>
                            </div>
                        </div>
                    )}

                    <div className="flex items-center gap-3 pt-4 border-t border-ob-line">
                        <Button type="submit" variant="primary" loading={processing}>
                            {t('Simpan Perubahan')}
                        </Button>
                        {recentlySuccessful && (
                            <span className="text-sm text-ob-pos">{t('Tersimpan')}</span>
                        )}
                    </div>
                </form>
            </SettingsLayout>

            {/* Preview Dialog */}
            <Dialog open={previewAsset !== null} onOpenChange={(o) => !o && setPreviewAsset(null)}>
                <DialogContent size="lg">
                    <DialogHeader>
                        <DialogTitle>
                            {previewAsset ? t(ASSET_META[previewAsset].label) : ''}
                        </DialogTitle>
                    </DialogHeader>
                    {previewAsset && company && (
                        <div className="p-4 bg-ob-inner rounded-2xl">
                            <img
                                src={company[`${previewAsset}_url` as keyof Company] as string}
                                alt={t(ASSET_META[previewAsset].label)}
                                className="w-full max-h-[60vh] object-contain"
                            />
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Delete asset confirm */}
            <ConfirmDialog
                open={deletingAsset !== null}
                onOpenChange={(o) => !o && setDeletingAsset(null)}
                onConfirm={confirmDeleteAsset}
                title={deletingAsset ? t('Hapus {{name}}?', { name: t(ASSET_META[deletingAsset].label) }) : t('Hapus File')}
                description={t('File akan dihapus permanen dari sistem dan tidak dapat dikembalikan.')}
                variant="danger"
                confirmLabel={t('Hapus File')}
                loading={deleteProcessing}
            />
        </>
    );
}

CompanySettings.layout = (page: React.ReactNode) => <AppLayout>{page}</AppLayout>;
