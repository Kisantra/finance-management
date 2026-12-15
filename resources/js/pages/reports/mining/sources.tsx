import { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { t, tk } from '@/i18n';
import { displayedValue, isBlank } from './coverage';
import { SOURCE_LABEL, type CellValues, type ReportColumn, type ReportProps, type ReportSheet, type Source } from './report';
import { TransactionContributors, TransactionCoverageNote } from './transaction-contributors';

const SOURCE_HINT = {
    finance: tk('Nilai berasal dari saldo atau mutasi Kas & Bank di Finance Management (FM).'),
    manual: tk('Belum ada sumber otomatis untuk isian ini. Isi dari dokumen pendukung.'),
    formula: tk('Dihitung dari sel lain. Periksa kelengkapan angka penyusunnya.'),
    unmapped: tk('Petakan kategori transaksi yang sesuai, lalu simpan draf. Jika tidak ada kategori yang cocok, isi dari bukti pendukung.'),
    unavailable: tk('Periksa saldo dan mutasi pada periode ini, lalu sinkronkan data. Biarkan kosong jika nilainya belum diketahui.'),
    override: tk('Nilai manual dipakai pada pos yang bisa terhubung ke FM. Hapus isian untuk kembali ke sumber sebelumnya.'),
    review: tk('Angka diolah dari data FM di luar pengisian otomatis. Cocokkan dengan bukti sebelum digunakan.'),
};

const SOURCE_ORDER = Object.keys(SOURCE_HINT) as Source[];

export function sourceHint(source: Source) {
    return t(SOURCE_HINT[source]);
}

export function cellSource(report: ReportProps, manual: CellValues, key: string): Source | undefined {
    const { matrix } = report;
    if (Object.hasOwn(matrix.formulas, key)) return 'formula';
    if (!Object.hasOwn(matrix.inputs, key)) return undefined;

    const original = matrix.originalSources?.[key] ?? matrix.sources[key];
    if (original !== 'manual' && Object.hasOwn(manual, key)) return 'override';
    return original;
}

export type SourceCell = {
    key: string;
    address: string;
    rowId: number;
    column: ReportColumn;
};

interface SourceRow {
    row: string;
    rowId: number;
    filled: SourceCell[];
    missing: SourceCell[];
}

export function sheetSources(sheet: ReportSheet, report: ReportProps, manual: CellValues) {
    const columns = sheet.columns.filter(({ period }) => period <= report.quarter);
    const counts = new Map<string, Map<Source, number>>();
    const groups = new Map<Source, SourceRow[]>();
    for (const { id, label } of sheet.rows) {
        const bySource = new Map<Source, SourceRow>();
        for (const column of columns) {
            const address = column.id + id;
            const key = sheet.id + address;
            const source = cellSource(report, manual, key);
            if (!source) continue;

            const count = counts.get(column.id) ?? new Map<Source, number>();
            count.set(source, (count.get(source) ?? 0) + 1);
            counts.set(column.id, count);

            let detail = bySource.get(source);
            if (!detail) {
                detail = { row: label, rowId: id, filled: [], missing: [] };
                bySource.set(source, detail);
                const rows = groups.get(source) ?? [];
                rows.push(detail);
                groups.set(source, rows);
            }
            const cells = isBlank(displayedValue(report, manual, key)) ? detail.missing : detail.filled;
            cells.push({ key, address, rowId: id, column });
        }
    }

    return { columns, counts, groups };
}

export type SheetSources = ReturnType<typeof sheetSources>;

function sourceCounts(counts: Map<Source, number>) {
    return SOURCE_ORDER.filter((source) => counts.has(source)).map((source) => `${t(SOURCE_LABEL[source])} ${counts.get(source)}`);
}

export function ColumnSources({ counts, id }: { counts?: Map<Source, number>; id: string }) {
    if (!counts?.size) return null;

    const labels = new Set(SOURCE_ORDER.filter((source) => counts.has(source)).map((source) => {
        switch (source) {
            case 'finance': return t('FM');
            case 'manual':
            case 'override': return t('Manual');
            case 'unmapped':
            case 'unavailable': return t('FM tertunda');
            default: return t(SOURCE_LABEL[source]);
        }
    }));

    return (
        <>
            <span aria-hidden="true" className="mt-1 block text-xs leading-4 font-normal text-ob-ink-2">
                {Array.from(labels).join(' · ')}
            </span>
            <span className="sr-only" id={id}>{sourceCounts(counts).join(', ')}</span>
        </>
    );
}

function addressLabel(cell: SourceCell) {
    return `${cell.column.label} (${cell.address})`;
}

export function SourceDetails({
    title,
    sources: { columns, counts, groups },
    report,
    dirty,
    onJump,
}: {
    title: string;
    sources: SheetSources;
    report: ReportProps;
    dirty: boolean;
    onJump: (cell: SourceCell) => void;
}) {
    const [onlyEmpty, setOnlyEmpty] = useState(false);
    const pendingCell = useRef<SourceCell | null>(null);

    const visible = SOURCE_ORDER.filter((source) => groups.has(source));
    const pending = visible.filter((source) => source !== 'formula' && groups.get(source)?.some(({ missing }) => missing.length));
    const hasContributors = report.canViewBank && Array.from(groups.values()).some((rows) =>
        rows.some(({ filled }) => filled.some(({ key }) => report.matrix.transactionSources?.[key])),
    );

    return (
        <Dialog onOpenChange={(open) => { if (open) setOnlyEmpty(false); }}>
            <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="px-2.5">
                    {t('Sumber data')}
                </Button>
            </DialogTrigger>
            <DialogContent
                size="2xl"
                className="w-[calc(100%-2rem)]"
                onCloseAutoFocus={(event) => {
                    if (!pendingCell.current) return;
                    event.preventDefault();
                    onJump(pendingCell.current);
                    pendingCell.current = null;
                }}
            >
                <DialogHeader>
                    <DialogTitle>{t('Sumber data')} · {title}</DialogTitle>
                    <DialogDescription>
                        {t('FM berarti Finance Management. Pilih alamat sel kosong untuk membukanya di tabel.')}
                    </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col gap-5 px-6 py-5 text-sm">
                    {report.canViewBank && <TransactionCoverageNote report={report} />}
                    {hasContributors && (
                        <p className="text-xs leading-relaxed text-ob-ink-2">{t('Pilih alamat sel terisi yang bergaris bawah untuk melihat transaksi sumber.')}</p>
                    )}
                    {pending.length > 0 && (
                        <Label className="flex w-fit cursor-pointer items-center gap-2.5 leading-5">
                            <Checkbox checked={onlyEmpty} onCheckedChange={(checked) => setOnlyEmpty(checked === true)} />
                            {t('Hanya isian kosong')}
                        </Label>
                    )}
                    {!onlyEmpty && counts.size > 0 && (
                        <section className="rounded-2xl bg-ob-inner px-4 py-3">
                            <h3 className="font-semibold">{t('Sumber per kolom')}</h3>
                            <dl className="mt-2 divide-y divide-ob-line-soft">
                                {columns.map((column) => {
                                    const summary = counts.get(column.id);
                                    if (!summary) return null;
                                    return (
                                        <div key={column.id} className="grid gap-1 py-2 last:pb-0 sm:grid-cols-3 sm:gap-3">
                                            <dt className="font-medium">{column.label}</dt>
                                            <dd className="leading-relaxed text-ob-ink-2 sm:col-span-2">{sourceCounts(summary).join(' · ')}</dd>
                                        </div>
                                    );
                                })}
                            </dl>
                        </section>
                    )}
                    {visible.length === 0 && <p className="text-ob-ink-2">{t('Tidak ada isian')}</p>}
                    {(onlyEmpty ? pending : visible).map((source) => (
                        <section key={source} className="flex flex-col gap-1.5">
                            <h3 className="font-semibold">{t(SOURCE_LABEL[source])}</h3>
                            <p className="leading-relaxed text-ob-ink-2">{sourceHint(source)}</p>
                            <dl className="divide-y divide-ob-line-soft">
                                {groups.get(source)?.filter(({ missing }) => !onlyEmpty || missing.length).map(({ row, rowId, missing, filled }) => (
                                    <div key={rowId} className="grid gap-1.5 py-2.5 last:pb-0 sm:grid-cols-3 sm:gap-4">
                                        <dt className="font-medium">{row}</dt>
                                        <dd className="space-y-1.5 leading-relaxed text-ob-ink-2 sm:col-span-2">
                                            {source === 'formula' ? (
                                                <p>{[...filled, ...missing].map(addressLabel).join(', ')}</p>
                                            ) : (
                                                <>
                                                    {!!missing.length && (
                                                        <div className="flex flex-col gap-1.5">
                                                            <p className="font-medium text-ob-wait">{t('Belum terisi')}</p>
                                                            <div className="flex flex-wrap gap-x-3">
                                                                {missing.map((cell) => (
                                                                    <DialogClose key={cell.key} asChild>
                                                                        <Button
                                                                            type="button"
                                                                            variant="link"
                                                                            size="sm"
                                                                            className="h-auto min-h-8 p-0"
                                                                            aria-label={t('Buka {{row}}, {{column}} · {{address}}', {
                                                                                row, column: cell.column.label, address: cell.address,
                                                                            })}
                                                                            onClick={() => { pendingCell.current = cell; }}
                                                                        >
                                                                            {addressLabel(cell)}
                                                                        </Button>
                                                                    </DialogClose>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                    {!onlyEmpty && !!filled.length && (
                                                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                                            <span className="font-medium text-ob-pos">{t('Terisi')}</span>
                                                            {filled.map((cell) => report.canViewBank && report.matrix.transactionSources?.[cell.key] ? (
                                                                <TransactionContributors key={cell.key} report={report} cell={cell.key}
                                                                    row={row} column={cell.column.label} dirty={dirty} manualOverride={source === 'override'}>
                                                                    <span className="underline underline-offset-2">{addressLabel(cell)}</span>
                                                                </TransactionContributors>
                                                            ) : <span key={cell.key}>{addressLabel(cell)}</span>)}
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    ))}
                </div>
            </DialogContent>
        </Dialog>
    );
}
