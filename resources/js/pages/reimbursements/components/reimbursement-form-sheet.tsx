import { usePage } from '@inertiajs/react';
import { Send, Sparkles, X } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { BacaStruk } from '@/components/shared/baca-struk';
import { CurrencyInput } from '@/components/shared/currency-input';
import { FileUpload } from '@/components/shared/file-upload';
import { cn, toastErrors, toLocalIso } from '@/lib/utils';
import { BTN, FIELD, SURFACE } from '@/pages/invoices/components/ob';
import type { SharedProps } from '@/types';
import { rbAction } from './rb';
import { t } from '@/i18n';

export interface CategoryOption {
    label: string;
    value: string;
}

/** Nilai awal saat mengedit (dari endpoint detail). */
export interface ReimbursementFormInitial {
    id: number;
    title: string;
    description: string | null;
    amount: number;
    expense_date: string | null;
    category_input: string;
    attachment_name: string | null;
    attachment_url: string | null;
    status: string;
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    categoryOptions: CategoryOption[];
    /** Null = buat baru. */
    initial: ReimbursementFormInitial | null;
    onSaved: (id: number, action: 'draft' | 'submit') => void;
}

type FormErrors = Partial<Record<'title' | 'description' | 'amount' | 'expense_date' | 'category' | 'attachment' | '_', string>>;

/**
 * Form buat/edit pengajuan. Dikirim lewat fetch multipart (bukan kunjungan Inertia) supaya bisa
 * dibuka dari drawer detail di halaman mana pun tanpa mengganti halaman di belakangnya.
 */
export function ReimbursementFormSheet({ open, onOpenChange, categoryOptions, initial, onSaved }: Props) {
    const isEdit = initial !== null;
    const { aiAktif } = usePage<SharedProps>().props;
    const [title, setTitle] = React.useState('');
    const [description, setDescription] = React.useState('');
    const [amount, setAmount] = React.useState(0);
    const [expenseDate, setExpenseDate] = React.useState<Date | null>(new Date());
    const [category, setCategory] = React.useState<string | null>(null);
    const [file, setFile] = React.useState<File | null>(null);
    const [removeExisting, setRemoveExisting] = React.useState(false);
    const [errors, setErrors] = React.useState<FormErrors>({});
    const [busy, setBusy] = React.useState<null | 'draft' | 'submit'>(null);

    React.useEffect(() => {
        if (!open) return;
        setTitle(initial?.title ?? '');
        setDescription(initial?.description ?? '');
        setAmount(initial?.amount ?? 0);
        setExpenseDate(initial?.expense_date ? new Date(initial.expense_date + 'T00:00:00') : new Date());
        setCategory(initial?.category_input ?? null);
        setFile(null);
        setRemoveExisting(false);
        setErrors({});
    }, [open, initial]);

    const clear = (key: keyof FormErrors) => setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));

    const save = async (action: 'draft' | 'submit') => {
        const body = new FormData();
        body.append('title', title);
        body.append('description', description);
        body.append('amount', String(amount));
        body.append('expense_date', expenseDate ? toLocalIso(expenseDate) : '');
        body.append('category', category ?? '');
        body.append('action', action);
        if (file) body.append('attachment', file);
        if (isEdit) {
            body.append('_method', 'PUT');
            if (removeExisting) body.append('remove_attachment', '1');
        }

        setBusy(action);
        const result = await rbAction(isEdit ? `/reimbursements/${initial.id}` : '/reimbursements', 'POST', body).catch(() => null);
        setBusy(null);

        if (!result) {
            toastErrors({ _: t('Periksa koneksi lalu coba lagi.') }, 'Simpan reimbursement');
            return;
        }
        if (!result.ok) {
            setErrors(result.errors);
            toastErrors(result.errors, 'Simpan reimbursement');
            return;
        }
        toast.success(result.message ?? t('Tersimpan'));
        onOpenChange(false);
        onSaved(result.id ?? initial?.id ?? 0, action);
    };

    const existingName = isEdit && !removeExisting ? initial.attachment_name : null;
    const resubmit = initial?.status === 'rejected';
    const lampiran = (
        <FileUpload
            label={aiAktif ? undefined : t('Bukti / kuitansi (opsional)')}
            hint={
                aiAktif
                    ? t('Unggah foto atau PDF struk: AI mengisi judul, nominal, tanggal, dan kategori untuk Anda periksa. JPG, PNG, atau PDF, maksimal 5 MB.')
                    : t('JPG, PNG, atau PDF, maksimal 5 MB.')
            }
            value={file}
            onChange={(f) => {
                setFile(f);
                clear('attachment');
            }}
            accept={['.jpg', '.jpeg', '.png', '.pdf']}
            maxSizeMb={5}
            error={errors.attachment}
            existingFileName={existingName}
            existingFileUrl={existingName ? initial?.attachment_url : null}
            onRemoveExisting={() => setRemoveExisting(true)}
        />
    );

    return (
        <Sheet open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
            <SheetContent hideClose className={cn(SURFACE, 'max-w-[560px] rounded-l-3xl border-l')} onOpenAutoFocus={(e) => e.preventDefault()}>
                <div className="flex shrink-0 items-start gap-3 px-6 pb-4 pt-5">
                    <div className="min-w-0 flex-1">
                        <SheetTitle className="pr-0 text-xl font-semibold text-ob-ink dark:text-ob-ink">{isEdit ? t('Ubah pengajuan') : t('Buat pengajuan')}</SheetTitle>
                        <SheetDescription className="mt-1 text-[13px] text-ob-ink-2 dark:text-ob-ink-2">
                            {resubmit
                                ? t('Perbaiki sesuai catatan peninjau, lalu ajukan ulang.')
                                : t('Catat biaya yang Anda bayar lebih dulu untuk keperluan kantor.')}
                        </SheetDescription>
                    </div>
                    <Button variant="outline" className={BTN.icon} onClick={() => onOpenChange(false)} aria-label={t('Tutup form')} disabled={!!busy}>
                        <X className="h-4 w-4" />
                    </Button>
                </div>

                <form
                    id="reimbursement-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        save('submit');
                    }}
                    className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 pb-6"
                >
                    {/* AI aktif: bukti diunggah lebih dulu (paling atas) supaya struknya mengisi formulir di bawahnya. */}
                    {aiAktif && (
                        <div>
                            <div className="mb-1.5 flex flex-wrap items-center gap-2">
                                <Label>{t('Bukti / kuitansi (opsional)')}</Label>
                                <Badge variant="outline" size="sm" className="gap-1">
                                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                                    {t('Isi otomatis dengan AI')}
                                </Badge>
                            </div>
                            {lampiran}
                            {/* Usulan isian dari foto/PDF struk; masuk ke formulir hanya lewat "Isi ke formulir". */}
                            <BacaStruk
                                berkas={file}
                                kosong={amount === 0 && title.trim() === ''}
                                untuk="reimbursement"
                                labelKategori={(k) => categoryOptions.find((o) => o.value === k)?.label ?? null}
                                onIsi={(h) => {
                                    if (h.keterangan) {
                                        setTitle(h.keterangan.slice(0, 255));
                                        clear('title');
                                    }
                                    if (h.total !== null) {
                                        setAmount(h.total);
                                        clear('amount');
                                    }
                                    if (h.tanggal) {
                                        setExpenseDate(new Date(h.tanggal + 'T00:00:00'));
                                        clear('expense_date');
                                    }
                                    if (h.kategori !== null) {
                                        setCategory(String(h.kategori));
                                        clear('category');
                                    }
                                }}
                            />
                        </div>
                    )}

                    {/* FIELD menata ulang semua tombol di dalamnya, jadi FileUpload sengaja di luar. */}
                    <div className={cn(FIELD, 'flex flex-col gap-5')}>
                    <Input
                        id="rb-title"
                        label={t('Judul')}
                        value={title}
                        onChange={(e) => {
                            setTitle(e.target.value);
                            clear('title');
                        }}
                        error={errors.title}
                        placeholder={t('cth. Taksi ke kantor klien')}
                        maxLength={255}
                    />
                    <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
                        <CurrencyInput
                            label={t('Nominal')}
                            value={amount}
                            onChange={(v) => {
                                setAmount(v);
                                clear('amount');
                            }}
                            error={errors.amount}
                        />
                        <DatePicker
                            label={t('Tanggal pengeluaran')}
                            value={expenseDate}
                            onChange={(d) => {
                                setExpenseDate(d);
                                clear('expense_date');
                            }}
                            error={errors.expense_date}
                            clearable={false}
                        />
                    </div>
                    <Combobox
                        label={t('Kategori')}
                        options={categoryOptions}
                        value={category}
                        onChange={(v) => {
                            setCategory(v ? String(v) : null);
                            clear('category');
                        }}
                        placeholder={t('Pilih kategori biaya')}
                        error={errors.category}
                    />
                    <Textarea
                        id="rb-description"
                        label={t('Keterangan (opsional)')}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        error={errors.description}
                        placeholder={t('Untuk apa biaya ini, siapa yang terlibat…')}
                        rows={3}
                        maxLength={1000}
                    />
                    </div>
                    {!aiAktif && lampiran}
                </form>

                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-ob-line px-6 py-4">
                    <Button type="button" variant="ghost" className={BTN.ghost} onClick={() => onOpenChange(false)} disabled={!!busy}>
                        {t('Batal')}
                    </Button>
                    {!resubmit && (
                        <Button type="button" variant="outline" className={BTN.secondary} onClick={() => save('draft')} loading={busy === 'draft'} disabled={!!busy}>
                            {t('Simpan draft')}
                        </Button>
                    )}
                    <Button type="submit" form="reimbursement-form" className={BTN.primary} loading={busy === 'submit'} disabled={!!busy} icon={<Send className="h-4 w-4" />}>
                        {resubmit ? t('Ajukan ulang') : t('Ajukan')}
                    </Button>
                </div>
            </SheetContent>
        </Sheet>
    );
}
