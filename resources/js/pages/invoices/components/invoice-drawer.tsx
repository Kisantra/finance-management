import { KonfirmasiPenerimaan } from '@/components/shared/konfirmasi-penerimaan';
import { router } from '@inertiajs/react';
import { format } from 'date-fns';
import { Check, Hash, Link2, MoreHorizontal, Pencil, Printer, ReceiptText, RotateCcw, Send, Trash2, Wallet, X } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { CurrencyInput } from '@/components/shared/currency-input';
import { AttachmentPreviewButton } from '@/components/shared/file-preview-dialog';
import { FileUpload } from '@/components/shared/file-upload';
import { JournalBox } from '@/components/shared/journal-box';
import { useCan } from '@/hooks/use-can';
import { t } from '@/i18n';
import { api } from '@/lib/api';
import { companyUrl } from '@/lib/company';
import { cents, depositAccountFor, foreignPaidBefore, paidBefore, paymentJournal, settledAtInvoiceRate } from '@/lib/journal';
import { cn, toastError, toastErrors, toLocalIso } from '@/lib/utils';
import { InvoicePaper, type PaperZoom } from './invoice-paper';
import { BTN, dateTime, DebitNoteChip, dueInfo, FIELD, InvoiceStatusPill, longDate, OverdueChip, rp, rpSen, SumRow, SURFACE, usd } from './ob';
import { DIALOG, DialogHead, InvoiceNumberDialog } from './invoice-number-dialog';
import { PrintInvoiceDialog, type CompanyTemplate, type CustomTemplate, type PrintImages } from './print-invoice-dialog';

/* ─────────────────────────────────── types ─── */

interface Payment {
    id: number;
    /** Rupiah yang masuk ke rekening (tagihan USD: USD × kurs saat diterima). */
    amount: number;
    /** Tagihan USD: USD yang diterima dan kurs saat diterima; null untuk tagihan Rupiah. */
    foreign_amount: number | null;
    exchange_rate: number | null;
    payment_date: string;
    payment_method: 'cash' | 'bank_transfer';
    bank_account_id: number | null;
    bank_account_name: string | null;
    reference_number: string | null;
    attachment_name: string | null;
    attachment_url: string | null;
    created_at: string | null;
}

export interface InvoiceDetail {
    id: number;
    invoice_number: string | null;
    next_invoice_number: string | null;
    document_type: 'invoice' | 'debit_note';
    document_code: string | null;
    /** Debit Note talangan: semua item talangan (tanpa PPN, bukan pendapatan). false = invoice / Debit Note tagihan jasa. */
    is_pass_through: boolean;
    status: 'draft' | 'sent' | 'partially_paid' | 'paid';
    issue_date: string;
    due_date: string;
    subtotal: number;
    discount_amount: number;
    discount_type: string | null;
    discount_value: number | null;
    discount_reason: string | null;
    /** null = invoice sebelum fitur PPN; 0 = tanpa PPN. */
    ppn_rate: number | null;
    ppn_amount: number;
    /** Potongan PPh 23 oleh klien; null/0 = tidak dipotong. total_amount sudah dikurangi potongan ini. */
    pph_rate: number | null;
    pph_amount: number;
    total_amount: number;
    amount_paid: number;
    amount_remaining: number;
    /** Tagihan USD: utang klien `total_foreign`, terbayar & sisa dalam USD, kurs invoice untuk menilai Rupiahnya. */
    currency: 'IDR' | 'USD';
    exchange_rate: number | null;
    total_foreign: number | null;
    foreign_paid: number | null;
    foreign_remaining: number | null;
    /** Σ item titipan pajak / talangan — untuk pratinjau jurnal pembayaran ("titipan dulu"). */
    tax_deposit_total: number;
    faktur: string | null;
    created_at: string | null;
    updated_at: string | null;
    rollbackable: boolean;
    custom_templates: CustomTemplate[];
    company_template: CompanyTemplate | null;
    print_images: PrintImages;
    client: { id: number; name: string; type: string; email: string | null; NPWP: string | null; address: string | null };
    items: Array<{
        id: number;
        client_id: number | null;
        client_name: string | null;
        service_name: string;
        quantity: number;
        unit: string | null;
        unit_price: number;
        /** Harga USD per unit; null = harga Rupiah. */
        foreign_unit_price: number | null;
        amount: number;
        cogs_amount: number;
        is_tax_deposit: boolean;
    }>;
    payments: Payment[];
}

/** Nominal pembayaran untuk teks: USD (tagihan USD) atau Rupiah. */
function paymentLabel(p: Payment): string {
    return p.foreign_amount !== null ? usd(p.foreign_amount) : rp(p.amount);
}

type LoadState = { kind: 'loading' } | { kind: 'ready'; detail: InvoiceDetail } | { kind: 'missing' } | { kind: 'error'; message: string };

/**
 * Aksi invoice lewat fetch JSON, bukan kunjungan Inertia: redirect back akan mengganti halaman
 * di belakang modal dan membuang hash #invoice/{id}. Galat validasi 422 dikembalikan per field.
 */
async function invoiceAction(url: string, method: 'POST' | 'PUT' | 'DELETE', body?: Record<string, unknown>) {
    const res = await api(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    const errors: Record<string, string> = data.errors
        ? Object.fromEntries(Object.entries(data.errors as Record<string, string[]>).map(([k, v]) => [k, v[0]]))
        : res.ok
          ? {}
          : { _: data.message ?? t('Server membalas {{status}}.', { status: res.status }) };
    return { ok: res.ok, message: data.message as string | undefined, errors };
}

function qty(n: number): string {
    return Number.isInteger(n) ? String(n) : String(n).replace('.', ',');
}

/* ─────────────────────────────────── drawer ─── */

interface DrawerProps {
    invoiceId: number | null;
    onClose: () => void;
    /** Data invoice berubah (bayar, terbit, rollback, hapus): segarkan halaman di belakang drawer. */
    onChanged: () => void;
}

export function InvoiceDrawer({ invoiceId, onClose, onChanged }: DrawerProps) {
    const [state, setState] = React.useState<LoadState>({ kind: 'loading' });
    const [tab, setTab] = React.useState<'summary' | 'print'>('summary');
    const [dialog, setDialog] = React.useState<null | 'send' | 'number' | 'pay' | 'print' | 'delete'>(null);
    const { can } = useCan();
    const [editPayment, setEditPayment] = React.useState<Payment | null>(null);
    const [deletePayment, setDeletePayment] = React.useState<Payment | null>(null);
    const [busy, setBusy] = React.useState(false);
    const [attempt, setAttempt] = React.useState(0);

    const load = React.useCallback(async (id: number, signal?: AbortSignal) => {
        try {
            const res = await api(`/invoices/${id}/data`, { signal });
            if (res.status === 404) return setState({ kind: 'missing' });
            if (!res.ok) throw new Error(t('Server membalas {{status}}.', { status: res.status }));
            setState({ kind: 'ready', detail: await res.json() });
        } catch (e) {
            if (signal?.aborted) return;
            console.error('[InvoiceDetail]', e);
            setState({ kind: 'error', message: e instanceof Error ? e.message : t('Periksa koneksi lalu coba lagi.') });
        }
    }, []);

    React.useEffect(() => {
        if (invoiceId == null) return;
        const controller = new AbortController();
        setState({ kind: 'loading' });
        setTab('summary');
        load(invoiceId, controller.signal);
        return () => controller.abort();
    }, [invoiceId, attempt, load]);

    const refresh = () => {
        if (invoiceId != null) load(invoiceId);
        onChanged();
    };

    const detail = state.kind === 'ready' ? state.detail : null;

    const rollback = async () => {
        if (!detail) return;
        setBusy(true);
        const result = await invoiceAction(`/invoices/${detail.id}/rollback`, 'POST').catch(() => null);
        setBusy(false);
        if (!result?.ok) return toastErrors(result?.errors ?? { _: t('Periksa koneksi lalu coba lagi.') }, 'RollbackInvoice');
        toast.success(result.message ?? t('Invoice dikembalikan ke draft.'));
        refresh();
    };

    const destroy = async () => {
        if (!detail) return;
        setBusy(true);
        const result = await invoiceAction(`/invoices/${detail.id}`, 'DELETE').catch(() => null);
        setBusy(false);
        setDialog(null);
        if (!result?.ok) return toastErrors(result?.errors ?? { _: t('Periksa koneksi lalu coba lagi.') }, 'DeleteInvoice');
        toast.success(result.message ?? t('Invoice dihapus.'));
        onChanged();
        onClose();
    };

    const removePayment = async () => {
        if (!deletePayment) return;
        setBusy(true);
        try {
            const res = await api(`/payments/${deletePayment.id}`, { method: 'DELETE' });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) return toastError(data.message ?? t('Pembayaran gagal dihapus ({{status}}).', { status: res.status }));
            toast.success(t('Pembayaran dihapus.'));
            setDeletePayment(null);
            refresh();
        } catch (e) {
            toastError(e instanceof Error ? e.message : t('Pembayaran gagal dihapus.'));
        } finally {
            setBusy(false);
        }
    };

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            toast.success(t('Tautan invoice disalin.'));
        } catch {
            toastError(t('Tautan tidak dapat disalin'), window.location.href);
        }
    };

    const canPay = detail && (detail.status === 'sent' || detail.status === 'partially_paid');
    const rollbackable = detail?.rollbackable ?? false;

    return (
        <>
            <Sheet open={invoiceId != null} onOpenChange={(o) => !o && onClose()}>
                <SheetContent
                    hideClose
                    aria-describedby={undefined}
                    className={cn(SURFACE, 'max-w-[920px] rounded-l-3xl border-l')}
                    onOpenAutoFocus={(e) => e.preventDefault()}
                >
                    <SheetTitle className="sr-only">{detail ? t('Invoice {{number}} — {{client}}', { number: detail.invoice_number ?? t('draft'), client: detail.client.name }) : t('Detail invoice')}</SheetTitle>

                    {/* ── bilah atas ── */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2.5 px-6 pb-3 pt-5">
                        <Button variant="outline" className={BTN.icon} onClick={onClose} aria-label={t('Tutup detail')}>
                            <X className="h-4 w-4" />
                        </Button>
                        {detail && (
                            <>
                                <span className="font-mono text-[13px] text-ob-ink">{detail.invoice_number ?? t('belum bernomor')}</span>
                                {detail.document_type === 'debit_note' && <DebitNoteChip />}
                                <InvoiceStatusPill status={detail.status} />
                                <Button variant="ghost" className="h-8 w-8 rounded-full p-0 text-ob-ink-2 hover:bg-ob-hover hover:text-ob-ink" onClick={copyLink} aria-label={t('Salin tautan invoice')}>
                                    <Link2 className="h-4 w-4" />
                                </Button>
                                <div className="ml-auto flex items-center gap-2">
                                    {detail.invoice_number && (
                                        <Button variant="outline" className={cn(BTN.secondary, 'h-10')} onClick={() => setDialog('print')} icon={<Printer className="h-4 w-4" />}>
                                            {t('Cetak')}
                                        </Button>
                                    )}
                                    {detail.status === 'draft' && (
                                        <Button className={cn(BTN.primary, 'h-10')} onClick={() => setDialog('send')} icon={<Send className="h-4 w-4" />}>
                                            {detail.document_type === 'debit_note' ? t('Terbitkan Debit Note') : t('Terbitkan invoice')}
                                        </Button>
                                    )}
                                    {canPay && (
                                        <Button className={cn(BTN.primary, 'h-10')} onClick={() => { setEditPayment(null); setDialog('pay'); }} icon={<Wallet className="h-4 w-4" />}>
                                            {t('Catat pembayaran', { context: 'invoice' })}
                                        </Button>
                                    )}
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="outline" className={BTN.icon} aria-label={t('Aksi lain')}>
                                                <MoreHorizontal className="h-4 w-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-52">
                                            <DropdownMenuItem onClick={() => router.visit(companyUrl(`/invoices/${detail.id}/edit`))}>
                                                <Pencil className="h-4 w-4" /> {t('Ubah invoice')}
                                            </DropdownMenuItem>
                                            {detail.invoice_number && can('edit invoices') && (
                                                <DropdownMenuItem onClick={() => setDialog('number')}>
                                                    <Hash className="h-4 w-4" /> {t('Ubah nomor')}
                                                </DropdownMenuItem>
                                            )}
                                            {rollbackable && (
                                                <DropdownMenuItem onClick={rollback} disabled={busy}>
                                                    <RotateCcw className="h-4 w-4" /> {t('Kembalikan ke draft')}
                                                </DropdownMenuItem>
                                            )}
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem className="text-ob-late focus:text-ob-late" onClick={() => setDialog('delete')}>
                                                <Trash2 className="h-4 w-4" /> {t('Hapus invoice')}
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </>
                        )}
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8">
                        {state.kind === 'loading' && <DrawerSkeleton />}
                        {state.kind === 'missing' && (
                            <DrawerNotice title={t('Invoice tidak ditemukan')} text={t('Tautan /invoices/{{id}} mengarah ke invoice yang sudah dihapus atau tidak ada. Daftar invoice tetap terbuka.', { id: invoiceId })} action={<Button variant="outline" className={BTN.small} onClick={onClose}>{t('Tutup')}</Button>} />
                        )}
                        {state.kind === 'error' && (
                            <DrawerNotice
                                alert
                                title={t('Invoice #{{id}} tidak dapat dimuat', { id: invoiceId })}
                                text={t('{{message}} Data di daftar tetap benar.', { message: state.message })}
                                action={<Button variant="outline" className={BTN.small} onClick={() => setAttempt((n) => n + 1)}>{t('Coba lagi')}</Button>}
                            />
                        )}
                        {detail && (
                            <DrawerBody
                                detail={detail}
                                tab={tab}
                                onTab={setTab}
                                onEditPayment={(p) => { setEditPayment(p); setDialog('pay'); }}
                                onDeletePayment={setDeletePayment}
                            />
                        )}
                    </div>
                </SheetContent>
            </Sheet>

            {detail && (
                <>
                    <SendDialog open={dialog === 'send'} onOpenChange={(o) => setDialog(o ? 'send' : null)} detail={detail} onSent={refresh} />
                    <EditNumberDialog open={dialog === 'number'} onOpenChange={(o) => setDialog(o ? 'number' : null)} detail={detail} onSaved={refresh} />
                    <PaymentDialog
                        open={dialog === 'pay'}
                        onOpenChange={(o) => { setDialog(o ? 'pay' : null); if (!o) setEditPayment(null); }}
                        detail={detail}
                        payment={editPayment}
                        onSaved={refresh}
                    />
                    <PrintInvoiceDialog
                        open={dialog === 'print'}
                        onOpenChange={(o) => setDialog(o ? 'print' : null)}
                        foreignCurrency={detail.currency === 'USD'}
                        invoiceId={detail.id}
                        invoiceNumber={detail.invoice_number}
                        totalAmount={detail.total_amount}
                        amountPaid={detail.amount_paid}
                        customTemplates={detail.custom_templates}
                        companyTemplate={detail.company_template}
                        printImages={detail.print_images}
                    />
                    <ConfirmDialog
                        open={dialog === 'delete'}
                        onOpenChange={(o) => setDialog(o ? 'delete' : null)}
                        title={t('Hapus invoice')}
                        description={
                            detail.payments.length > 0
                                ? t('Invoice ini sudah punya pembayaran. Hapus pembayarannya terlebih dahulu.')
                                : t('Invoice {{number}} untuk {{client}} akan dihapus permanen beserta semua itemnya.', { number: detail.invoice_number ?? t('draft'), client: detail.client.name })
                        }
                        confirmLabel={t('Hapus invoice')}
                        loading={busy}
                        onConfirm={destroy}
                    />
                </>
            )}
            <ConfirmDialog
                open={!!deletePayment}
                onOpenChange={(o) => !o && setDeletePayment(null)}
                title={t('Hapus pembayaran', { context: 'invoice' })}
                description={deletePayment ? t('Pembayaran {{amount}} tanggal {{date}} akan dihapus dan saldo rekening ikut berkurang.', { amount: rp(deletePayment.amount), date: longDate(deletePayment.payment_date) }) : ''}
                confirmLabel={t('Hapus pembayaran', { context: 'invoice' })}
                loading={busy}
                onConfirm={removePayment}
            />
        </>
    );
}

/* ─────────────────────────────────── isi drawer ─── */

function DrawerBody({
    detail,
    tab,
    onTab,
    onEditPayment,
    onDeletePayment,
}: {
    detail: InvoiceDetail;
    tab: 'summary' | 'print';
    onTab: (t: 'summary' | 'print') => void;
    onEditPayment: (p: Payment) => void;
    onDeletePayment: (p: Payment) => void;
}) {
    const [zoom, setZoom] = React.useState<PaperZoom>('fit');

    const isPassThrough = detail.is_pass_through;
    const services = detail.items.filter((i) => !i.is_tax_deposit);
    const serviceTotal = services.reduce((s, i) => s + i.amount, 0);
    const deposits = detail.items.filter((i) => i.is_tax_deposit).reduce((s, i) => s + i.amount, 0);
    const cogs = services.reduce((s, i) => s + i.cogs_amount, 0);
    // Potongan PPh 23 tidak ditransfer klien tetapi tetap pendapatan (kredit pajak), sama dengan Invoice::gross_profit.
    const grossProfit = detail.total_amount + detail.pph_amount - detail.ppn_amount - deposits - cogs;
    const isForeign = detail.currency === 'USD';
    // Tagihan USD: persen terbayar dari USD (Rupiah yang masuk bergantung kurs saat dibayar).
    const paidPct = isForeign
        ? (detail.total_foreign ?? 0) > 0 ? Math.min(100, Math.round(((detail.foreign_paid ?? 0) / (detail.total_foreign ?? 1)) * 100)) : 0
        : detail.total_amount > 0 ? Math.min(100, Math.round((detail.amount_paid / detail.total_amount) * 100)) : 0;
    const remainingLabel = isForeign ? usd(detail.foreign_remaining ?? 0) : rp(detail.amount_remaining);
    const due = dueInfo(detail.status, detail.due_date);
    const multiClient = new Set(detail.items.map((i) => i.client_id ?? detail.client.id)).size > 1;

    const history = [
        ...detail.payments.map((p) => ({
            at: p.created_at ?? p.payment_date,
            text: p.payment_method === 'cash' ? t('Pembayaran {{amount}} dicatat · tunai', { amount: paymentLabel(p) }) : t('Pembayaran {{amount}} dicatat · transfer', { amount: paymentLabel(p) }),
        })),
        ...(detail.created_at ? [{ at: detail.created_at, text: t('Dibuat sebagai draft') }] : []),
    ].sort((a, b) => b.at.localeCompare(a.at));

    return (
        <div className="flex flex-col gap-5 pt-2">
            <div>
                <h2 className="text-2xl font-semibold leading-tight text-ob-ink">{detail.client.name}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] text-ob-ink-2">
                    <span>{detail.status === 'draft' ? t('Draft bertanggal {{date}}', { date: longDate(detail.issue_date) }) : t('Diterbitkan {{date}}', { date: longDate(detail.issue_date) })}</span>
                    <span>· {t('jatuh tempo {{date}}', { date: longDate(detail.due_date) })}</span>
                    {due.label && detail.status !== 'paid' && (
                        due.overdue ? <OverdueChip label={due.label} /> : <span className={cn('font-semibold', due.tone === 'soon' ? 'text-ob-neg' : 'text-ob-ink-2')}>· {due.label}</span>
                    )}
                </p>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {isForeign ? (
                    <>
                        <Metric label={t('Tagihan USD')} value={usd(detail.total_foreign ?? 0)} sub={t('{{amount}} · kurs {{rate}}', { amount: rp(detail.total_amount), rate: rp(detail.exchange_rate ?? 0) })} />
                        <Metric label={t('Sudah dibayar')} value={usd(detail.foreign_paid ?? 0)} valueClass="text-ob-pos" sub={t('{{percent}}% terbayar', { percent: paidPct })} />
                    </>
                ) : (
                    <>
                        <Metric label={t('Total')} value={rp(detail.total_amount)} />
                        <Metric label={t('Sudah dibayar')} value={rp(detail.amount_paid)} valueClass="text-ob-pos" sub={t('{{percent}}% terbayar', { percent: paidPct })} />
                    </>
                )}
                <Metric label={t('Sisa tagihan')} value={remainingLabel} />
                {isPassThrough ? (
                    <Metric label={t('Talangan')} value={rp(deposits)} sub={t('Diganti klien · bukan pendapatan')} />
                ) : (
                    <Metric label={t('Laba kotor')} value={rp(grossProfit)} valueClass={grossProfit < 0 ? 'text-ob-late' : undefined} sub={t('Pendapatan − HPP')} />
                )}
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-ob-chip" role="progressbar" aria-label={t('Terbayar')} aria-valuenow={paidPct} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-ob-pos" style={{ width: `${paidPct}%` }} />
            </div>

            <SegmentedControl
                variant="pill"
                label={t('Tampilan detail')}
                options={[
                    { value: 'summary' as const, label: t('Ringkasan') },
                    { value: 'print' as const, label: t('Pratinjau cetak') },
                ]}
                value={tab}
                onChange={onTab}
                className="w-auto self-start [&>label]:sr-only"
            />

            {tab === 'print' ? (
                <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between text-[13px] text-ob-ink-2">
                        <span>{t('Template Kisantra · sama dengan PDF unduhan')}</span>
                        <SegmentedControl variant="pill" label={t('Perbesaran kertas')} options={[{ value: 'fit' as const, label: t('Pas lebar') }, { value: 'actual' as const, label: '100%' }]} value={zoom} onChange={setZoom} className="w-auto [&>label]:sr-only [&_button]:h-7 [&_button]:text-xs" />
                    </div>
                    <div className="rounded-2xl bg-ob-inner p-3">
                        {/* updated_at ikut di URL agar PDF dirender ulang setelah invoice berubah */}
                        <InvoicePaper src={companyUrl(`/invoice/${detail.id}/preview?v=${encodeURIComponent(detail.updated_at ?? '')}`)} zoom={zoom} />
                    </div>
                </div>
            ) : (
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_272px]">
                    <div className="flex min-w-0 flex-col gap-5">
                        {/* desain-abaikan: rincian item invoice read-only di drawer: kolom tetap dengan subtotal, bukan tabel data berpaginasi */}
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-ob-line text-left text-xs font-medium text-ob-ink-3">
                                    <th className="py-2 pl-2.5 font-medium">{t('Layanan')}</th>
                                    <th className="py-2 text-right font-medium">{t('Qty')}</th>
                                    <th className="py-2 text-right font-medium">{t('Harga')}</th>
                                    <th className="py-2 pr-2.5 text-right font-medium">{t('Subtotal')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {detail.items.map((item) => (
                                    <tr key={item.id} className={cn('border-b border-ob-line-soft', item.is_tax_deposit && !isPassThrough && 'bg-ob-inner')}>
                                        <td className="py-2.5 pl-2.5">
                                            <span className="flex items-center gap-2 font-medium text-ob-ink">
                                                {item.is_tax_deposit && !isPassThrough && <ReceiptText className="h-4 w-4 shrink-0 text-ob-ink-2" aria-hidden="true" />}
                                                {item.service_name}
                                            </span>
                                            <span className="block text-xs text-ob-ink-2">
                                                {isPassThrough
                                                    ? t('Talangan · bukan pendapatan')
                                                    : item.is_tax_deposit
                                                      ? t('Titipan pajak · bukan pendapatan')
                                                      : t('HPP {{amount}}', { amount: rp(item.cogs_amount).replace('Rp ', '') })}
                                                {multiClient && item.client_name ? ` · ${item.client_name}` : ''}
                                            </span>
                                        </td>
                                        <td className="py-2.5 text-right text-ob-ink-2">{qty(item.quantity)} {item.unit}</td>
                                        <td className="py-2.5 text-right text-ob-ink-2">{item.foreign_unit_price !== null ? usd(item.foreign_unit_price, 4) : rpSen(item.unit_price).replace('Rp ', '')}</td>
                                        <td className="py-2.5 pr-2.5 text-right font-semibold text-ob-ink">{rp(item.amount)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <div className="ml-auto flex w-full max-w-[300px] flex-col gap-1">
                            {isPassThrough ? (
                                <SumRow label={t('Talangan')} value={rp(deposits)} />
                            ) : (
                                <>
                                    <SumRow label={t('Subtotal layanan')} value={rp(serviceTotal)} />
                                    {deposits > 0 && <SumRow label={t('Titipan pajak')} value={rp(deposits)} />}
                                </>
                            )}
                            {detail.discount_amount > 0 && (
                                <SumRow label={detail.discount_reason ? t('Diskon ({{reason}})', { reason: detail.discount_reason }) : t('Diskon')} value={`− ${rp(detail.discount_amount)}`} />
                            )}
                            {detail.ppn_amount > 0 && <SumRow label={t('PPN {{rate}}%', { rate: (detail.ppn_rate ?? 0).toLocaleString('id-ID') })} value={rp(detail.ppn_amount)} />}
                            {detail.pph_amount > 0 && (
                                <SumRow label={t('PPh 23 dipotong klien {{rate}}%', { rate: (detail.pph_rate ?? 0).toLocaleString('id-ID') })} value={`− ${rp(detail.pph_amount)}`} />
                            )}
                            <SumRow label={t('Total')} value={rp(detail.total_amount)} strong className="mt-1 border-t border-ob-line pt-2" />
                            {isForeign && (
                                <SumRow
                                    label={
                                        <>
                                            {t('Tagihan USD')}
                                            <span className="block text-xs font-normal text-ob-ink-3">{t('Kurs invoice {{rate}}', { rate: rp(detail.exchange_rate ?? 0) })}</span>
                                        </>
                                    }
                                    value={usd(detail.total_foreign ?? 0)}
                                    strong
                                />
                            )}
                        </div>

                        <div>
                            <h3 className="mb-2 text-[13px] font-semibold text-ob-ink">{t('Riwayat')}</h3>
                            <ol className="flex flex-col">
                                {history.map((h, i) => (
                                    <li key={i} className="grid grid-cols-[170px_minmax(0,1fr)] gap-3 border-b border-ob-line-soft py-2 text-[13px]">
                                        <span className="text-ob-ink-2">{h.at.length > 10 ? dateTime(h.at) : longDate(h.at)}</span>
                                        <span className="text-ob-ink">{h.text}</span>
                                    </li>
                                ))}
                            </ol>
                        </div>
                    </div>

                    <div className="flex flex-col gap-4">
                        <section className="flex flex-col gap-1 rounded-2xl border border-ob-line bg-ob-inner p-4 text-[13px]">
                            <h3 className="mb-1 text-xs font-semibold text-ob-ink-2">{t('Klien')}</h3>
                            <span className="font-semibold text-ob-ink">{detail.client.name}</span>
                            {detail.client.email && <span className="break-all text-ob-ink-2">{detail.client.email}</span>}
                            {detail.client.NPWP && <span className="text-ob-ink-2">{t('NPWP {{npwp}}', { npwp: detail.client.NPWP })}</span>}
                            {detail.client.address && <span className="text-ob-ink-2">{detail.client.address}</span>}
                            {detail.faktur && (
                                <span className="mt-1 flex items-center gap-1.5 border-t border-ob-line pt-2 text-ob-ink-2">
                                    <ReceiptText className="h-3.5 w-3.5 shrink-0" /> {t('Faktur pajak {{faktur}}', { faktur: detail.faktur })}
                                </span>
                            )}
                        </section>

                        <section className="flex flex-col gap-2 rounded-2xl border border-ob-line bg-ob-inner p-4 text-[13px]">
                            <h3 className="flex items-center justify-between text-xs font-semibold text-ob-ink-2">
                                {t('Pembayaran', { context: 'invoice' })} <span className="font-medium">{t('{{count}} kali', { count: detail.payments.length })}</span>
                            </h3>
                            {detail.payments.length === 0 ? (
                                <p className="py-2 text-ob-ink-2">{detail.status === 'draft' ? t('Terbitkan invoice untuk mulai mencatat pembayaran.') : t('Belum ada pembayaran tercatat.')}</p>
                            ) : (
                                <ul className="flex flex-col">
                                    {detail.payments.map((p) => (
                                        <li key={p.id} className="flex items-start gap-2.5 border-b border-ob-line-soft py-2 last:border-0">
                                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-ob-pos" aria-hidden="true" />
                                            <div className="min-w-0 flex-1">
                                                <p className="font-semibold text-ob-ink">{paymentLabel(p)}</p>
                                                {p.foreign_amount !== null && (
                                                    <p className="text-xs text-ob-ink-2">{t('{{amount}} masuk · kurs {{rate}}', { amount: rp(p.amount), rate: rp(p.exchange_rate ?? 0) })}</p>
                                                )}
                                                <p className="text-xs text-ob-ink-2">
                                                    {longDate(p.payment_date)} · {p.payment_method === 'cash' ? t('Tunai') : t('Transfer')}{p.bank_account_name ? ` · ${p.bank_account_name}` : ''}
                                                </p>
                                                {(p.reference_number || p.attachment_url) && (
                                                    <p className="flex items-center gap-1 truncate text-xs text-ob-ink-2">
                                                        {p.reference_number && <span className="truncate">{t('Ref {{ref}}', { ref: p.reference_number })}</span>}
                                                        {p.attachment_url && p.attachment_name && (
                                                            <AttachmentPreviewButton url={p.attachment_url} name={p.attachment_name} label={t('bukti')} className="inline-flex items-center gap-1 text-ob-act hover:underline" />
                                                        )}
                                                    </p>
                                                )}
                                            </div>
                                            <Button variant="ghost" className="h-7 w-7 shrink-0 rounded-full p-0 text-ob-ink-3 hover:bg-ob-hover hover:text-ob-ink" aria-label={t('Ubah pembayaran {{amount}}', { amount: paymentLabel(p) })} onClick={() => onEditPayment(p)}>
                                                <Pencil className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button variant="ghost" className="h-7 w-7 shrink-0 rounded-full p-0 text-ob-ink-3 hover:bg-ob-late/10 hover:text-ob-late" aria-label={t('Hapus pembayaran {{amount}}', { amount: paymentLabel(p) })} onClick={() => onDeletePayment(p)}>
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <div className="flex items-center justify-between border-t border-ob-line pt-2.5">
                                <span className="text-ob-ink-2">{t('Sisa tagihan')}</span>
                                <span className="text-sm font-semibold text-ob-ink">{remainingLabel}</span>
                            </div>
                        </section>
                    </div>
                </div>
            )}
        </div>
    );
}

function Metric({ label, value, sub, valueClass }: { label: string; value: string; sub?: string; valueClass?: string }) {
    return (
        <div className="flex min-w-0 flex-col gap-1 rounded-2xl border border-ob-line bg-ob-inner p-4">
            <span className="text-[13px] text-ob-ink-2">{label}</span>
            <span className={cn('truncate text-lg font-semibold text-ob-ink', valueClass)}>{value}</span>
            {sub && <span className="text-xs text-ob-ink-2">{sub}</span>}
        </div>
    );
}

function DrawerNotice({ title, text, action, alert }: { title: string; text: string; action?: React.ReactNode; alert?: boolean }) {
    return (
        <div role={alert ? 'alert' : undefined} className="mt-4 flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-ob-line-strong p-6 text-center">
            {alert && <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ob-late/15 text-[13px] font-bold text-ob-late">!</span>}
            <span className="text-sm font-semibold text-ob-ink">{title}</span>
            <span className="max-w-[360px] text-[13px] leading-relaxed text-ob-ink-2">{text}</span>
            {action}
        </div>
    );
}

function DrawerSkeleton() {
    return (
        <div className="flex flex-col gap-5 pt-2" aria-label={t('Memuat invoice')} aria-busy="true">
            <Skeleton className="h-7 w-72 rounded-lg bg-ob-chip" />
            <Skeleton className="h-4 w-96 rounded-lg bg-ob-chip" />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-[92px] rounded-2xl bg-ob-inner" />
                ))}
            </div>
            {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-11 rounded-xl bg-ob-inner" />
            ))}
        </div>
    );
}

/* ─────────────────────────────────── dialog: kirim ─── */

function SendDialog({ open, onOpenChange, detail, onSent }: { open: boolean; onOpenChange: (o: boolean) => void; detail: InvoiceDetail; onSent: () => void }) {
    const [error, setError] = React.useState<string | null>(null);
    const [sending, setSending] = React.useState(false);

    React.useEffect(() => {
        if (open) setError(null);
    }, [open]);

    const send = async (number: string) => {
        setSending(true);
        const result = await invoiceAction(`/invoices/${detail.id}/send`, 'POST', { invoice_number: number }).catch(() => null);
        setSending(false);
        if (!result?.ok) {
            setError(result?.errors.invoice_number ?? null);
            return toastErrors(result?.errors ?? { _: t('Periksa koneksi lalu coba lagi.') }, 'SendInvoice');
        }
        toast.success(result.message ?? t('Invoice diterbitkan: {{number}}', { number }));
        onOpenChange(false);
        onSent();
    };

    return (
        <InvoiceNumberDialog
            open={open}
            onOpenChange={onOpenChange}
            title={detail.document_type === 'debit_note' ? t('Terbitkan Debit Note') : t('Terbitkan invoice')}
            sub={t('Memberi nomor dan mengubah status menjadi Terbit. Klien tidak menerima email otomatis; unduh PDF setelah terbit.')}
            confirmLabel={detail.document_type === 'debit_note' ? t('Terbitkan Debit Note') : t('Terbitkan invoice')}
            suggested={detail.next_invoice_number ?? ''}
            clientName={detail.client.name}
            total={detail.total_amount}
            submitting={sending}
            error={error}
            onClearError={() => setError(null)}
            onConfirm={send}
        />
    );
}

/* ─────────────────────────────────── dialog: ubah nomor ─── */

/** Ganti nomor invoice yang sudah terbit tanpa kembali ke draft; nomor sama = tutup tanpa permintaan. */
function EditNumberDialog({ open, onOpenChange, detail, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; detail: InvoiceDetail; onSaved: () => void }) {
    const [error, setError] = React.useState<string | null>(null);
    const [saving, setSaving] = React.useState(false);
    const current = detail.invoice_number ?? '';

    React.useEffect(() => {
        if (open) setError(null);
    }, [open]);

    const save = async (number: string) => {
        if (number === current) return onOpenChange(false);
        setSaving(true);
        const result = await invoiceAction(`/invoices/${detail.id}/number`, 'PUT', { invoice_number: number }).catch(() => null);
        setSaving(false);
        if (!result?.ok) {
            setError(result?.errors.invoice_number ?? null);
            return toastErrors(result?.errors ?? { _: t('Periksa koneksi lalu coba lagi.') }, 'UpdateInvoiceNumber');
        }
        toast.success(result.message ?? t('Nomor diubah menjadi {{number}}', { number }));
        onOpenChange(false);
        onSaved();
    };

    return (
        <InvoiceNumberDialog
            open={open}
            onOpenChange={onOpenChange}
            title={t('Ubah nomor')}
            sub={t('Status, item, dan pembayaran tidak berubah. PDF yang sudah dikirim ke klien masih memakai nomor lama.')}
            confirmLabel={t('Simpan nomor')}
            icon={<Check className="h-4 w-4" />}
            suggested={current}
            hint={t('Harus unik. Nomor berikutnya melanjutkan nomor urut tertinggi di periodenya.')}
            resetLabel={t('Kembalikan nomor semula')}
            clientName={detail.client.name}
            total={detail.total_amount}
            submitting={saving}
            error={error}
            onClearError={() => setError(null)}
            onConfirm={save}
        />
    );
}

/* ─────────────────────────────────── dialog: pembayaran ─── */

interface PaymentForm {
    amount: number;
    /** Tagihan USD: USD yang diterima & kurs saat diterima; Rupiahnya = USD × kurs (dihitung server). */
    foreign_amount: number;
    exchange_rate: number;
    payment_date: string;
    payment_method: 'bank_transfer' | 'cash';
    bank_account_id: number | null;
    reference_number: string;
    attachment: File | null;
    remove_attachment: boolean;
}

function PaymentDialog({
    open,
    onOpenChange,
    detail,
    payment,
    onSaved,
}: {
    open: boolean;
    onOpenChange: (o: boolean) => void;
    detail: InvoiceDetail;
    payment: Payment | null;
    onSaved: () => void;
}) {
    const isForeign = detail.currency === 'USD';
    const remaining = detail.amount_remaining + (payment?.amount ?? 0);
    // Tagihan USD: sisa dalam USD (sen), termasuk pembayaran yang sedang diubah.
    const remainingUsd = isForeign ? (cents(detail.foreign_remaining) + cents(payment?.foreign_amount)) / 100 : 0;
    const blank = () => blankPayment(remaining, remainingUsd, detail.exchange_rate ?? 0);
    const [form, setForm] = React.useState<PaymentForm>(blank);
    const [errors, setErrors] = React.useState<Record<string, string>>({});
    const [saving, setSaving] = React.useState(false);
    const [accounts, setAccounts] = React.useState<{ label: string; value: number; journal_name: string }[]>([]);
    const [preset, setPreset] = React.useState<'full' | 'half' | 'custom'>('full');
    const amountRef = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => {
        if (!open) return;
        setErrors({});
        setPreset(payment ? 'custom' : 'full');
        setForm(
            payment
                ? {
                      amount: payment.amount,
                      foreign_amount: payment.foreign_amount ?? 0,
                      exchange_rate: payment.exchange_rate ?? detail.exchange_rate ?? 0,
                      payment_date: payment.payment_date,
                      payment_method: payment.payment_method,
                      bank_account_id: payment.bank_account_id,
                      reference_number: payment.reference_number ?? '',
                      attachment: null,
                      remove_attachment: false,
                  }
                : blank(),
        );
        api('/api/bank-accounts')
            .then((r) => r.json())
            .then(setAccounts)
            .catch((e) => console.error('[BankAccounts]', e));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- blank() hanya membaca sisa & kurs di bawah ini
    }, [open, payment, remaining, remainingUsd]);

    const set = <K extends keyof PaymentForm>(key: K, value: PaymentForm[K]) => setForm((f) => ({ ...f, [key]: value }));

    // Tagihan USD: nominal yang diisi USD; Rupiah yang masuk = USD × kurs saat diterima (PaymentController::nominal).
    const amountKey = isForeign ? 'foreign_amount' : 'amount';
    const full = isForeign ? remainingUsd : remaining;
    const half = isForeign ? Math.round(remainingUsd * 50) / 100 : Math.round(remaining / 2);
    const entered = isForeign ? form.foreign_amount : form.amount;
    const rupiah = isForeign ? Math.round(form.foreign_amount * form.exchange_rate) : form.amount;

    const choosePreset = (p: 'full' | 'half' | 'custom') => {
        setPreset(p);
        if (p === 'full') set(amountKey, full);
        if (p === 'half') set(amountKey, half);
        if (p === 'custom') {
            set(amountKey, 0);
            requestAnimationFrame(() => amountRef.current?.querySelector('input')?.focus());
        }
    };

    const overMessage = isForeign
        ? cents(form.foreign_amount) > cents(remainingUsd)
            ? t('Melebihi sisa tagihan {{amount}}. Catat kelebihan sebagai transaksi terpisah.', { amount: usd(remainingUsd) })
            : null
        : form.amount > remaining
          ? t('Melebihi sisa tagihan {{amount}}. Catat kelebihan sebagai transaksi terpisah.', { amount: rp(remaining) })
          : null;

    // Pratinjau jurnal "titipan dulu" (cermin JournalService::paymentLines / Invoice::allocatePayments):
    // yang sudah dibayar SEBELUM pembayaran ini dihitung dari daftar pembayaran invoice, urut (tanggal, id).
    // Tagihan USD: dialokasikan dengan kurs invoice dari USD yang diterima; selisihnya ke Selisih Kurs.
    const account = accounts.find((a) => a.value === form.bank_account_id);
    const settle = (foreign: number) => settledAtInvoiceRate(foreign, detail.total_foreign ?? 0, detail.exchange_rate ?? 0, detail.total_amount);
    const usdBefore = isForeign ? foreignPaidBefore(detail.payments, form.payment_date, payment?.id ?? null) : 0;
    const journal = account
        ? paymentJournal(
              account.journal_name,
              rupiah,
              isForeign ? settle(usdBefore) : paidBefore(detail.payments, form.payment_date, payment?.id ?? null),
              detail.tax_deposit_total,
              detail.ppn_amount,
              depositAccountFor(detail.is_pass_through),
              detail.pph_amount,
              detail.total_amount,
              isForeign ? settle(usdBefore + form.foreign_amount) - settle(usdBefore) : null,
          )
        : null;

    const simpan = async (token?: string) => {
        if (overMessage) return;
        setSaving(true);
        setErrors({});
        const fd = new FormData();
        if (token) fd.append('konfirmasi_penerimaan', token);
        if (isForeign) {
            fd.append('foreign_amount', String(form.foreign_amount));
            fd.append('exchange_rate', String(form.exchange_rate));
        } else {
            fd.append('amount', String(form.amount));
        }
        fd.append('payment_date', form.payment_date);
        fd.append('payment_method', form.payment_method);
        if (form.bank_account_id != null) fd.append('bank_account_id', String(form.bank_account_id));
        if (form.reference_number) fd.append('reference_number', form.reference_number);
        if (form.attachment) fd.append('attachment', form.attachment);
        if (payment && form.remove_attachment) fd.append('remove_attachment', '1');

        try {
            const res = await api(payment ? `/payments/${payment.id}` : `/invoices/${detail.id}/payments`, {
                method: 'POST',
                body: fd,
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                const errs: Record<string, string> = data.errors
                    ? Object.fromEntries(Object.entries(data.errors as Record<string, string[]>).map(([k, v]) => [k, v[0]]))
                    : { _: data.message ?? t('Server membalas {{status}}.', { status: res.status }) };
                setErrors(errs);
                if (!errs.penerimaan) toastErrors(errs, 'PaymentSubmit');
                return;
            }
            toast.success(payment ? t('Pembayaran diperbarui.') : t('Pembayaran {{amount}} dicatat.', { amount: isForeign ? usd(form.foreign_amount) : rp(form.amount) }));
            onOpenChange(false);
            onSaved();
        } catch (err) {
            toastError(err instanceof Error ? err.message : t('Pembayaran gagal disimpan.'));
        } finally {
            setSaving(false);
        }
    };

    const chip = (key: 'full' | 'half' | 'custom', label: string) => (
        <Button variant="ghost" size={null}
            type="button"
            aria-pressed={preset === key}
            onClick={() => choosePreset(key)}
            className={cn('whitespace-normal', 
                'h-8 rounded-full border px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ob-act-fill',
                preset === key ? 'border-transparent bg-ob-invert text-ob-invert-ink' : 'border-ob-line text-ob-ink-2 hover:text-ob-ink',
            )}
        >
            {label}
        </Button>
    );

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <KonfirmasiPenerimaan errors={errors} loading={saving} onCancel={() => setErrors({})} onConfirm={simpan} />
            <DialogContent size="lg" hideClose className={DIALOG}>
                <DialogHead
                    title={payment ? t('Ubah pembayaran', { context: 'invoice' }) : t('Catat pembayaran', { context: 'invoice' })}
                    sub={t('{{number}} · sisa {{amount}}', { number: detail.invoice_number ?? t('Draft'), amount: isForeign ? usd(remainingUsd) : rp(remaining) })}
                    onClose={() => onOpenChange(false)}
                />
                <form onSubmit={(e) => { e.preventDefault(); void simpan(); }} className="flex flex-col gap-4">
                    {errors._ && <p role="alert" className="rounded-xl border border-ob-late/35 bg-ob-late/10 px-3 py-2 text-[13px] text-ob-late">{errors._}</p>}
                    <div ref={amountRef}>
                        {isForeign ? (
                            <div className={cn(FIELD, 'grid gap-3 sm:grid-cols-2')}>
                                <CurrencyInput
                                    label={t('Diterima (USD)')}
                                    prefix="USD" // i18n-abaikan: kode mata uang
                                    decimals={2}
                                    value={form.foreign_amount}
                                    onChange={(v) => {
                                        set('foreign_amount', v);
                                        setPreset(cents(v) === cents(full) ? 'full' : cents(v) === cents(half) ? 'half' : 'custom');
                                    }}
                                    error={overMessage ?? errors.foreign_amount}
                                />
                                <CurrencyInput
                                    label={t('Kurs saat diterima (Rp per 1 USD)')}
                                    value={form.exchange_rate}
                                    onChange={(v) => set('exchange_rate', v)}
                                    hint={t('Kurs invoice {{rate}}', { rate: rp(detail.exchange_rate ?? 0) })}
                                    error={errors.exchange_rate}
                                />
                                <p className="text-[13px] text-ob-ink-2 sm:col-span-2">
                                    {t('Masuk ke rekening: {{amount}}', { amount: rp(rupiah) })}
                                </p>
                            </div>
                        ) : (
                            <div className={FIELD}>
                                <CurrencyInput
                                    label={t('Jumlah')}
                                    value={form.amount}
                                    onChange={(v) => {
                                        set('amount', v);
                                        setPreset(v === remaining ? 'full' : v === Math.round(remaining / 2) ? 'half' : 'custom');
                                    }}
                                    error={overMessage ?? errors.amount}
                                />
                            </div>
                        )}
                        <div className="mt-2 flex flex-wrap gap-2">
                            {chip('full', t('Sisa penuh'))}
                            {chip('half', '50%')}
                            {chip('custom', t('Nominal lain'))}
                        </div>
                    </div>
                    <div className={cn(FIELD, 'grid gap-3 sm:grid-cols-2')}>
                        <DatePicker
                            label={t('Tanggal')}
                            value={form.payment_date ? new Date(form.payment_date + 'T00:00:00') : null}
                            onChange={(d) => set('payment_date', d ? format(d, 'yyyy-MM-dd') : '')}
                            clearable={false}
                            error={errors.payment_date}
                        />
                        <Combobox
                            label={t('Rekening tujuan')}
                            options={accounts}
                            value={form.bank_account_id}
                            onChange={(v) => set('bank_account_id', v != null ? Number(v) : null)}
                            placeholder={t('Pilih rekening')}
                            searchPlaceholder={t('Cari rekening...')}
                            clearable={false}
                            error={errors.bank_account_id}
                        />
                    </div>
                    <SegmentedControl
                        variant="pill"
                        label={t('Metode')}
                        options={[
                            { value: 'bank_transfer' as const, label: t('Transfer bank') },
                            { value: 'cash' as const, label: t('Tunai') },
                        ]}
                        value={form.payment_method}
                        onChange={(v) => set('payment_method', v)}
                        error={errors.payment_method}
                        className="[&>label]:text-[13px] [&>label]:text-ob-ink-2"
                    />
                    <JournalBox
                        mode="preview"
                        lines={journal}
                        caption={
                            detail.is_pass_through
                                ? t('Jurnal otomatis dari rekening & Debit Note (talangan, tanpa PPN) · belum buku besar')
                                : t('Jurnal otomatis dari rekening & invoice (titipan pajak dulu, lalu PPN) · belum buku besar')
                        }
                        placeholder={t('Pilih rekening tujuan untuk melihat jurnalnya.')}
                    />
                    <div className={FIELD}>
                        <Input
                            label={t('Nomor referensi')}
                            value={form.reference_number}
                            onChange={(e) => set('reference_number', e.target.value)}
                            placeholder={t('Opsional')}
                            error={errors.reference_number}
                        />
                    </div>
                    <FileUpload
                        value={form.attachment}
                        onChange={(file) => setForm((f) => ({ ...f, attachment: file, remove_attachment: false }))}
                        existingFileName={!form.remove_attachment ? payment?.attachment_name ?? null : null}
                        existingFileUrl={!form.remove_attachment ? payment?.attachment_url ?? null : null}
                        onRemoveExisting={() => setForm((f) => ({ ...f, remove_attachment: true, attachment: null }))}
                        hint={t('Bukti transfer · JPG, PNG, PDF · maks 5 MB')}
                        error={errors.attachment}
                    />
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="ghost" className={BTN.ghost} onClick={() => onOpenChange(false)}>
                            {t('Batal')}
                        </Button>
                        <Button type="submit" className={BTN.primary} loading={saving} disabled={!entered || (isForeign && !form.exchange_rate) || !!overMessage} icon={<Check className="h-4 w-4" />}>
                            {payment ? t('Simpan perubahan') : t('Simpan pembayaran', { context: 'invoice' })}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function blankPayment(remaining: number, remainingUsd = 0, exchangeRate = 0): PaymentForm {
    return {
        amount: Math.max(0, remaining),
        foreign_amount: Math.max(0, remainingUsd),
        exchange_rate: exchangeRate,
        payment_date: toLocalIso(new Date()),
        payment_method: 'bank_transfer',
        bank_account_id: null,
        reference_number: '',
        attachment: null,
        remove_attachment: false,
    };
}
