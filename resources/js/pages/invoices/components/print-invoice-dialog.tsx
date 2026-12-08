import { Download, ExternalLink, X } from 'lucide-react';
import { Label } from '@/components/ui/label';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Switch } from '@/components/ui/switch';
import { CurrencyInput } from '@/components/shared/currency-input';
import { t, tk } from '@/i18n';
import { companyUrl } from '@/lib/company';
import { cn } from '@/lib/utils';
import { InvoicePaper, type PaperZoom } from './invoice-paper';
import { BTN, FIELD, readPref, rp, SumRow, SURFACE, writePref } from './ob';

type PrintType = 'full' | 'dp' | 'pelunasan';

export interface CustomTemplate {
    id: number;
    name: string;
    isDefault: boolean;
}

/** Template statis milik perusahaan aktif (CompanyInvoiceTemplate::option); label = nama perusahaan. */
export interface CompanyTemplate {
    value: string;
    label: string;
}

/** Gambar yang sudah diunggah di Profil perusahaan (InvoicePrintService::printImages). */
export interface PrintImages {
    signature: boolean;
    stamp: boolean;
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    invoiceId: number;
    invoiceNumber: string | null;
    totalAmount: number;
    amountPaid: number;
    customTemplates?: CustomTemplate[];
    /** Ada = perusahaan ini punya template sendiri; template bawaan perusahaan lain tidak ditawarkan. */
    companyTemplate?: CompanyTemplate | null;
    /** Tagihan USD: hanya cetak penuh (uang muka & pelunasan dihitung dalam Rupiah, belum untuk USD). */
    foreignCurrency?: boolean;
    /** Pilihan "Sertakan di PDF" hanya aktif untuk gambar yang sudah diunggah. */
    printImages?: PrintImages;
}

/* Warna strip mini = aksen masing-masing template PDF, supaya kartu mudah dikenali. */
const BUILTIN = [
    { value: 'kisantra-invoice', label: 'Kisantra', accent: '#42b2cc' },
    { value: 'semesta-invoice', label: 'Semesta', accent: '#1f2937' }, // i18n-abaikan: nama template
    { value: 'agsa-invoice', label: 'AGSA', accent: '#c2410c' }, // i18n-abaikan: nama template
    { value: 'invoice', label: tk('Generik'), accent: '#64748b' },
];

/* Pilihan cetak terakhir diingat per browser, mis. perusahaan yang selalu menandatangani basah. */
const PREF_SIGNATURE = 'invoice.print.signature';
const PREF_STAMP = 'invoice.print.stamp';

export function PrintInvoiceDialog({ open, onOpenChange, invoiceId, invoiceNumber, totalAmount, amountPaid, customTemplates = [], companyTemplate = null, foreignCurrency = false, printImages = { signature: false, stamp: false } }: Props) {
    const remaining = totalAmount - amountPaid;
    const settlementAvailable = !foreignCurrency && amountPaid > 0 && remaining > 0;

    const [printType, setPrintType] = React.useState<PrintType>('full');
    const [dpAmount, setDpAmount] = React.useState(0);
    const defaultTemplate = companyTemplate?.value ?? 'kisantra-invoice';
    const [template, setTemplate] = React.useState(defaultTemplate);
    const [zoom, setZoom] = React.useState<PaperZoom>('fit');
    const [withSignature, setWithSignature] = React.useState(() => readPref(PREF_SIGNATURE, '1') === '1');
    const [withStamp, setWithStamp] = React.useState(() => readPref(PREF_STAMP, '1') === '1');

    // Template builder memasang gambarnya sendiri di editor; template Generik tidak punya stempel.
    const builder = template.startsWith('builder:');
    const signatureAvailable = !builder && printImages.signature;
    const stampAvailable = !builder && printImages.stamp && template !== 'invoice';

    React.useEffect(() => {
        if (open) {
            setPrintType(settlementAvailable ? 'pelunasan' : 'full');
            setDpAmount(0);
            setTemplate(defaultTemplate);
        }
    }, [open, settlementAvailable, defaultTemplate]);

    const dpError = printType === 'dp' && (dpAmount <= 0 || dpAmount > totalAmount) ? t('Isi nominal DP lebih dari 0 dan tidak melebihi total.') : null;

    const query = React.useMemo(() => {
        const params = new URLSearchParams({ template });
        if (printType === 'dp' && dpAmount > 0 && dpAmount <= totalAmount) params.set('dp_amount', String(dpAmount));
        if (printType === 'pelunasan') params.set('pelunasan_amount', String(remaining));
        if (signatureAvailable && !withSignature) params.set('signature', '0');
        if (stampAvailable && !withStamp) params.set('stamp', '0');
        return params.toString();
    }, [template, printType, dpAmount, totalAmount, remaining, signatureAvailable, withSignature, stampAvailable, withStamp]);


    const typeOptions = [
        { value: 'full' as const, label: t('Penuh') },
        ...(foreignCurrency ? [] : [{ value: 'dp' as const, label: t('Uang muka') }]),
        ...(settlementAvailable ? [{ value: 'pelunasan' as const, label: t('Pelunasan') }] : []),
    ];

    const templates = [
        ...(companyTemplate ? [{ ...companyTemplate, accent: '#c00000' }] : BUILTIN),
        ...customTemplates.map((tpl) => ({ value: `builder:${tpl.id}`, label: tpl.name, accent: '#7c3aed' })),
    ];

    // Nominal DP diketik per digit: tunda render PDF sampai ketikan berhenti.
    const [debouncedQuery, setDebouncedQuery] = React.useState(query);
    React.useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedQuery(query), 400);
        return () => window.clearTimeout(timer);
    }, [query]);

    const download = () => {
        const link = document.createElement('a');
        link.href = companyUrl(`/invoice/${invoiceId}/download?${query}`);
        document.body.appendChild(link);
        link.click();
        link.remove();
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent size="full" hideClose className={cn(SURFACE, 'mx-auto max-w-[1080px] rounded-3xl p-0')}>
                <div className="grid lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
                    <div className="flex flex-col gap-5 p-6">
                        <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                                <DialogTitle className="text-xl font-semibold text-ob-ink">{t('Cetak invoice')}</DialogTitle>
                                <DialogDescription className="mt-1 font-mono text-[13px] text-ob-ink-2">{invoiceNumber ?? t('Draft')}</DialogDescription>
                            </div>
                            <Button variant="outline" className={cn(BTN.icon, 'h-8 w-8 shrink-0')} onClick={() => onOpenChange(false)} aria-label={t('Tutup')}>
                                <X className="h-4 w-4" />
                            </Button>
                        </div>

                        <SegmentedControl
                            variant="pill"
                            label={t('Jenis tagihan')}
                            options={typeOptions}
                            value={printType}
                            onChange={setPrintType}
                            className="[&>label]:text-[13px] [&>label]:text-ob-ink-2"
                        />

                        <div className="flex flex-col gap-1.5 rounded-2xl border border-ob-line bg-ob-inner p-4">
                            <SumRow label={t('Total invoice')} value={rp(totalAmount)} />
                            {printType === 'dp' && (
                                <>
                                    <div className={cn(FIELD, 'my-1')}>
                                        <CurrencyInput label={t('Nominal uang muka')} value={dpAmount} onChange={setDpAmount} error={dpAmount > 0 ? dpError ?? undefined : undefined} />
                                    </div>
                                    <SumRow label={t('Sisa setelah DP')} value={rp(Math.max(totalAmount - dpAmount, 0))} />
                                </>
                            )}
                            {printType === 'pelunasan' && (
                                <>
                                    <SumRow label={t('Sudah dibayar')} value={rp(amountPaid)} />
                                    <SumRow label={t('Tagihan pelunasan')} value={rp(remaining)} strong />
                                </>
                            )}
                        </div>
                        {printType === 'dp' && <p className="-mt-3 text-[13px] text-ob-ink-2">{t('Uang muka: isi nominal DP (lebih dari 0, tidak melebihi total).')}</p>}

                        <div>
                            <p className="mb-2 text-[13px] font-medium text-ob-ink-2">{t('Template')}</p>
                            <div role="radiogroup" aria-label={t('Template')} className="grid grid-cols-4 gap-2.5">
                                {templates.map((tpl) => {
                                    const on = template === tpl.value;
                                    return (
                                        <Button variant="ghost" size={null}
                                            key={tpl.value}
                                            type="button"
                                            role="radio"
                                            aria-checked={on}
                                            onClick={() => setTemplate(tpl.value)}
                                            className="group flex flex-col items-center gap-1.5 focus-visible:outline-none rounded-none font-normal whitespace-normal hover:bg-transparent"
                                        >
                                            <span
                                                className={cn(
                                                    // desain-abaikan: miniatur kertas dokumen, permukaan putih fisik di kedua tema
                                                    'flex aspect-[3/4] w-full flex-col gap-1 rounded-xl border-2 bg-white p-1.5 transition-colors group-focus-visible:ring-2 group-focus-visible:ring-ob-act-fill',
                                                    on ? 'border-ob-act-fill' : 'border-ob-line hover:border-ob-line-strong',
                                                )}
                                            >
                                                <span className="h-1.5 rounded-sm" style={{ background: tpl.accent }} />
                                                <span className="h-1 w-2/3 rounded-sm bg-ob-chip" />
                                                <span className="mt-1 flex-1 rounded-sm bg-ob-chip" />
                                                <span className="ml-auto h-1.5 w-1/2 rounded-sm" style={{ background: tpl.accent }} />
                                            </span>
                                            <span className={cn('max-w-full truncate text-xs', on ? 'font-semibold text-ob-ink' : 'text-ob-ink-2')}>{tpl.value === 'invoice' ? t(tpl.label) : tpl.label}</span>
                                        </Button>
                                    );
                                })}
                            </div>
                        </div>

                        <div>
                            <p className="mb-2 text-[13px] font-medium text-ob-ink-2">{t('Sertakan di PDF')}</p>
                            {builder ? (
                                <p className="rounded-2xl border border-ob-line bg-ob-inner px-4 py-3 text-[13px] leading-relaxed text-ob-ink-2">
                                    {t('Gambar di template ini diatur di Pengaturan › Template PDF.')}
                                </p>
                            ) : (
                                <>
                                    <div className="flex flex-col divide-y divide-ob-line rounded-2xl border border-ob-line bg-ob-inner">
                                        <IncludeRow
                                            label={t('Tanda tangan')}
                                            note={printImages.signature ? null : t('Belum diunggah di Profil perusahaan')}
                                            checked={signatureAvailable && withSignature}
                                            disabled={!signatureAvailable}
                                            onCheckedChange={(on) => {
                                                setWithSignature(on);
                                                writePref(PREF_SIGNATURE, on ? '1' : '0');
                                            }}
                                        />
                                        <IncludeRow
                                            label={t('Stempel')}
                                            note={!printImages.stamp ? t('Belum diunggah di Profil perusahaan') : template === 'invoice' ? t('Template Generik tidak mencetak stempel') : null}
                                            checked={stampAvailable && withStamp}
                                            disabled={!stampAvailable}
                                            onCheckedChange={(on) => {
                                                setWithStamp(on);
                                                writePref(PREF_STAMP, on ? '1' : '0');
                                            }}
                                        />
                                    </div>
                                    {(signatureAvailable || stampAvailable) && (
                                        <p className="mt-2 text-[13px] leading-relaxed text-ob-ink-2">{t('Matikan untuk ditandatangani atau distempel basah setelah dicetak; ruangnya tetap tersedia.')}</p>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="mt-auto flex flex-wrap justify-end gap-2">
                            <Button asChild variant="outline" className={BTN.secondary}>
                                <a href={companyUrl(`/invoice/${invoiceId}/preview?${query}`)} target="_blank" rel="noreferrer" aria-disabled={!!dpError} onClick={(e) => dpError && e.preventDefault()}>
                                    <ExternalLink className="h-4 w-4" /> {t('Buka PDF')}
                                </a>
                            </Button>
                            <Button className={BTN.primary} onClick={download} disabled={!!dpError} icon={<Download className="h-4 w-4" />}>
                                {t('Unduh PDF')}
                            </Button>
                        </div>
                    </div>

                    <div className="flex min-h-[420px] flex-col gap-3 border-t border-ob-line bg-ob-inner p-5 lg:rounded-r-3xl lg:border-l lg:border-t-0">
                        <div className="flex items-center justify-between text-[13px] text-ob-ink-2">
                            <span>{printType === 'pelunasan' ? t('Pratinjau pelunasan') : printType === 'dp' ? t('Pratinjau uang muka') : t('Pratinjau')}</span>
                            <SegmentedControl variant="pill" label={t('Perbesaran kertas')} options={[{ value: 'fit' as const, label: t('Pas lebar') }, { value: 'actual' as const, label: '100%' }]} value={zoom} onChange={setZoom} className="w-auto [&>label]:sr-only [&_button]:h-7 [&_button]:text-xs" />
                        </div>
                        <div className="max-h-[70vh] min-h-0 flex-1 overflow-y-auto">
                            {dpError ? (
                                <p className="flex h-full min-h-[320px] items-center justify-center text-center text-[13px] text-ob-ink-2">{t('Isi nominal uang muka untuk melihat pratinjau.')}</p>
                            ) : (
                                <InvoicePaper src={open ? companyUrl(`/invoice/${invoiceId}/preview?${debouncedQuery}`) : null} zoom={zoom} title={t('Pratinjau cetak')} />
                            )}
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

/** Satu pilihan "Sertakan di PDF": label kiri, sakelar kanan; alasan nonaktif di bawah label. */
function IncludeRow({ label, note, checked, disabled, onCheckedChange }: { label: string; note: string | null; checked: boolean; disabled: boolean; onCheckedChange: (on: boolean) => void }) {
    const id = React.useId();
    return (
        <div className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="flex min-w-0 flex-col gap-0.5">
                <Label htmlFor={id} className={cn('leading-normal', 'text-sm font-medium', disabled ? 'text-ob-ink-3' : 'cursor-pointer text-ob-ink')}>
                    {label}
                </Label>
                {note && (
                    <p id={`${id}-note`} className="text-xs text-ob-ink-3">
                        {note}
                    </p>
                )}
            </div>
            <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onCheckedChange} aria-describedby={note ? `${id}-note` : undefined} />
        </div>
    );
}
