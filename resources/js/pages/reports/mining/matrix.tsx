import { ChevronDown } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';

import { DocumentTable } from '@/components/shared/data-table';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsPanel } from '@/components/ui/tabs';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import { CoverageDetails, coverageCaption, displayedValue, isBlank, sheetCoverage, type SheetCoverage } from './coverage';
import {
    formatCell,
    SOURCE_LABEL,
    type CellValues,
    type EditableCell,
    type ReportColumn,
    type ReportProps,
    type ReportRow,
    type ReportSheet,
} from './report';
import { cellSource, ColumnSources, sheetSources, SourceDetails, type SheetSources, type SourceCell } from './sources';

const TABS_ID = 'mining-matrix';
const ALL_COLUMNS = 'all';
const ROW_LABEL_WIDTH = 'w-[clamp(8rem,24cqi,13rem)] min-w-[clamp(8rem,24cqi,13rem)] max-w-[clamp(8rem,24cqi,13rem)]';
const CELL_CONTENT = 'flex min-h-11 items-center px-3 py-2.5 @max-[36rem]:px-2.5';

interface MatrixProps {
    report: ReportProps;
    sheet: ReportSheet;
    manual: CellValues;
    editable: boolean;
    onEdit: (cell: EditableCell, trigger: HTMLButtonElement) => void;
}

function sectionDetails(rows: ReportRow[]) {
    const detailsBySection = new Map<number, number[]>();
    const sectionByDetail = new Map<number, number>();
    let section: number | undefined;

    for (const row of rows) {
        if (row.kind === 'section') {
            section = row.id;
            detailsBySection.set(section, []);
        } else if (row.kind === 'total') {
            section = undefined;
        } else if (section !== undefined) {
            detailsBySection.get(section)?.push(row.id);
            sectionByDetail.set(row.id, section);
        }
    }

    return { detailsBySection, sectionByDetail };
}

function MatrixCell({
    report,
    sheetId,
    row,
    column,
    manual,
    editable,
    compactHidden,
    onEdit,
}: Omit<MatrixProps, 'sheet'> & { sheetId: string; row: ReportRow; column: ReportColumn; compactHidden?: string }) {
    const { matrix } = report;
    const key = `${sheetId}${column.id}${row.id}`;
    const input = matrix.inputs[key];
    const text = column.unit === '';
    const source = cellSource(report, manual, key);
    const value = displayedValue(report, manual, key);
    const blank = isBlank(value);
    const display = formatCell(blank ? undefined : value, sheetId, column.id);
    const content = <span className={text ? 'min-w-0 max-w-52 text-left wrap-anywhere whitespace-pre-wrap' : 'whitespace-nowrap'}>{display}</span>;
    const align = text ? 'justify-start' : 'justify-end';

    return (
        <td
            data-cell={key}
            data-source={source}
            tabIndex={source && blank && !editable ? -1 : undefined}
            className={cn(
                'border-b border-l border-ob-line-soft align-middle tabular-nums focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ob-act-fill',
                compactHidden,
                blank && 'text-ob-ink-3',
                input && editable && blank && 'bg-ob-inner/40',
            )}
        >
            {input && source && editable ? (
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={cn(
                        CELL_CONTENT,
                        align,
                        'h-auto w-full cursor-pointer rounded-none text-[13px] leading-5 font-normal text-inherit hover:bg-ob-act/8 hover:text-ob-act focus-visible:bg-ob-act/8 focus-visible:ring-inset focus-visible:ring-offset-0 active:bg-ob-act/12',
                    )}
                    aria-label={t('Ubah {{row}}, {{column}} · {{value}}', { row: row.label, column: column.label, value: display })}
                    aria-description={t(SOURCE_LABEL[source])}
                    onClick={(event) => onEdit({ key, sheetId, row, column, input, source }, event.currentTarget)}
                >
                    {content}
                </Button>
            ) : (
                <div className={cn(CELL_CONTENT, align)}>
                    {source && <span className="sr-only">{t(SOURCE_LABEL[source])}</span>}
                    {content}
                </div>
            )}
        </td>
    );
}

function MatrixTable({
    sheet,
    sources,
    coverage,
    dirty,
    ...cellProps
}: MatrixProps & { sources: SheetSources; coverage: SheetCoverage; dirty: boolean }) {
    const [collapsed, setCollapsed] = useState<Set<number>>(() => new Set());
    const [compactColumn, setCompactColumn] = useState<string>();
    const [jump, setJump] = useState<SourceCell | null>(null);
    const viewport = useRef<HTMLDivElement>(null);
    const { detailsBySection, sectionByDetail } = sectionDetails(sheet.rows);
    const { columns, counts } = sources;
    const activeColumn = columns.findLast(({ period }) => period === cellProps.report.quarter) ?? columns[0];
    const visibleColumn = compactColumn === ALL_COLUMNS || columns.some(({ id }) => id === compactColumn)
        ? compactColumn
        : activeColumn?.id ?? ALL_COLUMNS;
    const rowId = (id: number) => `${TABS_ID}-${sheet.id}-row-${id}`;
    const compactHidden = (id: string) => visibleColumn !== ALL_COLUMNS && visibleColumn !== id ? '@max-[36rem]:hidden' : undefined;

    useLayoutEffect(() => {
        if (!jump) return;

        const cell = viewport.current?.querySelector<HTMLTableCellElement>(`[data-cell="${jump.key}"]`);
        if (cell) {
            cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            (cell.querySelector('button') ?? cell).focus({ preventScroll: true });
        }
    }, [jump]);

    function jumpToCell(cell: SourceCell) {
        const section = sectionByDetail.get(cell.rowId);
        if (section !== undefined && collapsed.has(section)) {
            const expanded = new Set(collapsed);
            expanded.delete(section);
            setCollapsed(expanded);
        }
        if (visibleColumn !== ALL_COLUMNS) setCompactColumn(cell.column.id);
        setJump({ ...cell });
    }

    function toggleDetails(section: number) {
        setCollapsed((previous) => {
            const next = new Set(previous);
            if (next.has(section)) next.delete(section);
            else next.add(section);
            return next;
        });
    }

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-ob-line px-3 py-2 sm:px-4">
                {cellProps.editable && (
                    <p className="text-xs text-ob-ink-2 @max-[42rem]:hidden">
                        {t('Pilih sel untuk mengubah angka atau catatan.')}
                    </p>
                )}
                <div className="flex flex-wrap items-center gap-1.5">
                    <SourceDetails title={sheet.title} sources={sources} report={cellProps.report} dirty={dirty} onJump={jumpToCell} />
                    <CoverageDetails title={sheet.title} coverage={coverage} />
                </div>
                {columns.length > 1 && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button type="button" variant="ghost" size="sm" className="gap-1 px-2.5 @min-[36rem]:hidden">
                                {t('Pilih kolom')}
                                <ChevronDown className="size-3.5" aria-hidden="true" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="max-h-[min(60dvh,22rem)] overflow-y-auto">
                            <DropdownMenuRadioGroup value={visibleColumn} onValueChange={(value) => {
                                setCompactColumn(value);
                                if (viewport.current) viewport.current.scrollLeft = 0;
                            }}>
                                {columns.map(({ id, label }) => (
                                    <DropdownMenuRadioItem key={id} value={id}>{label}</DropdownMenuRadioItem>
                                ))}
                                <DropdownMenuRadioItem value={ALL_COLUMNS}>{t('Semua kolom')}</DropdownMenuRadioItem>
                            </DropdownMenuRadioGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
            <div
                ref={viewport}
                role="region"
                aria-label={sheet.title}
                tabIndex={0}
                className="ob-scroll relative max-h-[max(24rem,calc(100dvh-23rem))] overflow-auto scroll-pt-20 scroll-pl-[clamp(8rem,24cqi,13rem)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ob-act-fill @max-[36rem]:max-h-[62dvh]"
            >
                <DocumentTable width="100%" className="table-auto! border-separate border-spacing-0 font-sans! text-[13px] leading-5 select-text">
                    <caption className="sr-only">{sheet.title}</caption>
                    <thead className="sticky top-0 z-20">
                        <tr className="text-xs leading-4 text-ob-ink-2">
                            <th
                                scope="col"
                                className={cn(ROW_LABEL_WIDTH, 'sticky left-0 z-10 border-b border-ob-line bg-ob-inner px-4 py-2.5 text-left font-semibold text-ob-ink')}
                            >
                                <span>{t('Uraian')}</span>
                                <span className={cn(
                                    'mt-1 block font-normal text-ob-ink-2',
                                    columns.some(({ id, unit }) => id === visibleColumn && unit === '') && '@max-[36rem]:hidden',
                                )}>{t('Rp')}</span>
                            </th>
                            {columns.map((column) => (
                                <th
                                    key={column.id}
                                    scope="col"
                                    aria-label={column.label}
                                    aria-describedby={counts.has(column.id) ? `${TABS_ID}-col-${column.id}` : undefined}
                                    className={cn(
                                        'border-b border-l border-ob-line bg-ob-inner px-3 py-2.5 align-top font-semibold @max-[36rem]:px-2.5',
                                        column.unit === '' ? 'min-w-36 text-left' : 'min-w-24 text-right',
                                        column.period === cellProps.report.quarter && 'bg-ob-chip text-ob-ink',
                                        compactHidden(column.id),
                                    )}
                                >
                                    {column.label}
                                    <ColumnSources id={`${TABS_ID}-col-${column.id}`} counts={counts.get(column.id)} />
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {sheet.rows.map((row, index) => {
                            if (row.kind === 'section') {
                                const details = detailsBySection.get(row.id) ?? [];
                                const expanded = !collapsed.has(row.id);
                                if (!details.length && row.label === sheet.title) return null;

                                return (
                                    <tr key={row.id} className="text-ob-ink-2">
                                        <th scope="row" className={cn(ROW_LABEL_WIDTH, 'sticky left-0 z-10 border-b border-ob-line bg-ob-inner text-left font-semibold')}>
                                            {details.length ? (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-auto min-h-11 w-full cursor-pointer justify-start gap-2 rounded-none px-4 py-2.5 text-left text-[13px] leading-5 font-semibold whitespace-normal focus-visible:ring-inset focus-visible:ring-offset-0"
                                                    aria-expanded={expanded}
                                                    aria-controls={details.map(rowId).join(' ')}
                                                    onClick={() => toggleDetails(row.id)}
                                                >
                                                    <ChevronDown className={cn('size-3 shrink-0', !expanded && '-rotate-90')} data-icon="inline-start" aria-hidden="true" />
                                                    {row.label}
                                                </Button>
                                            ) : (
                                                <div className="flex min-h-11 items-center px-4 py-2.5">{row.label}</div>
                                            )}
                                        </th>
                                        {columns.map(({ id }) => (
                                            <td key={id} className={cn('border-b border-ob-line bg-ob-inner', compactHidden(id))} />
                                        ))}
                                    </tr>
                                );
                            }

                            const section = sectionByDetail.get(row.id);
                            const total = row.kind === 'total';
                            const finalTotal = total && index === sheet.rows.length - 1;
                            const surface = finalTotal ? 'bg-ob-chip' : total ? 'bg-ob-inner' : 'bg-ob-card';

                            return (
                                <tr
                                    key={row.id}
                                    id={rowId(row.id)}
                                    hidden={section !== undefined && collapsed.has(section)}
                                    className={cn(surface, total && 'font-semibold')}
                                >
                                    <th
                                        scope="row"
                                        className={cn(
                                            ROW_LABEL_WIDTH,
                                            'sticky left-0 z-10 border-b border-ob-line-soft px-4 py-2.5 text-left align-middle wrap-break-word',
                                            surface,
                                            total ? 'font-semibold' : 'font-medium',
                                            section !== undefined && 'pl-8 @max-[36rem]:pl-6',
                                        )}
                                    >
                                        {row.label}
                                        {row.unit && row.unit !== 'Rp' && <span className="ml-1.5 inline-block font-normal text-ob-ink-3">{row.unit}</span>}
                                    </th>
                                    {columns.map((column) => (
                                        <MatrixCell
                                            key={column.id}
                                            {...cellProps}
                                            sheetId={sheet.id}
                                            row={row}
                                            column={column}
                                            compactHidden={compactHidden(column.id)}
                                        />
                                    ))}
                                </tr>
                            );
                        })}
                    </tbody>
                </DocumentTable>
            </div>
        </>
    );
}

export function MiningMatrix({
    report,
    manual,
    dirty,
    editable,
    activeSheet,
    onSheetChange,
    onEdit,
}: Omit<MatrixProps, 'sheet'> & { activeSheet: string; onSheetChange: (sheet: string) => void; dirty: boolean }) {
    const { sheets } = report.matrix;
    const sheet = sheets.find(({ id }) => id === activeSheet) ?? sheets[0];
    if (!sheet) return <EmptyState title={t('Matriks laporan belum tersedia')} />;

    const coverage = Object.fromEntries(sheets.map((item) => [item.id, sheetCoverage(item, report, manual)]));
    const sources = sheetSources(sheet, report, manual);

    return (
        <>
            <div className="ob-scroll overflow-x-auto border-b border-ob-line px-2">
                <Tabs
                    id={TABS_ID}
                    aria-label={t('Bagian laporan pertambangan')}
                    className="w-max min-w-full border-b-0 whitespace-nowrap [&>button]:text-left [&>button]:focus-visible:ring-inset [&>span]:bottom-0"
                    variant="underline"
                    items={sheets.map(({ id, title }) => ({ value: id, label: title, caption: coverageCaption(coverage[id]) }))}
                    value={sheet.id}
                    onChange={onSheetChange}
                />
            </div>
            <TabsPanel key={`${sheet.id}-${report.year}-${report.quarter}`} value={sheet.id} activeValue={sheet.id} tabsId={TABS_ID} className="@container">
                <MatrixTable
                    sources={sources}
                    coverage={coverage[sheet.id]}
                    report={report}
                    sheet={sheet}
                    manual={manual}
                    dirty={dirty}
                    editable={editable}
                    onEdit={onEdit}
                />
            </TabsPanel>
        </>
    );
}
