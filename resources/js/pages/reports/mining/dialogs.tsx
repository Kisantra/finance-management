import { CircleAlert, ListTree } from 'lucide-react';
import { useId, useState } from 'react';

import { CurrencyInput } from '@/components/shared/currency-input';
import { EmptyState } from '@/components/shared/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Textarea } from '@/components/ui/textarea';
import { formatTanggal, t } from '@/i18n';
import { formatCell, SOURCE_LABEL, STATUS_LABEL, type CellValue, type EditableCell, type Mapping, type ReportProps, type Status } from './report';
import { sourceHint } from './sources';
import { TransactionContributors } from './transaction-contributors';

const STATUS_VARIANT = { draft: 'outline', review: 'yellow', final: 'green' } as const;
export function RevisionStatus({ status }: { status: Status }) {
    return <Badge variant={STATUS_VARIANT[status]}>{t(STATUS_LABEL[status])}</Badge>;
}

interface CellDialogProps {
    cell: EditableCell;
    manual: CellValue | undefined;
    report: ReportProps;
    dirty: boolean;
    onClose: () => void;
    onApply: (value: CellValue | undefined) => void;
    trigger: HTMLButtonElement | null;
}

export function CellDialog({ cell, manual, report, dirty, onClose, onApply, trigger }: CellDialogProps) {
    const valueId = useId();
    const [amount, setAmount] = useState<number | null>(() => (manual === undefined ? null : Math.abs(Number(manual))));
    const [sign, setSign] = useState<'positive' | 'negative'>(() => (Number(manual) < 0 ? 'negative' : 'positive'));
    const [entry, setEntry] = useState(() => {
        if (manual === undefined) return '';
        return cell.input === 'volume' ? String(manual).replace('.', ',') : String(manual);
    });
    const [error, setError] = useState('');
    const canBeNegative = !(cell.sheetId === 'b' && [7, 8, 9].includes(cell.row.id));
    const unit = cell.column.unit ?? cell.row.unit;
    const automatic = report.automatic[cell.key];

    function submit() {
        if (cell.input === 'money') {
            if (amount !== null && (!Number.isSafeInteger(amount) || amount > 999_999_999_999_999)) {
                setError(t('Masukkan nominal Rupiah bulat yang valid.'));
                return;
            }
            onApply(amount === null ? undefined : amount * (canBeNegative && sign === 'negative' ? -1 : 1));
            return;
        }

        const cleaned = entry.trim();
        if (!cleaned || cell.input === 'text') {
            onApply(cleaned || undefined);
            return;
        }

        const volume = Number(cleaned.replace(',', '.'));
        if (!/^-?\d{1,12}(?:[,.]\d{1,3})?$/.test(cleaned) || !Number.isFinite(volume) || (!canBeNegative && volume < 0)) {
            setError(t('Masukkan volume yang valid dengan maksimal 3 angka desimal.'));
            return;
        }
        onApply(volume);
    }

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                size="md"
                className="w-[calc(100%-2rem)]"
                onOpenAutoFocus={(event) => {
                    const input = document.getElementById(valueId);
                    if (input) {
                        event.preventDefault();
                        input.focus();
                    }
                }}
                onCloseAutoFocus={(event) => {
                    if (trigger?.isConnected) {
                        event.preventDefault();
                        trigger.focus();
                    }
                }}
            >
                <DialogHeader>
                    <DialogTitle>{cell.row.label}</DialogTitle>
                    <DialogDescription>
                        {cell.column.label}{unit && ` · ${unit}`} · {cell.key.slice(1)} · {t(SOURCE_LABEL[cell.source])}
                        <span className="mt-1.5 block">{sourceHint(cell.source)}</span>
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={(event) => { event.preventDefault(); submit(); }}>
                    <div className="flex flex-col gap-4 px-6 py-5">
                        {automatic !== undefined && (
                            <div className="grid gap-2 rounded-xl bg-ob-inner px-3 py-2.5 text-sm">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-ob-ink-2">{t('Nilai otomatis')}</span>
                                    <strong className="tabular-nums">{formatCell(automatic, cell.sheetId, cell.column.id)}</strong>
                                </div>
                                <TransactionContributors report={report} cell={cell.key} row={cell.row.label} column={cell.column.label}
                                    dirty={dirty} manualOverride={manual !== undefined} />
                            </div>
                        )}

                        {cell.input === 'money' ? (
                            <>
                                <CurrencyInput
                                    id={valueId}
                                    label={t('Isian manual')}
                                    value={amount}
                                    placeholder="—"
                                    onClear={() => {
                                        setAmount(null);
                                        setError('');
                                    }}
                                    onChange={(value) => {
                                        setAmount(value);
                                        setError('');
                                    }}
                                    error={error}
                                />
                                {canBeNegative && (
                                    <SegmentedControl
                                        variant="pill"
                                        label={t('Tanda nilai')}
                                        options={[
                                            { value: 'positive', label: t('Positif') },
                                            { value: 'negative', label: t('Negatif') },
                                        ]}
                                        value={sign}
                                        onChange={setSign}
                                    />
                                )}
                            </>
                        ) : cell.input === 'volume' ? (
                            <Input
                                id={valueId}
                                label={t('Isian manual')}
                                inputMode="decimal"
                                hint={t('Gunakan koma untuk maksimal 3 angka desimal.')}
                                value={entry}
                                error={error}
                                onChange={(event) => {
                                    setEntry(event.target.value);
                                    setError('');
                                }}
                            />
                        ) : (
                            <Textarea
                                id={valueId}
                                maxLength={1000}
                                label={t('Isian manual')}
                                value={entry}
                                onChange={(event) => setEntry(event.target.value)}
                            />
                        )}
                    </div>
                    <DialogFooter className="flex-wrap">
                        {manual !== undefined && (
                            <Button type="button" variant="ghost" onClick={() => onApply(undefined)}>
                                {automatic === undefined ? t('Kosongkan isian') : t('Gunakan nilai otomatis')}
                            </Button>
                        )}
                        {cell.input === 'money' && (
                            <Button type="button" variant="outline" onClick={() => onApply(0)}>
                                {t('Isi nol')}
                            </Button>
                        )}
                        <Button type="submit">{t('Terapkan')}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

interface MappingDialogProps {
    report: ReportProps;
    mapping: Mapping;
    editable: boolean;
    onOpenChange: (open: boolean) => void;
    onChange: (category: string, target: string | undefined) => void;
}

export function MappingDialog({ report, mapping, editable, onOpenChange, onChange }: MappingDialogProps) {
    const [search, setSearch] = useState('');
    const options = report.targets.map(({ id, label }) => ({
        value: id,
        label: `20${id[0]} · ${label}`,
    }));
    const missing = Object.keys(mapping).filter((key) => !report.categories.some(({ id }) => String(id) === key));
    const labels = new Map(options.map(({ value, label }) => [value, label]));
    const term = search.trim().toLocaleLowerCase();
    const categories = report.categories.filter(({ id, name }) => {
        const target = labels.get(mapping[String(id)]) ?? '';
        return name.toLocaleLowerCase().includes(term) || target.toLocaleLowerCase().includes(term);
    });

    return (
        <Dialog open onOpenChange={onOpenChange}>
            <DialogContent size="2xl" className="w-[calc(100%-2rem)]">
                <DialogHeader>
                    <DialogTitle>{t('Pemetaan kategori')}</DialogTitle>
                    <DialogDescription>{t('Tentukan pos laporan yang menerima nilai otomatis dari tiap kategori transaksi.')}</DialogDescription>
                </DialogHeader>
                <div className="flex flex-col gap-4 px-6 py-5">
                    <Input label={t('Cari kategori atau pos laporan')} value={search} onChange={(event) => setSearch(event.target.value)} />
                    {missing.length > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ob-inner p-3 text-sm">
                            <span>{t('{{count}} kategori sudah tidak tersedia.', { count: missing.length })}</span>
                            {editable && (
                                <Button type="button" variant="outline" size="sm" onClick={() => missing.forEach((key) => onChange(key, undefined))}>
                                    {t('Lepas pemetaan lama')}
                                </Button>
                            )}
                        </div>
                    )}
                    {categories.length === 0 ? (
                        <EmptyState icon={<ListTree aria-hidden="true" />} title={term ? t('Kategori tidak ditemukan') : t('Belum ada kategori transaksi')} />
                    ) : (
                        <ScrollArea className="h-[min(45vh,26rem)]">
                            <ul className="divide-y divide-ob-line-soft pr-3">
                                {categories.map(({ id, name }) => {
                                    const key = String(id);
                                    return (
                                        <li key={id} className="grid items-center gap-2 py-3 sm:grid-cols-2">
                                            {editable ? (
                                                <Combobox
                                                    className="min-w-0 sm:col-span-2 sm:grid sm:grid-cols-2 sm:items-center sm:gap-2 [&>label]:wrap-break-word sm:[&>label]:mb-0"
                                                    label={name}
                                                    value={mapping[key] ?? null}
                                                    clearable
                                                    options={options}
                                                    placeholder={t('Belum dipetakan')}
                                                    searchPlaceholder={t('Cari pos laporan')}
                                                    onChange={(target) => onChange(key, target === null ? undefined : String(target))}
                                                />
                                            ) : (
                                                <>
                                                    <span className="min-w-0 text-sm font-medium wrap-break-word">{name}</span>
                                                    <span className="text-sm text-ob-ink-2">{labels.get(mapping[key]) ?? t('Belum dipetakan')}</span>
                                                </>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </ScrollArea>
                    )}
                </div>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t('Selesai')}</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export function HistoryDialog({
    report,
    onOpenChange,
    onSelect,
}: {
    report: ReportProps;
    onOpenChange: (open: boolean) => void;
    onSelect: (revision: number) => void;
}) {
    return (
        <Dialog open onOpenChange={onOpenChange}>
            <DialogContent size="lg" className="w-[calc(100%-2rem)]">
                <DialogHeader>
                    <DialogTitle>{t('Riwayat revisi')}</DialogTitle>
                    <DialogDescription>{t('Buka revisi yang tersimpan untuk periode ini.')}</DialogDescription>
                </DialogHeader>
                <div className="px-6 pt-5 pb-6">
                    {report.history.length === 0 ? (
                        <EmptyState title={t('Belum ada revisi tersimpan')} />
                    ) : (
                        <ul className="divide-y divide-ob-line-soft">
                            {report.history.map(({ revision, status, updatedAt }) => (
                                <li key={revision} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                                    <div className="flex min-w-0 flex-col gap-1">
                                        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                                            {t('Revisi {{revision}}', { revision })}
                                            <RevisionStatus status={status} />
                                        </div>
                                        <time dateTime={updatedAt} className="text-xs text-ob-ink-2">{formatTanggal(updatedAt, 'waktu')}</time>
                                    </div>
                                    {report.revision === revision ? (
                                        <Badge variant="blue">{t('Sedang dibuka')}</Badge>
                                    ) : (
                                        <Button type="button" size="sm" variant="outline" onClick={() => onSelect(revision)}>
                                            {t('Buka revisi')}
                                        </Button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}

export function IssuesDialog({ issues, onOpenChange }: { issues: string[]; onOpenChange: (open: boolean) => void }) {
    return (
        <Dialog open onOpenChange={onOpenChange}>
            <DialogContent size="lg" className="w-[calc(100%-2rem)]">
                <DialogHeader>
                    <DialogTitle>{t('Temuan validasi')}</DialogTitle>
                    <DialogDescription>{t('Selesaikan semua temuan sebelum menetapkan laporan final.')}</DialogDescription>
                </DialogHeader>
                <ul className="flex flex-col gap-3 px-6 py-5 text-sm text-ob-ink-2">
                    {issues.map((issue, index) => (
                        <li key={`${index}-${issue}`} className="flex items-start gap-2">
                            <CircleAlert className="mt-0.5 size-4 shrink-0 text-ob-wait" aria-hidden="true" />
                            {issue}
                        </li>
                    ))}
                </ul>
            </DialogContent>
        </Dialog>
    );
}
