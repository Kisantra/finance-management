import { Head, router, useForm } from '@inertiajs/react';
import { format } from 'date-fns';
import { AlignLeft, ArrowLeft, Eye, EyeOff, Plus, ReceiptText, Search, Send, Trash2, X } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { Autocomplete } from '@/components/ui/autocomplete';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { CurrencyInput } from '@/components/shared/currency-input';
import { AppLink } from '@/components/app-link';
import { useCan } from '@/hooks/use-can';
import { t, Trans } from '@/i18n';
import { AppLayout } from '@/layouts/app-layout';
import { api } from '@/lib/api';
import { companyUrl } from '@/lib/company';
import { cn, toastError, toastErrors, toLocalIso } from '@/lib/utils';
import type { SharedProps } from '@/types';
import { InvoiceNumberDialog } from './components/invoice-number-dialog';
import { InvoicePaper, type PaperZoom } from './components/invoice-paper';
import type { CompanyTemplate } from './components/print-invoice-dialog';
import { parseQty } from './components/item-table-helpers';
import { QuickClientDialog } from './components/quick-client-dialog';
import { QuickServiceDialog, type QuickServiceDraft } from './components/quick-service-dialog';
import { BTN, CARD, FIELD, FIELD_SM, readPref, rp, rpSen, SumRow, SURFACE, usd, writePref } from './components/ob';
import { Label } from '@/components/ui/label';

/* ─────────────────────────────────── types ─── */

export interface ClientOption {
    id: number;
    name: string;
    email: string | null;
    npwp: string | null;
    type: string;
    /** Penanggung jawab klien = ATTENTION bawaan bila isian ATTENTION dikosongkan. */
    person_in_charge?: string | null;
}

export interface ServiceOption {
    id: number;
    name: string;
    price: number;
    type: string;
}

interface ItemRow {
    client_id: number | null;
    service_name: string;
    /** Keterangan tambahan di bawah nama layanan (boleh beberapa baris); tercetak bila template memakainya. */
    description: string;
    quantity: string;
    unit: string;
    unit_price: number;
    /** Harga USD per unit; null = harga Rupiah. Rupiah baris = jumlah × harga USD × kurs (Invoice::foreignLineAmount). */
    foreign_unit_price: number | null;
    cogs_amount: number;
    is_tax_deposit: boolean;
}

export type DocumentType = 'invoice' | 'debit_note';

export type Currency = 'IDR' | 'USD';

/**
 * Tagihan USD (InvoiceController::formOptions): `enabled` = perusahaan menyalakan "Bisa menagih dalam USD"
 * (Profil perusahaan), `lastRate` = kurs terakhir yang dipakai, sebagai isian awal.
 */
export interface ForeignCurrencyOption {
    enabled: boolean;
    lastRate: number | null;
}

/** Jenis & kode dokumen yang ditawarkan editor (InvoiceController::formOptions). */
export interface DocumentOptions {
    /** Perusahaan punya template Debit Note: editor menawarkan jenis dokumen. */
    debitNote: boolean;
    /** Format nomor memakai {KODE}: editor menawarkan kode jenis. */
    code: boolean;
    /** Kode yang pernah dipakai (paling sering dulu), untuk saran. */
    codes: Array<{ value: string; type: DocumentType }>;
}

export interface InvoiceFormData {
    document_type: DocumentType;
    /**
     * Sifat Debit Note: true = talangan (semua item titipan, tanpa PPN/PPh, bukan pendapatan); false = tagihan
     * jasa yang dihitung seperti invoice. Diabaikan untuk invoice (InvoiceController::resolvePassThrough).
     */
    is_pass_through: boolean;
    /** Kode jenis (FINAL, PNBP, …); ikut ke nomor lewat {KODE}. */
    document_code: string;
    client_id: number | null;
    /** Perihal invoice; tercetak bila template perusahaan memakainya. */
    subject: string;
    /** Baris ATTENTION template perusahaan; kosong = penanggung jawab di data klien. */
    attention: string;
    issue_date: string;
    due_date: string;
    discount_type: 'fixed' | 'percentage';
    discount_value: number;
    discount_reason: string;
    /** PPN hanya bila perusahaan PKP (atau invoice ini sudah ber-PPN). */
    apply_ppn: boolean;
    faktur: string;
    /** Klien memotong PPh 23: total = yang ditransfer klien (DPP + PPN − PPh). */
    apply_pph: boolean;
    /** Tarif PPh 23 seperti diketik ("2", "0,5"); dikirim sebagai angka (toPayload). */
    pph_rate: string;
    /** Mata uang tagihan: USD = klien berutang dalam USD (total ÷ kurs); pembukuan tetap Rupiah. */
    currency: Currency;
    /** Kurs manual Rp per 1 USD (0 = belum diisi); dipakai tagihan USD dan harga USD. */
    exchange_rate: number;
    items: ItemRow[];
}

/** Status PKP perusahaan dari Pengaturan › Profil perusahaan (InvoiceController::formOptions). */
export interface PpnOption {
    enabled: boolean;
    rate: number;
}

/**
 * Potongan PPh 23 (InvoiceController::pphOptions): `enabled` = perusahaan memakainya (Profil perusahaan),
 * `rate` = tarif bawaan, `clients` = keputusan invoice terakhir tiap klien (tarif, atau 0 = tidak dipotong).
 */
export interface PphOption {
    enabled: boolean;
    rate: number;
    clients: Record<number, number>;
}

/** Tarif persen untuk isian ("2", "0,5"). */
export const formatRate = (rate: number) => rate.toLocaleString('id-ID', { maximumFractionDigits: 2 });

interface EditorProps {
    clients: ClientOption[];
    services: ServiceOption[];
    /** Tipe layanan yang sah, untuk pintasan "Simpan sebagai layanan baru". */
    serviceTypes: string[];
    ppn: PpnOption;
    pph: PphOption;
    foreignCurrency: ForeignCurrencyOption;
    documents: DocumentOptions;
    /** Termin jatuh tempo bawaan perusahaan (hari setelah tanggal invoice). */
    defaultDueDays: number;
    /** Ada = perusahaan ini punya template sendiri; pratinjau hanya memakai template itu. */
    companyTemplate?: CompanyTemplate | null;
    /**
     * Ada = mode edit. `ppn_rate`/`pph_rate` = tarif tersimpan bila invoice sudah ber-PPN / dipotong PPh 23;
     * `has_payments` = sudah ada pembayaran, mata uang terkunci (InvoiceController::resolveCurrency).
     */
    invoice?: { id: number; invoice_number: string | null; status: string; ppn_rate: number | null; pph_rate: number | null; has_payments?: boolean; uses_foreign?: boolean };
    initialData?: InvoiceFormData;
}

/* ─────────────────────────────────── konstanta ─── */

/*
 * Tata letak baris item mengikuti lebar kartu Item (container query), bukan lebar layar: editor menyempit
 * saat panel pratinjau terbuka.
 * - ≥ @2xl: tabel dua tingkat sejajar kepala kolom — layanan · qty · harga satuan · subtotal, di bawahnya
 *   opsi baris · satuan · HPP · hapus.
 * - @md–@2xl: layanan selebar baris; qty · satuan × harga = subtotal; opsi baris · HPP · hapus.
 * - < @md (ponsel): bertumpuk.
 */
const ITEM_HEAD = 'hidden gap-2 px-3 text-xs font-medium text-ob-ink-3 @2xl:grid @2xl:grid-cols-[20px_minmax(0,1fr)_76px_132px_108px]';
const ITEM_GRID =
    'grid grid-cols-[20px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-2 gap-y-2.5 @md:grid-cols-[20px_72px_76px_minmax(0,1fr)_auto] @2xl:grid-cols-[20px_minmax(0,1fr)_76px_132px_108px]';
/** Penempatan per tingkat. Kolom memakai `col-[…]` (satu properti grid-column) agar tingkat lebih lebar menimpanya utuh. */
const ITEM_AT = {
    number: 'col-[1] row-start-1',
    service: 'col-[2/span_2] row-start-1 @md:col-[2/span_4] @2xl:col-[2]',
    qty: 'col-[2] row-start-2 @2xl:col-[3] @2xl:row-start-1',
    unit: 'col-[3] row-start-2',
    price: 'col-[2/span_2] row-start-3 @md:col-[4] @md:row-start-2 @2xl:row-start-1',
    amount: 'col-[2] row-start-4 @md:col-[5] @md:row-start-2 @md:text-right @2xl:row-start-1',
    options: 'col-[2/span_2] row-start-5 self-start @md:row-start-3 @2xl:col-[2] @2xl:row-start-2',
    cogs: 'col-[2/span_2] row-start-6 self-start @md:col-[4] @md:row-start-3 @2xl:row-start-2',
    remove: 'col-[3] row-start-4 justify-self-end @md:col-[5] @md:row-start-3 @md:self-start @2xl:row-start-2',
};

/**
 * Akhiran "%" isian persen. `block` + `leading-4`: sebagai teks sebaris, tanda % ikut tinggi baris
 * induknya (24 px) di dalam kotak 16 px dan tampak lebih rendah dari angka.
 */
const PERCENT_SUFFIX = <span className="block text-xs leading-4">%</span>;

const COMMON_UNITS = ['jam', 'hari', 'minggu', 'bulan', 'tahun', 'project', 'paket', 'set', 'lot', 'kali', 'pcs', 'unit', 'lembar', 'kg', 'ton', 'm²', 'm³'];

/** Nama template = nama merek (tetap); hanya "Generik" yang diterjemahkan saat render. */
function templateOptions(companyTemplate: CompanyTemplate | null) {
    if (companyTemplate) return [companyTemplate];
    return [
        { value: 'kisantra-invoice', label: 'Kisantra' },
        { value: 'semesta-invoice', label: 'Semesta' }, // i18n-abaikan: nama template
        { value: 'agsa-invoice', label: 'AGSA' }, // i18n-abaikan: nama template
        { value: 'invoice', label: t('Generik') },
    ];
}

function zoomOptions() {
    return [
        { value: 'fit' as const, label: t('Pas lebar') },
        { value: 'actual' as const, label: '100%' },
    ];
}

/** Cermin Invoice::numberCode() + normalizeDocumentCode(): segmen {KODE} nomor ("INV-FINAL", "DN-PNBP"). */
function numberCode(type: DocumentType, code: string): string {
    const prefix = type === 'debit_note' ? 'DN' : 'INV';
    const clean = code.trim().toUpperCase().replace(/^(INV|DN)-/, '');
    return clean ? `${prefix}-${clean}` : prefix;
}

function emptyItem(): ItemRow {
    return { client_id: null, service_name: '', description: '', quantity: '1', unit: '', unit_price: 0, foreign_unit_price: null, cogs_amount: 0, is_tax_deposit: false };
}

/** Cermin Invoice::foreignLineAmount / buildInvoiceData: Rupiah satu baris (harga USD × kurs, atau harga Rupiah). */
function lineAmount(item: ItemRow, exchangeRate: number): number {
    const qty = parseQty(item.quantity);
    return item.foreign_unit_price !== null && exchangeRate > 0 ? Math.round(qty * item.foreign_unit_price * exchangeRate) : Math.round(item.unit_price * qty);
}


function addDays(iso: string, days: number): string {
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return toLocalIso(d);
}

function toDate(iso: string): Date | null {
    return iso ? new Date(iso + 'T00:00:00') : null;
}

/** Isian editor → payload server (qty "1,5" → "1.5"). Dipakai simpan maupun pratinjau. */
function toPayload(d: InvoiceFormData, multiClient: boolean) {
    return {
        ...d,
        pph_rate: d.pph_rate.trim() === '' ? null : parseQty(d.pph_rate),
        exchange_rate: d.exchange_rate > 0 ? d.exchange_rate : null,
        items: d.items.map((item) => ({
            ...item,
            client_id: multiClient ? item.client_id : null,
            quantity: String(parseQty(item.quantity)),
        })),
    };
}

/* ─────────────────────────────────── pratinjau langsung ─── */

interface PreviewState {
    /** blob: URL PDF pratinjau terbaru. */
    url: string | null;
    number: string | null;
    loading: boolean;
    error: string | null;
}

/** Batas coba ulang otomatis saat server membalas 503 (±2 menit dengan Retry-After 10 detik). */
const PREVIEW_AUTO_RETRY_MAX = 12;

/**
 * Render ulang PDF di server setiap isian berubah (jeda 350 ms, permintaan lama dibatalkan).
 * Server memakai jalur render yang sama dengan tombol Unduh, jadi kertas = berkas ekspor.
 */
function useLivePreview(payload: unknown, enabled: boolean) {
    const [state, setState] = React.useState<PreviewState>({ url: null, number: null, loading: true, error: null });
    const [attempt, setAttempt] = React.useState(0);
    const autoRetries = React.useRef(0);
    const body = JSON.stringify(payload);

    React.useEffect(() => {
        if (!enabled) return;
        const controller = new AbortController();
        let retryTimer: number | undefined;
        setState((s) => ({ ...s, loading: true }));
        const timer = window.setTimeout(async () => {
            try {
                const res = await api('/invoices/preview', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/pdf' },
                    body,
                    signal: controller.signal,
                });
                // 503 = database sedang restart (Watchpost #18): pulih sendiri dalam hitungan detik,
                // jadi pratinjau dicoba lagi setelah Retry-After tanpa menunggu pengguna mengetik.
                if (res.status === 503 && autoRetries.current < PREVIEW_AUTO_RETRY_MAX) {
                    autoRetries.current += 1;
                    const seconds = Math.min(Math.max(Number(res.headers.get('Retry-After')) || 10, 2), 30);
                    retryTimer = window.setTimeout(() => setAttempt((n) => n + 1), seconds * 1000);
                    setState((s) => ({ ...s, loading: false, error: t('Server sedang tidak tersedia. Pratinjau dicoba lagi otomatis.') }));
                    return;
                }
                if (!res.ok) {
                    const data = await res.json().catch(() => null);
                    throw new Error(data?.message ?? t('Server membalas {{status}}.', { status: res.status }));
                }
                autoRetries.current = 0;
                const url = URL.createObjectURL(await res.blob());
                setState((prev) => {
                    // URL lama dilepas setelah kertas baru sempat menggantikannya.
                    if (prev.url) {
                        const old = prev.url;
                        window.setTimeout(() => URL.revokeObjectURL(old), 10_000);
                    }
                    return { url, number: res.headers.get('X-Invoice-Number') || null, loading: false, error: null };
                });
            } catch (e) {
                if (controller.signal.aborted) return;
                console.error('[InvoicePreview]', e);
                setState((s) => ({ ...s, loading: false, error: e instanceof Error ? e.message : t('Pratinjau gagal dimuat.') }));
            }
        }, 350);
        return () => {
            window.clearTimeout(timer);
            window.clearTimeout(retryTimer);
            controller.abort();
        };
    }, [body, enabled, attempt]);

    return { ...state, retry: () => setAttempt((n) => n + 1) };
}

/* ─────────────────────────────────── editor ─── */

export function InvoiceEditor({ clients, services, serviceTypes, ppn, pph, foreignCurrency, documents, defaultDueDays, companyTemplate = null, invoice, initialData }: EditorProps) {
    const isEdit = !!invoice;
    const isDraft = !invoice || invoice.status === 'draft';
    const today = toLocalIso(new Date());

    const initialMulti = !!initialData?.items.some((i) => i.client_id !== null && i.client_id !== initialData.client_id);
    const form = useForm<InvoiceFormData>(
        (initialData && initialMulti
            ? { ...initialData, items: initialData.items.map((i) => ({ ...i, client_id: i.client_id ?? initialData.client_id })) }
            : initialData) ?? {
            document_type: 'invoice',
            is_pass_through: true,
            document_code: '',
            client_id: null,
            subject: '',
            attention: '',
            issue_date: today,
            due_date: addDays(today, defaultDueDays),
            discount_type: 'fixed',
            discount_value: 0,
            discount_reason: '',
            apply_ppn: ppn.enabled,
            faktur: '',
            apply_pph: pph.enabled,
            pph_rate: formatRate(pph.rate),
            currency: 'IDR',
            exchange_rate: foreignCurrency.lastRate ?? 0,
            items: [emptyItem()],
        },
    );
    const { data, setData, errors, processing } = form;
    const { can } = useCan();
    const [savingTerm, setSavingTerm] = React.useState(false);

    const [multiClient, setMultiClient] = React.useState(initialMulti);
    const [discountOpen, setDiscountOpen] = React.useState((initialData?.discount_value ?? 0) > 0);
    const [activeRow, setActiveRow] = React.useState<number | null>(null);
    // Template perusahaan selalu menang atas pilihan tersimpan (pilihan itu bisa berasal dari perusahaan lain).
    const [template, setTemplate] = React.useState<string>(() => {
        if (companyTemplate) return companyTemplate.value;
        const saved: string = readPref('invoice.preview.template', 'kisantra-invoice');
        return saved === 'perusahaan' ? 'kisantra-invoice' : saved;
    });
    const [zoom, setZoom] = React.useState<PaperZoom>('fit');
    const [showPreview, setShowPreview] = React.useState(() => readPref('invoice.preview.visible', '1') === '1');
    const [sheetOpen, setSheetOpen] = React.useState(false);
    const [submitting, setSubmitting] = React.useState<'draft' | 'publish' | null>(null);
    const serviceInputs = React.useRef<(HTMLInputElement | null)[]>([]);
    const focusRow = React.useRef<number | null>(null);

    const previewPayload = { ...toPayload(data, multiClient), template, invoice_id: invoice?.id ?? null, highlight: activeRow };
    const preview = useLivePreview(previewPayload, showPreview || sheetOpen);

    // Klien yang dibuat lewat pintasan "Buat klien baru" ditambahkan di sini (tanpa memuat ulang halaman).
    const [addedClients, setAddedClients] = React.useState<ClientOption[]>([]);
    const [newClientName, setNewClientName] = React.useState<string | null>(null);
    // Tempat klien baru dipilih: null = klien kepala invoice, angka = indeks baris (mode banyak klien).
    const [newClientRow, setNewClientRow] = React.useState<number | null>(null);
    const canCreateClient = can('create clients') && can('view clients');
    const allClients = React.useMemo(
        () => [...clients, ...addedClients.filter((a) => !clients.some((c) => c.id === a.id))].sort((a, b) => a.name.localeCompare(b.name, 'id')),
        [clients, addedClients],
    );
    // Layanan yang disimpan lewat pintasan "Simpan sebagai layanan baru" masuk katalog editor tanpa muat ulang.
    const [addedServices, setAddedServices] = React.useState<ServiceOption[]>([]);
    const [newService, setNewService] = React.useState<(QuickServiceDraft & { row: number }) | null>(null);
    const canCreateService = can('create services') && can('view services');
    const allServices = React.useMemo(
        () => [...services, ...addedServices.filter((a) => !services.some((s) => s.id === a.id))].sort((a, b) => a.name.localeCompare(b.name, 'id')),
        [services, addedServices],
    );
    const selectedClient = allClients.find((c) => c.id === data.client_id);
    const isDebitNote = data.document_type === 'debit_note';
    // Debit Note talangan: semua item titipan tanpa PPN/PPh/HPP. Debit Note tagihan jasa = invoice biasa.
    const isPassThrough = isDebitNote && data.is_pass_through;
    // Jenis & kode membentuk nomor, jadi hanya bisa diganti selama draft (InvoiceController::resolveDocument).
    const documentLocked = !isDraft;
    // Saran: kode jenis dokumen yang sedang dipilih lebih dulu (urutan tetap paling sering dipakai).
    const codeOptions = [...documents.codes]
        .sort((a, b) => Number(b.type === data.document_type) - Number(a.type === data.document_type))
        .filter((c, i, all) => all.findIndex((o) => o.value === c.value) === i)
        .map((c) => ({ value: c.value }));
    const clientOptions = allClients.map((c) => ({ value: c.id, label: c.name }));

    /* ── tagihan USD & harga USD: hanya bila perusahaan menyalakannya, atau invoice ini sudah memakainya ── */
    const foreignAvailable = foreignCurrency.enabled || !!invoice?.uses_foreign;
    const isForeign = data.currency === 'USD';
    const usesForeignPrice = data.items.some((i) => i.foreign_unit_price !== null);
    const currencyLocked = !!invoice?.has_payments;

    /* ── angka (sama dengan InvoiceController::buildInvoiceData) ── */
    const amounts = data.items.map((i) => lineAmount(i, data.exchange_rate));
    const subtotal = amounts.reduce((a, b) => a + b, 0);
    // Debit Note talangan: semua item titipan, sama dengan buildInvoiceData.
    const deposits = isPassThrough ? subtotal : data.items.reduce((s, i, idx) => s + (i.is_tax_deposit ? amounts[idx] : 0), 0);
    const discount = data.discount_type === 'percentage' ? Math.round((subtotal * (data.discount_value || 0)) / 100) : data.discount_value || 0;
    // Invoice yang sudah ber-PPN tetap memakai tarif tersimpannya walau PKP dimatikan.
    const ppnRate = invoice?.ppn_rate ?? (ppn.enabled ? ppn.rate : 0);
    const ppnAmount = !isPassThrough && data.apply_ppn && ppnRate > 0 ? Math.round((Math.max(0, subtotal - deposits - discount) * ppnRate) / 100) : 0;
    // Potongan PPh 23 dari DPP yang sama; total = yang ditransfer klien. Potongannya tetap pendapatan (kredit pajak).
    // Sakelar hanya untuk perusahaan yang memakainya, atau invoice yang sudah dipotong (seperti PPN).
    const pphAvailable = !isPassThrough && (pph.enabled || (invoice?.pph_rate ?? 0) > 0);
    const pphRate = parseQty(data.pph_rate);
    const pphAmount = pphAvailable && data.apply_pph && pphRate > 0 ? Math.round((Math.max(0, subtotal - deposits - discount) * pphRate) / 100) : 0;
    const total = Math.max(0, Math.max(0, subtotal - discount) + ppnAmount - pphAmount);
    // Utang klien dalam USD = total Rupiah ÷ kurs, dibulatkan ke sen (Invoice::foreignTotalFor).
    const totalForeign = isForeign && data.exchange_rate > 0 ? Math.round((total / data.exchange_rate) * 100) / 100 : null;
    const cogs = isPassThrough ? 0 : data.items.reduce((s, i) => s + (i.is_tax_deposit ? 0 : i.cogs_amount || 0), 0);
    const grossProfit = total + pphAmount - ppnAmount - deposits - cogs;
    const pphFinal = Math.round((total + pphAmount - ppnAmount - deposits) * 0.005);
    const termDays = data.issue_date && data.due_date
        ? Math.round((toDate(data.due_date)!.getTime() - toDate(data.issue_date)!.getTime()) / 86_400_000)
        : null;

    /* ── klien: invoice baru mengikuti keputusan PPh 23 invoice terakhir klien itu (InvoiceController::pphOptions) ── */
    const selectClient = (id: number | null) => {
        const clientRate = id !== null ? pph.clients[id] : undefined;
        setData((d) => (isEdit || !pph.enabled
            ? { ...d, client_id: id }
            : {
                  ...d,
                  client_id: id,
                  apply_pph: clientRate === undefined || clientRate > 0,
                  pph_rate: formatRate(clientRate !== undefined && clientRate > 0 ? clientRate : pph.rate),
              }));
    };

    /* ── termin: jatuh tempo = tanggal invoice + N hari, keduanya saling mengikuti ── */
    const validTerm = termDays != null && termDays >= 0 && termDays <= 365 ? termDays : null;
    const setTerm = (days: number) => setData('due_date', addDays(data.issue_date, days));
    const setIssueDate = (iso: string) =>
        setData((d) => ({ ...d, issue_date: iso, due_date: addDays(iso, validTerm ?? defaultDueDays) }));
    const canSetDefaultTerm = !isEdit && can('manage invoice settings') && validTerm !== null && validTerm !== defaultDueDays;
    const saveDefaultTerm = () => {
        if (validTerm === null) return;
        router.put(
            companyUrl('/settings/invoice-numbering/due-days'),
            { days: validTerm },
            {
                preserveScroll: true,
                preserveState: true,
                only: ['defaultDueDays'],
                onStart: () => setSavingTerm(true),
                onSuccess: () => toast.success(t('Termin bawaan disimpan: {{count}} hari', { count: validTerm })),
                onError: (e) => toastErrors(e),
                onFinish: () => setSavingTerm(false),
            },
        );
    };

    /* ── item ── */
    const updateItem = (idx: number, patch: Partial<ItemRow>) =>
        setData('items', data.items.map((item, i) => (i === idx ? { ...item, ...patch } : item)));

    const addItem = (patch: Partial<ItemRow> = {}) => {
        focusRow.current = data.items.length;
        setData('items', [...data.items, { ...emptyItem(), client_id: multiClient ? data.client_id : null, ...patch }]);
    };

    const removeItem = (idx: number) => {
        setData('items', data.items.filter((_, i) => i !== idx));
        setActiveRow(null);
    };

    React.useEffect(() => {
        if (focusRow.current == null) return;
        serviceInputs.current[focusRow.current]?.focus();
        focusRow.current = null;
    }, [data.items.length]);

    const onServiceName = (idx: number, name: string) => {
        const match = allServices.find((s) => s.name === name);
        updateItem(idx, { service_name: name, ...(match && !data.items[idx].unit_price ? { unit_price: match.price } : {}) });
    };

    const toggleMultiClient = (on: boolean) => {
        setMultiClient(on);
        setData('items', data.items.map((i) => ({ ...i, client_id: on ? i.client_id ?? data.client_id : null })));
    };

    /* ── simpan ── */
    // "Simpan & terbitkan" lewat dialog berisi nomor berikutnya (dihitung server untuk klien &
    // tanggal ini). Memilih nomor sendiri butuh `edit invoices`, sama dengan "Terbitkan invoice".
    const [publishOpen, setPublishOpen] = React.useState(false);
    const [suggestedNumber, setSuggestedNumber] = React.useState('');
    const [loadingNumber, setLoadingNumber] = React.useState(false);
    const [numberError, setNumberError] = React.useState<string | null>(null);
    const canChooseNumber = can('edit invoices');

    const submit = (publish: boolean, invoiceNumber?: string) => {
        setSubmitting(publish ? 'publish' : 'draft');
        form.transform((d) => ({ ...toPayload(d, multiClient), publish, ...(invoiceNumber ? { invoice_number: invoiceNumber } : {}) }));
        const options: Parameters<typeof form.post>[1] = {
            preserveScroll: true,
            onSuccess: (page) => {
                setPublishOpen(false);
                const message = (page.props.flash as { success?: string } | undefined)?.success;
                toast.success(message ?? (publish ? t('Invoice diterbitkan.') : t('Invoice disimpan.')));
            },
            onError: (errs) => {
                const e = errs as Record<string, string>;
                // Hanya nomornya yang ditolak (mis. sudah dipakai): tetap di dialog untuk diperbaiki.
                if (e.invoice_number && Object.keys(e).length === 1) {
                    setNumberError(e.invoice_number);
                    form.clearErrors();
                    return;
                }
                setPublishOpen(false);
                toastErrors(e, isEdit ? 'UpdateInvoice' : 'CreateInvoice');
            },
            onFinish: () => setSubmitting(null),
        };
        if (isEdit) form.put(companyUrl(`/invoices/${invoice.id}`), options);
        else form.post(companyUrl('/invoices'), options);
    };

    const openPublish = async () => {
        // Tanpa klien/tanggal nomor belum bisa dihitung: biarkan validasi server menunjukkan yang kurang.
        if (!data.client_id || !data.issue_date) return submit(true);
        setNumberError(null);
        setSuggestedNumber('');
        setPublishOpen(true);
        setLoadingNumber(true);
        try {
            const params = new URLSearchParams({
                client_id: String(data.client_id),
                issue_date: data.issue_date,
                document_type: data.document_type,
                document_code: data.document_code,
            });
            const res = await api(`/invoices/next-number?${params}`);
            const json = await res.json();
            if (!res.ok) throw new Error(json.message ?? t('Nomor berikutnya gagal dihitung.'));
            setSuggestedNumber(json.number);
        } catch (err) {
            setPublishOpen(false);
            toastError(err instanceof Error ? err.message : t('Nomor berikutnya gagal dihitung.'));
        } finally {
            setLoadingNumber(false);
        }
    };

    React.useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                addItem();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    const errorCount = Object.keys(errors).length;
    const itemError = (idx: number, field: keyof ItemRow) => (errors as Record<string, string>)[`items.${idx}.${field}`];

    const togglePreview = () => {
        setShowPreview((v) => {
            writePref('invoice.preview.visible', v ? '0' : '1');
            return !v;
        });
    };

    const number = isEdit && invoice.invoice_number ? invoice.invoice_number : preview.number;
    const pageTitle = isEdit ? (isDebitNote ? t('Ubah Debit Note') : t('Ubah Invoice')) : isDebitNote ? t('Buat Debit Note') : t('Buat Invoice');

    const previewPanel = (
        <PreviewPanel
            preview={preview}
            activeRow={activeRow}
            template={template}
            templates={templateOptions(companyTemplate)}
            onTemplate={(value) => {
                setTemplate(value);
                writePref('invoice.preview.template', value);
            }}
            zoom={zoom}
            onZoom={setZoom}
        />
    );

    return (
        <>
            <Head title={pageTitle} />
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    submit(false);
                }}
                className="flex flex-col gap-6 pt-1"
            >
                {/* ── judul + aksi ── */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-4">
                        <Button asChild variant="outline" className={BTN.icon}>
                            <AppLink href={isEdit ? `/invoices/${invoice.id}` : '/invoices'} aria-label={t('Kembali')}>
                                <ArrowLeft className="h-4 w-4" />
                            </AppLink>
                        </Button>
                        <div className="min-w-0">
                            <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.01em] text-ob-ink">{pageTitle}</h1>
                            <p className="text-[13px] text-ob-ink-2">
                                {isDraft ? t('Simpan sebagai draft, atau langsung terbitkan dengan nomor.') : t('Perubahan tersimpan pada {{number}}.', { number: invoice?.invoice_number })}
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" variant="ghost" className={cn(BTN.ghost, 'hidden min-[1360px]:inline-flex')} onClick={togglePreview} icon={showPreview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}>
                            {showPreview ? t('Sembunyikan pratinjau') : t('Tampilkan pratinjau')}
                        </Button>
                        <Button type="button" variant="ghost" className={cn(BTN.ghost, 'min-[1360px]:hidden')} onClick={() => setSheetOpen(true)} icon={<Eye className="h-4 w-4" />}>
                            {t('Pratinjau')}
                        </Button>
                        {isDraft ? (
                            <>
                                <Button type="submit" variant="outline" className={BTN.secondary} loading={submitting === 'draft'} disabled={processing}>
                                    {t('Simpan draft')}
                                </Button>
                                <Button type="button" variant="primary" className={BTN.primary} loading={submitting === 'publish'} disabled={processing} onClick={openPublish} icon={<Send className="h-4 w-4" />}>
                                    {t('Simpan & terbitkan')}
                                </Button>
                            </>
                        ) : (
                            <Button type="submit" variant="primary" className={BTN.primary} loading={processing}>
                                {t('Simpan perubahan')}
                            </Button>
                        )}
                    </div>
                </div>

                {errorCount > 0 && (
                    <div role="alert" className="flex items-center gap-2 rounded-2xl border border-ob-late/35 bg-ob-late/10 px-4 py-3 text-[13px] text-ob-ink">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ob-late/15 text-xs font-bold text-ob-late">!</span>
                        <span>
                            <Trans i18nKey="<b>{{count}} isian perlu diperbaiki</b> sebelum invoice disimpan." count={errorCount} components={{ b: <b className="font-semibold text-ob-late" /> }} />
                        </span>
                    </div>
                )}

                <div className={cn('grid items-start gap-6', showPreview && 'min-[1360px]:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]')}>
                    <div className={cn('flex min-w-0 flex-col gap-6', !showPreview && 'mx-auto w-full max-w-[880px]')}>
                        {/* ── detail ── */}
                        <section aria-labelledby="inv-detail" className={cn(CARD, 'flex flex-col gap-4')}>
                            <div className="flex h-8 items-center justify-between gap-3">
                                <h2 id="inv-detail" className="text-base font-semibold text-ob-ink">{t('Detail invoice')}</h2>
                                <span className="inline-flex h-8 max-w-full items-center gap-2 truncate rounded-full border border-ob-line bg-ob-inner px-3 font-mono text-xs text-ob-ink">
                                    {number ?? t('nomor diberikan saat terbit')}
                                    {isDraft && number && <span className="font-sans text-ob-ink-3">{t('perkiraan')}</span>}
                                </span>
                            </div>
                            {(documents.debitNote || documents.code) && (
                                <div className="flex flex-col gap-2">
                                    <div className={cn(FIELD, 'grid items-start gap-3', documents.debitNote && documents.code && 'sm:grid-cols-2')}>
                                        {documents.debitNote && (
                                            <SegmentedControl
                                                variant="pill"
                                                label={t('Jenis dokumen')}
                                                options={[
                                                    { value: 'invoice' as const, label: t('Invoice') },
                                                    { value: 'debit_note' as const, label: t('Debit Note') },
                                                ]}
                                                value={data.document_type}
                                                onChange={(v) => setData('document_type', v)}
                                                disabled={documentLocked}
                                                error={errors.document_type}
                                                className="[&>label]:text-[13px] [&>label]:text-ob-ink-2"
                                            />
                                        )}
                                        {documents.code && (
                                            <Autocomplete
                                                label={t('Kode jenis')}
                                                value={data.document_code}
                                                onChange={(v) => setData('document_code', v.toUpperCase())}
                                                options={codeOptions}
                                                placeholder={isDebitNote ? t('Opsional, mis. PNBP') : t('Opsional, mis. FINAL')}
                                                hint={t('Di nomor: {{code}}', { code: numberCode(data.document_type, data.document_code) })}
                                                maxLength={20}
                                                disabled={documentLocked}
                                                error={errors.document_code}
                                            />
                                        )}
                                    </div>
                                    {documentLocked && (
                                        <p className="text-[13px] text-ob-ink-2">{t('Jenis dan kode sudah menjadi bagian nomor yang terbit. Kembalikan ke draft untuk menggantinya.')}</p>
                                    )}
                                    {isDebitNote && (
                                        <>
                                            {/* Sifat tidak membentuk nomor, jadi tetap bisa diganti setelah terbit. */}
                                            <div className={cn(FIELD, 'grid items-start gap-3 sm:grid-cols-2')}>
                                                <SegmentedControl
                                                    variant="pill"
                                                    label={t('Isi Debit Note')}
                                                    options={[
                                                        { value: 'talangan' as const, label: t('Talangan') },
                                                        { value: 'jasa' as const, label: t('Tagihan jasa') },
                                                    ]}
                                                    value={data.is_pass_through ? 'talangan' : 'jasa'}
                                                    onChange={(v) => setData('is_pass_through', v === 'talangan')}
                                                    error={errors.is_pass_through}
                                                    className="[&>label]:text-[13px] [&>label]:text-ob-ink-2"
                                                />
                                            </div>
                                            <p className="flex items-start gap-2 rounded-2xl border border-ob-line bg-ob-inner px-4 py-3 text-[13px] leading-relaxed text-ob-ink-2">
                                                <ReceiptText className="mt-0.5 h-4 w-4 shrink-0 text-ob-ink" aria-hidden="true" />
                                                {isPassThrough
                                                    ? t('Debit Note menagih kembali biaya yang sudah dibayar atas nama klien. Semua item dianggap talangan: ditagih tanpa PPN dan tidak dihitung pendapatan, HPP, atau dasar PPh.')
                                                    : t('Debit Note ini menagih jasa perusahaan dan dihitung seperti invoice: PPN, PPh 23, HPP, dan titipan pajak mengikuti isian. PPh yang ditambahkan ke tagihan (mis. WHT 23) ditulis sebagai baris item bertanda Titipan pajak.')}
                                            </p>
                                        </>
                                    )}
                                </div>
                            )}
                            {foreignAvailable && (
                                <div className="flex flex-col gap-2">
                                    <div className={cn(FIELD, 'grid items-start gap-3 sm:grid-cols-2')}>
                                        <SegmentedControl
                                            variant="pill"
                                            label={t('Mata uang tagihan')}
                                            options={[
                                                { value: 'IDR' as const, label: t('Rupiah') },
                                                { value: 'USD' as const, label: 'USD' }, // i18n-abaikan: kode mata uang
                                            ]}
                                            value={data.currency}
                                            onChange={(v) => setData('currency', v)}
                                            disabled={currencyLocked}
                                            error={errors.currency}
                                            className="[&>label]:text-[13px] [&>label]:text-ob-ink-2"
                                        />
                                        {(isForeign || usesForeignPrice) && (
                                            <CurrencyInput
                                                label={t('Kurs (Rp per 1 USD)')}
                                                value={data.exchange_rate}
                                                onChange={(v) => setData('exchange_rate', v)}
                                                hint={t('Kurs saat ini, diisi manual.')}
                                                error={errors.exchange_rate}
                                            />
                                        )}
                                    </div>
                                    {currencyLocked ? (
                                        <p className="text-[13px] text-ob-ink-2">{t('Mata uang tidak bisa diganti karena tagihan ini sudah menerima pembayaran.')}</p>
                                    ) : (
                                        isForeign && (
                                            <p className="text-[13px] leading-relaxed text-ob-ink-2">
                                                {t('Klien berutang dalam USD (total ÷ kurs). Pembukuan tetap Rupiah dengan kurs ini; pembayaran dicatat dalam USD dengan kurs saat diterima.')}
                                            </p>
                                        )
                                    )}
                                </div>
                            )}
                            <div className={cn(FIELD, 'grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_96px]')}>
                                <Combobox
                                    className="sm:col-span-3"
                                    label={t('Klien')}
                                    options={clientOptions}
                                    value={data.client_id}
                                    onChange={(v) => selectClient(v ? Number(v) : null)}
                                    placeholder={t('Pilih klien')}
                                    searchPlaceholder={t('Cari klien...')}
                                    emptyText={t('Klien tidak ditemukan')}
                                    clearable={false}
                                    error={errors.client_id}
                                    create={canCreateClient ? { label: t('Buat klien baru'), onCreate: (search) => { setNewClientRow(null); setNewClientName(search); } } : undefined}
                                />
                                {/* Input meneruskan className ke <input>, bukan pembungkusnya: bentang kolom di div. */}
                                <div className="sm:col-span-3">
                                    <Input
                                        label={t('Perihal')}
                                        value={data.subject}
                                        onChange={(e) => setData('subject', e.target.value)}
                                        placeholder={t('Opsional, mis. Invoice final pengapalan Oktober')}
                                        maxLength={255}
                                        error={errors.subject}
                                    />
                                </div>
                                {/* Baris ATTENTION hanya ada di template perusahaan; template bawaan tidak mencetaknya. */}
                                {companyTemplate && (
                                    <div className="sm:col-span-3">
                                        <Input
                                            label={t('Untuk perhatian (ATTENTION)')}
                                            value={data.attention}
                                            onChange={(e) => setData('attention', e.target.value)}
                                            placeholder={selectedClient?.person_in_charge || t('mis. Direktur Finance & Accounting')}
                                            hint={t('Kosong = PIC di data klien.')}
                                            maxLength={255}
                                            error={errors.attention}
                                        />
                                    </div>
                                )}
                                <DatePicker
                                    label={t('Tanggal invoice')}
                                    value={toDate(data.issue_date)}
                                    onChange={(d) => d && setIssueDate(format(d, 'yyyy-MM-dd'))}
                                    clearable={false}
                                    error={errors.issue_date}
                                />
                                <DatePicker
                                    label={t('Jatuh tempo')}
                                    value={toDate(data.due_date)}
                                    onChange={(d) => setData('due_date', d ? format(d, 'yyyy-MM-dd') : '')}
                                    minDate={toDate(data.issue_date) ?? undefined}
                                    clearable={false}
                                    error={errors.due_date}
                                />
                                <Input
                                    label={t('Termin (hari)')}
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    max={365}
                                    value={validTerm ?? ''}
                                    onChange={(e) => {
                                        const days = Number.parseInt(e.target.value, 10);
                                        if (Number.isInteger(days) && days >= 0 && days <= 365) setTerm(days);
                                    }}
                                    aria-describedby={canSetDefaultTerm ? 'inv-term-default' : undefined}
                                />
                            </div>
                            {canSetDefaultTerm && (
                                <p id="inv-term-default" className="-mt-1 flex flex-wrap items-center justify-end gap-x-2 text-[13px] text-ob-ink-2">
                                    {t('Termin bawaan {{count}} hari.', { count: defaultDueDays })}
                                    <Button type="button" variant="link" size="sm" onClick={saveDefaultTerm} disabled={savingTerm}>
                                        {t('Jadikan {{count}} hari bawaan', { count: validTerm })}
                                    </Button>
                                </p>
                            )}
                            <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-ob-ink-2">
                                <span className="min-w-0 truncate">
                                    {selectedClient
                                        ? [selectedClient.email, selectedClient.npwp && t('NPWP {{npwp}}', { npwp: selectedClient.npwp })].filter(Boolean).join(' · ') || t('Klien belum punya email atau NPWP')
                                        : t('Email dan NPWP klien tampil di sini.')}
                                </span>
                                <Label className="inline-flex cursor-pointer items-center gap-2.5 text-ob-ink leading-normal">
                                    <Switch checked={multiClient} onCheckedChange={toggleMultiClient} />
                                    {t('Tagih ke beberapa klien')}
                                </Label>
                            </div>
                        </section>

                        {/* ── item ── */}
                        <section aria-labelledby="inv-items" className={cn(CARD, '@container flex flex-col gap-3')}>
                            <div className="flex h-8 items-center">
                                <h2 id="inv-items" className="flex items-baseline gap-2 text-base font-semibold text-ob-ink">
                                    {t('Item')} <span className="text-[13px] font-medium text-ob-ink-2">{t('{{count}} item', { count: data.items.length })}</span>
                                </h2>
                            </div>
                            {errors.items && <p className="text-xs text-ob-late">{errors.items}</p>}

                            {data.items.length === 0 ? (
                                <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-ob-line-strong px-4 py-8 text-center">
                                    <span className="text-[13px] font-semibold text-ob-ink">{t('Belum ada item')}</span>
                                    <span className="max-w-[320px] text-xs leading-relaxed text-ob-ink-2">
                                        {t('Tambah baris, lalu pilih layanan dari katalog atau ketik nama layanan sendiri.')}
                                    </span>
                                    <Button type="button" variant="outline" className={BTN.small} onClick={() => addItem()} icon={<Plus className="h-3.5 w-3.5" />}>
                                        {t('Tambah baris')}
                                    </Button>
                                </div>
                            ) : (
                                <>
                                    <div aria-hidden="true" className={ITEM_HEAD}>
                                        <span />
                                        <span>{t('Layanan')}</span>
                                        <span className="text-right">{t('Qty')}</span>
                                        <span className="text-right">{t('Harga satuan')}</span>
                                        <span className="text-right">{t('Subtotal')}</span>
                                    </div>
                                    <ol className="flex flex-col gap-2.5">
                                        {data.items.map((item, idx) => (
                                            <ItemEditorRow
                                                key={idx}
                                                index={idx}
                                                item={item}
                                                amount={amounts[idx]}
                                                active={activeRow === idx}
                                                passThrough={isPassThrough}
                                                foreignAvailable={foreignAvailable}
                                                exchangeRate={data.exchange_rate}
                                                foreignInvoice={isForeign}
                                                multiClient={multiClient}
                                                clientOptions={clientOptions}
                                                services={allServices}
                                                onCreateService={canCreateService ? (search) => setNewService({ row: idx, name: search || item.service_name, price: Math.round(item.unit_price || 0) }) : undefined}
                                                onCreateClient={canCreateClient ? (search) => { setNewClientRow(idx); setNewClientName(search); } : undefined}
                                                canRemove={data.items.length > 1}
                                                error={(f) => itemError(idx, f)}
                                                inputRef={(el) => (serviceInputs.current[idx] = el)}
                                                onFocus={() => setActiveRow(idx)}
                                                onChange={(patch) => updateItem(idx, patch)}
                                                onServiceName={(name) => onServiceName(idx, name)}
                                                onRemove={() => removeItem(idx)}
                                            />
                                        ))}
                                    </ol>
                                    <Button variant="ghost" size={null}
                                        type="button"
                                        onClick={() => addItem()}
                                        className="flex h-11 items-center justify-center gap-2 rounded-2xl border border-dashed border-ob-line-strong text-[13px] font-semibold text-ob-ink hover:bg-ob-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ob-act-fill whitespace-normal"
                                    >
                                        <Plus className="h-4 w-4" /> {t('Tambah baris')}
                                        <kbd className="font-sans text-xs font-medium text-ob-ink-3">Ctrl+Enter</kbd>
                                    </Button>
                                </>
                            )}
                        </section>

                        {/* ── penyesuaian + total ──
                            Dua kolom hanya bila kartu cukup lebar (container query); saat pratinjau terbuka kartu
                            menyempit, jadi penyesuaian dan ringkasan bertumpuk agar keterangannya tidak terlipat-lipat. */}
                        <section aria-label={t('Penyesuaian dan total')} className={cn(CARD, '@container flex flex-col gap-4')}>
                            <div className="flex h-8 items-center">
                                <h2 className="text-base font-semibold text-ob-ink">{t('Penyesuaian')}</h2>
                            </div>
                            <div className="grid items-start gap-6 @3xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
                                <div className="flex flex-col divide-y divide-ob-line">
                                    <AdjustmentRow
                                        title={t('Beri diskon')}
                                        description={t('Nominal atau persen dari subtotal, dengan alasan yang tercetak di invoice.')}
                                        checked={discountOpen}
                                        onCheckedChange={(on) => {
                                            setDiscountOpen(on);
                                            if (!on) setData((d) => ({ ...d, discount_value: 0, discount_reason: '' }));
                                        }}
                                    >
                                        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2">
                                            {/* Tombol 34 px + trek 8 px = setinggi isian (42 px). */}
                                            <SegmentedControl
                                                variant="pill"
                                                label={t('Jenis diskon')}
                                                options={[
                                                    { value: 'fixed', label: t('Nominal') },
                                                    { value: 'percentage', label: t('Persen') },
                                                ]}
                                                value={data.discount_type}
                                                onChange={(v) => setData((d) => ({ ...d, discount_type: v, discount_value: 0 }))}
                                                className="w-auto [&>label]:sr-only [&_button]:h-[34px]"
                                            />
                                            {data.discount_type === 'fixed' ? (
                                                <CurrencyInput value={data.discount_value} onChange={(v) => setData('discount_value', v)} error={errors.discount_value} />
                                            ) : (
                                                <Input
                                                    inputMode="decimal"
                                                    value={data.discount_value ? String(data.discount_value) : ''}
                                                    onChange={(e) => setData('discount_value', Math.min(100, parseFloat(e.target.value.replace(',', '.')) || 0))}
                                                    placeholder="0"
                                                    iconRight={PERCENT_SUFFIX}
                                                    error={errors.discount_value}
                                                    aria-label={t('Persen diskon')}
                                                />
                                            )}
                                        </div>
                                        <Input
                                            value={data.discount_reason}
                                            onChange={(e) => setData('discount_reason', e.target.value)}
                                            placeholder={t('Alasan diskon (tercetak di invoice)')}
                                            aria-label={t('Alasan diskon')}
                                            error={errors.discount_reason}
                                        />
                                    </AdjustmentRow>
                                    {ppnRate > 0 && !isPassThrough && (
                                        <AdjustmentRow
                                            title={t('Tagih PPN {{rate}}%', { rate: ppnRate.toLocaleString('id-ID') })}
                                            description={t('Dari layanan setelah diskon, tanpa titipan pajak. PPN ikut ditagih tetapi bukan pendapatan.')}
                                            checked={data.apply_ppn}
                                            onCheckedChange={(on) => setData((d) => ({ ...d, apply_ppn: on, faktur: on ? d.faktur : '' }))}
                                        >
                                            <Input
                                                value={data.faktur}
                                                onChange={(e) => setData('faktur', e.target.value)}
                                                placeholder={t('No. faktur pajak (opsional)')}
                                                aria-label={t('Nomor faktur pajak')}
                                                maxLength={50}
                                                error={errors.faktur}
                                            />
                                        </AdjustmentRow>
                                    )}
                                    {pphAvailable && (
                                        <AdjustmentRow
                                            title={t('Dipotong PPh 23 oleh klien')}
                                            description={t('Dari layanan setelah diskon, tanpa PPN dan titipan pajak. Total menjadi yang ditransfer klien; potongannya tetap pendapatan (kredit pajak).')}
                                            checked={data.apply_pph}
                                            onCheckedChange={(on) => setData('apply_pph', on)}
                                        >
                                            <div className="w-28">
                                                <Input
                                                    value={data.pph_rate}
                                                    onChange={(e) => setData('pph_rate', e.target.value.replace(/[^\d,.]/g, ''))}
                                                    inputMode="decimal"
                                                    placeholder="2"
                                                    iconRight={PERCENT_SUFFIX}
                                                    aria-label={t('Tarif PPh 23')}
                                                    error={errors.pph_rate}
                                                />
                                            </div>
                                        </AdjustmentRow>
                                    )}
                                </div>

                                <div className="flex flex-col gap-2 rounded-2xl border border-ob-line bg-ob-inner p-4">
                                    {isPassThrough ? (
                                        <SumRow label={t('Talangan')} value={rp(deposits)} />
                                    ) : (
                                        <>
                                            <SumRow label={t('Subtotal layanan')} value={rp(subtotal - deposits)} />
                                            {deposits > 0 && <SumRow label={t('Titipan pajak')} value={rp(deposits)} />}
                                        </>
                                    )}
                                    <SumRow
                                        label={data.discount_type === 'percentage' && data.discount_value ? t('Diskon {{value}}%', { value: data.discount_value }) : t('Diskon')}
                                        value={discount > 0 ? <Minus amount={discount} /> : '—'}
                                    />
                                    {ppnAmount > 0 && <SumRow label={t('PPN {{rate}}%', { rate: ppnRate.toLocaleString('id-ID') })} value={rp(ppnAmount)} />}
                                    {pphAmount > 0 && <SumRow label={t('PPh 23 dipotong klien {{rate}}%', { rate: formatRate(pphRate) })} value={<Minus amount={pphAmount} />} />}
                                    <SumRow label={t('Total')} value={rp(total)} strong className="mt-1 border-t border-ob-line pt-3" />
                                    {isForeign && (
                                        <SumRow
                                            label={t('Tagihan USD (total ÷ kurs)')}
                                            value={totalForeign !== null ? usd(totalForeign) : '—'}
                                            strong
                                        />
                                    )}
                                    {isPassThrough ? (
                                        <p className="border-t border-ob-line-soft pt-3 text-[13px] leading-relaxed text-ob-ink-2">
                                            {t('Talangan diganti klien: bukan pendapatan, tanpa PPN dan PPh final.')}
                                        </p>
                                    ) : (
                                        <div className="flex flex-col gap-1.5 border-t border-ob-line-soft pt-3">
                                            <SumRow
                                                label={t('Laba kotor')}
                                                value={<span className={grossProfit >= 0 ? 'text-ob-pos' : 'text-ob-late'}>{rp(grossProfit)}</span>}
                                                className="text-[13px]"
                                            />
                                            <SumRow label={t('Est. PPh final 0,5%')} value={rp(pphFinal)} className="text-[13px]" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </section>
                    </div>

                    {showPreview && <aside className="sticky top-4 hidden min-w-0 min-[1360px]:block">{previewPanel}</aside>}
                </div>
            </form>

            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetContent size="3xl" hideClose className={cn(SURFACE, 'overflow-y-auto p-4 sm:p-6')}>
                    <div className="mb-3 flex items-center justify-between">
                        <SheetTitle className="text-base font-semibold text-ob-ink">{t('Pratinjau cetak')}</SheetTitle>
                        <Button type="button" variant="outline" className={BTN.icon} aria-label={t('Tutup pratinjau')} onClick={() => setSheetOpen(false)}>
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                    {previewPanel}
                </SheetContent>
            </Sheet>

            <QuickClientDialog
                open={newClientName !== null}
                initialName={newClientName ?? ''}
                onOpenChange={(open) => !open && setNewClientName(null)}
                onCreated={(client) => {
                    setAddedClients((list) => [...list, client]);
                    if (newClientRow === null) selectClient(client.id);
                    else updateItem(newClientRow, { client_id: client.id });
                }}
            />

            <QuickServiceDialog
                open={newService !== null}
                draft={newService ?? { name: '', price: 0 }}
                types={serviceTypes}
                onOpenChange={(open) => !open && setNewService(null)}
                onCreated={(service) => {
                    setAddedServices((list) => [...list, service]);
                    if (newService) updateItem(newService.row, { service_name: service.name, unit_price: service.price });
                }}
            />

            <InvoiceNumberDialog
                open={publishOpen}
                onOpenChange={(open) => {
                    setPublishOpen(open);
                    if (!open) setNumberError(null);
                }}
                title={t('Simpan & terbitkan')}
                sub={
                    isDebitNote
                        ? t('Debit Note disimpan, diberi nomor, dan berstatus Terbit. Klien tidak menerima email otomatis; unduh PDF setelah terbit.')
                        : t('Invoice disimpan, diberi nomor, dan berstatus Terbit. Klien tidak menerima email otomatis; unduh PDF setelah terbit.')
                }
                confirmLabel={t('Terbitkan')}
                suggested={suggestedNumber}
                loading={loadingNumber}
                editable={canChooseNumber}
                clientName={selectedClient?.name ?? ''}
                total={total}
                submitting={submitting === 'publish'}
                error={numberError}
                onClearError={() => setNumberError(null)}
                onConfirm={(number) => submit(true, canChooseNumber ? number : undefined)}
            />
        </>
    );
}

/* ─────────────────────────────────── penyesuaian ─── */

/** Satu penyesuaian: judul + keterangan di kiri, sakelar di kanan; isiannya muncul di bawah saat menyala. */
function AdjustmentRow({
    title,
    description,
    checked,
    onCheckedChange,
    children,
}: {
    title: string;
    description: string;
    checked: boolean;
    onCheckedChange: (on: boolean) => void;
    children?: React.ReactNode;
}) {
    const id = React.useId();
    return (
        <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-1">
                    <Label htmlFor={id} className="cursor-pointer text-sm font-semibold text-ob-ink leading-normal">
                        {title}
                    </Label>
                    <p id={`${id}-desc`} className="text-[13px] leading-relaxed text-ob-ink-2">
                        {description}
                    </p>
                </div>
                <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} aria-describedby={`${id}-desc`} />
            </div>
            {checked && children && <div className="flex flex-col gap-2.5">{children}</div>}
        </div>
    );
}

/** Nominal pengurang di ringkasan; tanda dan angka tidak terpisah baris. */
function Minus({ amount }: { amount: number }) {
    return <span className="whitespace-nowrap">− {rp(amount)}</span>;
}

/* ─────────────────────────────────── baris item ─── */

function ItemEditorRow({
    index,
    item,
    amount,
    active,
    passThrough,
    foreignAvailable,
    exchangeRate,
    foreignInvoice,
    multiClient,
    clientOptions,
    services,
    onCreateService,
    onCreateClient,
    canRemove,
    error,
    inputRef,
    onFocus,
    onChange,
    onServiceName,
    onRemove,
}: {
    index: number;
    item: ItemRow;
    amount: number;
    active: boolean;
    /** Debit Note talangan: semua item talangan, jadi tanpa HPP dan tanpa sakelar titipan pajak. */
    passThrough: boolean;
    /** Perusahaan bisa menagih dalam USD: baris boleh berharga USD (× kurs). */
    foreignAvailable: boolean;
    exchangeRate: number;
    /** Tagihan USD (bukan hanya harga USD di tagihan Rupiah). */
    foreignInvoice: boolean;
    multiClient: boolean;
    clientOptions: { value: number; label: string }[];
    services: ServiceOption[];
    /** Pintasan "Simpan sebagai layanan baru" di katalog baris (hanya bila boleh `create services`). */
    onCreateService?: (search: string) => void;
    /** Pintasan "Buat klien baru" di pemilih klien baris (hanya bila boleh membuat klien). */
    onCreateClient?: (search: string) => void;
    canRemove: boolean;
    error: (field: keyof ItemRow) => string | undefined;
    inputRef: (el: HTMLInputElement | null) => void;
    onFocus: () => void;
    onChange: (patch: Partial<ItemRow>) => void;
    onServiceName: (name: string) => void;
    onRemove: () => void;
}) {
    const listId = `svc-list-${index}`;
    const unitListId = `unit-list-${index}`;
    const messages = [error('service_name'), error('description'), error('quantity'), error('unit_price'), error('foreign_unit_price'), error('cogs_amount'), error('client_id')].filter(Boolean);
    const foreignPrice = item.foreign_unit_price !== null;
    const [noteOpen, setNoteOpen] = React.useState(item.description !== '');
    const showNote = noteOpen || item.description !== '';
    // Di Debit Note talangan semua baris talangan; penanda per baris hanya untuk titipan pajak.
    const taxDeposit = item.is_tax_deposit && !passThrough;

    return (
        <li
            onFocusCapture={onFocus}
            className={cn(
                'flex flex-col gap-2.5 rounded-2xl border bg-ob-inner/60 p-3 transition-colors',
                taxDeposit ? 'border-dashed border-ob-line-strong' : 'border-ob-line',
                active && 'border-ob-act-fill/60',
            )}
        >
            <div className={ITEM_GRID}>
                <span className={cn(ITEM_AT.number, 'text-center text-xs font-semibold text-ob-ink-3')}>{index + 1}</span>
                <div className={cn(FIELD_SM, ITEM_AT.service, 'flex min-w-0 items-center gap-1.5')}>
                    <Input
                        ref={inputRef}
                        list={listId}
                        value={item.service_name}
                        onChange={(e) => onServiceName(e.target.value)}
                        placeholder={t('Nama layanan')}
                        aria-label={t('Layanan baris {{n}}', { n: index + 1 })}
                        aria-invalid={!!error('service_name')}
                        icon={taxDeposit ? <ReceiptText className="h-4 w-4" /> : undefined}
                        className={cn('bg-ob-card', error('service_name') && 'border-ob-late')}
                    />
                    <CatalogPicker
                        services={services}
                        label={t('Pilih layanan baris {{n}} dari katalog', { n: index + 1 })}
                        onPick={(svc) => onChange({ service_name: svc.name, unit_price: svc.price })}
                        onCreate={onCreateService}
                    />
                    <datalist id={listId}>
                        {services.map((s) => (
                            <option key={s.id} value={s.name} />
                        ))}
                    </datalist>
                </div>
                <div className={cn(FIELD_SM, ITEM_AT.qty)}>
                    <Input
                        inputMode="decimal"
                        value={item.quantity}
                        onChange={(e) => onChange({ quantity: e.target.value })}
                        placeholder="1"
                        aria-label={t('Qty baris {{n}}', { n: index + 1 })}
                        title={t('Pemisah desimal titik atau koma, mis. 1,5')}
                        className={cn('bg-ob-card px-2.5 text-right', error('quantity') && 'border-ob-late')}
                    />
                </div>
                <div className={cn(FIELD_SM, ITEM_AT.unit)}>
                    <Input list={unitListId} value={item.unit} onChange={(e) => onChange({ unit: e.target.value })} placeholder={t('satuan')} className="bg-ob-card px-2.5 @2xl:text-right [&::-webkit-calendar-picker-indicator]:hidden!" aria-label={t('Satuan baris {{n}}', { n: index + 1 })} />
                    <datalist id={unitListId}>
                        {COMMON_UNITS.map((u) => (
                            <option key={u} value={u} />
                        ))}
                    </datalist>
                </div>
                <div className={cn(FIELD_SM, ITEM_AT.price, 'flex min-w-0 items-center gap-2')}>
                    <span aria-hidden="true" className="hidden text-sm text-ob-ink-3 @md:inline @2xl:hidden">×</span>
                    {foreignPrice ? (
                        <CurrencyInput
                            prefix="USD" // i18n-abaikan: kode mata uang
                            decimals={4}
                            value={item.foreign_unit_price}
                            onChange={(v) => onChange({ foreign_unit_price: v })}
                            className={cn('w-full min-w-0 bg-ob-card text-right', error('foreign_unit_price') && 'border-ob-late')}
                            id={`price-${index}`}
                        />
                    ) : (
                        // Harga Rupiah boleh bersen ("0,85", "9.459,46"); jumlah baris tetap dibulatkan ke Rupiah.
                        <CurrencyInput decimals={2} value={item.unit_price} onChange={(v) => onChange({ unit_price: v })} className={cn('w-full min-w-0 bg-ob-card text-right', error('unit_price') && 'border-ob-late')} id={`price-${index}`} />
                    )}
                </div>
                <span className={cn(ITEM_AT.amount, 'whitespace-nowrap text-sm font-semibold text-ob-ink')}>
                    <span aria-hidden="true" className="mr-1.5 font-normal text-ob-ink-3 @2xl:hidden">=</span>
                    {rp(amount)}
                </span>
                {(multiClient || !showNote || !passThrough) && (
                    <div className={cn(ITEM_AT.options, 'flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ob-ink-2')}>
                        {multiClient && (
                            <span className={cn(FIELD_SM, 'w-full max-w-56')}>
                                <Combobox
                                    options={clientOptions}
                                    value={item.client_id}
                                    onChange={(v) => onChange({ client_id: v ? Number(v) : null })}
                                    placeholder={t('Klien baris ini')}
                                    searchPlaceholder={t('Cari klien...')}
                                    clearable={false}
                                    popoverWidth="w-64"
                                    create={onCreateClient ? { label: t('Buat klien baru'), onCreate: onCreateClient } : undefined}
                                />
                            </span>
                        )}
                        {!showNote && (
                            <Button type="button" variant="link" size="sm" className="px-0" onClick={() => setNoteOpen(true)} icon={<AlignLeft className="h-3.5 w-3.5" />}>
                                {t('Tambah keterangan')}
                            </Button>
                        )}
                        {!passThrough && (
                            <Label className="inline-flex h-8 cursor-pointer items-center gap-2 text-ob-ink leading-normal">
                                <Switch checked={item.is_tax_deposit} onCheckedChange={(on) => onChange({ is_tax_deposit: on, ...(on ? { cogs_amount: 0 } : {}) })} />
                                {t('Titipan pajak')}
                            </Label>
                        )}
                        {(foreignAvailable || foreignPrice) && (
                            <Label className="inline-flex h-8 cursor-pointer items-center gap-2 text-ob-ink leading-normal">
                                <Switch checked={foreignPrice} onCheckedChange={(on) => onChange({ foreign_unit_price: on ? 0 : null })} />
                                {t('Harga USD')}
                            </Label>
                        )}
                    </div>
                )}
                {!item.is_tax_deposit && !passThrough && (
                    <Label className={cn('leading-normal', FIELD_SM, ITEM_AT.cogs)} title={t('HPP untuk seluruh baris ini, bukan per unit')}>
                        <span className="sr-only">{t('HPP baris {{n}}', { n: index + 1 })}</span>
                        <CurrencyInput prefix={t('HPP', { context: 'prefiks' })} value={item.cogs_amount} onChange={(v) => onChange({ cogs_amount: v })} className="w-full min-w-0 bg-ob-card" id={`cogs-${index}`} />
                    </Label>
                )}
                {canRemove && (
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={onRemove}
                        aria-label={t('Hapus baris {{n}}', { n: index + 1 })}
                        className={cn(ITEM_AT.remove, 'h-[34px] w-[34px] rounded-full p-0 text-ob-ink-3 hover:bg-ob-late/10 hover:text-ob-late')}
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                )}
            </div>

            {showNote && (
                <div className={cn(FIELD_SM, 'pl-7')}>
                    <Textarea
                        value={item.description}
                        onChange={(e) => onChange({ description: e.target.value })}
                        onBlur={() => item.description === '' && setNoteOpen(false)}
                        autoFocus={noteOpen && item.description === ''}
                        rows={3}
                        maxLength={2000}
                        placeholder={t('Keterangan di bawah nama layanan, mis. pelabuhan muat atau rincian jam. Enter = baris baru.')}
                        aria-label={t('Keterangan baris {{n}}', { n: index + 1 })}
                        className={cn('min-h-16 bg-ob-card', error('description') && 'border-ob-late')}
                    />
                </div>
            )}
            {taxDeposit && <p className="pl-7 text-[13px] text-ob-ink-2">{t('Ditagihkan tetapi tidak dihitung pendapatan, HPP, atau dasar PPh.')}</p>}
            {foreignPrice && (
                <p className="pl-7 text-[13px] text-ob-ink-2">
                    {exchangeRate > 0
                        ? foreignInvoice
                            ? t('Harga USD × kurs {{rate}} = {{price}} per unit dalam pembukuan.', { rate: rp(exchangeRate), price: rpSen((item.foreign_unit_price ?? 0) * exchangeRate) })
                            : t('Harga USD × kurs {{rate}} = {{price}} per unit.', { rate: rp(exchangeRate), price: rpSen((item.foreign_unit_price ?? 0) * exchangeRate) })
                        : t('Isi kurs di Detail invoice untuk menghitung Rupiahnya.')}
                </p>
            )}
            {messages.length > 0 && (
                <ul className="pl-7 text-xs text-ob-late">
                    {messages.map((m) => (
                        <li key={m}>{m}</li>
                    ))}
                </ul>
            )}
        </li>
    );
}

/* ─────────────────────────────────── katalog ─── */

/** Tombol katalog per baris: mengisi nama & harga baris itu saja. */
function CatalogPicker({ services, label, onPick, onCreate }: { services: ServiceOption[]; label: string; onPick: (svc: ServiceOption) => void; onCreate?: (search: string) => void }) {
    const [open, setOpen] = React.useState(false);
    const [q, setQ] = React.useState('');
    const list = q ? services.filter((s) => s.name.toLowerCase().includes(q.toLowerCase())) : services;

    return (
        <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ(''); }}>
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    aria-label={label}
                    title={t('Dari katalog')}
                    className="w-[34px] shrink-0 rounded-xl p-0 text-ob-ink-2 hover:bg-ob-hover hover:text-ob-ink"
                >
                    <Search className="h-4 w-4" />
                </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 overflow-hidden rounded-2xl border-ob-line bg-ob-card p-0">
                <div className={cn(FIELD_SM, 'border-b border-ob-line p-2')}>
                    <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Cari layanan...')} icon={<Search className="h-3.5 w-3.5" />} aria-label={t('Cari layanan')} />
                </div>
                <div className="max-h-64 overflow-y-auto p-1.5">
                    {list.length === 0 ? (
                        <p className="py-6 text-center text-[13px] text-ob-ink-2">{t('Layanan tidak ditemukan')}</p>
                    ) : (
                        list.map((svc) => (
                            <Button variant="ghost" size={null}
                                key={svc.id}
                                type="button"
                                onClick={() => {
                                    onPick(svc);
                                    setOpen(false);
                                    setQ('');
                                }}
                                className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-ob-hover focus-visible:bg-ob-hover focus-visible:outline-none font-normal whitespace-normal"
                            >
                                <span className="truncate text-[13px] font-medium text-ob-ink">{svc.name}</span>
                                <span className="shrink-0 text-xs text-ob-ink-2">{rp(svc.price)}</span>
                            </Button>
                        ))
                    )}
                    {onCreate && (
                        <>
                            <div role="presentation" className="mx-1 my-1.5 border-t border-ob-line" />
                            <Button variant="ghost" size={null}
                                type="button"
                                onClick={() => {
                                    const search = q.trim();
                                    setOpen(false);
                                    setQ('');
                                    onCreate(search);
                                }}
                                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-ob-act transition-colors duration-150 ease-out hover:bg-ob-hover focus-visible:bg-ob-hover focus-visible:outline-none motion-reduce:transition-none whitespace-normal"
                            >
                                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span className="min-w-0">
                                    <span className="block truncate">{t('Simpan sebagai layanan baru')}</span>
                                    {q.trim() && <span className="block truncate text-xs font-normal text-ob-ink-3">“{q.trim()}”</span>}
                                </span>
                            </Button>
                        </>
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}

/* ─────────────────────────────────── panel pratinjau ─── */

function PreviewPanel({
    preview,
    activeRow,
    template,
    templates,
    onTemplate,
    zoom,
    onZoom,
}: {
    preview: PreviewState & { retry: () => void };
    activeRow: number | null;
    template: string;
    templates: { value: string; label: string }[];
    onTemplate: (value: string) => void;
    zoom: PaperZoom;
    onZoom: (z: PaperZoom) => void;
}) {
    return (
        <section aria-label={t('Pratinjau cetak')} className="flex max-h-[calc(100vh-7rem)] flex-col gap-3 rounded-3xl border border-ob-line bg-ob-card p-[18px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-sm font-semibold text-ob-ink">
                    {t('Pratinjau cetak')}
                    <span aria-live="polite" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ob-ink-2">
                        <span className={cn('h-1.5 w-1.5 rounded-full', preview.error ? 'bg-ob-late' : preview.loading ? 'bg-ob-ink-3' : 'bg-ob-pos')} />
                        {preview.error ? t('gagal dimuat') : preview.loading ? t('memperbarui…') : activeRow != null ? t('baris {{n}} disorot', { n: activeRow + 1 }) : t('terbaru')}
                    </span>
                </p>
                <div className="flex items-center gap-2">
                    <div className={cn(FIELD_SM, 'w-32')}>
                        <Combobox options={templates} value={template} onChange={(v) => v && onTemplate(String(v))} clearable={false} popoverWidth="w-44" />
                    </div>
                    <SegmentedControl variant="pill" label={t('Perbesaran kertas')} options={zoomOptions()} value={zoom} onChange={onZoom} className="w-auto [&>label]:sr-only [&_button]:h-7 [&_button]:text-xs" />
                </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl bg-ob-inner p-3">
                {preview.error && !preview.url ? (
                    <div role="alert" className="flex min-h-[320px] flex-col items-center justify-center gap-2 text-center">
                        <span className="text-[13px] font-semibold text-ob-ink">{t('Pratinjau tidak dapat dimuat')}</span>
                        <span className="max-w-[280px] text-xs text-ob-ink-2">{preview.error}</span>
                        <Button type="button" variant="outline" className={BTN.small} onClick={preview.retry}>
                            {t('Coba lagi')}
                        </Button>
                    </div>
                ) : (
                    <InvoicePaper src={preview.url} zoom={zoom} stale={preview.loading && !!preview.url} />
                )}
            </div>
            <p className="text-xs leading-relaxed text-ob-ink-2">
                {activeRow != null ? t('Ini PDF yang sama persis dengan hasil unduhan; sorotan biru hanya ada di pratinjau.') : t('Ini PDF yang sama persis dengan hasil unduhan.')}
                {preview.error && preview.url ? ` ${t('Pembaruan terakhir gagal: {{error}}', { error: preview.error })}` : ''}
            </p>
        </section>
    );
}

/* ─────────────────────────────────── halaman ─── */

function CreateInvoicePage({
    clients,
    services,
    serviceTypes,
    ppn,
    pph,
    foreignCurrency,
    documents,
    defaultDueDays,
    companyTemplate,
}: SharedProps & {
    clients: ClientOption[];
    services: ServiceOption[];
    serviceTypes: string[];
    ppn: PpnOption;
    pph: PphOption;
    foreignCurrency: ForeignCurrencyOption;
    documents: DocumentOptions;
    defaultDueDays: number;
    companyTemplate: CompanyTemplate | null;
}) {
    return (
        <InvoiceEditor
            clients={clients}
            services={services}
            serviceTypes={serviceTypes}
            ppn={ppn}
            pph={pph}
            foreignCurrency={foreignCurrency}
            documents={documents}
            defaultDueDays={defaultDueDays}
            companyTemplate={companyTemplate}
        />
    );
}

CreateInvoicePage.layout = (page: React.ReactNode) => <AppLayout>{page}</AppLayout>;

export default CreateInvoicePage;
