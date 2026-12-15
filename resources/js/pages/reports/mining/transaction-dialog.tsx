import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';

import { EmptyState } from '@/components/shared/empty-state';
import { AttachmentPreviewButton } from '@/components/shared/file-preview-dialog';
import { Pagination } from '@/components/shared/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { formatTanggal, t, tk } from '@/i18n';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { CellValues, Mapping, ReportProps, TransactionChanges } from './report';
import { TransactionCoverageNote } from './transaction-contributors';

const EXCLUDED = '__exclude';
const CATEGORY = 'category';
const BATCH_LIMIT = 25;

const CONFIDENCE = {
    high: tk('Keyakinan tinggi'),
    medium: tk('Keyakinan sedang'),
    low: tk('Keyakinan rendah'),
};

interface Transaction {
    id: number;
    date: string;
    direction: 'credit' | 'debit';
    amount: number;
    description: string | null;
    account_name: string | null;
    category_id: number | null;
    category_name: string | null;
    attachment_url: string | null;
    attachment_name: string | null;
    target: string | null;
    allowed_targets: string[];
    fingerprint: string;
    stale: boolean;
}

interface TransactionPage {
    data: Transaction[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    missing_overrides?: number[];
}

interface Suggestion {
    id: number;
    target: string;
    confidence: keyof typeof CONFIDENCE;
    reason: string;
    fingerprint: string;
}

interface SuggestedTransaction {
    transaction: Transaction;
    suggestion: Suggestion;
    target: string;
    approved: boolean;
}

interface Batch {
    reviews: SuggestedTransaction[];
    skipped: number;
}

interface Props {
    report: Pick<ReportProps, 'year' | 'quarter' | 'revision' | 'categories' | 'targets' | 'transactionCoverage'>;
    token: string;
    mapping: Mapping;
    mappingDirty: boolean;
    manual: CellValues;
    changes: TransactionChanges;
    showAi: boolean;
    fallbackFocus: RefObject<HTMLButtonElement | null>;
    onChange: (changes: TransactionChanges) => void;
    onUndo: (id: string) => void;
    onClose: () => void;
}

async function readResponse<T>(response: Response, fallback: string): Promise<T> {
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) {
        const message = response.status === 422 || response.status === 409 ? result?.message : null;
        throw new Error(typeof message === 'string' && message ? message : fallback);
    }
    return result as T;
}

function Evidence({ transaction }: { transaction: Transaction }) {
    return (
        <div className="grid min-w-0 gap-1.5">
            <p className="text-sm font-semibold wrap-anywhere">{transaction.description || t('Tanpa keterangan')}</p>
            <p className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-ob-ink-2">
                <time dateTime={transaction.date}>{formatTanggal(transaction.date)}</time>
                {transaction.account_name && <span className="wrap-anywhere">{transaction.account_name}</span>}
                <span className="wrap-anywhere">{transaction.category_name || t('Tanpa kategori')}</span>
            </p>
            {transaction.attachment_url && <AttachmentPreviewButton url={transaction.attachment_url} name={transaction.attachment_name} />}
        </div>
    );
}

function Movement({ transaction }: { transaction: Transaction }) {
    const incoming = transaction.direction === 'credit';
    const amount = formatCurrency(Math.abs(transaction.amount));
    return (
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm tabular-nums">
            <span className={incoming ? 'font-medium text-ob-pos' : 'font-medium text-ob-ink'}>{incoming ? '+' : '−'}{amount}</span>
            <span className="text-xs text-ob-ink-2">{incoming ? t('Masuk') : t('Keluar')}</span>
        </p>
    );
}

export function TransactionDialog({ report, token, mapping, mappingDirty, manual, changes, showAi, fallbackFocus, onClose, onChange, onUndo }: Props) {
    const { year, quarter, transactionCoverage } = report;
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('all');
    const [direction, setDirection] = useState('all');
    const [status, setStatus] = useState('all');
    const [page, setPage] = useState(1);
    const [retry, setRetry] = useState(0);
    const [result, setResult] = useState<TransactionPage | null>(null);
    const [listError, setListError] = useState('');
    const [selected, setSelected] = useState<Record<number, Transaction>>({});
    const [batch, setBatch] = useState<Batch | null>(null);
    const [reviewing, setReviewing] = useState(false);
    const [aiLoading, setAiLoading] = useState(false);
    const [aiError, setAiError] = useState('');
    const aiRequest = useRef<AbortController | null>(null);
    const scrollArea = useRef<HTMLDivElement>(null);
    const dialogHeading = useRef<HTMLHeadingElement>(null);

    const categoryOptions = [
        { value: 'all', label: t('Semua kategori') },
        { value: 'none', label: t('Tanpa kategori') },
        ...report.categories.map(({ id, name }) => ({ value: String(id), label: name })),
    ];
    const targets = new Map(report.targets.map(({ id, label }) => [id, `20${id[0]} · ${label}`]));
    const manualTargets = new Set(Object.keys(manual).map((key) => key[0] + key.slice(2)));
    const directionOptions = [
        { value: 'all', label: t('Semua arah') },
        { value: 'credit', label: t('Masuk') },
        { value: 'debit', label: t('Keluar') },
    ];
    const statusOptions = [
        { value: 'all', label: t('Semua status') },
        { value: 'unmapped', label: t('Belum dipetakan') },
        { value: 'mapped', label: t('Sudah dipetakan') },
        { value: 'excluded', label: t('Dikecualikan') },
        { value: 'stale', label: t('Perlu ditinjau ulang') },
    ];

    useEffect(() => {
        const controller = new AbortController();
        const params = new URLSearchParams({ year: String(year), quarter: String(quarter), token, page: String(page), per_page: String(BATCH_LIMIT) });
        if (search) params.set('search', search);
        if (category !== 'all') params.set('category_id', category);
        if (direction !== 'all') params.set('direction', direction);
        if (status !== 'all') params.set('mapping_status', status);

        async function load() {
            setResult(null);
            setListError('');
            const fallback = t('Transaksi gagal dimuat. Coba lagi.');
            try {
                const response = await api(`/reports/mining/transactions?${params}`, { signal: controller.signal });
                const data = await readResponse<TransactionPage>(response, fallback);
                if (!Array.isArray(data.data)) throw new Error(fallback);
                if (!controller.signal.aborted) {
                    setResult(data);
                    setSelected((current) => {
                        const next = { ...current };
                        for (const row of data.data) {
                            if (next[row.id]?.fingerprint !== row.fingerprint || row.target !== null) delete next[row.id];
                        }
                        return next;
                    });
                }
            } catch (error) {
                if (!controller.signal.aborted) setListError(error instanceof Error ? error.message : fallback);
            }
        }

        void load();
        return () => controller.abort();
    }, [year, quarter, token, page, search, category, direction, status, retry]);

    useEffect(() => () => aiRequest.current?.abort(), []);

    useEffect(() => {
        dialogHeading.current?.focus();
    }, [reviewing]);

    const selectedCount = Object.keys(selected).length;
    const changeCount = Object.keys(changes).length;
    const approvedCount = batch?.reviews.filter((item) => item.approved).length ?? 0;
    const rows = result?.data ?? [];
    const eligibleRows = rows.filter((row) => row.target === null && !changes[row.id]);
    const allPageSelected = eligibleRows.length > 0 && eligibleRows.every((row) => selected[row.id]);
    const somePageSelected = eligibleRows.some((row) => selected[row.id]);
    const missingIds = (result?.missing_overrides ?? []).filter((id) => changes[id]?.target !== null);

    function submitSearch(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setSearch(searchInput.trim());
        setPage(1);
    }

    function goToPage(next: number) {
        if (next === page) return;
        setPage(next);
        scrollArea.current?.scrollTo({ top: 0 });
    }

    function setSelection(rows: Transaction[], checked: boolean) {
        setSelected((current) => {
            const next = { ...current };
            let count = Object.keys(next).length;
            for (const row of rows) {
                if (!checked && next[row.id]) {
                    delete next[row.id];
                    count--;
                } else if (checked && !next[row.id] && count < BATCH_LIMIT) {
                    next[row.id] = row;
                    count++;
                }
            }
            return next;
        });
    }

    function optionsFor(transaction: Transaction): ComboboxOption[] {
        return transaction.allowed_targets.flatMap((id) => {
            const label = targets.get(id);
            return label ? [{ value: id, label }] : [];
        });
    }

    async function requestSuggestions() {
        if (aiRequest.current || !selectedCount || !showAi) return;
        setAiError('');
        setAiLoading(true);
        const controller = new AbortController();
        aiRequest.current = controller;
        const candidates = selected;
        try {
            const response = await api('/reports/mining/transaction-suggestions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ year, quarter, token, transaction_ids: Object.values(candidates).map(({ id }) => id) }),
                signal: controller.signal,
            });
            const data = await readResponse<{ suggestions: Suggestion[] }>(response, t('Usulan AI gagal dimuat. Coba lagi.'));
            if (!Array.isArray(data.suggestions)) throw new Error(t('Usulan AI gagal dimuat. Coba lagi.'));
            if (controller.signal.aborted) return;
            const seen = new Set<number>();
            const reviews = data.suggestions.flatMap<SuggestedTransaction>((suggestion) => {
                const transaction = candidates[suggestion.id];
                if (seen.has(suggestion.id) || !transaction || transaction.fingerprint !== suggestion.fingerprint
                    || !transaction.allowed_targets.includes(suggestion.target)
                    || !targets.has(suggestion.target) || !Object.hasOwn(CONFIDENCE, suggestion.confidence)) return [];
                seen.add(suggestion.id);
                return [{ transaction, suggestion, target: suggestion.target, approved: false }];
            });
            setBatch({ reviews, skipped: selectedCount - reviews.length });
            setReviewing(true);
            scrollArea.current?.scrollTo({ top: 0 });
        } catch (error) {
            if (!controller.signal.aborted) {
                setAiError(error instanceof Error ? error.message : t('Usulan AI gagal dimuat. Coba lagi.'));
            }
        } finally {
            if (aiRequest.current === controller) aiRequest.current = null;
            if (!controller.signal.aborted) setAiLoading(false);
        }
    }

    function updateReview(id: number, choice: { target: string; approved: boolean }) {
        setBatch((current) => current && ({
            ...current,
            reviews: current.reviews.map((review) => review.transaction.id === id ? { ...review, ...choice } : review),
        }));
    }

    function applyApproved() {
        if (!batch) return;
        const approved: TransactionChanges = {};
        for (const { approved: accepted, transaction, target } of batch.reviews) {
            if (accepted && !changes[transaction.id]) {
                approved[transaction.id] = { target, fingerprint: transaction.fingerprint, label: transaction.description || undefined };
            }
        }
        onChange(approved);
        setBatch(null);
        setSelected({});
        setReviewing(false);
        scrollArea.current?.scrollTo({ top: 0 });
    }

    function discardBatch() {
        setBatch(null);
        setSelected({});
    }

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent size="4xl" className="flex max-h-[90dvh] w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden sm:w-[calc(100%-2rem)]"
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    dialogHeading.current?.focus();
                }}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    fallbackFocus.current?.focus();
                }}>
                <DialogHeader className="shrink-0">
                    <DialogTitle ref={dialogHeading} tabIndex={-1}>
                        {reviewing ? t('Tinjau usulan transaksi') : t('Analisis transaksi')}
                    </DialogTitle>
                    <DialogDescription>
                        {reviewing
                            ? t('Periksa bukti, alasan, dan keyakinan sebelum menyetujui pos untuk setiap transaksi.')
                            : t('Mutasi Kas & Bank sejak Januari hingga akhir Triwulan {{quarter}} {{year}}.', { quarter, year })}
                    </DialogDescription>
                </DialogHeader>

                <div ref={scrollArea} className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
                    {reviewing && batch ? (
                        <div className="grid gap-3">
                            {batch.skipped > 0 && (
                                <p role="status" className="text-sm text-ob-ink-2">
                                    {t('{{count}} transaksi tidak memperoleh usulan. Periksa transaksi tersebut secara manual.', { count: batch.skipped })}
                                </p>
                            )}
                            {batch.reviews.length === 0 && <EmptyState title={t('Tidak ada usulan pemetaan')} />}
                            <ul className="divide-y divide-ob-line-soft">
                                {batch.reviews.map(({ transaction, suggestion, target, approved }) => (
                                    <li key={transaction.id} className="grid gap-4 py-4 sm:grid-cols-2 sm:gap-x-6">
                                        <div className="grid min-w-0 content-start gap-2">
                                            <Evidence transaction={transaction} />
                                            <Movement transaction={transaction} />
                                            <Badge size="sm" variant={suggestion.confidence === 'low' ? 'yellow' : 'outline'} className="w-fit">
                                                {t(CONFIDENCE[suggestion.confidence])}
                                            </Badge>
                                            <p className="text-sm leading-relaxed wrap-anywhere text-ob-ink-2">{suggestion.reason}</p>
                                            {target !== suggestion.target && (
                                                <p className="text-xs leading-relaxed text-ob-ink-2">
                                                    {t('AI semula mengusulkan {{target}}.', { target: targets.get(suggestion.target) })}
                                                </p>
                                            )}
                                        </div>
                                        <div className="grid min-w-0 content-start gap-2">
                                            <Combobox label={t('Pos laporan')} options={optionsFor(transaction)} value={target} clearable={false}
                                                searchPlaceholder={t('Cari pos laporan')}
                                                onChange={(value) => value !== null && value !== target && updateReview(transaction.id, { target: String(value), approved: false })} />
                                            {manualTargets.has(target) && <p className="text-xs text-ob-wait">{t('Isian manual untuk pos ini tetap berlaku.')}</p>}
                                            <div className="flex min-h-9 items-center gap-2">
                                                <Checkbox id={`approve-transaction-${transaction.id}`} checked={approved}
                                                    onCheckedChange={(value) => updateReview(transaction.id, { target, approved: value === true })} />
                                                <Label className="cursor-pointer py-2" htmlFor={`approve-transaction-${transaction.id}`}>{t('Setujui pemetaan')}</Label>
                                            </div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : (
                        <div className="grid gap-4">
                            {mappingDirty && (
                                <p className="text-xs leading-relaxed text-ob-wait">
                                    {t('Pos untuk transaksi koreksi mengikuti pemetaan kategori yang sudah tersimpan. Simpan draf untuk memperbarui pilihannya.')}
                                </p>
                            )}
                            <form className="flex min-w-0 items-end gap-2" onSubmit={submitSearch}>
                                <div className="min-w-0 grow">
                                    <Input label={t('Cari transaksi')} placeholder={t('Cari keterangan atau kategori')}
                                        value={searchInput} maxLength={200} onChange={(event) => setSearchInput(event.target.value)} />
                                </div>
                                <Button type="submit" variant="outline">{t('Cari')}</Button>
                            </form>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                <Combobox label={t('Kategori')} options={categoryOptions} value={category} clearable={false}
                                    onChange={(value) => { setCategory(String(value ?? 'all')); setPage(1); }} />
                                <Combobox label={t('Arah transaksi')} options={directionOptions} value={direction} clearable={false}
                                    onChange={(value) => { setDirection(String(value ?? 'all')); setPage(1); }} />
                                <Combobox label={t('Status tersimpan')} className="max-sm:col-span-2" options={statusOptions} value={status} clearable={false}
                                    onChange={(value) => { setStatus(String(value ?? 'all')); setPage(1); }} />
                            </div>
                            {transactionCoverage && report.revision > 0 && (
                                <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ob-ink-2">
                                    <span>{t('Tersimpan di draf')}</span>
                                    <span>{t('{{count}} dipetakan', { count: transactionCoverage.mapped })}</span>
                                    <span>{t('{{count}} belum dipetakan', { count: transactionCoverage.unmapped })}</span>
                                    <span>{t('{{count}} dikecualikan', { count: transactionCoverage.excluded })}</span>
                                    {transactionCoverage.stale > 0 && <span className="text-ob-wait">{t('{{count}} perlu ditinjau ulang', { count: transactionCoverage.stale })}</span>}
                                </p>
                            )}
                            <TransactionCoverageNote report={report} />
                            {changeCount > 0 && (
                                <details className="min-w-0 rounded-2xl border border-ob-line px-3 py-2">
                                    <summary className="cursor-pointer rounded-lg py-1 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ob-act-fill focus-visible:outline-none">
                                        {t('Perubahan draf ({{count}})', { count: changeCount })}
                                    </summary>
                                    <ul className="divide-y divide-ob-line-soft">
                                        {Object.entries(changes).map(([id, change]) => (
                                            <li key={id} className="flex items-center justify-between gap-3 py-2">
                                                <div className="min-w-0 wrap-anywhere">
                                                    <p className="text-sm">{change.label || t('Transaksi #{{id}}', { id })}</p>
                                                    <p className="text-xs text-ob-ink-2">
                                                        {change.target === EXCLUDED ? t('Dikecualikan')
                                                            : change.target ? targets.get(change.target) : t('Ikuti pemetaan kategori')}
                                                    </p>
                                                </div>
                                                <Button type="button" variant="link" size="sm"
                                                    aria-label={t('Batalkan perubahan untuk transaksi #{{id}}', { id })}
                                                    onClick={() => onUndo(id)}>{t('Batalkan')}</Button>
                                            </li>
                                        ))}
                                    </ul>
                                </details>
                            )}
                            {missingIds.length > 0 && (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ob-line bg-ob-inner p-3">
                                    <p className="text-sm text-ob-wait">{t('{{count}} pemetaan kehilangan transaksi sumber.', { count: missingIds.length })}</p>
                                    <Button type="button" variant="outline" size="sm" onClick={() => onChange(Object.fromEntries(
                                        missingIds.map((id) => [id, { target: null, fingerprint: '' }]),
                                    ))}>{t('Lepas pemetaan tersebut')}</Button>
                                </div>
                            )}
                            {showAi && (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ob-line bg-ob-inner p-3">
                                    <div className="grid gap-1">
                                        <p className="text-sm font-semibold">{t('Usulan AI per transaksi')}</p>
                                        <p className="text-xs text-ob-ink-2">{t('Pilih hingga {{limit}} transaksi tanpa pemetaan khusus per kelompok.', { limit: BATCH_LIMIT })}</p>
                                    </div>
                                    {batch ? (
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button type="button" size="sm" variant="outline" onClick={() => setReviewing(true)}>{t('Lanjutkan tinjauan AI')}</Button>
                                            <Button type="button" size="sm" variant="link" onClick={discardBatch}>{t('Buang usulan')}</Button>
                                        </div>
                                    ) : (
                                        <Button type="button" size="sm" variant="outline" loading={aiLoading} disabled={!selectedCount || aiLoading}
                                            onClick={() => void requestSuggestions()}>{t('Minta usulan AI')}</Button>
                                    )}
                                    {aiError && <p role="alert" className="w-full text-sm text-ob-late">{aiError}</p>}
                                    {aiLoading && <p role="status" className="w-full text-xs text-ob-ink-2">{t('Menyiapkan usulan dari mutasi bank…')}</p>}
                                </div>
                            )}
                            {listError && (
                                <div className="flex flex-wrap items-center gap-2">
                                    <p role="alert" className="text-sm text-ob-late">{listError}</p>
                                    <Button type="button" variant="outline" size="sm" onClick={() => setRetry((value) => value + 1)}>{t('Coba lagi')}</Button>
                                </div>
                            )}
                            {!result && !listError && (
                                <div className="grid gap-2" role="status">
                                    <p className="text-sm text-ob-ink-2">{t('Memuat transaksi…')}</p>
                                    <Skeleton aria-hidden="true" className="h-16 w-full" />
                                </div>
                            )}
                            {result && rows.length === 0 && <EmptyState title={search || category !== 'all' || direction !== 'all' || status !== 'all'
                                ? t('Tidak ada transaksi yang cocok') : t('Tidak ada transaksi untuk periode ini')} />}
                            {rows.length > 0 && (
                                <div className="min-w-0">
                                    <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 border-b border-ob-line pb-2">
                                        <p className="text-xs text-ob-ink-2">{t('{{count}} transaksi', { count: result?.total ?? 0 })}</p>
                                        {showAi && (
                                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                                <p role="status" className="text-xs tabular-nums text-ob-ink-2">{t('{{count}} dari {{limit}} dipilih untuk AI', { count: selectedCount, limit: BATCH_LIMIT })}</p>
                                                {eligibleRows.length > 0 && (
                                                    <div className="flex items-center gap-2">
                                                        <Checkbox id="choose-mining-page" checked={allPageSelected || (somePageSelected ? 'indeterminate' : false)}
                                                            disabled={aiLoading || Boolean(batch) || (!somePageSelected && selectedCount >= BATCH_LIMIT)}
                                                            onCheckedChange={(checked) => setSelection(eligibleRows, somePageSelected ? false : checked === true)} />
                                                        <Label htmlFor="choose-mining-page" className="cursor-pointer py-1">{t('Pilih halaman ini')}</Label>
                                                    </div>
                                                )}
                                                {selectedCount > 0 && (
                                                    <Button type="button" variant="link" size="sm" className="h-8" disabled={aiLoading || Boolean(batch)} onClick={() => setSelected({})}>{t('Hapus pilihan AI')}</Button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <ul className="divide-y divide-ob-line-soft">
                                        {rows.map((transaction) => {
                                            const { id, target, stale, fingerprint, category_id } = transaction;
                                            const pending = changes[id];
                                            const effective = pending ? pending.target : target;
                                            const categoryTarget = category_id === null ? undefined : mapping[category_id];
                                            const targetsForRow = optionsFor(transaction);
                                            const canSelectAi = showAi && effective === null && !pending;
                                            const label = transaction.description || t('Tanpa keterangan');
                                            const currentValid = !effective || effective === EXCLUDED || transaction.allowed_targets.includes(effective);
                                            const options = [
                                                { value: CATEGORY, label: t('Ikuti pemetaan kategori') },
                                                { value: EXCLUDED, label: t('Kecualikan dari pemetaan') },
                                                ...targetsForRow,
                                            ];
                                            const fallback = categoryTarget ? targets.get(categoryTarget) : null;
                                            return (
                                                <li key={id} className="grid gap-3 py-3.5 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] sm:gap-5">
                                                    <div className="flex min-w-0 items-start gap-2.5">
                                                        {canSelectAi && (
                                                            <Checkbox aria-label={t('Pilih untuk AI · {{transaction}}', { transaction: label })}
                                                                className="mt-1.5 shrink-0" checked={Boolean(selected[id])}
                                                                disabled={aiLoading || Boolean(batch) || (!selected[id] && selectedCount >= BATCH_LIMIT)}
                                                                onCheckedChange={(value) => setSelection([transaction], value === true)} />
                                                        )}
                                                        <div className="grid min-w-0 gap-2">
                                                            <Evidence transaction={transaction} />
                                                            <Movement transaction={transaction} />
                                                        </div>
                                                    </div>
                                                    <div className="grid min-w-0 content-start gap-1.5">
                                                        <Combobox label={t('Pos laporan')} options={options} value={currentValid ? effective ?? CATEGORY : null}
                                                            clearable={false} disabled={aiLoading} placeholder={t('Pilih kembali pos laporan')}
                                                            searchPlaceholder={t('Cari pos laporan')}
                                                            onChange={(value) => {
                                                                if (value === null) return;
                                                                setSelection([transaction], false);
                                                                onChange({ [id]: { target: value === CATEGORY ? null : String(value), fingerprint, label } });
                                                            }} />
                                                        {effective === null && <p className="text-xs wrap-anywhere text-ob-ink-2">{fallback || t('Belum dipetakan')}</p>}
                                                        {manualTargets.has(effective ?? categoryTarget ?? '') && (
                                                            <p className="text-xs text-ob-wait">{t('Isian manual untuk pos ini tetap berlaku.')}</p>
                                                        )}
                                                        {pending && pending.target !== null && pending.fingerprint !== fingerprint ? (
                                                            <p role="status" className="text-xs text-ob-wait">{t('Bukti transaksi berubah. Pilih kembali pos laporan.')}</p>
                                                        ) : pending ? (
                                                            <p className="text-xs text-ob-act">{t('Menunggu simpan draf')}</p>
                                                        ) : stale && (
                                                            <div className="flex flex-wrap items-center gap-1">
                                                                <p className="text-xs text-ob-wait">{t('Bukti transaksi berubah.')}</p>
                                                                {target && currentValid && (
                                                                    <Button type="button" variant="link" size="sm" disabled={aiLoading}
                                                                        onClick={() => onChange({ [id]: { target, fingerprint, label } })}>{t('Konfirmasi ulang pos')}</Button>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>
                            )}
                            {result && <Pagination meta={result} onPageChange={goToPage} />}
                        </div>
                    )}
                </div>

                <DialogFooter className="items-stretch gap-2 px-4 py-3.5 sm:items-center sm:justify-between sm:px-6">
                    {reviewing ? (
                        <>
                            <Button type="button" variant="outline" onClick={() => setReviewing(false)}>{t('Kembali ke daftar')}</Button>
                            <Button type="button" onClick={applyApproved} disabled={approvedCount === 0}>{t('Terapkan pilihan')} ({approvedCount})</Button>
                        </>
                    ) : (
                        <>
                            <p role="status" className="text-xs leading-relaxed text-ob-ink-2">
                                {changeCount > 0
                                    ? t('{{count}} pemetaan transaksi menunggu disimpan. Pilih Simpan draf pada laporan.', { count: changeCount })
                                    : t('Pemetaan ini berlaku pada laporan. Isian manual tetap dipakai.')}
                            </p>
                            <Button type="button" onClick={onClose}>{t('Selesai')}</Button>
                        </>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
