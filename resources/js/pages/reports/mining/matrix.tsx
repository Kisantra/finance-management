import { Pencil, Sigma, Zap } from 'lucide-react';

import { DocumentTable } from '@/components/shared/data-table';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Tabs, TabsPanel } from '@/components/ui/tabs';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import { formatCell, SOURCE_LABEL, type CellValues, type EditableCell, type ReportProps, type ReportSheet, type Source } from './report';

const SOURCE_ICON = { automatic: Zap, formula: Sigma, manual: Pencil };
const SOURCE_STYLE = { automatic: 'text-ob-pos', formula: 'text-ob-ink-3', manual: 'text-ob-act' };
const SOURCES: Source[] = ['automatic', 'manual', 'formula'];
const TABS_ID = 'mining-matrix';

interface MatrixProps {
    report: ReportProps;
    sheet: ReportSheet;
    manual: CellValues;
    editable: boolean;
    onEdit: (cell: EditableCell, trigger: HTMLButtonElement) => void;
}

function SourceIcon({ source }: { source: Source }) {
    const Icon = SOURCE_ICON[source];
    return <Icon className={cn('size-3 shrink-0', SOURCE_STYLE[source])} aria-hidden="true" />;
}

function MatrixTable({ report, sheet, manual, editable, onEdit }: MatrixProps) {
    const { matrix, automatic, quarter } = report;

    return (
        <div
            role="region"
            aria-label={sheet.title}
            tabIndex={0}
            className="relative max-h-[65vh] overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ob-act-fill"
        >
            <DocumentTable width="100%" className="table-auto! border-separate border-spacing-0 font-sans! text-xs select-text">
                <caption className="sr-only">{sheet.title}</caption>
                <thead className="sticky top-0 z-20">
                    <tr className="text-ob-ink-2">
                        <th scope="col" className="sticky left-0 z-10 min-w-34 border-r border-b border-ob-line bg-ob-inner px-3 py-3 text-left font-semibold sm:min-w-52 sm:px-5">
                            {t('Uraian')}
                        </th>
                        <th scope="col" className="border-b border-ob-line bg-ob-inner px-3 py-3 text-left font-semibold">
                            {t('Satuan')}
                        </th>
                        {sheet.columns.map((column) => (
                            <th
                                key={column.id}
                                scope="col"
                                className={cn(
                                    'min-w-30 border-b border-ob-line bg-ob-inner px-3 py-3 text-right font-semibold',
                                    column.period > quarter && 'text-ob-ink-3',
                                )}
                            >
                                {column.label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {sheet.rows.map((row) => {
                        const emphasis = row.kind === 'section' || row.kind === 'total';

                        return (
                            <tr key={row.id} className={cn(emphasis && 'font-semibold')}>
                                <th
                                    scope="row"
                                    className={cn(
                                        'sticky left-0 z-10 w-34 max-w-34 border-r border-b border-ob-line-soft px-3 py-2.5 text-left font-medium wrap-break-word sm:w-52 sm:max-w-52 sm:px-5',
                                        emphasis ? 'bg-ob-inner font-semibold' : 'bg-ob-card',
                                    )}
                                >
                                    {row.label}
                                </th>
                                {row.kind === 'section' ? (
                                    <td colSpan={sheet.columns.length + 1} className="border-b border-ob-line-soft bg-ob-inner" />
                                ) : (
                                    <td className={cn('border-b border-ob-line-soft px-3 py-2.5 text-ob-ink-3', emphasis && 'bg-ob-inner')}>
                                        {row.unit ? row.unit : ''}
                                    </td>
                                )}
                                {row.kind !== 'section' && sheet.columns.map((column) => {
                                    const key = `${sheet.id}${column.id}${row.id}`;
                                    const input = matrix.inputs[key];
                                    const future = column.period > quarter;
                                    const source = Object.hasOwn(manual, key)
                                        ? 'manual'
                                        : Object.hasOwn(matrix.formulas, key)
                                            ? 'formula'
                                            : Object.hasOwn(automatic, key)
                                                ? 'automatic'
                                                : undefined;
                                    const value = future
                                        ? undefined
                                        : source === 'manual'
                                            ? manual[key]
                                            : Object.hasOwn(report.manual, key)
                                                ? automatic[key]
                                                : matrix.values[key];
                                    const display = formatCell(value, sheet.id, column.id);
                                    const content = (
                                        <>
                                            {source && !future && <SourceIcon source={source} />}
                                            <span className={cn(typeof value === 'string' && 'min-w-28 max-w-52 text-left wrap-break-word whitespace-pre-wrap')}>{display}</span>
                                        </>
                                    );

                                    return (
                                        <td
                                            key={column.id}
                                            className={cn(
                                                'border-b border-ob-line-soft text-right tabular-nums',
                                                (emphasis || future) && 'bg-ob-inner',
                                                value === undefined && 'text-ob-ink-3',
                                            )}
                                        >
                                            {input && editable && !future ? (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-auto min-h-8 w-full justify-end rounded-none bg-ob-act/5 px-3 py-1.5 font-[inherit] text-inherit hover:bg-ob-act/10 hover:text-ob-act focus-visible:ring-inset focus-visible:ring-offset-0"
                                                    aria-label={t('Ubah {{row}}, {{column}} · {{value}}', {
                                                        row: row.label,
                                                        column: column.label,
                                                        value: display,
                                                    })}
                                                    onClick={(event) => onEdit({ key, sheetId: sheet.id, row, column, input }, event.currentTarget)}
                                                >
                                                    {content}
                                                </Button>
                                            ) : (
                                                <div className="flex items-center justify-end gap-2 px-3 py-2">
                                                    {source && !future && <span className="sr-only">{t(SOURCE_LABEL[source])}</span>}
                                                    {content}
                                                </div>
                                            )}
                                        </td>
                                    );
                                })}
                            </tr>
                        );
                    })}
                </tbody>
            </DocumentTable>
        </div>
    );
}

export function MiningMatrix({
    report,
    manual,
    editable,
    activeSheet,
    onSheetChange,
    onEdit,
}: Omit<MatrixProps, 'sheet'> & { activeSheet: string; onSheetChange: (sheet: string) => void }) {
    const { sheets } = report.matrix;
    const sheet = sheets.find(({ id }) => id === activeSheet) ?? sheets[0];

    if (!sheet) return <EmptyState title={t('Matriks laporan belum tersedia')} />;

    return (
        <>
            <div className="overflow-x-auto px-3 sm:px-5">
                <Tabs
                    id={TABS_ID}
                    aria-label={t('Bagian laporan pertambangan')}
                    className="w-max min-w-full whitespace-nowrap"
                    variant="underline"
                    items={sheets.map(({ id, title }) => ({ value: id, label: title }))}
                    value={sheet.id}
                    onChange={onSheetChange}
                />
            </div>
            <TabsPanel key={sheet.id} value={sheet.id} activeValue={sheet.id} tabsId={TABS_ID}>
                <MatrixTable report={report} sheet={sheet} manual={manual} editable={editable} onEdit={onEdit} />
            </TabsPanel>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 text-xs text-ob-ink-2 sm:px-5">
                {SOURCES.map((source) => (
                    <span key={source} className="inline-flex items-center gap-1.5">
                        <SourceIcon source={source} />
                        {t(SOURCE_LABEL[source])}
                    </span>
                ))}
                {editable && <span className="sm:ml-auto">{t('Pilih sel isian untuk mengubah nilai.')}</span>}
            </div>
        </>
    );
}
