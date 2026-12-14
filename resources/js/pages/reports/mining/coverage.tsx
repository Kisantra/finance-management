import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { t } from '@/i18n';
import type { CellValues, ReportProps, ReportSheet } from './report';

export function displayedValue(report: ReportProps, manual: CellValues, key: string) {
    if (Object.hasOwn(manual, key)) return manual[key];
    // Removing a saved override restores the automatic value, if any.
    return Object.hasOwn(report.manual, key) ? report.automatic[key] : report.matrix.values[key];
}

export function isBlank(value: CellValues[string] | undefined) {
    return value == null || (typeof value === 'string' && value.trim() === '');
}

export function sheetCoverage(sheet: ReportSheet, report: ReportProps, manual: CellValues) {
    let filled = 0;
    let total = 0;
    const rows = sheet.rows.map((row) => {
        const present: string[] = [];
        const missing: string[] = [];
        for (const column of sheet.columns) {
            const key = `${sheet.id}${column.id}${row.id}`;
            if (column.period > report.quarter || !Object.hasOwn(report.matrix.inputs, key) || Object.hasOwn(report.matrix.formulas, key)) continue;

            const field = `${column.label} (${column.id + row.id})`;
            if (isBlank(displayedValue(report, manual, key))) {
                missing.push(field);
            } else {
                present.push(field);
                filled++;
            }
            total++;
        }
        return { row, present, missing };
    }).filter(({ present, missing }) => present.length || missing.length);

    return { rows, filled, total };
}

export type SheetCoverage = ReturnType<typeof sheetCoverage>;

export function coverageCaption({ filled, total }: SheetCoverage) {
    return total ? t('{{filled}}/{{total}} terisi', { filled, total }) : t('Tidak ada isian');
}

export function CoverageDetails({ title, coverage }: { title: string; coverage: SheetCoverage }) {
    const { filled, total, rows } = coverage;
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button type="button" size="sm" variant="ghost" className="px-2.5">
                    {t('Kelengkapan isian')}
                </Button>
            </DialogTrigger>
            <DialogContent size="2xl" className="w-[calc(100%-2rem)]">
                <DialogHeader>
                    <DialogTitle>{t('Kelengkapan isian')} · {title}</DialogTitle>
                    <DialogDescription>
                        {t('Hitungan mencakup rencana, realisasi sampai periode terpilih, dan catatan, termasuk isian opsional. Nol dihitung sebagai isian. Rumus tidak dihitung.')}
                    </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col gap-3 px-6 py-5 text-sm">
                    <p className="font-semibold tabular-nums">
                        {total ? t('{{filled}} dari {{total}} isian terisi', { filled, total }) : t('Tidak ada isian')}
                    </p>
                    {rows.length > 0 && (
                        <dl className="divide-y divide-ob-line-soft border-t border-ob-line-soft">
                            {rows.map(({ row, present, missing }) => (
                                <div key={row.id} className="grid gap-1.5 py-2.5 last:pb-0 sm:grid-cols-3 sm:gap-4">
                                    <dt className="font-semibold">{row.label}</dt>
                                    <dd className="space-y-1.5 leading-relaxed text-ob-ink-2 sm:col-span-2">
                                        {present.length > 0 && <p><span className="font-medium text-ob-pos">{t('Terisi')}</span> · {present.join(', ')}</p>}
                                        {missing.length > 0 && <p><span className="font-medium text-ob-wait">{t('Belum terisi')}</span> · {missing.join(', ')}</p>}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
