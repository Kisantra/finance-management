import { Badge } from '@/components/ui/badge';
import { useCan } from '@/hooks/use-can';
import { BillingTicket, percent } from './billing-ticket';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Tabs } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { CurrencyInput } from '@/components/shared/currency-input';
import { EmptyState } from '@/components/shared/empty-state';

import { StatsCard } from '@/components/shared/stats-card';
import { TutorialButton } from '@/components/tutorial/tutorial-button';
import { formatTanggal, t, tk } from '@/i18n';
import { compactRupiah } from '@/components/dashboard/cash-flow-chart';
import { AppLayout } from '@/layouts/app-layout';
import { api } from '@/lib/api';
import { companyUrl } from '@/lib/company';
import { resourceHref } from '@/lib/resource-modal';
import { cn, formatCurrency, toastError, toastErrors, toLocalIso } from '@/lib/utils';
import { ColDef, CurrencyCell, ResizableTh, parseQty, useColumnResize } from '@/pages/invoices/components/item-table-helpers';
import { router, usePage } from '@inertiajs/react';
import {
    BarChart3,
    Calendar,
    CheckCircle2,
    ArrowUpRight, CalendarClock, ChartLine, FilePenLine, Layers, ListFilter, Sailboat, Search, Trees, Waves,
    ChevronRight,
    Clock,
    Edit2,

    FileText,
    Info,
    Loader2,

    Plus,

    Repeat2,
    RotateCcw,
    Send,
    Trash2,
    TrendingDown,
    TrendingUp,

} from 'lucide-react';
import * as React from 'react';
import ReactApexChart from 'react-apexcharts';
import { toast } from 'sonner';

// ─── Types ─────────────────────────────────────────────────────────────────

interface Client { id: number; name: string; display_name: string; email: string }
interface Service { id: number; name: string; price: number; type: string }

interface ItemForm {
    client_id: number | null;
    service_name: string;
    quantity: number;
    unit: string;
    unit_price: number;
    cogs_amount: number;
    is_tax_deposit: boolean;
}

interface InvoiceTemplateData {
    items: Array<ItemForm & { amount: number; unit: string }>;
    subtotal: number;
    discount_type: 'fixed' | 'percentage';
    discount_value: number;
    discount_amount: number;
    discount_reason: string;
    total_amount: number;
}

interface RecurringTemplate {
    id: number;
    template_name: string;
    client_id: number;
    client_name: string;
    start_date: string;
    end_date: string;
    amounts: number[];
    pending: number[];
    months: number[];
    frequency: 'monthly' | 'quarterly' | 'semi_annual' | 'annual';
    status: 'active' | 'archived' | 'inactive';
    total_amount: number;
    invoice_template: InvoiceTemplateData;
    total_invoices_count: number;
    generated_count: number;
    published_count: number;
    remaining_count: number;
    progress_pct: number;
}

interface MonthlyInvoice {
    id: number;
    template_id: number;
    template_name: string;
    frequency: string | null;
    client_id: number;
    client_name: string;
    scheduled_date: string;
    issue_date: string | null;
    due_date: string | null;
    status: 'draft' | 'published';
    total_amount: number;
    invoice_data: InvoiceTemplateData;
    published_invoice_id: number | null;
    published_invoice_number: string | null;
}

interface ActiveTemplate {
    id: number;
    label: string;
    frequency: string;
    invoice_template: InvoiceTemplateData;
}

interface PageProps {
    tab: string;
    templates: RecurringTemplate[];
    monthly: {
        invoices: MonthlyInvoice[];
        stats: {
            total_revenue: number;
            total_cogs: number;
            total_profit: number;
            profit_margin: number;
            outstanding_profit: number;
            paid_profit: number;
        };
        month: number;
        year: number;
        template_filter: number | null;
        status_filter: string;
    };
    analytics: {
        metrics: {
            current_year: number;
            previous_year: number;
            growth_rate: number;
            current_month: number;
            average_monthly: number;
        };
        chart: Array<{ label: string; revenue: number }>;
        template_stats: Array<{
            name: string;
            client: string;
            revenue: number;
            count: number;
            published: number;
            success_rate: number;
            profit_margin: number;
        }>;
        status_breakdown: {
            draft: { count: number; revenue: number; percentage: number };
            published: { count: number; revenue: number; percentage: number };
            total: { count: number };
        };
    };
    analytics_year: number;
    analytics_period: string;
    clients: Client[];
    services: Service[];
    active_templates: ActiveTemplate[];
}

// ─── Constants ─────────────────────────────────────────────────────────────

const FREQUENCY_LABELS: Record<string, string> = {
    monthly: tk('Bulanan'),
    quarterly: tk('Triwulanan'),
    semi_annual: tk('Semesteran'),
    annual: tk('Tahunan'),
};

/** "Agustus 2026" menurut bahasa aktif. */
function monthYear(month: number, year: number): string {
    return formatTanggal(new Date(year, month - 1, 1), 'bulan');
}

const EMPTY_ITEM: ItemForm = { client_id: null, service_name: '', quantity: 1, unit: '', unit_price: 0, cogs_amount: 0, is_tax_deposit: false };

const COMMON_UNITS = [
    'jam', 'hari', 'minggu', 'bulan', 'tahun',
    'project', 'paket', 'set', 'lot', 'kali',
    'pcs', 'unit', 'lembar', 'kg', 'ton', 'm²', 'm³',
];

const itemCellCls = 'h-8 text-xs px-2 rounded-lg border-transparent hover:border-ob-line-strong bg-transparent focus:bg-ob-card';

// ─── Items Repeater ─────────────────────────────────────────────────────────

interface ItemsRepeaterProps {
    items: ItemForm[];
    onChange: (items: ItemForm[]) => void;
    clients: Client[];
    services: Service[];
    defaultClientId?: number | null;
    errors?: Record<string, string>;
}

function ItemsRepeater({ items, onChange, clients, services, defaultClientId, errors }: ItemsRepeaterProps) {
    const clientOptions = clients.map((c) => ({ value: c.id, label: c.display_name || c.name }));

    const COL_DEFS: ColDef[] = [
        { key: 'no',       defaultWidth: 32,  minWidth: 32  },
        { key: 'client',   defaultWidth: 140, minWidth: 60  },
        { key: 'service',  defaultWidth: 220, minWidth: 80  },
        { key: 'qty',      defaultWidth: 64,  minWidth: 48  },
        { key: 'unit',     defaultWidth: 80,  minWidth: 48  },
        { key: 'price',    defaultWidth: 112, minWidth: 64  },
        { key: 'hpp',      defaultWidth: 112, minWidth: 64  },
        { key: 'pph',      defaultWidth: 40,  minWidth: 40  },
        { key: 'subtotal', defaultWidth: 112, minWidth: 64  },
        { key: 'del',      defaultWidth: 36,  minWidth: 36  },
    ];
    const { widths, onMouseDown, resetWidths } = useColumnResize(COL_DEFS, 'monthly-items-col-widths');

    const itemTotals = items.map((item) => Math.round(item.unit_price * parseQty(String(item.quantity))));

    const addItem = () => {
        onChange([...items, { ...EMPTY_ITEM, client_id: defaultClientId ?? null }]);
    };

    const removeItem = (idx: number) => {
        onChange(items.filter((_, i) => i !== idx));
    };

    const updateItem = (idx: number, field: keyof ItemForm, value: unknown) => {
        onChange(items.map((item, i) => i !== idx ? item : { ...item, [field]: value }));
    };

    const handleServiceChange = (idx: number, name: string) => {
        const svc = services.find((s) => s.name === name);
        onChange(items.map((it, i) => i !== idx ? it : { ...it, service_name: name, ...(svc ? { unit_price: svc.price } : {}) }));
    };

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ob-ink-2 uppercase tracking-wide">{t('{{count}} item', { count: items.length })}</span>
                <div className="flex items-center gap-2">
                    <TooltipProvider delayDuration={0}><Tooltip><TooltipTrigger asChild><Button variant="ghost" size={null}
                        type="button"
                        onClick={resetWidths}
                        className="hidden sm:block text-xs text-ob-ink-3 hover:text-ob-ink-2 transition-colors rounded-none font-normal whitespace-normal hover:bg-transparent"
                       
                    >
                        {t('Kembalikan Ukuran Kolom')}
                    </Button></TooltipTrigger><TooltipContent>{t('Kembalikan lebar kolom bawaan')}</TooltipContent></Tooltip></TooltipProvider>
                    <Button variant="ghost" size={null}
                        type="button"
                        onClick={addItem}
                        className="flex items-center gap-1 text-xs text-ob-act hover:text-ob-act font-medium transition-colors rounded-none whitespace-normal hover:bg-transparent"
                    >
                        <Plus className="w-3.5 h-3.5" /> {t('Tambah Item')}
                    </Button>
                </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-ob-line">
                {/* desain-abaikan: editor item invoice di dialog: sel masukan + lebar kolom bisa diubah */}
                <table className="table-fixed text-xs w-full" style={{ minWidth: Object.values(widths).reduce((a, b) => a + b, 0) }}>
                    <thead>
                        <tr className="bg-ob-inner border-b border-ob-line">
                            <ResizableTh width={widths.no} onResizeStart={(e) => onMouseDown('no', e)} className="px-2 py-2.5 text-xs font-semibold text-ob-ink-3 text-left">#</ResizableTh>
                            <ResizableTh width={widths.client} onResizeStart={(e) => onMouseDown('client', e)} className="px-2 py-2.5 text-xs font-semibold text-ob-ink-2 text-left">{t('Klien')}</ResizableTh>
                            <ResizableTh width={widths.service} onResizeStart={(e) => onMouseDown('service', e)} className="px-2 py-2.5 text-xs font-semibold text-ob-ink-2 text-left">{t('Nama Layanan')}</ResizableTh>
                            <ResizableTh width={widths.qty} onResizeStart={(e) => onMouseDown('qty', e)} className="px-2 py-2.5 text-xs font-semibold text-ob-ink-2 text-left">
                                <TooltipProvider delayDuration={0}>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <span className="inline-flex items-center gap-1 cursor-default">
                                                {t('Qty')}
                                                <Info className="w-3 h-3 text-ob-act" />
                                            </span>
                                        </TooltipTrigger>
                                        <TooltipContent side="top" className="max-w-48 text-center leading-relaxed">
                                            {t('Gunakan titik atau koma sebagai pemisah desimal.')}<br />
                                            {t('Contoh:')} <span className="font-mono">1.5</span>, <span className="font-mono">5.000,25</span>
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            </ResizableTh>
                            <ResizableTh width={widths.unit} onResizeStart={(e) => onMouseDown('unit', e)} className="px-2 py-2.5 text-xs font-semibold text-ob-ink-2 text-left">{t('Satuan')}</ResizableTh>
                            <ResizableTh width={widths.price} onResizeStart={(e) => onMouseDown('price', e)} className="px-2 py-2.5 text-xs font-semibold text-ob-ink-2 text-left">{t('Harga Sat.')}</ResizableTh>
                            <ResizableTh width={widths.hpp} onResizeStart={(e) => onMouseDown('hpp', e)} className="px-2 py-2.5 text-xs font-semibold text-ob-ink-2 text-left">{t('HPP')}</ResizableTh>
                            <ResizableTh width={widths.pph} onResizeStart={(e) => onMouseDown('pph', e)} className="px-2 py-2.5 text-xs font-semibold text-ob-ink-2 text-left" title={t('Titipan Pajak (PPh)')}>{t('PPh')}</ResizableTh>
                            <ResizableTh width={widths.subtotal} onResizeStart={(e) => onMouseDown('subtotal', e)} className="px-2 py-2.5 text-xs font-semibold text-ob-ink-2 text-left">{t('Subtotal')}</ResizableTh>
                            <th style={{ width: widths.del, minWidth: widths.del }} />
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-ob-line">
                        {items.map((item, idx) => (
                            <tr key={idx} className={cn('hover:bg-ob-inner transition-colors group', item.is_tax_deposit && 'bg-ob-wait/12')}>
                                <td className="px-1 py-1.5 text-center overflow-hidden">
                                    <span className="font-mono text-ob-ink-3">{idx + 1}</span>
                                </td>
                                <td className="px-1 py-1.5 overflow-hidden">
                                    <Combobox
                                        options={clientOptions}
                                        value={item.client_id}
                                        onChange={(v) => updateItem(idx, 'client_id', v ? Number(v) : null)}
                                        placeholder={t('Pilih klien...')}
                                        clearable
                                        popoverWidth="w-56"
                                        className="w-full [&_button]:h-8 [&_button]:text-xs [&_button]:px-2 [&_button]:rounded-lg [&_button]:ring-0 [&_button]:shadow-none"
                                    />
                                </td>
                                <td className="px-1 py-1.5 overflow-hidden">
                                    <Input
                                        value={item.service_name}
                                        onChange={(e) => handleServiceChange(idx, e.target.value)}
                                        placeholder={t('Nama layanan...')}
                                        list={`services-monthly-${idx}`}
                                        error={errors?.[`items.${idx}.service_name`]}
                                        className={itemCellCls}
                                    />
                                    <datalist id={`services-monthly-${idx}`}>
                                        {services.map((s) => <option key={s.id} value={s.name} />)}
                                    </datalist>
                                </td>
                                <td className="px-1 py-1.5 overflow-hidden">
                                    <Input
                                        type="text"
                                        inputMode="decimal"
                                        value={item.quantity === 0 ? '' : String(item.quantity)}
                                        onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                                        placeholder="1"
                                        className={itemCellCls}
                                    />
                                </td>
                                <td className="px-1 py-1.5 overflow-hidden">
                                    <Input
                                        list={`unit-monthly-${idx}`}
                                        value={item.unit}
                                        onChange={(e) => updateItem(idx, 'unit', e.target.value)}
                                        placeholder={t('satuan')}
                                        className={itemCellCls}
                                    />
                                    <datalist id={`unit-monthly-${idx}`}>
                                        {COMMON_UNITS.map((u) => <option key={u} value={u} />)}
                                    </datalist>
                                </td>
                                <td className="px-1 py-1.5 overflow-hidden">
                                    <CurrencyCell value={item.unit_price} onChange={(v) => updateItem(idx, 'unit_price', v)} />
                                </td>
                                <td className="px-1 py-1.5 overflow-hidden">
                                    <CurrencyCell value={item.cogs_amount} onChange={(v) => updateItem(idx, 'cogs_amount', v)} />
                                </td>
                                <td className="px-1 py-1.5 text-center overflow-hidden">
                                    <TooltipProvider delayDuration={0}><Tooltip><TooltipTrigger asChild><Button variant="ghost" size={null}
                                        type="button"
                                        onClick={() => updateItem(idx, 'is_tax_deposit', !item.is_tax_deposit)}
                                       
                                        className={cn('whitespace-normal', 
                                            'h-5 w-5 rounded inline-flex items-center justify-center border text-xs font-bold transition-colors',
                                            item.is_tax_deposit
                                                ? 'bg-ob-wait border-ob-wait/30 text-white'
                                                : 'border-ob-line-strong text-transparent hover:border-ob-wait/30',
                                        )}
                                    >✓</Button></TooltipTrigger><TooltipContent>{item.is_tax_deposit ? t('Titipan pajak: aktif') : t('Titipan pajak: nonaktif')}</TooltipContent></Tooltip></TooltipProvider>
                                </td>
                                <td className="px-2 py-1.5 text-right overflow-hidden">
                                    <span className="font-semibold text-ob-ink tabular-nums truncate block">
                                        {formatCurrency(itemTotals[idx])}
                                    </span>
                                </td>
                                <td className="px-1 py-1.5 text-center overflow-hidden">
                                    {items.length > 1 && (
                                        <Button variant="ghost" size={null}
                                            type="button"
                                            onClick={() => removeItem(idx)}
                                            className="h-6 w-6 rounded inline-flex items-center justify-center text-ob-ink-3 hover:text-ob-late hover:bg-ob-late/12 transition-colors font-normal whitespace-normal"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

// ─── Invoice Summary ─────────────────────────────────────────────────────────

interface SummaryState {
    discount_type: 'fixed' | 'percentage';
    discount_value: number;
    discount_reason: string;
}

interface InvoiceSummaryProps {
    items: ItemForm[];
    summary: SummaryState;
    onSummaryChange: (s: SummaryState) => void;
}

function InvoiceSummary({ items, summary, onSummaryChange }: InvoiceSummaryProps) {
    const subtotal = items.filter((i) => !i.is_tax_deposit).reduce((acc, i) => acc + Math.round(i.unit_price * parseQty(String(i.quantity))), 0);
    const taxDeposit = items.filter((i) => i.is_tax_deposit).reduce((acc, i) => acc + Math.round(i.unit_price * parseQty(String(i.quantity))), 0);
    const discountAmount = summary.discount_type === 'fixed'
        ? summary.discount_value
        : Math.round((subtotal * summary.discount_value) / 100);
    const total = Math.max(0, subtotal - discountAmount) + taxDeposit;

    return (
        <div className="rounded-2xl border border-ob-line bg-ob-inner p-4 space-y-4">
            <h4 className="text-sm font-semibold text-ob-ink">{t('Ringkasan')}</h4>

            {/* Discount */}
            <div className="space-y-2">
                <Label className="text-xs text-ob-ink-2">{t('Diskon')}</Label>
                <div className="flex gap-2">
                    <Tabs
                        items={[
                            { value: 'fixed', label: t('Nominal') },
                            { value: 'percentage', label: t('Persen') },
                        ]}
                        value={summary.discount_type}
                        onChange={(v) => onSummaryChange({ ...summary, discount_type: v as 'fixed' | 'percentage' })}
                    />
                    {summary.discount_type === 'fixed' ? (
                        <CurrencyInput
                            value={summary.discount_value}
                            onChange={(v) => onSummaryChange({ ...summary, discount_value: v })}
                            className="flex-1"
                        />
                    ) : (
                        <Input
                            type="text"
                            inputMode="decimal"
                            value={summary.discount_value === 0 ? '' : String(summary.discount_value)}
                            onChange={(e) => onSummaryChange({ ...summary, discount_value: parseFloat(e.target.value.replace(',', '.')) || 0 })}
                            placeholder="0"
                            className="flex-1"
                            iconRight={<span className="text-xs text-ob-ink-3">%</span>}
                        />
                    )}
                </div>
                {summary.discount_value > 0 && (
                    <Input
                        placeholder={t('Alasan diskon (opsional)')}
                        value={summary.discount_reason}
                        onChange={(e) => onSummaryChange({ ...summary, discount_reason: e.target.value })}
                    />
                )}
            </div>

            <Separator />

            {/* Totals */}
            <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-ob-ink-2">
                    <span>{t('Subtotal')}</span>
                    <span>{formatCurrency(subtotal)}</span>
                </div>
                {taxDeposit > 0 && (
                    <div className="flex justify-between text-ob-ink-2">
                        <span>{t('Titipan Pajak')}</span>
                        <span>{formatCurrency(taxDeposit)}</span>
                    </div>
                )}
                {discountAmount > 0 && (
                    <div className="flex justify-between text-ob-late">
                        <span>{summary.discount_type === 'percentage' && summary.discount_value > 0 ? t('Diskon ({{value}}%)', { value: summary.discount_value }) : t('Diskon')}</span>
                        <span>- {formatCurrency(discountAmount)}</span>
                    </div>
                )}
                <Separator />
                <div className="flex justify-between font-semibold text-ob-ink">
                    <span>{t('Total')}</span>
                    <span className="text-ob-act">{formatCurrency(total)}</span>
                </div>
            </div>
        </div>
    );
}

// ─── Monthly Invoice Form Modal ───────────────────────────────────────────────

interface MonthlyFormState {
    template_id: number | null;
    scheduled_date: string;
    issue_date: string;
    due_date: string;
    items: ItemForm[];
    discount_type: 'fixed' | 'percentage';
    discount_value: number;
    discount_reason: string;
}

const EMPTY_MONTHLY_FORM: MonthlyFormState = {
    template_id: null,
    scheduled_date: toLocalIso(new Date()),
    issue_date: toLocalIso(new Date()),
    due_date: '',
    items: [{ ...EMPTY_ITEM }],
    discount_type: 'fixed',
    discount_value: 0,
    discount_reason: '',
};

interface MonthlyFormModalProps {
    open: boolean;
    onClose: () => void;
    onSuccess: (inv: MonthlyInvoice) => void;
    editTarget?: MonthlyInvoice | null;
    clients: Client[];
    services: Service[];
    activeTemplates: ActiveTemplate[];
    defaultMonth: number;
    defaultYear: number;
}

function MonthlyFormModal({
    open,
    onClose,
    onSuccess,
    editTarget,
    clients,
    services,
    activeTemplates,
    defaultMonth,
    defaultYear,
}: MonthlyFormModalProps) {
    const isEdit = !!editTarget;
    const [form, setForm] = React.useState<MonthlyFormState>(EMPTY_MONTHLY_FORM);
    const [errors, setErrors] = React.useState<Record<string, string>>({});
    const [loading, setLoading] = React.useState(false);

    React.useEffect(() => {
        if (open) {
            if (editTarget) {
                const d = editTarget.invoice_data;
                setForm({
                    template_id: editTarget.template_id,
                    scheduled_date: editTarget.scheduled_date,
                    issue_date: editTarget.issue_date ?? '',
                    due_date: editTarget.due_date ?? '',
                    items: (d.items ?? []).map((i) => ({
                        client_id: i.client_id,
                        service_name: i.service_name,
                        quantity: i.quantity,
                        unit: i.unit ?? '',
                        unit_price: i.unit_price,
                        cogs_amount: i.cogs_amount,
                        is_tax_deposit: i.is_tax_deposit,
                    })),
                    discount_type: d.discount_type ?? 'fixed',
                    discount_value: d.discount_value ?? 0,
                    discount_reason: d.discount_reason ?? '',
                });
            } else {
                const d = toLocalIso(new Date(defaultYear, defaultMonth - 1, 1));
                setForm({ ...EMPTY_MONTHLY_FORM, scheduled_date: d });
            }
            setErrors({});
        }
    }, [open, editTarget, defaultMonth, defaultYear]);

    const loadFromTemplate = (templateId: number | null) => {
        if (!templateId) return;
        const tmpl = activeTemplates.find((tpl) => tpl.id === templateId);
        if (!tmpl) return;
        const d = tmpl.invoice_template;
        setForm((prev) => ({
            ...prev,
            template_id: templateId,
            items: (d.items ?? []).map((i) => ({
                client_id: i.client_id,
                service_name: i.service_name,
                quantity: i.quantity,
                unit: i.unit ?? '',
                unit_price: i.unit_price,
                cogs_amount: i.cogs_amount,
                is_tax_deposit: i.is_tax_deposit,
            })),
            discount_type: d.discount_type ?? 'fixed',
            discount_value: d.discount_value ?? 0,
            discount_reason: d.discount_reason ?? '',
        }));
    };

    const handleSubmit = async () => {
        setLoading(true);
        setErrors({});

        const url = isEdit ? `/recurring-invoices/monthly/${editTarget!.id}` : '/recurring-invoices/monthly';

        const payload = {
            template_id: form.template_id,
            scheduled_date: form.scheduled_date,
            issue_date: form.issue_date || null,
            due_date: form.due_date || null,
            items: form.items.map((item) => ({ ...item, quantity: parseQty(String(item.quantity)) })),
            discount_type: form.discount_type,
            discount_value: form.discount_value,
            discount_reason: form.discount_reason,
        };

        try {
            const res = await api(url, {
                method: isEdit ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            const json = await res.json();

            if (!res.ok) {
                if (res.status === 422 && json.errors) {
                    setErrors(json.errors);
                    toastErrors(json.errors, 'RecurringInvoiceForm');
                } else {
                    toastError(json.message ?? t('Terjadi kesalahan.'));
                    console.error('[RecurringInvoiceForm]', res.status, json);
                }
                return;
            }

            toast.success(json.message);
            onSuccess(json.invoice);
            onClose();
        } catch (err) {
            toastError(err instanceof Error ? err.message : t('Terjadi kesalahan jaringan.'));
            console.error('[RecurringInvoiceForm]', err);
        } finally {
            setLoading(false);
        }
    };

    const templateOptions = activeTemplates.map((tpl) => ({ value: String(tpl.id), label: tpl.label }));

    return (
        <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
            <DialogContent size="4xl" className="max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <div className="flex items-center gap-4 my-3">
                        <div className="h-12 w-12 bg-ob-pos/12 rounded-xl flex items-center justify-center">
                            <FileText className="w-6 h-6 text-ob-pos" />
                        </div>
                        <div>
                            <DialogTitle>{isEdit ? t('Ubah Invoice Berulang') : t('Buat Invoice Berulang')}</DialogTitle>
                            <DialogDescription className="text-sm text-ob-ink-2 mt-0.5">{t('Invoice draft untuk bulan ini')}</DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <div className="px-6 pb-2 space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {!isEdit && (
                            <div className="sm:col-span-2">
                                <Combobox
                                    label={t('Template') + ' *'}
                                    error={errors.template_id}
                                    options={templateOptions}
                                    value={form.template_id ? String(form.template_id) : ''}
                                    onChange={(v) => {
                                        const id = v ? Number(v) : null;
                                        setForm({ ...form, template_id: id });
                                        loadFromTemplate(id);
                                    }}
                                    placeholder={t('Pilih template untuk mengisi otomatis')}
                                />
                            </div>
                        )}
                        <DatePicker
                            label={t('Tanggal Terjadwal *')}
                            value={form.scheduled_date ? new Date(form.scheduled_date) : undefined}
                            onChange={(d) => setForm({ ...form, scheduled_date: d ? toLocalIso(d) : '' })}
                            error={errors.scheduled_date}
                        />
                        <DatePicker
                            label={t('Tanggal Invoice')}
                            value={form.issue_date ? new Date(form.issue_date) : undefined}
                            onChange={(d) => setForm({ ...form, issue_date: d ? toLocalIso(d) : '' })}
                        />
                        <DatePicker
                            label={t('Tanggal Jatuh Tempo')}
                            value={form.due_date ? new Date(form.due_date) : undefined}
                            onChange={(d) => setForm({ ...form, due_date: d ? toLocalIso(d) : '' })}
                        />
                    </div>

                    <Separator />

                    <div>
                        <h4 className="text-sm font-semibold text-ob-ink mb-3">{t('Item Invoice')}</h4>
                        <ItemsRepeater
                            items={form.items}
                            onChange={(items) => setForm({ ...form, items })}
                            clients={clients}
                            services={services}
                            errors={errors}
                        />
                    </div>

                    <InvoiceSummary
                        items={form.items}
                        summary={{
                            discount_type: form.discount_type,
                            discount_value: form.discount_value,
                            discount_reason: form.discount_reason,
                        }}
                        onSummaryChange={(s) => setForm({ ...form, ...s })}
                    />
                </div>

                <DialogFooter>
                    <Button variant="zinc" onClick={onClose} disabled={loading} className="w-full sm:w-auto order-2 sm:order-1">
                        {t('Batal')}
                    </Button>
                    <Button
                        variant="primary"
                        onClick={handleSubmit}
                        disabled={loading}
                        className="w-full sm:w-auto order-1 sm:order-2"
                    >
                        {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        {isEdit ? t('Simpan Perubahan') : t('Buat Invoice')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// ─── Generate Modal ───────────────────────────────────────────────────────────

/** Jatuh tempo bawaan dialog: hari ini + termin bawaan perusahaan (disetel dari form invoice baru). */
function useDefaultDueDate(): () => string {
    const { defaultDueDays } = usePage<{ defaultDueDays: number }>().props;

    return () => {
        const d = new Date();
        d.setDate(d.getDate() + defaultDueDays);
        return toLocalIso(d);
    };
}

interface GenerateModalProps {
    pending: RecurringTemplate[];
    filter: number | null;
    open: boolean;
    onClose: () => void;
    onSuccess: () => void;
    month: number;
    year: number;
}

function GenerateModal({ open, onClose, onSuccess, month, year, pending, filter }: GenerateModalProps) {
    const defaultDue = useDefaultDueDate();
    const [issueDate, setIssueDate] = React.useState(toLocalIso(new Date()));
    const [dueDate, setDueDate] = React.useState(defaultDue);
    const [loading, setLoading] = React.useState(false);

    React.useEffect(() => {
        if (open) {
            setIssueDate(toLocalIso(new Date()));
            setDueDate(defaultDue());
        }
    }, [open]);

    const handle = async () => {
        setLoading(true);
        try {
            const res = await api('/recurring-invoices/monthly/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ month, year, template_id: filter, issue_date: issueDate, due_date: dueDate }),
            });
            const json = await res.json();
            if (!res.ok) {
                toastError(json.message ?? t('Gagal membuat draft.'));
                console.error('[Generate]', res.status, json);
                return;
            }
            toast.success(json.message);
            onSuccess();
            onClose();
        } catch (err) {
            toastError(err instanceof Error ? err.message : t('Terjadi kesalahan jaringan.'));
            console.error('[Generate]', err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
            <DialogContent size="md" className="w-[calc(100%-1.5rem)]">
                <DialogHeader className="border-0 pl-4 sm:pl-6">
                    <DialogTitle>{t('Buat {{count}} draft', { count: pending.length })}</DialogTitle>
                    <DialogDescription className="text-sm text-ob-ink-2">{monthYear(month, year)}</DialogDescription>
                </DialogHeader>
                <div className="px-4 sm:px-6 pb-4 space-y-4">
                    <div className="rounded-2xl bg-ob-inner p-4 text-sm">
                        <Layers className="float-right bg-ob-card text-ob-act rounded-xl p-2 size-11" />
                        {t('{{count}} tagihan', { count: pending.length })}
                        <strong className="block text-xl">{formatCurrency(sumAmounts(pending))}</strong>
                    </div>
                    <div className="divide-y divide-ob-line max-h-48 overflow-y-auto">
                        {pending.map((x) => (
                            <div key={x.id} className="flex justify-between gap-3 py-2 text-sm">
                                <span>{x.client_name}</span>
                                <strong>{formatCurrency(x.total_amount)}</strong>
                            </div>
                        ))}
                    </div>
                    <div className="grid grid-cols-1 min-[24rem]:grid-cols-2 gap-3">
                        <DatePicker
                            clearable={false}
                            label={t('Tanggal Invoice')}
                            value={issueDate ? new Date(issueDate) : undefined}
                            onChange={(d) => setIssueDate(d ? toLocalIso(d) : '')}
                        />
                        <DatePicker
                            clearable={false}
                            label={t('Jatuh Tempo')}
                            value={dueDate ? new Date(dueDate) : undefined}
                            onChange={(d) => setDueDate(d ? toLocalIso(d) : '')}
                        />
                    </div>
                    <p className="text-xs text-ob-ink-2">{t('Nilai sebelum PPN, termasuk titipan pajak.')}</p>
                </div>

                <DialogFooter className="flex-row justify-between sm:justify-between px-4 sm:px-6">
                    <Button variant="zinc" onClick={onClose} disabled={loading}>
                        {t('Batal')}
                    </Button>
                    <Button variant="primary" onClick={handle} disabled={loading} className="px-7">
                        {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        {t('Buat draft')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// ─── Publish Modal ─────────────────────────────────────────────────────────────

interface PublishModalProps {
    open: boolean;
    onClose: () => void;
    onSuccess: (inv: MonthlyInvoice) => void;
    invoice: MonthlyInvoice | null;
}

function PublishModal({ open, onClose, onSuccess, invoice }: PublishModalProps) {
    const defaultDue = useDefaultDueDate();
    const [issueDate, setIssueDate] = React.useState('');
    const [dueDate, setDueDate] = React.useState('');
    const [loading, setLoading] = React.useState(false);

    React.useEffect(() => {
        if (open && invoice) {
            setIssueDate(invoice.issue_date ?? toLocalIso(new Date()));
            if (invoice.due_date) {
                setDueDate(invoice.due_date);
            } else {
                setDueDate(defaultDue());
            }
        }
    }, [open, invoice]);

    const handle = async () => {
        if (!invoice) return;
        setLoading(true);
        try {
            const res = await api(`/recurring-invoices/monthly/${invoice.id}/publish`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ issue_date: issueDate, due_date: dueDate }),
            });
            const json = await res.json();
            if (!res.ok) {
                toastError(json.message ?? t('Gagal menjadikan invoice.'));
                console.error('[Publish]', res.status, json);
                return;
            }
            toast.success(json.message);
            onSuccess(json.invoice);
            onClose();
        } catch (err) {
            toastError(err instanceof Error ? err.message : t('Terjadi kesalahan jaringan.'));
            console.error('[Publish]', err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
            <DialogContent size="sm" className="w-[calc(100%-1.5rem)]">
                <DialogHeader>
                    <div className="flex items-center gap-4 my-3">
                        <div className="h-12 w-12 bg-ob-pos/12 rounded-xl flex items-center justify-center">
                            <Send className="w-6 h-6 text-ob-pos" />
                        </div>
                        <div>
                            <DialogTitle>{t('Jadikan Invoice')}</DialogTitle>
                            <DialogDescription className="text-sm text-ob-ink-2 mt-0.5">
                                {invoice?.client_name} · {invoice?.template_name}
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <div className="px-4 sm:px-6 py-4 space-y-4">
                    <p className="text-sm text-ob-ink-2">
                        <strong className="block text-xl text-ob-ink mb-3">{formatCurrency(invoice?.total_amount ?? 0)}</strong>
                        {t('Nilai sebelum PPN, termasuk titipan pajak.')}{' '}
                        {t('Draft ini akan dijadikan invoice di menu Invoice dan tidak bisa diubah lagi di sini.')}
                    </p>
                    <div className="grid grid-cols-1 min-[24rem]:grid-cols-2 gap-3">
                        <DatePicker
                            clearable={false}
                            label={t('Tanggal Invoice *')}
                            value={issueDate ? new Date(issueDate) : undefined}
                            onChange={(d) => setIssueDate(d ? toLocalIso(d) : '')}
                        />
                        <DatePicker
                            clearable={false}
                            label={t('Jatuh Tempo *')}
                            value={dueDate ? new Date(dueDate) : undefined}
                            onChange={(d) => setDueDate(d ? toLocalIso(d) : '')}
                        />
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="zinc" onClick={onClose} disabled={loading} className="w-full sm:w-auto order-2 sm:order-1">
                        {t('Batal')}
                    </Button>
                    <Button variant="green" onClick={handle} disabled={loading} className="w-full sm:w-auto order-1 sm:order-2">
                        {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        {t('Jadikan Invoice')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// ─── Bulk Publish Modal ────────────────────────────────────────────────────────

interface BulkPublishModalProps {
    open: boolean;
    onClose: () => void;
    onSuccess: () => void;
    selectedIds: number[];
}

function BulkPublishModal({ open, onClose, onSuccess, selectedIds }: BulkPublishModalProps) {
    const [issueDate, setIssueDate] = React.useState(toLocalIso(new Date()));
    const defaultDue = useDefaultDueDate();
    const [dueDate, setDueDate] = React.useState(defaultDue);
    const [loading, setLoading] = React.useState(false);

    const handle = async () => {
        setLoading(true);
        try {
            const res = await api('/recurring-invoices/monthly/bulk-publish', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: selectedIds, issue_date: issueDate, due_date: dueDate }),
            });
            const json = await res.json();
            if (!res.ok) {
                toastError(json.message ?? t('Gagal menjadikan invoice secara massal.'));
                console.error('[BulkPublish]', res.status, json);
                return;
            }
            toast.success(json.message);
            onSuccess();
            onClose();
        } catch (err) {
            toastError(err instanceof Error ? err.message : t('Terjadi kesalahan jaringan.'));
            console.error('[BulkPublish]', err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
            <DialogContent size="sm" className="w-[calc(100%-1.5rem)]">
                <DialogHeader>
                    <div className="flex items-center gap-4 my-3">
                        <div className="h-12 w-12 bg-ob-pos/12 rounded-xl flex items-center justify-center">
                            <CheckCircle2 className="w-6 h-6 text-ob-pos" />
                        </div>
                        <div>
                            <DialogTitle>{t('Jadikan {{count}} Invoice', { count: selectedIds.length })}</DialogTitle>
                            <DialogDescription>{t('Periksa nominal dan tanggal sebelum melanjutkan.')}</DialogDescription>
                        </div>
                    </div>
                </DialogHeader>
                <div className="px-4 sm:px-6 py-4 grid grid-cols-1 min-[24rem]:grid-cols-2 gap-3">
                    <DatePicker
                        clearable={false}
                        label={t('Tanggal Invoice *')}
                        value={issueDate ? new Date(issueDate) : undefined}
                        onChange={(d) => setIssueDate(d ? toLocalIso(d) : '')}
                    />
                    <DatePicker
                        clearable={false}
                        label={t('Jatuh Tempo *')}
                        value={dueDate ? new Date(dueDate) : undefined}
                        onChange={(d) => setDueDate(d ? toLocalIso(d) : '')}
                    />
                </div>
                <DialogFooter>
                    <Button variant="zinc" onClick={onClose} disabled={loading} className="w-full sm:w-auto order-2 sm:order-1">
                        {t('Batal')}
                    </Button>
                    <Button variant="green" onClick={handle} disabled={loading} className="w-full sm:w-auto order-1 sm:order-2">
                        {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        {t('Jadikan Invoice')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

function sumAmounts(rows: { total_amount: number }[]) {
    return rows.reduce((sum, row) => sum + row.total_amount, 0);
}

function ClientName({ row, subtitle }: { row: RecurringTemplate | MonthlyInvoice; subtitle: string }) {
    const i = row.client_id % 4;
    const Icon = [Sailboat, Trees, Waves, Layers][i];
    return (
        <div className="flex items-center gap-2 @lg:gap-3 min-w-0 pr-2">
            <span
                className={cn(
                    'hidden @xs:grid place-items-center rounded-xl shrink-0 size-9 @lg:size-11',
                    ['bg-ob-act/10 text-ob-act', 'bg-ob-pos/10 text-ob-pos', 'bg-ob-wait/10 text-ob-wait', 'bg-ob-chip text-ob-ink'][
                        i
                    ],
                )}
            >
                <Icon size={20} />
            </span>
            <div className="min-w-0 text-sm">
                <div className="font-semibold break-words">{row.client_name}</div>
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <div className="truncate text-xs @lg:text-sm text-ob-ink-2 mt-1">{subtitle}</div>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-64">{subtitle}</TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            </div>
        </div>
    );
}

export default function RecurringInvoicesIndex({
    tab: activeTab,
    templates,
    monthly,
    analytics,
    analytics_year: analyticsYear,
    analytics_period: analyticsPeriod,
    clients,
    services,
    active_templates,
}: PageProps) {
    const [templateSearch, setTemplateSearch] = React.useState('');
    const [filters, setFilters] = React.useState(false);
    const [templateStatusFilter, setTemplateStatusFilter] = React.useState<string>('active');
    const [deleteTemplateTarget, setDeleteTemplateTarget] = React.useState<RecurringTemplate | null>(null);
    const [deleteTemplateLoading, setDeleteTemplateLoading] = React.useState(false);

    // ── Monthly state ──
    const [selectedIds, setSelectedIds] = React.useState<number[]>([]);
    const [generateOpen, setGenerateOpen] = React.useState(false);
    const [monthlyFormOpen, setMonthlyFormOpen] = React.useState(false);
    const [editMonthly, setEditMonthly] = React.useState<MonthlyInvoice | null>(null);
    const [publishTarget, setPublishTarget] = React.useState<MonthlyInvoice | null>(null);
    const [deleteMonthlyTarget, setDeleteMonthlyTarget] = React.useState<MonthlyInvoice | null>(null);
    const [deleteMonthlyLoading, setDeleteMonthlyLoading] = React.useState(false);
    const [bulkPublishOpen, setBulkPublishOpen] = React.useState(false);
    const [bulkDeleteLoading, setBulkDeleteLoading] = React.useState(false);

    const visit = (changes: Record<string, string | number | null>) => {
        router.get(
            companyUrl('/recurring-invoices'),
            {
                tab: activeTab,
                month,
                year,
                status: monthly.status_filter,
                template_id: filter,
                analytics_period: analyticsPeriod,
                ...changes,
            },
            { preserveState: true, preserveScroll: true, onSuccess: () => setSelectedIds([]) },
        );
    };

    // ── Filtered templates ──
    const filteredTemplates = React.useMemo(() => {
        return templates.filter((tpl) => {
            const matchStatus = templateStatusFilter === 'all' || tpl.status === templateStatusFilter;
            const matchSearch =
                !templateSearch ||
                tpl.template_name.toLowerCase().includes(templateSearch.toLowerCase()) ||
                tpl.client_name.toLowerCase().includes(templateSearch.toLowerCase());
            return matchStatus && matchSearch;
        });
    }, [templates, templateSearch, templateStatusFilter]);

    // ── Template CRUD handlers ──
    const handleDeleteTemplate = async () => {
        if (!deleteTemplateTarget) return;
        setDeleteTemplateLoading(true);
        try {
            const res = await api(`/recurring-invoices/templates/${deleteTemplateTarget.id}`, {
                method: 'DELETE',
            });
            const json = await res.json();
            if (!res.ok) {
                toastError(json.message);
                console.error('[DeleteTemplate]', res.status, json);
                return;
            }
            toast.success(json.message);
            router.reload();
        } catch (err) {
            toastError(err instanceof Error ? err.message : t('Terjadi kesalahan jaringan.'));
            console.error('[DeleteTemplate]', err);
        } finally {
            setDeleteTemplateLoading(false);
            setDeleteTemplateTarget(null);
        }
    };

    const handleRestoreTemplate = async (template: RecurringTemplate) => {
        try {
            const res = await api(`/recurring-invoices/templates/${template.id}/restore`, {
                method: 'POST',
            });
            const json = await res.json();
            if (!res.ok) {
                toastError(json.message);
                console.error('[RestoreTemplate]', res.status, json);
                return;
            }
            router.reload();
            toast.success(json.message);
        } catch (err) {
            toastError(err instanceof Error ? err.message : t('Terjadi kesalahan jaringan.'));
            console.error('[RestoreTemplate]', err);
        }
    };

    const handleMonthlySuccess = (inv: MonthlyInvoice) => {
        const [year, month] = inv.scheduled_date.split('-').map(Number);
        visit({ year, month, status: inv.status, template_id: filter ? inv.template_id : null });
    };
    const handleDeleteMonthly = async () => {
        if (!deleteMonthlyTarget) return;
        setDeleteMonthlyLoading(true);
        try {
            const res = await api(`/recurring-invoices/monthly/${deleteMonthlyTarget.id}`, {
                method: 'DELETE',
            });
            const json = await res.json();
            if (!res.ok) {
                toastError(json.message);
                console.error('[DeleteMonthly]', res.status, json);
                return;
            }
            toast.success(json.message);
            router.reload();
            setSelectedIds((prev) => prev.filter((id) => id !== deleteMonthlyTarget!.id));
        } catch (err) {
            toastError(err instanceof Error ? err.message : t('Terjadi kesalahan jaringan.'));
            console.error('[DeleteMonthly]', err);
        } finally {
            setDeleteMonthlyLoading(false);
            setDeleteMonthlyTarget(null);
        }
    };

    const handleBulkDelete = async () => {
        if (!selectedIds.length) return;
        setBulkDeleteLoading(true);
        try {
            const res = await api('/recurring-invoices/monthly/bulk-destroy', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: selectedIds }),
            });
            const json = await res.json();
            if (!res.ok) {
                toastError(json.message);
                console.error('[BulkDelete]', res.status, json);
                return;
            }
            toast.success(json.message);
            router.reload();
            setSelectedIds([]);
        } catch (err) {
            toastError(err instanceof Error ? err.message : t('Terjadi kesalahan jaringan.'));
            console.error('[BulkDelete]', err);
        } finally {
            setBulkDeleteLoading(false);
        }
    };

    const toggleSelect = (id: number) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };
    const toggleSelectAll = () => {
        const draftIds = monthly.invoices.filter((i) => i.status === 'draft').map((i) => i.id);
        setSelectedIds((prev) => (prev.length === draftIds.length ? [] : draftIds));
    };

    const { can } = useCan();
    const create = can('create recurring-invoices');
    const edit = can('edit recurring-invoices');
    const { month, year, template_filter: filter } = monthly;
    const scoped = filter ? templates.filter((x) => x.id === filter) : templates;
    const totals = Array.from({ length: 13 }, (_, i) => scoped.reduce((sum, x) => sum + x.amounts[i], 0));
    const pending = scoped.filter((x) => x.pending.includes(month));
    const drafts = monthly.invoices.filter((x) => x.status === 'draft');
    const invoices = monthly.invoices.filter((x) => x.status === 'published');
    const categories = [
        {
            key: 'pending',
            label: t('Perlu dibuat'),
            short: t('Jadwal'),
            title: t('Jadwal bulan ini'),
            rows: pending,
            Icon: CalendarClock,
            tone: 'text-ob-act bg-ob-act/10',
            color: 'stroke-ob-act/40',
        },
        {
            key: 'draft',
            label: t('Draft'),
            short: t('Draft'),
            title: t('Siap ditinjau'),
            rows: drafts,
            Icon: FilePenLine,
            tone: 'text-ob-wait bg-ob-wait/10',
            color: 'stroke-ob-act-fill',
        },
        {
            key: 'published',
            label: t('Invoice'),
            short: t('Invoice'),
            title: t('Sudah jadi invoice'),
            rows: invoices,
            Icon: CheckCircle2,
            tone: 'text-ob-pos bg-ob-pos/10',
            color: 'stroke-ob-pos',
        },
    ].map((group) => ({ ...group, total: sumAmounts(group.rows) }));
    const current = categories.find((g) => g.key === monthly.status_filter) ?? categories.find((g) => g.rows.length) ?? categories[0];
    const changeStage = (status: string) => visit({ tab: 'monthly', status });
    const annual = activeTab === 'analytics';
    const manual = create && (
        <Button
            variant="ghost"
            className="bg-ob-inner text-ob-ink w-full @3xl:w-auto"
            onClick={() => {
                setEditMonthly(null);
                setMonthlyFormOpen(true);
            }}
        >
            <Plus size={16} />
            {t('Buat manual')}
        </Button>
    );
    const schedule = (tpl: RecurringTemplate, large = false) => (
        <div className={cn('grid grid-cols-12 gap-1', !large && 'max-w-48 mt-2')} aria-label={t('Jadwal penagihan')}>
            {Array.from({ length: 12 }, (_, i) => (
                <span
                    key={i}
                    aria-label={monthYear(i + 1, year)}
                    className={cn(
                        'rounded-lg',
                        large ? 'h-4' : 'h-2',
                        !tpl.months.includes(i + 1) ? 'bg-ob-chip/60' : month === i + 1 ? 'bg-ob-act-fill' : 'bg-ob-act-fill/35',
                    )}
                />
            ))}
        </div>
    );
    const tplById = new Map(templates.map((x) => [x.id, x]));
    const [confirmBulkDelete, setConfirmBulkDelete] = React.useState(false);
    const labels = Array.from({ length: 12 }, (_, i) => formatTanggal(new Date(year, i, 1), { month: 'short' }));
    const yearOptions = Array.from(new Set([year, ...[-2, -1, 0, 1].map((i) => new Date().getFullYear() + i)]))
        .sort()
        .map((y) => ({ value: String(y), label: String(y) }));

    return (
        <>
            <div className="@container billing-cycle space-y-4 text-ob-ink">
                <header className="flex items-center justify-between gap-2 @3xl:mb-6">
                    <h1 className="flex items-center gap-3 text-2xl @3xl:text-3xl font-bold tracking-tight">
                        <Repeat2 className="hidden @lg:block text-ob-act" size={28} />
                        {t('Invoice Berulang', { context: 'menu' })}
                    </h1>
                    <div className="flex items-center gap-3">
                        {activeTab === 'monthly' && <div className="hidden @3xl:block">{manual}</div>}
                        <TutorialButton slug="recurring-invoices" className="@max-lg:text-[0px] @max-lg:gap-0 @max-lg:px-2" />
                    </div>
                </header>
                <div className="relative space-y-4 @3xl:space-y-6">
                    <Tabs
                        fullWidth
                        className="bg-ob-card @lg:max-w-[25rem] @max-lg:[&_button]:px-1 @max-lg:[&_button]:gap-0 @max-lg:[&_button>span:first-child]:hidden @max-xs:[&_button]:text-xs"
                        items={[
                            { value: 'monthly', label: t('Penagihan'), icon: <Calendar size={16} /> },
                            { value: 'templates', label: t('Template'), icon: <Layers size={16} /> },
                            { value: 'analytics', label: t('Analitik'), icon: <ChartLine size={16} /> },
                        ]}
                        value={activeTab}
                        onChange={(tab) => visit({ tab, template_id: null, status: 'all' })}
                    />
                    {activeTab !== 'templates' && (
                        <BillingTicket
                            year={year}
                            month={month}
                            totals={totals}
                            annual={annual}
                            onChange={(month, year) => visit({ month, year, status: 'all' })}
                        />
                    )}
                </div>

                {activeTab === 'templates' ? (
                    <Card className="px-4 @3xl:px-7 py-4">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="mr-auto text-xl font-bold tracking-tight">{t('Jadwal penagihan')}</h2>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label={t('Filter')}
                                aria-expanded={filters}
                                onClick={() => setFilters(!filters)}
                            >
                                <ListFilter size={18} />
                            </Button>
                            {create && (
                                <Button onClick={() => router.get(companyUrl('/recurring-invoices/templates/create'))}>
                                    <Plus size={16} />
                                    {t('Buat template')}
                                </Button>
                            )}
                        </div>
                        {filters && (
                            <div className="flex flex-wrap items-center gap-3 my-3">
                                <Input
                                    placeholder={t('Cari template atau klien...')}
                                    value={templateSearch}
                                    onChange={(e) => setTemplateSearch(e.target.value)}
                                    icon={<Search size={16} />}
                                />
                                <Combobox
                                    options={[
                                        { value: 'all', label: t('Semua') },
                                        { value: 'active', label: t('Aktif') },
                                        { value: 'archived', label: t('Diarsipkan') },
                                    ]}
                                    value={templateStatusFilter}
                                    onChange={(v) => setTemplateStatusFilter(String(v || 'all'))}
                                />
                            </div>
                        )}
                        <div className="grid @3xl:grid-cols-[40%_34%_26%] items-center text-sm text-ob-ink-2 pb-4 @max-lg:mt-2">
                            <span>
                                {filteredTemplates.length} {t('Template')} · {year}
                            </span>
                            <div className="hidden @3xl:grid grid-cols-12 gap-1 text-center text-xs">
                                {labels.map((x, i) => (
                                    <span key={i} className={cn(i + 1 === month && 'text-ob-act font-semibold')}>
                                        {x}
                                    </span>
                                ))}
                            </div>
                            <span className="hidden @3xl:block text-right pr-10">{t('Per tagihan')}</span>
                        </div>
                        {filteredTemplates.map((tpl) => (
                            <details key={tpl.id} className="border-t border-ob-line group">
                                <summary className="grid grid-cols-[minmax(0,1fr)_auto] @3xl:grid-cols-[40%_34%_26%] items-center cursor-pointer py-4 hover:bg-ob-hover/50">
                                    <ClientName row={tpl} subtitle={tpl.template_name + ' · ' + t(FREQUENCY_LABELS[tpl.frequency])} />
                                    <div className="hidden @3xl:block">{schedule(tpl, true)}</div>
                                    <div className="flex justify-end items-center gap-2 @lg:gap-5 text-xs @lg:text-sm font-semibold">
                                        {formatCurrency(tpl.total_amount)}
                                        <ChevronRight size={16} className="group-open:rotate-90" />
                                    </div>
                                    <div className="col-span-2 @3xl:hidden">{schedule(tpl)}</div>
                                </summary>
                                <div className="flex flex-wrap gap-3 items-center text-sm pb-4">
                                    <div className="mr-auto break-words">
                                        <strong>{tpl.template_name}</strong> ·{' '}
                                        {tpl.status === 'archived'
                                            ? t('Diarsipkan')
                                            : tpl.status === 'active'
                                              ? t('Aktif')
                                              : t('Tidak aktif')}
                                        <p>
                                            {formatTanggal(tpl.start_date)} – {formatTanggal(tpl.end_date)} · {tpl.generated_count}/
                                            {tpl.total_invoices_count} {t('Dibuat')} · {tpl.published_count} {t('Invoice')}
                                        </p>
                                    </div>
                                    <Button
                                        variant="outline"
                                        onClick={() => visit({ tab: 'monthly', template_id: tpl.id, status: 'all' })}
                                    >
                                        {t('Penagihan')}
                                    </Button>
                                    {edit &&
                                        (tpl.status === 'archived' ? (
                                            <Button onClick={() => handleRestoreTemplate(tpl)}>
                                                <RotateCcw size={16} />
                                                {t('Pulihkan')}
                                            </Button>
                                        ) : (
                                            <>
                                                <Button
                                                    variant="outline"
                                                    onClick={() =>
                                                        router.get(companyUrl(`/recurring-invoices/templates/${tpl.id}/edit`))
                                                    }
                                                >
                                                    {t('Edit')}
                                                </Button>
                                                <Button variant="red" onClick={() => setDeleteTemplateTarget(tpl)}>
                                                    {t('Hapus')}
                                                </Button>
                                            </>
                                        ))}
                                </div>
                            </details>
                        ))}
                        {!filteredTemplates.length && <EmptyState icon={<Layers />} title={t('Belum ada template')} />}
                    </Card>
                ) : annual ? (
                    <>
                        <Card className="p-4 @lg:p-7">
                            <div className="flex flex-wrap justify-between gap-2 items-center mb-4 font-bold">
                                <h2 className="text-xl tracking-tight">
                                    {t('Rincian {{month}}', { month: formatTanggal(new Date(year, month - 1, 1), { month: 'long' }) })}
                                </h2>
                                {formatCurrency(totals[month])}
                            </div>
                            <div className="grid @xl:grid-cols-[32%_1fr] items-center gap-4">
                                <div className="relative mx-auto size-36 @3xl:size-52">
                                    <svg viewBox="0 0 200 200" aria-hidden>
                                        {Array.from({ length: 80 }, (_, i) => {
                                            const n = ((i + 0.5) * totals[month]) / 80;
                                            return (
                                                <path
                                                    key={i}
                                                    transform={`rotate(${i * 4.5} 100 100)`}
                                                    d="M100 4V30"
                                                    strokeLinecap="round"
                                                    strokeWidth={4}
                                                    className={
                                                        !totals[month]
                                                            ? 'stroke-ob-chip'
                                                            : categories[
                                                                  n < categories[2].total
                                                                      ? 2
                                                                      : n < categories[2].total + categories[1].total
                                                                        ? 1
                                                                        : 0
                                                              ].color
                                                    }
                                                />
                                            );
                                        })}
                                    </svg>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center text-sm">
                                        {t('Invoice')}
                                        <strong className="text-2xl">{percent(categories[2].total / (totals[month] || 1))}</strong>
                                    </div>
                                </div>
                                <div className="divide-y divide-ob-line">
                                    {categories
                                        .slice()
                                        .reverse()
                                        .map((g) => (
                                            <Button
                                                variant={null}
                                                size={null}
                                                key={g.key}
                                                className="flex w-full items-center gap-2 text-sm py-3 text-left rounded-none whitespace-normal hover:bg-ob-hover"
                                                onClick={() => changeStage(g.key)}
                                            >
                                                <svg width="12" height="12" aria-hidden>
                                                    <path d="M6 5V6" strokeWidth="10" strokeLinecap="round" className={g.color} />
                                                </svg>
                                                <span className="mr-auto font-semibold">
                                                    {g.label}
                                                    <small className="block text-ob-ink-2 font-normal">
                                                        {t('{{count}} tagihan', { count: g.rows.length })}
                                                    </small>
                                                </span>
                                                <span className="text-right font-semibold">
                                                    {formatCurrency(g.total)}
                                                    <small className="block text-ob-ink-2 font-normal">
                                                        {percent(g.total / (totals[month] || 1))}
                                                    </small>
                                                </span>
                                                <ChevronRight size={16} />
                                            </Button>
                                        ))}
                                </div>
                            </div>
                        </Card>
                        <details>
                            <summary className="cursor-pointer text-sm font-semibold mb-3">{t('Analitik lanjutan')}</summary>
                            <div className="space-y-6">
                                {/* Controls */}
                                <div className="flex items-center gap-3 flex-wrap">
                                    <Combobox
                                        options={yearOptions}
                                        value={String(analyticsYear)}
                                        onChange={(v) => {
                                            if (v) {
                                                visit({ year: Number(v) });
                                            }
                                        }}
                                        placeholder={t('Tahun')}
                                        className="w-32"
                                    />
                                    <Tabs
                                        items={[
                                            { value: 'monthly', label: t('Bulanan') },
                                            { value: 'quarterly', label: t('Triwulanan') },
                                        ]}
                                        value={analyticsPeriod}
                                        onChange={(p) => {
                                            visit({ analytics_period: p });
                                        }}
                                    />
                                </div>

                                {/* KPI metrics */}
                                <div className="grid @sm:grid-cols-2 @4xl:grid-cols-4 gap-4">
                                    <StatsCard
                                        label={t('Pendapatan {{year}}', { year: analyticsYear })}
                                        value={formatCurrency(analytics.metrics.current_year)}
                                        icon={<TrendingUp />}
                                        color="blue"
                                    />
                                    <StatsCard
                                        label={t('Pendapatan {{year}}', { year: analyticsYear - 1 })}
                                        value={formatCurrency(analytics.metrics.previous_year)}
                                        icon={<TrendingDown />}
                                        color="indigo"
                                    />
                                    <StatsCard
                                        label={t('Pertumbuhan')}
                                        value={`${analytics.metrics.growth_rate > 0 ? '+' : ''}${analytics.metrics.growth_rate}%`}
                                        icon={analytics.metrics.growth_rate >= 0 ? <TrendingUp /> : <TrendingDown />}
                                        color={analytics.metrics.growth_rate >= 0 ? 'green' : 'red'}
                                    />
                                    <StatsCard
                                        label={t('Rata-rata Bulanan')}
                                        value={formatCurrency(analytics.metrics.average_monthly)}
                                        icon={<BarChart3 />}
                                        color="blue"
                                    />
                                </div>

                                {/* Revenue chart */}
                                <Card>
                                    <CardContent className="p-[22px]">
                                        <h3 className="text-sm font-semibold text-ob-ink mb-4">
                                            {analyticsPeriod === 'monthly'
                                                ? t('Pendapatan Bulanan {{year}}', { year: analyticsYear })
                                                : t('Pendapatan Triwulanan {{year}}', { year: analyticsYear })}
                                        </h3>
                                        <ReactApexChart
                                            type="bar"
                                            height={260}
                                            series={[{ name: t('Pendapatan'), data: analytics.chart.map((c) => c.revenue) }]}
                                            options={{
                                                chart: {
                                                    toolbar: { show: false },
                                                    background: 'transparent',
                                                    accessibility: { description: t('Grafik batang pendapatan invoice berulang') },
                                                },
                                                xaxis: {
                                                    categories: analytics.chart.map((c, i) =>
                                                        c.label.startsWith('Q')
                                                            ? c.label
                                                            : formatTanggal(new Date(analyticsYear, i, 1), { month: 'short' }),
                                                    ),
                                                    labels: { style: { colors: 'var(--ob-ink-3)', fontSize: '12px' } },
                                                },
                                                yaxis: {
                                                    labels: {
                                                        formatter: (v) => (v === 0 ? 'Rp 0' : `Rp ${compactRupiah(Number(v))}`),
                                                        style: { colors: 'var(--ob-ink-3)', fontSize: '11px' },
                                                    },
                                                },
                                                colors: ['var(--ob-act-fill)'],
                                                plotOptions: { bar: { borderRadius: 6, columnWidth: '60%' } },
                                                dataLabels: { enabled: false },
                                                grid: { borderColor: 'var(--ob-line)', strokeDashArray: 3 },
                                                tooltip: { y: { formatter: (v) => formatCurrency(v) } },
                                                theme: {
                                                    mode: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
                                                },
                                            }}
                                        />
                                    </CardContent>
                                </Card>

                                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                                    {/* Template performance */}
                                    <div className="xl:col-span-2">
                                        <Card>
                                            <CardContent className="p-[22px]">
                                                <h3 className="text-sm font-semibold text-ob-ink mb-4">{t('Performa Template')}</h3>
                                                {analytics.template_stats.length === 0 ? (
                                                    <p className="text-sm text-ob-ink-2 text-center py-6">{t('Belum ada data')}</p>
                                                ) : (
                                                    <div className="overflow-x-auto">
                                                        {/* desain-abaikan: tabel statistik ringkas dengan batang inline, bukan data berpaginasi */}
                                                        <table className="w-full text-sm">
                                                            <thead className="bg-ob-inner border-b border-ob-line">
                                                                <tr>
                                                                    <th className="px-3 py-3 text-left text-xs font-semibold text-ob-ink-2">
                                                                        {t('Template')}
                                                                    </th>
                                                                    <th className="px-3 py-3 text-right text-xs font-semibold text-ob-ink-2">
                                                                        {t('Pendapatan')}
                                                                    </th>
                                                                    <th className="px-3 py-3 text-right text-xs font-semibold text-ob-ink-2 hidden sm:table-cell">
                                                                        {t('Inv')}
                                                                    </th>
                                                                    <th className="px-3 py-3 text-right text-xs font-semibold text-ob-ink-2 hidden md:table-cell">
                                                                        {t('Jadi invoice')}
                                                                    </th>
                                                                    <th className="px-3 py-3 text-right text-xs font-semibold text-ob-ink-2 hidden md:table-cell">
                                                                        {t('Margin')}
                                                                    </th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-ob-line-soft">
                                                                {analytics.template_stats.map((ts, i) => (
                                                                    <tr key={i} className="hover:bg-ob-inner">
                                                                        <td className="py-2.5">
                                                                            <div className="font-medium text-ob-ink truncate max-w-[180px]">
                                                                                {ts.name}
                                                                            </div>
                                                                            <div className="text-xs text-ob-ink-2">{ts.client}</div>
                                                                        </td>
                                                                        <td className="py-2.5 text-right font-medium text-ob-ink">
                                                                            {formatCurrency(ts.revenue)}
                                                                        </td>
                                                                        <td className="py-2.5 text-right text-ob-ink-2 hidden sm:table-cell">
                                                                            {ts.published}/{ts.count}
                                                                        </td>
                                                                        <td className="py-2.5 text-right hidden md:table-cell">
                                                                            <Badge
                                                                                variant={
                                                                                    ts.success_rate >= 80
                                                                                        ? 'emerald'
                                                                                        : ts.success_rate >= 50
                                                                                          ? 'yellow'
                                                                                          : 'red'
                                                                                }
                                                                                className="text-xs"
                                                                            >
                                                                                {ts.success_rate}%
                                                                            </Badge>
                                                                        </td>
                                                                        <td className="py-2.5 text-right hidden md:table-cell">
                                                                            <span
                                                                                className={
                                                                                    ts.profit_margin >= 30
                                                                                        ? 'text-ob-pos'
                                                                                        : 'text-ob-ink-2'
                                                                                }
                                                                            >
                                                                                {ts.profit_margin}%
                                                                            </span>
                                                                        </td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                )}
                                            </CardContent>
                                        </Card>
                                    </div>

                                    {/* Status breakdown */}
                                    <Card>
                                        <CardContent className="p-[22px] space-y-4">
                                            <h3 className="text-sm font-semibold text-ob-ink">{t('Rincian Status')}</h3>
                                            <div className="space-y-3">
                                                {[
                                                    { key: 'published', label: t('Dijadikan invoice'), color: 'bg-ob-pos' },
                                                    { key: 'draft', label: t('Draft'), color: 'bg-ob-wait' },
                                                ].map(({ key, label, color }) => {
                                                    const data = analytics.status_breakdown[key as 'draft' | 'published'];
                                                    return (
                                                        <div key={key} className="space-y-1.5">
                                                            <div className="flex justify-between text-sm">
                                                                <span className="text-ob-ink">{label}</span>
                                                                <span className="font-medium text-ob-ink">
                                                                    {data.count} ({data.percentage}%)
                                                                </span>
                                                            </div>
                                                            <div className="h-1.5 bg-ob-chip rounded-full overflow-hidden">
                                                                <div
                                                                    className={`h-full ${color} rounded-full`}
                                                                    style={{ width: `${data.percentage}%` }}
                                                                />
                                                            </div>
                                                            <div className="text-xs text-ob-ink-2">{formatCurrency(data.revenue)}</div>
                                                        </div>
                                                    );
                                                })}
                                                <Separator />
                                                <div className="flex justify-between text-sm font-semibold text-ob-ink">
                                                    <span>{t('Total')}</span>
                                                    <span>
                                                        {t('{{count}} invoice', { count: analytics.status_breakdown.total.count })}
                                                    </span>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </div>
                            </div>
                        </details>
                    </>
                ) : (
                    <>
                        <Card className="px-3 @sm:px-4 @3xl:px-7 pb-3">
                            <div className="grid grid-cols-3 border-b border-ob-line">
                                {categories.map(({ key, label, short, total, Icon, tone, rows }, i) => (
                                    <Button
                                        variant={null}
                                        size={null}
                                        key={key}
                                        aria-pressed={key === current.key}
                                        onClick={() => changeStage(key)}
                                        className={cn(
                                            'flex items-center justify-center rounded-none whitespace-normal @3xl:justify-start gap-2 @3xl:gap-3 py-4 border-b-2 text-xs @sm:text-sm font-semibold hover:bg-ob-hover/50 motion-safe:transition-colors',
                                            current.key === key
                                                ? 'border-ob-act-fill text-ob-act'
                                                : 'border-transparent text-ob-ink-2',
                                        )}
                                    >
                                        <span className={cn('hidden @3xl:grid place-items-center size-11 rounded-2xl shrink-0', tone)}>
                                            <Icon size={20} />
                                        </span>
                                        <span className="text-left">
                                            <span className="@3xl:hidden">
                                                {short} {rows.length}
                                            </span>
                                            <span className="hidden @3xl:flex items-center gap-2 text-ob-ink-2 font-medium">
                                                {label}
                                                <small className={cn('rounded-full px-2 font-semibold', tone)}>{rows.length}</small>
                                            </span>
                                            <strong className="hidden @3xl:block text-ob-ink font-semibold mt-1 text-base @5xl:text-xl">
                                                {formatCurrency(total)}
                                            </strong>
                                        </span>
                                        {i < 2 && <ChevronRight className="hidden @3xl:block ml-auto mr-4 text-ob-ink-3" size={16} />}
                                    </Button>
                                ))}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 @lg:gap-3 py-4 @3xl:py-5">
                                <div className="mr-auto">
                                    <h2 className="font-bold @3xl:text-xl tracking-tight">{current.title}</h2>
                                    <p className="text-ob-ink-2 text-sm mt-1 @3xl:hidden">{formatCurrency(current.total)}</p>
                                    <p className="hidden @3xl:block text-ob-ink-2 text-sm mt-1">
                                        {current.key === 'pending'
                                            ? t('{{count}} jadwal belum memiliki draft.', { count: pending.length })
                                            : current.key === 'draft'
                                              ? t('Periksa nominal dan tanggal sebelum melanjutkan.')
                                              : t('Buka Invoice untuk memeriksa status penerbitan.')}
                                    </p>
                                </div>
                                {current.key === 'pending' && (
                                    <Button
                                        variant="ghost"
                                        className={cn('bg-ob-inner text-ob-ink', pending.length > 0 && create && 'hidden @3xl:flex')}
                                        onClick={() => visit({ tab: 'templates', template_id: null })}
                                    >
                                        {t('Lihat jadwal')}
                                    </Button>
                                )}
                                {current.key === 'pending' && create && pending.length > 0 && (
                                    <Button onClick={() => setGenerateOpen(true)}>
                                        <Plus className="hidden @lg:block" size={16} />
                                        {t('Buat {{count}} draft', { count: pending.length })}
                                    </Button>
                                )}
                                {current.key === 'draft' && edit && drafts.length > 0 && (
                                    <Button onClick={() => setPublishTarget(drafts[0])}>
                                        <FilePenLine size={16} />
                                        {t('Tinjau draft')}
                                    </Button>
                                )}
                            </div>
                            {current.key === 'draft' && edit && drafts.length > 0 && (
                                <div className="flex flex-wrap gap-2 items-center border-t border-ob-line py-2 text-sm">
                                    <Checkbox
                                        checked={selectedIds.length === drafts.length}
                                        onCheckedChange={toggleSelectAll}
                                        aria-label={t('Pilih semua')}
                                    />
                                    {t('Pilih semua')}
                                    {selectedIds.length > 0 && (
                                        <>
                                            <Button variant="red" size="sm" onClick={() => setConfirmBulkDelete(true)}>
                                                {t('Hapus')} ({selectedIds.length})
                                            </Button>
                                            <Button size="sm" onClick={() => setBulkPublishOpen(true)}>
                                                {t('Jadikan Invoice')} ({selectedIds.length})
                                            </Button>
                                        </>
                                    )}
                                </div>
                            )}
                            {current.rows.map((row) => {
                                const inv = 'scheduled_date' in row ? row : null;
                                const tpl = tplById.get(inv?.template_id ?? row.id);
                                const frequency = row.frequency ? t(FREQUENCY_LABELS[row.frequency]) : '';
                                return (
                                    <div
                                        key={row.id}
                                        className="flex flex-wrap items-center gap-2 @lg:gap-4 py-4 border-t border-ob-line text-sm"
                                    >
                                        {inv?.status === 'draft' && edit && (
                                            <Checkbox
                                                checked={selectedIds.includes(inv.id)}
                                                onCheckedChange={() => toggleSelect(inv.id)}
                                                aria-label={row.client_name}
                                            />
                                        )}
                                        <div className="flex-1 min-w-24 @3xl:max-w-[38%]">
                                            <ClientName row={row} subtitle={row.template_name} />
                                        </div>
                                        <div className="hidden @3xl:block w-1/4 text-xs font-semibold text-ob-ink-2">
                                            {frequency}
                                            {tpl && schedule(tpl)}
                                        </div>
                                        <div className="ml-auto text-right font-semibold text-xs @lg:text-base @3xl:w-1/5">
                                            {formatCurrency(row.total_amount)}
                                            <div className="text-xs text-ob-ink-2 font-normal mt-1 @3xl:hidden">{frequency}</div>
                                            {inv?.published_invoice_id && can('view invoices') && (
                                                <a
                                                    className="block text-xs mt-1 text-ob-act hover:underline"
                                                    href={resourceHref('invoice', inv.published_invoice_id)}
                                                >
                                                    {inv.published_invoice_number ?? t('Draft · belum terbit')}
                                                </a>
                                            )}
                                        </div>
                                        {!inv && edit && (
                                            <Button
                                                size="icon-sm"
                                                variant="ghost"
                                                className="bg-ob-inner"
                                                aria-label={t('Edit') + ' ' + row.template_name}
                                                onClick={() => router.get(companyUrl(`/recurring-invoices/templates/${row.id}/edit`))}
                                            >
                                                <ArrowUpRight size={16} />
                                            </Button>
                                        )}
                                        {inv && inv.status === 'draft' && edit && (
                                            <div className="flex items-center ml-auto @max-lg:basis-full justify-end">
                                                <span className="mr-auto @lg:hidden text-xs text-ob-ink-2">
                                                    {formatTanggal(inv.scheduled_date)}
                                                </span>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    aria-label={t('Edit')}
                                                    onClick={() => {
                                                        setEditMonthly(inv);
                                                        setMonthlyFormOpen(true);
                                                    }}
                                                >
                                                    <Edit2 size={16} />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    aria-label={t('Hapus')}
                                                    onClick={() => setDeleteMonthlyTarget(inv)}
                                                >
                                                    <Trash2 size={16} />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    aria-label={t('Tinjau draft') + ' ' + row.client_name}
                                                    className="text-ob-act bg-ob-act/10"
                                                    onClick={() => setPublishTarget(inv)}
                                                >
                                                    <ArrowUpRight size={16} />
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                            {!current.rows.length && <EmptyState title={t('Tidak ada tagihan pada tahap ini')} className="p-4" />}
                            <div className="@3xl:hidden mt-2">{manual}</div>
                        </Card>
                        <div className="flex flex-wrap items-center gap-3">
                            <Combobox
                                options={[
                                    { value: '', label: t('Semua Template') },
                                    ...templates.map((tpl) => ({
                                        value: String(tpl.id),
                                        label: tpl.client_name + ' · ' + tpl.template_name,
                                    })),
                                ]}
                                value={filter ? String(filter) : ''}
                                onChange={(v) => visit({ template_id: v ? Number(v) : null, status: 'all' })}
                                placeholder={t('Filter template')}
                                className="w-56 max-w-full"
                            />
                        </div>
                        <details>
                            <summary className="cursor-pointer text-sm font-semibold">{t('Ringkasan laba bulanan')}</summary>
                            <div className="grid @sm:grid-cols-2 @4xl:grid-cols-4 gap-3 mt-3">
                                <StatsCard
                                    label={t('Total Pendapatan')}
                                    value={formatCurrency(monthly.stats.total_revenue)}
                                    icon={<TrendingUp />}
                                    color="blue"
                                />
                                <StatsCard
                                    label={t('Total Laba')}
                                    value={formatCurrency(monthly.stats.total_profit)}
                                    icon={<TrendingUp />}
                                    color="green"
                                />
                                <StatsCard
                                    label={t('Margin Laba')}
                                    value={`${monthly.stats.profit_margin}%`}
                                    icon={<BarChart3 />}
                                    color="blue"
                                />
                                <StatsCard
                                    label={t('Laba Belum Diterima')}
                                    value={formatCurrency(monthly.stats.outstanding_profit)}
                                    icon={<Clock />}
                                    color="yellow"
                                />
                            </div>
                        </details>
                    </>
                )}
            </div>
            <ConfirmDialog
                loading={bulkDeleteLoading}
                open={confirmBulkDelete}
                onOpenChange={setConfirmBulkDelete}
                title={t('Hapus Invoice?')}
                description={t('Hapus {{count}} draft terpilih?', { count: selectedIds.length })}
                onConfirm={async () => {
                    await handleBulkDelete();
                    setConfirmBulkDelete(false);
                }}
                variant="danger"
            />

            {/* ── Modals ── */}
            <ConfirmDialog
                loading={deleteTemplateLoading}
                open={!!deleteTemplateTarget}
                onOpenChange={(v) => !v && setDeleteTemplateTarget(null)}
                title={t('Hapus Template?')}
                description={
                    deleteTemplateTarget?.published_count
                        ? t('Template "{{name}}" sudah menghasilkan {{count}} invoice. Template akan diarsipkan, bukan dihapus.', {
                              name: deleteTemplateTarget?.template_name,
                              count: deleteTemplateTarget?.published_count,
                          })
                        : t('Template "{{name}}" akan dihapus permanen beserta semua invoice draft-nya.', {
                              name: deleteTemplateTarget?.template_name,
                          })
                }
                onConfirm={handleDeleteTemplate}
                variant="danger"
            />

            <MonthlyFormModal
                open={monthlyFormOpen}
                onClose={() => {
                    setMonthlyFormOpen(false);
                    setEditMonthly(null);
                }}
                onSuccess={handleMonthlySuccess}
                editTarget={editMonthly}
                clients={clients}
                services={services}
                activeTemplates={active_templates}
                defaultMonth={monthly.month}
                defaultYear={monthly.year}
            />

            <GenerateModal
                pending={pending}
                filter={filter}
                open={generateOpen}
                onClose={() => setGenerateOpen(false)}
                onSuccess={() => changeStage('draft')}
                month={monthly.month}
                year={monthly.year}
            />

            <PublishModal
                open={!!publishTarget}
                onClose={() => setPublishTarget(null)}
                onSuccess={(inv) => {
                    handleMonthlySuccess(inv);
                    setPublishTarget(null);
                }}
                invoice={publishTarget}
            />

            <ConfirmDialog
                loading={deleteMonthlyLoading}
                open={!!deleteMonthlyTarget}
                onOpenChange={(v) => !v && setDeleteMonthlyTarget(null)}
                title={t('Hapus Invoice?')}
                description={t('Invoice dari {{client}} akan dihapus permanen.', { client: deleteMonthlyTarget?.client_name })}
                onConfirm={handleDeleteMonthly}
                variant="danger"
            />

            <BulkPublishModal
                open={bulkPublishOpen}
                onClose={() => setBulkPublishOpen(false)}
                onSuccess={() => {
                    setBulkPublishOpen(false);
                    changeStage('published');
                }}
                selectedIds={selectedIds}
            />
        </>
    );
}

RecurringInvoicesIndex.layout = (page: React.ReactNode) => <AppLayout>{page}</AppLayout>;
