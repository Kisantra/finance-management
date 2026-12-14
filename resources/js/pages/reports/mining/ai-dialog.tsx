import { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react';

import { EmptyState } from '@/components/shared/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { formatTanggal, t, tk } from '@/i18n';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { Mapping, ReportProps } from './report';

const CONFIDENCE = {
    high: tk('Keyakinan tinggi'),
    medium: tk('Keyakinan sedang'),
    low: tk('Keyakinan rendah'),
};

interface Suggestion {
    categoryId: number;
    target: string;
    confidence: keyof typeof CONFIDENCE;
    reason: string;
    net: number;
    count: number;
    evidence: { id: number; date: string; amount: number; description: string }[];
}

interface SuggestionResponse {
    suggestions: Suggestion[];
    uncategorized: number;
    unresolved: number[];
}

type RequestState = { status: 'loading' } | { status: 'ready'; data: SuggestionResponse } | { status: 'error'; message: string };
type Review = { target: string; accepted: boolean };

function formatMovement(amount: number) {
    return (amount > 0 ? '+' : amount < 0 ? '−' : '') + formatCurrency(Math.abs(amount));
}

function SuggestionRow({
    suggestion,
    name,
    options,
    review,
    overrides,
    onReview,
}: {
    suggestion: Suggestion;
    name: string;
    options: ComboboxOption[];
    review: Review;
    overrides: Map<string, string[]>;
    onReview: (review: Review) => void;
}) {
    const nameId = useId();
    const checkboxId = useId();
    const checkboxLabelId = useId();
    const corrected = review.target !== suggestion.target;
    const manualPeriods = overrides.get(review.target);

    return (
        <li className="grid gap-4 py-4 last:pb-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-6">
            <div className="flex min-w-0 flex-col gap-2.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <h3 id={nameId} className="text-sm font-semibold wrap-anywhere">{name}</h3>
                    <Badge variant="outline" size="sm">{corrected ? t('Pilihan manual') : t(CONFIDENCE[suggestion.confidence])}</Badge>
                </div>
                <p className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-ob-ink-2">
                    <span>{t('{{count}} transaksi', { count: suggestion.count })}</span>
                    <span className="tabular-nums">{t('Mutasi bersih {{amount}}', { amount: formatMovement(suggestion.net) })}</span>
                </p>
                <p className="text-sm leading-relaxed wrap-anywhere text-ob-ink-2">
                    {corrected
                        ? t('AI semula mengusulkan {{target}}.', { target: options.find(({ value }) => value === suggestion.target)?.label })
                        : suggestion.reason}
                </p>
                {suggestion.evidence.length > 0 && (
                    <details className="text-xs leading-relaxed text-ob-ink-2">
                        <summary className="w-fit cursor-pointer rounded-lg py-1.5 font-medium hover:text-ob-ink focus-visible:ring-2 focus-visible:ring-ob-act-fill focus-visible:outline-none">
                            {t('Bukti transaksi terbaru')}
                        </summary>
                        <ul className="divide-y divide-ob-line-soft">
                            {suggestion.evidence.slice(0, 3).map(({ id, date, amount, description }) => (
                                <li key={id} className="flex flex-col gap-1 py-2">
                                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 tabular-nums">
                                        <time dateTime={date}>{formatTanggal(date)}</time>
                                        <span className="font-medium text-ob-ink">{formatMovement(amount)}</span>
                                    </div>
                                    <p className="wrap-anywhere">{description || t('Tanpa keterangan')}</p>
                                </li>
                            ))}
                        </ul>
                    </details>
                )}
            </div>
            <div className="flex min-w-0 flex-col gap-2">
                <Combobox
                    label={t('Pos laporan untuk {{category}}', { category: name })}
                    searchPlaceholder={t('Cari pos laporan')}
                    clearable={false}
                    options={options}
                    value={review.target}
                    onChange={(target) => {
                        if (target !== null && target !== review.target) {
                            onReview({ target: String(target), accepted: false });
                        }
                    }}
                />
                {manualPeriods && (
                    <p role="status" className="text-xs leading-relaxed text-ob-wait">
                        {t('Isian manual tetap berlaku untuk {{periods}}.', { periods: manualPeriods.join(', ') })}
                    </p>
                )}
                <div className="flex min-h-10 items-center gap-2">
                    <Checkbox
                        id={checkboxId}
                        aria-labelledby={`${checkboxLabelId} ${nameId}`}
                        checked={review.accepted}
                        onCheckedChange={(checked) => onReview({ ...review, accepted: checked === true })}
                    />
                    <Label id={checkboxLabelId} htmlFor={checkboxId} className="cursor-pointer py-2">
                        {t('Setujui pemetaan')}
                    </Label>
                </div>
            </div>
        </li>
    );
}

interface Props {
    report: Pick<ReportProps, 'year' | 'quarter' | 'token' | 'categories' | 'targets' | 'matrix' | 'manual'>;
    mapping: Mapping;
    fallbackFocus: RefObject<HTMLButtonElement | null>;
    onClose: () => void;
    onApply: (mapping: Mapping) => void;
}

export function SuggestionDialog({ report, mapping, fallbackFocus, onClose, onApply }: Props) {
    const [state, setState] = useState<RequestState>({ status: 'loading' });
    const [reviews, setReviews] = useState<Record<number, Review>>({});
    const request = useRef<AbortController | null>(null);
    const { year, quarter, token } = report;

    const loadSuggestions = useCallback(async () => {
        if (request.current) return;

        const controller = new AbortController();
        request.current = controller;
        setState({ status: 'loading' });
        setReviews({});

        try {
            const response = await api('/reports/mining/suggestions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ year, quarter, token }),
                signal: controller.signal,
            });

            if (response.status === 422) {
                const error = await response.json() as { message?: unknown };
                if (typeof error?.message === 'string' && error.message && !controller.signal.aborted) {
                    setState({ status: 'error', message: error.message });
                    return;
                }
            }
            if (!response.ok) throw new Error();

            const data = await response.json() as SuggestionResponse;
            if (!Array.isArray(data?.suggestions) || !Array.isArray(data.unresolved)) throw new Error();
            if (!controller.signal.aborted) setState({ status: 'ready', data });
        } catch {
            if (!controller.signal.aborted) setState({ status: 'error', message: t('Usulan AI gagal dimuat. Coba lagi.') });
        } finally {
            if (request.current === controller) request.current = null;
        }
    }, [year, quarter, token]);

    useEffect(() => {
        void loadSuggestions();
        return () => {
            request.current?.abort();
            request.current = null;
        };
    }, [loadSuggestions]);

    const names = new Map(report.categories.map(({ id, name }) => [id, name]));
    const options = report.targets.map(({ id, label }) => ({ value: id, label: `20${id[0]} · ${label}` }));
    const targets = new Set(report.targets.map(({ id }) => id));
    const overrides = new Map<string, string[]>();
    for (const key of Object.keys(report.manual)) {
        const target = key[0] + key.slice(2);
        if (!targets.has(target)) continue;
        const column = report.matrix.sheets.find((sheet) => sheet.id === key[0])?.columns.find((item) => item.id === key[1]);
        if (column?.period) overrides.set(target, [...(overrides.get(target) ?? []), column.label]);
    }
    const data = state.status === 'ready' ? state.data : null;
    const rows = data?.suggestions.filter(({ categoryId, target }) =>
        names.has(categoryId) && targets.has(target) && mapping[categoryId] === undefined,
    ) ?? [];
    const approved: Mapping = {};
    for (const { categoryId } of rows) {
        const review = reviews[categoryId];
        if (review?.accepted && targets.has(review.target)) approved[categoryId] = review.target;
    }
    const approvedCount = Object.keys(approved).length;

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                size="2xl"
                className="flex w-[calc(100%-2rem)] flex-col overflow-hidden"
                onCloseAutoFocus={(event) => {
                    if (fallbackFocus.current) {
                        event.preventDefault();
                        fallbackFocus.current.focus();
                    }
                }}
            >
                <DialogHeader className="shrink-0">
                    <DialogTitle>{t('Usulan pemetaan kategori')}</DialogTitle>
                    <DialogDescription>
                        {t('AI menyarankan pos laporan untuk kategori transaksi. Tinjau usulan, lalu simpan draf untuk memperbarui angka otomatis.')}
                    </DialogDescription>
                </DialogHeader>

                <div className="grid min-h-0 auto-rows-max grid-cols-1 gap-4 overflow-y-auto px-6 py-4">
                    <p className="text-xs leading-relaxed text-ob-ink-2">
                        {t('Mutasi bank sejak Januari hingga akhir Triwulan {{quarter}} {{year}}. Mutasi bersih dihitung dari kredit dikurangi debit.', { quarter, year })}
                    </p>
                    {state.status === 'loading' && (
                        <div className="flex flex-col gap-3" role="status">
                            <p className="text-sm leading-relaxed text-ob-ink-2">{t('Menyiapkan usulan dari mutasi bank…')}</p>
                            <Skeleton aria-hidden="true" className="h-5 w-3/4" />
                            <Skeleton aria-hidden="true" className="h-5 w-1/2" />
                        </div>
                    )}
                    {state.status === 'error' && (
                        <p role="alert" className="text-sm leading-relaxed wrap-anywhere text-ob-late">{state.message}</p>
                    )}
                    {data && (
                        <div className="flex flex-col gap-3">
                            {rows.length > 0 && (
                                <p role="status" className="text-sm font-semibold">{t('{{count}} usulan pemetaan', { count: rows.length })}</p>
                            )}
                            {(data.uncategorized > 0 || data.unresolved.length > 0) && (
                                <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs leading-relaxed text-ob-ink-2">
                                    {data.uncategorized > 0 && <span>{t('{{count}} transaksi tanpa kategori', { count: data.uncategorized })}</span>}
                                    {data.unresolved.length > 0 && (
                                        <details className="min-w-0">
                                            <summary className="cursor-pointer font-medium text-ob-act">
                                                {t('{{count}} kategori tanpa usulan', { count: data.unresolved.length })}
                                            </summary>
                                            <p className="pt-1.5 wrap-anywhere">{data.unresolved.map((id) => names.get(id)).filter(Boolean).join(', ')}</p>
                                        </details>
                                    )}
                                </div>
                            )}
                            {rows.length === 0 ? (
                                <EmptyState title={t('Tidak ada usulan pemetaan')} />
                            ) : (
                                <ul className="divide-y divide-ob-line-soft border-t border-ob-line-soft">
                                    {rows.map((suggestion) => (
                                        <SuggestionRow
                                            key={suggestion.categoryId}
                                            suggestion={suggestion}
                                            name={names.get(suggestion.categoryId) ?? ''}
                                            options={options}
                                            overrides={overrides}
                                            review={reviews[suggestion.categoryId] ?? { target: suggestion.target, accepted: false }}
                                            onReview={(review) => setReviews((current) => ({ ...current, [suggestion.categoryId]: review }))}
                                        />
                                    ))}
                                </ul>
                            )}
                            <p className="text-xs leading-relaxed text-ob-ink-2">
                                {t('Isian manual tetap dipakai. Lengkapi volume, harga jual, saldo neraca lainnya, dan catatan secara manual.')}
                            </p>
                        </div>
                    )}
                </div>

                <DialogFooter className="shrink-0">
                    <Button type="button" size="sm" onClick={onClose} variant="outline">{rows.length > 0 ? t('Batal') : t('Tutup')}</Button>
                    {state.status === 'error' && <Button type="button" size="sm" onClick={loadSuggestions}>{t('Coba lagi')}</Button>}
                    {rows.length > 0 && (
                        <Button
                            type="button"
                            size="sm"
                            disabled={approvedCount === 0}
                            onClick={() => { onApply(approved); onClose(); }}
                        >
                            {t('Terapkan pilihan ({{count}})', { count: approvedCount })}
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
