import { router, useForm } from '@inertiajs/react';
import axios from 'axios';
import { Paperclip, Scale, Trash2 } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { CurrencyInput } from '@/components/shared/currency-input';
import { FileUpload } from '@/components/shared/file-upload';
import { JournalBox } from '@/components/shared/journal-box';
import { useCan } from '@/hooks/use-can';
import { t } from '@/i18n';
import { cashJournal, JOURNAL_ACCOUNTS, splitCashJournal } from '@/lib/journal';
import { cn, formatCurrency, formatDate, toastErrors, toLocalIso } from '@/lib/utils';
import * as bankTransactionsRoutes from '@/routes/bank-transactions';
import * as cashFlowRoutes from '@/routes/cash-flow';
import type { AccountPickerItem } from '../../bank-accounts/types';
import { bankNameLabel } from '../../bank-accounts/types';
import type { AdjustmentRow } from '../types';

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    accounts: AccountPickerItem[];
    /** Penyesuaian yang dilihat/diubah; null = catat penyesuaian baru. */
    row: AdjustmentRow | null;
}

interface AdjustmentForm {
    _method: 'post' | 'put';
    bank_account_id: number | null;
    adjustment_date: string;
    expected_balance: number;
    description: string;
    attachment: File | null;
    remove_attachment: boolean;
}

const signedAmount = (row: AdjustmentRow) => (row.transaction_type === 'credit' ? row.amount : -row.amount);

/**
 * Catat / lihat / ubah / hapus penyesuaian saldo. Pengguna mengetik SALDO SEHARUSNYA per tanggal;
 * saldo tercatat per tanggal itu datang dari server (BankAccount::balanceAsOf, tanpa baris yang sedang
 * diubah) dan selisihnya hanya tampilan — server menghitung ulang sendiri saat menyimpan.
 */
export function AdjustmentDialog({ open, onOpenChange, accounts, row }: Props) {
    const { can } = useCan();
    const isEdit = row !== null;
    const canEdit = !isEdit ? can('create transfer') : can('edit transfer');
    const canDelete = isEdit && can('delete transfer');

    const { data, setData, post, processing, errors, clearErrors } = useForm<AdjustmentForm>({
        _method: 'post',
        bank_account_id: null,
        adjustment_date: toLocalIso(new Date()),
        expected_balance: 0,
        description: '',
        attachment: null,
        remove_attachment: false,
    });
    const [touched, setTouched] = React.useState(false);
    const [recorded, setRecorded] = React.useState<number | null>(null);
    const [loadingBalance, setLoadingBalance] = React.useState(false);
    const [deleteOpen, setDeleteOpen] = React.useState(false);
    const [deleting, setDeleting] = React.useState(false);
    const seeded = React.useRef(false);

    React.useEffect(() => {
        if (!open) return;
        seeded.current = false;
        setRecorded(null);
        setTouched(isEdit);
        setData({
            _method: isEdit ? 'put' : 'post',
            bank_account_id: row?.account.id ?? null,
            adjustment_date: row?.transaction_date ?? toLocalIso(new Date()),
            expected_balance: 0,
            description: row?.description ?? '',
            attachment: null,
            remove_attachment: false,
        });
        clearErrors();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, row?.id]);

    React.useEffect(() => {
        if (!open || !data.bank_account_id || !data.adjustment_date) {
            setRecorded(null);
            return;
        }
        let cancelled = false;
        setLoadingBalance(true);
        axios
            .get<{ balance: number }>(cashFlowRoutes.adjustmentBalance.url(), {
                params: { account: data.bank_account_id, date: data.adjustment_date, exclude: row?.id },
            })
            .then((res) => {
                if (cancelled) return;
                setRecorded(res.data.balance);
                // Ubah: saldo seharusnya awal = saldo tanpa baris ini + selisih yang tersimpan.
                if (row && !seeded.current) {
                    seeded.current = true;
                    setData('expected_balance', res.data.balance + signedAmount(row));
                }
            })
            .catch(() => !cancelled && setRecorded(null))
            .finally(() => !cancelled && setLoadingBalance(false));
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, data.bank_account_id, data.adjustment_date, row?.id]);

    const account = accounts.find((a) => a.id === data.bank_account_id);
    const difference = touched && recorded !== null ? data.expected_balance - recorded : null;
    const counter = React.useMemo(() => {
        const saved = row ? splitCashJournal(row.journal, row.transaction_type) : null;
        return saved?.counter ?? t(JOURNAL_ACCOUNTS.adjustment);
    }, [row]);
    const accountName = row?.account.journal_name ?? account?.journal_name;
    const journal =
        difference !== null && difference !== 0 && accountName
            ? cashJournal(difference > 0 ? 'credit' : 'debit', accountName, Math.abs(difference), counter)
            : null;
    const changed = !isEdit || difference !== signedAmount(row);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const url = isEdit
            ? bankTransactionsRoutes.updateAdjustment.url({ bankTransaction: row.id })
            : bankTransactionsRoutes.storeAdjustment.url();
        post(url, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                toast.success(isEdit ? t('Penyesuaian saldo berhasil diperbarui.') : t('Penyesuaian saldo berhasil dicatat.'));
                onOpenChange(false);
            },
            onError: (errs) => toastErrors(errs, 'Gagal menyimpan penyesuaian'),
        });
    };

    const handleDelete = () => {
        if (!row) return;
        setDeleting(true);
        router.delete(bankTransactionsRoutes.destroy.url({ bankTransaction: row.id }), {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(t('Penyesuaian saldo berhasil dihapus.'));
                setDeleteOpen(false);
                onOpenChange(false);
            },
            onError: (errs) => toastErrors(errs, 'Gagal menghapus penyesuaian'),
            onFinish: () => setDeleting(false),
        });
    };

    const accountOptions = accounts.map((a) => ({ value: a.id, label: `${a.account_name} — ${bankNameLabel(a.bank_name, a.type)}` }));
    const formId = 'adjustment-form';

    return (
        <>
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent size="lg">
                    <DialogHeader>
                        <div className="flex items-center gap-4 py-2">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-ob-chip text-ob-ink-2">
                                <Scale className="h-6 w-6" aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                                <DialogTitle className="text-xl font-semibold text-ob-ink">
                                    {isEdit ? t('Rincian Penyesuaian Saldo') : t('Catat Penyesuaian Saldo')}
                                </DialogTitle>
                                <p className="mt-0.5 text-sm text-ob-ink-2">
                                    {isEdit
                                        ? row.category_label
                                        : t('Samakan saldo di aplikasi dengan rekening koran atau hitung fisik kas.')}
                                </p>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="space-y-4 px-6 pb-5 pt-2">
                        {isEdit && (
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ob-ink-2">
                                <span className="font-medium text-ob-ink">{row.account.account_name}</span>
                                <Badge variant={row.transaction_type === 'credit' ? 'green' : 'red'}>
                                    {row.transaction_type === 'credit' ? t('Menambah saldo') : t('Mengurangi saldo')}
                                </Badge>
                                <span className="tabular-nums font-semibold text-ob-ink">{formatCurrency(row.amount)}</span>
                                {row.created_by_name && <span>{t('Diinput oleh {{name}}', { name: row.created_by_name })}</span>}
                            </div>
                        )}

                        {canEdit ? (
                            <form id={formId} onSubmit={handleSubmit} className="space-y-4">
                                {isEdit ? (
                                    <p className="text-xs text-ob-ink-3">
                                        {t('Rekening tidak bisa diubah. Salah rekening? Hapus penyesuaian ini lalu catat ulang.')}
                                    </p>
                                ) : (
                                    <Combobox
                                        label={t('Rekening *')}
                                        options={accountOptions}
                                        value={data.bank_account_id ?? undefined}
                                        onChange={(v) => setData('bank_account_id', v ? Number(v) : null)}
                                        placeholder={t('Pilih rekening')}
                                        error={errors.bank_account_id}
                                    />
                                )}

                                <DatePicker
                                    mode="single"
                                    label={t('Tanggal *')}
                                    value={data.adjustment_date ? new Date(data.adjustment_date + 'T00:00:00') : null}
                                    onChange={(d) => setData('adjustment_date', d ? toLocalIso(d) : '')}
                                    clearable={false}
                                    error={errors.adjustment_date}
                                />

                                <CurrencyInput
                                    label={t('Saldo seharusnya *')}
                                    value={data.expected_balance}
                                    onChange={(v) => {
                                        setTouched(true);
                                        setData('expected_balance', v);
                                    }}
                                    hint={t('Saldo menurut rekening koran atau hitungan fisik kas pada tanggal di atas.')}
                                    error={errors.expected_balance}
                                />

                                <BalanceSummary
                                    date={data.adjustment_date}
                                    recorded={recorded}
                                    loading={loadingBalance}
                                    difference={difference}
                                    hasAccount={data.bank_account_id !== null}
                                />

                                <Textarea
                                    label={t('Keterangan / alasan *')}
                                    value={data.description}
                                    onChange={(e) => setData('description', e.target.value)}
                                    placeholder={t('Misal: Selisih hitung fisik kas akhir bulan')}
                                    rows={2}
                                    className="min-h-0"
                                    error={errors.description}
                                />

                                <FileUpload
                                    label={t('Lampiran')}
                                    value={data.attachment}
                                    onChange={(f) => {
                                        setData('attachment', f);
                                        if (f) setData('remove_attachment', false);
                                    }}
                                    accept={['.pdf', '.jpg', '.jpeg', '.png']}
                                    maxSizeMb={5}
                                    existingFileName={isEdit && !data.remove_attachment ? (row.attachment_name ?? undefined) : undefined}
                                    existingFileUrl={isEdit && !data.remove_attachment ? (row.attachment_url ?? undefined) : undefined}
                                    onRemoveExisting={() => setData('remove_attachment', true)}
                                    error={errors.attachment}
                                />

                                <JournalBox
                                    mode={changed ? 'preview' : 'saved'}
                                    lines={changed ? journal : row?.journal}
                                    placeholder={t('Isi rekening, tanggal, dan saldo seharusnya untuk melihat jurnalnya.')}
                                />
                            </form>
                        ) : (
                            row && (
                                <div className="space-y-4">
                                    <dl className="space-y-3 text-sm">
                                        <ReadField label={t('Tanggal')}>{formatDate(row.transaction_date)}</ReadField>
                                        <ReadField label={t('Keterangan / alasan')}>{row.description || '—'}</ReadField>
                                    </dl>
                                    {row.attachment_url && (
                                        <a
                                            href={row.attachment_url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1.5 text-sm text-ob-act hover:underline"
                                        >
                                            <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                                            {row.attachment_name ?? t('Lihat Lampiran')}
                                        </a>
                                    )}
                                    <JournalBox lines={row.journal} />
                                </div>
                            )
                        )}
                    </div>

                    <DialogFooter>
                        {canDelete && (
                            <Button type="button" variant="red" size="md" onClick={() => setDeleteOpen(true)} disabled={processing} className="sm:mr-auto">
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                                {t('Hapus')}
                            </Button>
                        )}
                        <Button type="button" variant="zinc" size="md" onClick={() => onOpenChange(false)} disabled={processing}>
                            {canEdit ? t('Batal') : t('Tutup')}
                        </Button>
                        {canEdit && (
                            <Button
                                form={formId}
                                type="submit"
                                variant="primary"
                                size="md"
                                loading={processing}
                                disabled={processing || difference === null || difference === 0}
                            >
                                {isEdit ? t('Simpan Perubahan') : t('Simpan Penyesuaian')}
                            </Button>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                title={t('Hapus penyesuaian saldo?')}
                description={t('Saldo rekening kembali seperti sebelum penyesuaian ini. Tindakan ini tidak dapat dibatalkan.')}
                loading={deleting}
                onConfirm={handleDelete}
            />
        </>
    );
}

interface BalanceSummaryProps {
    date: string;
    recorded: number | null;
    loading: boolean;
    difference: number | null;
    hasAccount: boolean;
}

function BalanceSummary({ date, recorded, loading, difference, hasAccount }: BalanceSummaryProps) {
    const tone = difference === null || difference === 0 ? 'text-ob-ink' : difference > 0 ? 'text-ob-pos' : 'text-ob-late';
    return (
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-ob-line bg-ob-inner p-4 sm:grid-cols-2" aria-live="polite">
            <div>
                <p className="text-xs text-ob-ink-3">{date ? t('Saldo tercatat per {{date}}', { date: formatDate(date) }) : t('Saldo tercatat')}</p>
                <p className="mt-1 text-sm font-semibold tabular-nums text-ob-ink">
                    {recorded !== null ? formatCurrency(recorded) : loading ? t('Menghitung…') : hasAccount ? '—' : t('Pilih rekening dulu')}
                </p>
            </div>
            <div>
                <p className="text-xs text-ob-ink-3">{t('Selisih', { context: 'penyesuaian' })}</p>
                <p className={cn('mt-1 text-sm font-semibold tabular-nums', tone)}>
                    {difference === null
                        ? '—'
                        : difference === 0
                          ? t('Tidak ada selisih')
                          : `${difference > 0 ? '+' : '−'} ${formatCurrency(Math.abs(difference))}`}
                </p>
                {difference !== null && difference !== 0 && (
                    <p className="text-xs text-ob-ink-3">{difference > 0 ? t('Menambah saldo') : t('Mengurangi saldo')}</p>
                )}
            </div>
        </div>
    );
}

function ReadField({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div>
            <dt className="text-xs text-ob-ink-3">{label}</dt>
            <dd className="mt-0.5 font-medium text-ob-ink">{children}</dd>
        </div>
    );
}
