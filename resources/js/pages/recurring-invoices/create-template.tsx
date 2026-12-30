import { Head, Link, useForm } from '@inertiajs/react';
import { toast } from 'sonner';
import {
    ArrowLeft,
    ChevronDown,
    FileText,
    Info,
    List,
    Plus,
    Trash2,
} from 'lucide-react';
import * as React from 'react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { CurrencyInput } from '@/components/shared/currency-input';
import { t, tk } from '@/i18n';
import { PageHeader } from '@/components/shared/page-header';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import { cn, formatCurrency, toastErrors } from '@/lib/utils';
import { CurrencyCell, ServiceLookup, ColDef, useColumnResize, ResizableTh, parseQty } from '@/pages/invoices/components/item-table-helpers';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { SharedProps } from '@/types';

/* ─────────────────────────────────── types ─── */

interface ClientOption { id: number; name: string; display_name: string; email: string }
interface ServiceOption { id: number; name: string; price: number; type: string }

interface TemplateItem {
    client_id: number | null;
    service_name: string;
    quantity: number;
    unit: string;
    unit_price: number;
    cogs_amount: number;
    is_tax_deposit: boolean;
}

interface Props extends SharedProps {
    clients: ClientOption[];
    services: ServiceOption[];
}

interface EditProps extends SharedProps {
    template: {
        id: number;
        template_name: string;
        client_id: number;
        start_date: string;
        end_date: string;
        frequency: string;
        invoice_template: {
            items: TemplateItem[];
            discount_type: 'fixed' | 'percentage';
            discount_value: number;
            discount_reason: string;
        };
    };
    clients: ClientOption[];
    services: ServiceOption[];
}

/* ─────────────────────────────────── constants ─── */

const FREQUENCY_OPTIONS = [
    { value: 'monthly', label: tk('Bulanan') },
    { value: 'quarterly', label: tk('Triwulanan (3 bln)') },
    { value: 'semi_annual', label: tk('Semesteran (6 bln)') },
    { value: 'annual', label: tk('Tahunan') },
];

const COMMON_UNITS = [
    'jam', 'hari', 'minggu', 'bulan', 'tahun',
    'project', 'paket', 'set', 'lot', 'kali',
    'pcs', 'unit', 'lembar', 'kg', 'ton', 'm²', 'm³',
];

/* ─────────────────────────────────── shared cell style ─── */

const cellCls = 'h-8 text-xs px-2 rounded-lg border-transparent hover:border-ob-line-strong bg-transparent focus:bg-ob-card';

function emptyItem(defaultClientId: number | null = null): TemplateItem {
    return { client_id: defaultClientId, service_name: '', quantity: 1, unit: '', unit_price: 0, cogs_amount: 0, is_tax_deposit: false };
}

/* ─────────────────────────────────── template form ─── */

interface TemplateFormProps {
    clients: ClientOption[];
    services: ServiceOption[];
    submitUrl: string;
    method: 'post' | 'put';
    submitLabel: string;
    isEdit?: boolean;
    initialData?: {
        template_name: string;
        client_id: number | null;
        start_date: string;
        end_date: string;
        frequency: string;
        items: TemplateItem[];
        discount_type: 'fixed' | 'percentage';
        discount_value: number;
        discount_reason: string;
    };
}

export function TemplateForm({
    clients,
    services,
    submitUrl,
    method,
    submitLabel,
    isEdit = false,
    initialData,
}: TemplateFormProps) {
    const { data, setData, post, put, transform, processing, errors } = useForm({
        template_name: initialData?.template_name ?? '',
        client_id: initialData?.client_id ?? null as number | null,
        start_date: initialData?.start_date ?? '',
        end_date: initialData?.end_date ?? '',
        frequency: initialData?.frequency ?? 'monthly',
        items: (initialData?.items ?? [emptyItem()]) as TemplateItem[],
        discount_type: initialData?.discount_type ?? 'fixed' as 'fixed' | 'percentage',
        discount_value: initialData?.discount_value ?? 0,
        discount_reason: initialData?.discount_reason ?? '',
    });

    const [discountOpen, setDiscountOpen] = React.useState(false);

    /* ── column resize ── */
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
    const { widths, onMouseDown, resetWidths } = useColumnResize(COL_DEFS, 'template-items-col-widths');

    /* ── calculations ── */
    const itemTotals = data.items.map((item) => Math.round(item.unit_price * parseQty(String(item.quantity))));
    const subtotal = data.items.reduce((s, item, idx) => s + (item.is_tax_deposit ? 0 : itemTotals[idx]), 0);
    const totalTaxDeposits = data.items.reduce((s, item, idx) => s + (item.is_tax_deposit ? itemTotals[idx] : 0), 0);
    const discountAmount = data.discount_type === 'percentage'
        ? Math.round((subtotal * (data.discount_value || 0)) / 100)
        : data.discount_value || 0;
    const totalAmount = Math.max(0, subtotal - discountAmount) + totalTaxDeposits;
    const totalCogs = data.items.filter((i) => !i.is_tax_deposit).reduce((s, i) => s + (i.cogs_amount || 0), 0);
    const grossProfit = totalAmount - totalTaxDeposits - totalCogs;
    const pph05 = Math.round((totalAmount - totalTaxDeposits) * 0.005);

    /* ── item handlers ── */
    const addItem = () => setData('items', [...data.items, emptyItem(data.client_id)]);
    const removeItem = (idx: number) => setData('items', data.items.filter((_, i) => i !== idx));
    const updateItem = (idx: number, field: keyof TemplateItem, value: unknown) =>
        setData('items', data.items.map((item, i) => i === idx ? { ...item, [field]: value } : item));
    const updateItemFields = (idx: number, updates: Partial<TemplateItem>) =>
        setData('items', data.items.map((item, i) => i === idx ? { ...item, ...updates } : item));

    const handleClientChange = (v: string | number | null) => {
        const newClientId = v ? Number(v) : null;
        setData((prev) => ({
            ...prev,
            client_id: newClientId,
            items: prev.items.map((item) =>
                item.client_id === null ? { ...item, client_id: newClientId } : item,
            ),
        }));
    };

    const handleServiceNameChange = (idx: number, name: string) => {
        const matched = services.find((s) => s.name === name);
        updateItemFields(idx, { service_name: name, ...(matched ? { unit_price: matched.price } : {}) });
    };

    /* ── submit ── */
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        transform((d) => ({
            ...d,
            items: d.items.map((item) => ({ ...item, quantity: parseQty(String(item.quantity)) })),
        }));
        const options = {
            onSuccess: () => toast.success(isEdit ? t('Template berhasil diperbarui.') : t('Template berhasil dibuat.')),
            onError: (errs: Record<string, string>) => toastErrors(errs, isEdit ? 'UpdateTemplate' : 'CreateTemplate'),
        };
        if (method === 'put') put(submitUrl, options);
        else post(submitUrl, options);
    };

    const clientOptions = clients.map((c) => ({ value: c.id, label: c.display_name || c.name }));

    return (
        <form onSubmit={handleSubmit} className="@container billing-cycle">
            <div className="grid grid-cols-1 @4xl:grid-cols-[minmax(0,1fr)_minmax(18rem,26%)] gap-4 items-start">

                {/* ── Detail dan item ── */}
                <div className="min-w-0 space-y-4 @4xl:contents @4xl:space-y-0">

                    {/* Card 1: Detail Template */}
                    <div className="bg-ob-card rounded-3xl border border-ob-line overflow-hidden">
                        <div className="px-4 sm:px-6 py-4 border-b border-ob-line flex items-center gap-3">
                            <div className="w-8 h-8 bg-ob-act/12 rounded-lg flex items-center justify-center shrink-0">
                                <FileText className="w-4 h-4 text-ob-act" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold tracking-tight text-ob-ink">{t('Detail Template')}</h2>
                                <p className="text-xs text-ob-ink-2">{t('Nama, klien, periode, dan frekuensi tagihan')}</p>
                            </div>
                        </div>
                        <div className="p-4 @lg:p-5 space-y-4">

                            {/* Row 1: Template Name + Client */}
                            <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-4">
                                <Input
                                    label={t('Nama Template *')}
                                    value={data.template_name}
                                    onChange={(e) => setData('template_name', e.target.value)}
                                    placeholder={t('Contoh: Retainer Bulanan')}
                                    error={errors.template_name}
                                />
                                <Combobox
                                    label={t('Klien *')}
                                    options={clientOptions}
                                    value={data.client_id}
                                    onChange={handleClientChange}
                                    placeholder={t('Pilih klien...')}
                                    error={errors.client_id}
                                />
                            </div>

                            {/* Row 2: Start + End Date */}
                            <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-4">
                                <DatePicker
                                    label={t('Tanggal Mulai *')}
                                    value={data.start_date ? new Date(data.start_date + 'T00:00:00') : null}
                                    onChange={(d) => setData('start_date', d ? format(d, 'yyyy-MM-dd') : '')}
                                    error={errors.start_date}
                                />
                                <DatePicker
                                    label={t('Tanggal Berakhir *')}
                                    value={data.end_date ? new Date(data.end_date + 'T00:00:00') : null}
                                    onChange={(d) => setData('end_date', d ? format(d, 'yyyy-MM-dd') : '')}
                                    minDate={data.start_date ? new Date(data.start_date + 'T00:00:00') : undefined}
                                    error={errors.end_date}
                                />
                            </div>

                            {/* Frequency */}
                            <SegmentedControl
                                label={t('Frekuensi *')}
                                value={data.frequency}
                                onChange={(v) => setData('frequency', v)}
                                options={FREQUENCY_OPTIONS.map((f) => ({ value: f.value, label: t(f.label), activeClassName: 'border-ob-act-fill bg-ob-act-fill text-white' }))}
                                columns={2}
                                error={errors.frequency}
                            />
                        </div>
                    </div>

                    {/* Card 2: Invoice Items */}
                    <div className="@4xl:col-span-full @4xl:order-last bg-ob-card rounded-3xl border border-ob-line overflow-hidden">
                        <div className="px-4 sm:px-6 py-4 border-b border-ob-line flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-8 h-8 bg-ob-act/12 rounded-lg flex items-center justify-center shrink-0">
                                    <List className="w-4 h-4 text-ob-act" />
                                </div>
                                <div className="min-w-0">
                                    <h2 className="text-lg font-bold tracking-tight text-ob-ink">{t('Item Invoice')}</h2>
                                    <p className="text-xs text-ob-ink-2 flex items-center gap-1">
                                        <Info className="w-3 h-3 shrink-0" />
                                        <span className="hidden sm:inline">{t('Item dipakai setiap kali draft invoice dibuat')}</span>
                                        <span className="sm:hidden">{t('Item per draft')}</span>
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <TooltipProvider delayDuration={0}><Tooltip><TooltipTrigger asChild><Button variant="ghost" size={null}
                                    type="button"
                                    onClick={resetWidths}
                                    className="hidden sm:block text-xs text-ob-ink-3 hover:text-ob-ink-2 transition-colors rounded-none font-normal whitespace-normal hover:bg-transparent"
                                   
                                >
                                    {t('Kembalikan Ukuran Kolom')}
                                </Button></TooltipTrigger><TooltipContent>{t('Kembalikan lebar kolom bawaan')}</TooltipContent></Tooltip></TooltipProvider>
                                <Button type="button" variant="outline" size="sm" onClick={addItem}>
                                    <Plus className="w-3.5 h-3.5 mr-1" /> {t('Tambah Item')}
                                </Button>
                            </div>
                        </div>

                        {errors.items && (
                            <p className="px-4 sm:px-6 pt-3 text-xs text-ob-late">{errors.items}</p>
                        )}

                        <div className="cycle-editor overflow-x-auto">
                            {/* desain-abaikan: editor item invoice: sel masukan, lebar kolom bisa diubah (ResizableTh), tidak cocok DataTable */}
                            <table className="cycle-items table-fixed text-xs w-full" style={{ minWidth: Object.values(widths).reduce((a, b) => a + b, 0) }}>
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
                                    {data.items.map((item, idx) => (
                                        <tr key={idx} className={cn('hover:bg-ob-inner transition-colors group', item.is_tax_deposit && 'bg-ob-wait/12')}>
                                            <td className="px-1 py-1.5 text-center overflow-hidden">
                                                <span className="font-mono text-ob-ink-3">{idx + 1}</span>
                                            </td>
                                            <td className="px-1 py-1.5 overflow-hidden"><span className="cycle-field">{t('Klien')}</span>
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
                                            <td className="px-1 py-1.5 overflow-hidden"><span className="cycle-field">{t('Nama Layanan')}</span>
                                                <div className="flex items-center gap-0.5">
                                                    <div className="flex-1 min-w-0">
                                                        <Input
                                                            value={item.service_name}
                                                            onChange={(e) => handleServiceNameChange(idx, e.target.value)}
                                                            placeholder={t('Nama layanan...')}
                                                            error={errors[`items.${idx}.service_name` as keyof typeof errors]}
                                                            className={cellCls}
                                                        />
                                                    </div>
                                                    <ServiceLookup
                                                        services={services}
                                                        onSelect={(svc) => updateItemFields(idx, { service_name: svc.name, unit_price: svc.price })}
                                                    />
                                                </div>
                                            </td>
                                            <td className="px-1 py-1.5 overflow-hidden"><span className="cycle-field">{t('Qty')}</span>
                                                <Input
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={item.quantity === 0 ? '' : String(item.quantity)}
                                                    onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                                                    placeholder="1"
                                                    className={cellCls}
                                                />
                                            </td>
                                            <td className="px-1 py-1.5 overflow-hidden"><span className="cycle-field">{t('Satuan')}</span>
                                                <Input
                                                    list={`unit-list-${idx}`}
                                                    value={item.unit}
                                                    onChange={(e) => updateItem(idx, 'unit', e.target.value)}
                                                    placeholder={t('satuan')}
                                                    className={cellCls}
                                                />
                                                <datalist id={`unit-list-${idx}`}>
                                                    {COMMON_UNITS.map((u) => <option key={u} value={u} />)}
                                                </datalist>
                                            </td>
                                            <td className="px-1 py-1.5 overflow-hidden"><span className="cycle-field">{t('Harga Satuan')}</span>
                                                <CurrencyCell value={item.unit_price} onChange={(v) => updateItem(idx, 'unit_price', v)} />
                                            </td>
                                            <td className="px-1 py-1.5 overflow-hidden"><span className="cycle-field">{t('HPP')}</span>
                                                <CurrencyCell value={item.cogs_amount} onChange={(v) => updateItem(idx, 'cogs_amount', v)} />
                                            </td>
                                            <td className="px-1 py-1.5 text-center overflow-hidden"><span className="cycle-field">{t('Titipan Pajak')}</span>
                                                <TooltipProvider delayDuration={0}><Tooltip><TooltipTrigger asChild><Button variant="ghost" size={null}
                                                    type="button"
                                                    aria-label={t('Titipan Pajak')} aria-pressed={item.is_tax_deposit} onClick={() => updateItem(idx, 'is_tax_deposit', !item.is_tax_deposit)}
                                                   
                                                    className={cn('whitespace-normal', 
                                                        'h-5 w-5 rounded inline-flex items-center justify-center border text-xs font-bold transition-colors',
                                                        item.is_tax_deposit
                                                            ? 'bg-ob-wait border-ob-wait/30 text-white'
                                                            : 'border-ob-line-strong text-transparent hover:border-ob-wait/30',
                                                    )}
                                                >✓</Button></TooltipTrigger><TooltipContent>{item.is_tax_deposit ? t('Titipan pajak: aktif') : t('Titipan pajak: nonaktif')}</TooltipContent></Tooltip></TooltipProvider>
                                            </td>
                                            <td className="px-2 py-1.5 text-right overflow-hidden"><span className="cycle-field">{t('Total')}</span>
                                                <span className="font-semibold text-ob-ink tabular-nums truncate block">
                                                    {formatCurrency(itemTotals[idx])}
                                                </span>
                                            </td>
                                            <td className="px-1 py-1.5 text-center overflow-hidden">
                                                {data.items.length > 1 && (
                                                    <Button variant="ghost" size={null}
                                                        type="button"
                                                        aria-label={t('Hapus item')} onClick={() => removeItem(idx)}
                                                        className="h-6 w-6 rounded inline-flex items-center justify-center text-ob-ink-3 hover:text-ob-late hover:bg-ob-late/12 transition-colors font-normal whitespace-normal"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </Button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-ob-inner border-t border-ob-line">
                                        <td colSpan={8} className="px-3 py-2 text-xs text-ob-ink-2 overflow-hidden">
                                            <span className="font-medium text-ob-ink">{t('{{count}} item', { count: data.items.length })}</span>
                                            <span className="mx-1">·</span>
                                            <span>{t('HPP total:')}</span>
                                            <span className="font-medium text-ob-ink ml-1">{formatCurrency(totalCogs)}</span>
                                        </td>
                                        <td className="px-2 py-2 text-xs font-bold text-ob-ink text-right overflow-hidden">
                                            <span className="tabular-nums truncate block">{formatCurrency(subtotal + totalTaxDeposits)}</span>
                                        </td>
                                        <td />
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>
                </div>

                {/* ── Ringkasan kontrak ── */}
                <div className="min-w-0">
                    <div className="bg-ob-card rounded-3xl border border-ob-line overflow-hidden">

                        <div className="billing-ticket dark px-5 py-4 space-y-1">
                            <p className="text-sm font-medium">{t('Per tagihan')}</p>
                            <p className="text-2xl font-bold tracking-tight tabular-nums break-words">{formatCurrency(totalAmount)}</p>
                            <p className="text-xs opacity-90">{t(FREQUENCY_OPTIONS.find(o => o.value === data.frequency)?.label ?? FREQUENCY_OPTIONS[0].label)}</p>
                        </div>
                        {/* Summary rows */}
                        <div className="divide-y divide-ob-line-soft">
                            <div className="flex items-center justify-between px-4 py-3">
                                <span className="text-xs text-ob-ink-2">{t('Subtotal')}</span>
                                <span className="text-xs font-semibold text-ob-ink tabular-nums">{formatCurrency(subtotal)}</span>
                            </div>

                            {totalTaxDeposits > 0 && (
                                <div className="flex items-center justify-between px-4 py-3">
                                    <span className="text-xs text-ob-ink-2">{t('Titipan Pajak')}</span>
                                    <span className="text-xs font-semibold text-ob-wait tabular-nums">{formatCurrency(totalTaxDeposits)}</span>
                                </div>
                            )}

                            {discountAmount > 0 && (
                                <div className="flex items-center justify-between px-4 py-3">
                                    <span className="text-xs text-ob-ink-2">
                                        {data.discount_type === 'percentage' ? t('Diskon ({{value}}%)', { value: data.discount_value }) : t('Diskon')}
                                    </span>
                                    <span className="text-xs font-semibold text-ob-late tabular-nums">− {formatCurrency(discountAmount)}</span>
                                </div>
                            )}

                            <div className="px-4 py-3 border-t border-dashed border-ob-line">
                                <p className="text-xs text-ob-ink-2">{t('Nilai kontrak per bulan')}</p>
                                <strong className="text-lg text-ob-act tabular-nums break-words">{formatCurrency(Math.round(
                                    (totalAmount - totalTaxDeposits) / ({ quarterly: 3, semi_annual: 6, annual: 12 }[data.frequency] ?? 1)
                                ))}</strong>
                            </div>

                            <div className="grid grid-cols-2 divide-x divide-ob-line-soft break-words">
                                <div className="px-4 py-3">
                                    <p className="text-xs text-ob-ink-2 mb-0.5">{t('Laba Kotor')}</p>
                                    <p className={cn('text-xs font-bold tabular-nums', grossProfit >= 0 ? 'text-ob-pos' : 'text-ob-late')}>
                                        {formatCurrency(grossProfit)}
                                    </p>
                                </div>
                                <div className="px-4 py-3">
                                    <p className="text-xs text-ob-ink-2 mb-0.5">{t('Est. PPh final 0,5%')}</p>
                                    <p className="text-xs font-bold text-ob-neg tabular-nums">{formatCurrency(pph05)}</p>
                                </div>
                            </div>
                        </div>

                        {/* Discount accordion */}
                        <div>
                            <Button variant="ghost" size={null}
                                type="button"
                                onClick={() => setDiscountOpen(!discountOpen)}
                                className="w-full flex items-center justify-between px-4 py-3 border-t border-ob-line text-xs text-ob-ink-2 hover:text-ob-ink hover:bg-ob-inner transition-colors rounded-none font-normal whitespace-normal"
                            >
                                <span className="font-medium">{t('Diskon')}</span>
                                <div className="flex items-center gap-1.5">
                                    {discountAmount > 0 && (
                                        <span className="text-[10px] font-semibold text-ob-late">− {formatCurrency(discountAmount)}</span>
                                    )}
                                    <ChevronDown className={cn('w-3.5 h-3.5 transition-transform duration-200', discountOpen && 'rotate-180')} />
                                </div>
                            </Button>
                            {discountOpen && (
                                <div className="border-t border-ob-line px-4 pb-4 pt-3 space-y-2">
                                    <SegmentedControl
                                        value={data.discount_type}
                                        onChange={(type) => setData('discount_type', type)}
                                        columns={2}
                                        options={[
                                            { value: 'fixed', label: t('Nominal'), activeClassName: 'border-ob-act-fill bg-ob-act-fill text-white' },
                                            { value: 'percentage', label: '%', activeClassName: 'border-ob-act-fill bg-ob-act-fill text-white' },
                                        ]}
                                    />
                                    {data.discount_type === 'fixed' ? (
                                        <CurrencyInput
                                            value={data.discount_value}
                                            onChange={(v) => setData('discount_value', v)}
                                            placeholder="0"
                                        />
                                    ) : (
                                        <div className="relative">
                                            <Input
                                                type="number"
                                                value={data.discount_value}
                                                onChange={(e) => setData('discount_value', parseFloat(e.target.value) || 0)}
                                                min={0}
                                                max={100}
                                                step={0.01}
                                                className="pr-8"
                                            />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ob-ink-2">%</span>
                                        </div>
                                    )}
                                    <Input
                                        value={data.discount_reason}
                                        onChange={(e) => setData('discount_reason', e.target.value)}
                                        placeholder={t('Alasan diskon (opsional)...')}
                                    />
                                </div>
                            )}
                        </div>

                        {/* Action buttons */}
                        <div className="p-4 border-t border-ob-line flex flex-wrap gap-2">
                            <Button type="submit" loading={processing} disabled={data.items.length === 0} className="flex-1">
                                {submitLabel}
                            </Button>
                            <Button asChild variant="outline">
                                <Link href={companyUrl('/recurring-invoices?tab=templates')}>{t('Batal')}</Link>
                            </Button>
                        </div>
                    </div>
                </div>

            </div>
        </form>
    );
}

/* ─────────────────────────────────── create page ─── */

function CreateTemplatePage({ clients, services }: Props) {
    return (
        <>
            <Head title={t('Buat Template')} />
            <div className="space-y-4">
                <div className="flex items-start gap-3">
                    <Link
                        aria-label={t('Kembali ke template')}
                        href={companyUrl('/recurring-invoices?tab=templates')}
                        className="mt-0.5 h-9 w-9 shrink-0 rounded-full flex items-center justify-center border border-ob-line hover:bg-ob-hover transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4 text-ob-ink-2" />
                    </Link>
                    <PageHeader className="min-w-0 flex-1" title={t('Buat Template')} description={t('Template invoice yang dibuat ulang secara berkala')} />
                </div>

                <TemplateForm
                    clients={clients}
                    services={services}
                    submitUrl={companyUrl('/recurring-invoices/templates')}
                    method="post"
                    submitLabel={t('Simpan Template')}
                />
            </div>
        </>
    );
}

CreateTemplatePage.layout = (page: React.ReactNode) => <AppLayout>{page}</AppLayout>;

export default CreateTemplatePage;
