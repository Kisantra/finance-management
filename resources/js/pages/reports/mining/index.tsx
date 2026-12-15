import { Head, Link, router, usePage } from '@inertiajs/react';
import { CalendarDays, ChartNoAxesCombined, CheckCircle2, ChevronDown, CircleAlert, Database, Download, GitFork, History, MoreHorizontal, RefreshCw, Save, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';

import { FeedbackDialog } from '@/components/floating-feedback-button';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useCan } from '@/hooks/use-can';
import { t, tk } from '@/i18n';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import { cn } from '@/lib/utils';
import { SuggestionDialog } from './ai-dialog';
import { sheetCoverage } from './coverage';
import { CellDialog, HistoryDialog, IssuesDialog, MappingDialog, RevisionStatus } from './dialogs';
import { MiningMatrix } from './matrix';
import { sameValues, type Action, type CellValue, type CellValues, type EditableCell, type Mapping, type Quarter, type ReportProps, type TransactionChanges } from './report';
import { PeriodMetrics, ReportSummary } from './summary';
import { TransactionDialog } from './transaction-dialog';

const REPORT_PATH = '/reports/mining';
const QUARTERS: Quarter[] = [1, 2, 3, 4];

const CONFIRM_ACTIONS = {
    review: {
        title: tk('Ajukan laporan untuk ditinjau?'),
        description: tk('Perubahan disimpan dan draf dikunci selama peninjauan.'),
        label: tk('Ajukan peninjauan'),
    },
    finalize: {
        title: tk('Tetapkan laporan final?'),
        description: tk('Revisi ini akan dikunci sebagai laporan final untuk periode yang dipilih.'),
        label: tk('Tetapkan final'),
    },
    revise: {
        title: tk('Buat revisi baru?'),
        description: tk('Revisi baru dibuat dari laporan final ini. Laporan yang sudah final tetap tersedia di riwayat.'),
        label: tk('Buat revisi'),
    },
};

const PENDING_LABEL = {
    save: tk('Menyimpan draf…'),
    review: tk('Mengajukan peninjauan…'),
    reopen: tk('Membuka kembali draf…'),
    finalize: tk('Menetapkan laporan final…'),
    revise: tk('Membuat revisi…'),
    refresh: tk('Menyinkronkan data…'),
    period: tk('Membuka periode laporan…'),
};

type Panel = 'history' | 'mapping' | 'transactions' | 'issues' | 'suggestions' | 'feedback';
type Period = { year: number; quarter: Quarter; revision?: number };
type Draft = { manual: CellValues; mapping: Mapping; transactionChanges: TransactionChanges; token: string };
type Confirmation = { action: keyof typeof CONFIRM_ACTIONS } | { leave: () => void };

function PeriodSelector({ report, busy, onSelect }: { report: ReportProps; busy: boolean; onSelect: (period: Period) => void }) {
    const [open, setOpen] = useState(false);
    const [year, setYear] = useState(String(report.year));
    const [quarter, setQuarter] = useState(report.quarter);
    const [error, setError] = useState('');

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const numericYear = Number(year);
        if (!/^\d{4}$/.test(year) || numericYear < 2000 || numericYear > 2100) {
            setError(t('Masukkan tahun antara 2000 dan 2100.'));
            return;
        }

        setOpen(false);
        onSelect({ year: numericYear, quarter });
    }

    return (
        <Popover open={open} onOpenChange={(next) => {
            setOpen(next);
            if (next) {
                setYear(String(report.year));
                setQuarter(report.quarter);
                setError('');
            }
        }}>
            <PopoverTrigger asChild>
                <Button variant="outline" size="sm" disabled={busy} className="rounded-xl tabular-nums">
                    <CalendarDays className="size-4 text-ob-ink-2" aria-hidden="true" />
                    {t('Triwulan {{quarter}} · {{year}}', { quarter: report.quarter, year: report.year })}
                    <ChevronDown className="size-3.5" aria-hidden="true" />
                </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 max-w-[calc(100vw-2rem)] p-4">
                <form className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-3" onSubmit={submit}>
                    <div className="min-w-0">
                        <Input
                            label={t('Tahun')}
                            inputMode="numeric"
                            maxLength={4}
                            value={year}
                            disabled={busy}
                            error={error}
                            onChange={(event) => { setYear(event.target.value); setError(''); }}
                        />
                    </div>
                    <Combobox
                        className="min-w-0"
                        label={t('Triwulan')}
                        clearable={false}
                        value={quarter}
                        options={QUARTERS.map((value) => ({ value, label: t('Triwulan {{quarter}}', { quarter: value }) }))}
                        onChange={(selected) => {
                            if (selected !== null) setQuarter(Number(selected) as Quarter);
                        }}
                        disabled={busy}
                    />
                    <Button type="submit" size="sm" className="col-span-2 justify-self-end" disabled={busy}>
                        {t('Terapkan')}
                    </Button>
                </form>
            </PopoverContent>
        </Popover>
    );
}

function MiningWorkspace({ report }: { report: ReportProps }) {
    const { year, quarter, revision, status, history, matrix } = report;
    const latestRevision = Math.max(revision, ...history.map((entry) => entry.revision));
    const historical = revision < latestRevision;
    const editable = !historical && status === 'draft' && report.canEdit;
    const showTransactions = editable && report.canViewBank;
    const showAi = editable && report.aiAktif && report.canViewBank;
    const issues = matrix.issues.length;
    const { can } = useCan();
    const canSendFeedback = can('view feedbacks') && can('create feedbacks');
    const [wide, setWide] = useState(() => window.matchMedia('(min-width: 90rem)').matches);
    const [expanded, setExpanded] = useState(true);

    useEffect(() => {
        const media = window.matchMedia('(min-width: 90rem)');
        const update = () => setWide(media.matches);
        media.addEventListener('change', update);
        return () => media.removeEventListener('change', update);
    }, []);

    const [draft, setDraft] = useState<Draft>({ manual: report.manual, mapping: report.mapping, transactionChanges: {}, token: report.token });
    const transactionCount = Object.keys(draft.transactionChanges).length;
    const mappingDirty = !sameValues(draft.mapping, report.mapping);
    const dirty = editable && (transactionCount > 0 || !sameValues(draft.manual, report.manual) || mappingDirty);
    const [activeSheet, setActiveSheet] = useState(matrix.sheets[0]?.id ?? '');
    const [panel, setPanel] = useState<Panel | null>(null);
    const [cell, setCell] = useState<EditableCell | null>(null);
    const cellTrigger = useRef<HTMLButtonElement | null>(null);
    const dataTrigger = useRef<HTMLButtonElement>(null);
    const reportOptionsTrigger = useRef<HTMLButtonElement>(null);
    const [appliedCount, setAppliedCount] = useState(0);
    const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
    const [pending, setPending] = useState<Action | 'period' | null>(null);
    const [errors, setErrors] = useState<string[]>([]);
    const permitVisit = useRef(false);

    useEffect(() => {
        if (!dirty) return;

        function warnBeforeUnload(event: BeforeUnloadEvent) {
            event.preventDefault();
            event.returnValue = true;
        }

        window.addEventListener('beforeunload', warnBeforeUnload);
        const unsubscribe = router.on('before', ({ detail: { visit } }) => {
            if (permitVisit.current || visit.prefetch || visit.async || visit.method !== 'get') return;
            setConfirmation({ leave: () => allowVisit(() => router.visit(visit.url, visit)) });
            return false;
        });

        return () => {
            window.removeEventListener('beforeunload', warnBeforeUnload);
            unsubscribe();
        };
    }, [dirty]);

    function allowVisit(visit: () => void) {
        permitVisit.current = true;
        try {
            visit();
        } finally {
            permitVisit.current = false;
        }
    }

    function showRequestError() {
        setErrors([t('Permintaan laporan gagal. Coba lagi.')]);
        return false;
    }

    function navigate(period: Period) {
        if (period.year === year && period.quarter === quarter && (period.revision ?? latestRevision) === revision) return;

        const visit = () => {
            setPanel(null);
            setErrors([]);
            setPending('period');
            allowVisit(() => router.get(companyUrl(REPORT_PATH), period, {
                preserveState: 'errors',
                onError: (validation) => setErrors(Object.values(validation).flat()),
                onHttpException: showRequestError,
                onNetworkError: showRequestError,
                onFinish: () => setPending(null),
            }));
        };

        if (dirty) {
            setPanel(null);
            setConfirmation({ leave: visit });
        } else {
            visit();
        }
    }

    function post(action: Action) {
        setConfirmation(null);
        setPending(action);
        setErrors([]);
        allowVisit(() => router.post(companyUrl(REPORT_PATH), {
            year,
            quarter,
            token: draft.token,
            manual: draft.manual,
            mapping: draft.mapping,
            ...(transactionCount > 0 && {
                transaction_mapping: Object.fromEntries(Object.entries(draft.transactionChanges).map(([id, change]) => [id, change.target])),
                transaction_evidence: Object.fromEntries(Object.entries(draft.transactionChanges)
                    .filter(([, change]) => change.target !== null)
                    .map(([id, change]) => [id, change.fingerprint])),
            }),
            action,
        }, {
            preserveScroll: true,
            onError: (validation) => setErrors(Object.values(validation).flat()),
            onHttpException: showRequestError,
            onNetworkError: showRequestError,
            onFinish: () => setPending(null),
            onSuccess: (page) => {
                const saved = page.props as typeof page.props & Pick<ReportProps, 'year' | 'quarter' | 'revision' | 'manual' | 'mapping' | 'token'>;
                if (saved.year === year && saved.quarter === quarter && saved.revision === revision) {
                    setDraft({ manual: saved.manual, mapping: saved.mapping, transactionChanges: {}, token: saved.token });
                    setAppliedCount(0);
                }
            },
        }));
    }

    function changeCell(value: CellValue | undefined) {
        if (!cell) return;
        const key = cell.key;
        setDraft((current) => {
            const manual = { ...current.manual };
            if (value === undefined) delete manual[key];
            else manual[key] = value;
            return { ...current, manual };
        });
        setCell(null);
    }

    function changeMapping(category: string, target: string | undefined) {
        setDraft((current) => {
            const mapping = { ...current.mapping };
            if (target === undefined) delete mapping[category];
            else mapping[category] = target;
            return { ...current, mapping };
        });
    }

    function applySuggestions(approved: Mapping) {
        setAppliedCount(Object.keys(approved).length);
        setDraft((current) => {
            const mapping = { ...current.mapping };
            for (const [category, target] of Object.entries(approved)) {
                if (mapping[category] === undefined) mapping[category] = target;
            }
            return { ...current, mapping };
        });
    }

    function changeTransactions(changes: TransactionChanges) {
        setDraft((current) => {
            const transactionChanges = { ...current.transactionChanges };
            for (const [id, change] of Object.entries(changes)) {
                const savedTarget = report.transactionMapping?.[id] ?? null;
                if (change.target === null && savedTarget === null) delete transactionChanges[id];
                else transactionChanges[id] = change;
            }
            return { ...current, transactionChanges };
        });
    }

    function undoTransactionChange(id: string) {
        setDraft((current) => {
            const transactionChanges = { ...current.transactionChanges };
            delete transactionChanges[id];
            return { ...current, transactionChanges };
        });
    }

    const confirmAction = confirmation && 'action' in confirmation ? CONFIRM_ACTIONS[confirmation.action] : null;
    const closePanel = () => setPanel(null);

    const busy = pending !== null;
    const firstSave = editable && revision === 0;
    const canFinalize = !historical && status === 'review' && report.canFinalize;
    const canReopen = !historical && status === 'review' && report.canEdit;
    const canRevise = !historical && status === 'final' && report.canEdit;
    const saveFirst = editable && (dirty || firstSave);
    const inlineSummary = wide && activeSheet !== 'e';
    const summaryVisible = inlineSummary && expanded;
    const exportUrl = companyUrl(`${REPORT_PATH}/export?year=${year}&quarter=${quarter}&revision=${revision}`);

    let nextStep = '';
    if (pending) nextStep = t(PENDING_LABEL[pending]);
    else if (transactionCount > 0) nextStep = t('{{count}} pemetaan transaksi menunggu disimpan.', { count: transactionCount });
    else if (dirty && appliedCount > 0) nextStep = t('{{count}} pemetaan ditambahkan. Simpan draf untuk memperbarui angka.', { count: appliedCount });
    else if (dirty) nextStep = t('Perubahan belum disimpan. Simpan untuk memperbarui rumus dan validasi.');
    else if (firstSave) nextStep = t('Simpan draf untuk membuat revisi pertama.');
    else if (historical) nextStep = t('Riwayat hanya dapat dibaca.');
    else if (editable && issues > 0) nextStep = t('Periksa temuan sebelum mengajukan peninjauan.');
    else if (editable) {
        const hasEmptyFields = matrix.sheets.some((sheet) => {
            const { filled, total } = sheetCoverage(sheet, report, report.manual);
            return filled < total;
        });
        nextStep = hasEmptyFields
            ? t('Periksa kelengkapan isian sebelum mengajukan.')
            : t('Draf tersimpan dan siap diajukan.');
    } else if (canFinalize && issues > 0) nextStep = canReopen
        ? t('Buka kembali draf untuk menyelesaikan temuan.')
        : t('Minta penyunting menyelesaikan temuan sebelum finalisasi.');
    else if (canFinalize) nextStep = t('Selesaikan peninjauan dengan menetapkan laporan final.');
    else if (status === 'review') nextStep = t('Perubahan dikunci selama peninjauan.');
    else if (status === 'final') nextStep = t('Revisi final siap diunduh.');

    function excelButton(primary: boolean) {
        const variant = primary ? 'primary' : 'outline';
        const size = primary ? 'md' : 'sm';
        const iconClass = primary ? 'size-4' : 'size-4 max-sm:hidden';
        if (dirty || busy) {
            return (
                <Button type="button" size={size} variant={variant} disabled aria-describedby="mining-next-step">
                    <Download className={iconClass} aria-hidden="true" />
                    {t('Unduh Excel')}
                </Button>
            );
        }

        return (
            <Button asChild size={size} variant={variant}>
                <a href={exportUrl} download aria-describedby={primary ? 'mining-next-step' : undefined}>
                    <Download className={iconClass} aria-hidden="true" />
                    {t('Unduh Excel')}
                </a>
            </Button>
        );
    }

    let primaryAction = null;
    if (saveFirst) {
        primaryAction = (
            <Button type="button" aria-describedby="mining-next-step" loading={pending === 'save'} disabled={busy} onClick={() => post('save')}
                icon={<Save className="size-4" aria-hidden="true" />}>
                {t('Simpan draf')}
            </Button>
        );
    } else if (editable) {
        primaryAction = (
            <Button type="button" aria-describedby="mining-next-step" loading={pending === 'review'} disabled={busy} onClick={() => setConfirmation({ action: 'review' })}>
                {t('Ajukan peninjauan')}
            </Button>
        );
    } else if (canFinalize) {
        primaryAction = (
            <Button type="button" aria-describedby="mining-next-step" loading={pending === 'finalize'} disabled={busy || issues > 0} onClick={() => setConfirmation({ action: 'finalize' })}>
                {t('Tetapkan final')}
            </Button>
        );
    } else if (revision > 0) {
        primaryAction = excelButton(true);
    }

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <Head title={t('Laporan Pertambangan')} />
            <PageHeader
                title={t('Laporan Pertambangan')}
                className="flex-nowrap items-center gap-3"
                action={(
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button ref={reportOptionsTrigger} variant="outline" size="icon" disabled={busy} aria-label={t('Opsi laporan')}>
                                <MoreHorizontal className="size-4" aria-hidden="true" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onCloseAutoFocus={(event) => {
                            if (panel === 'feedback') event.preventDefault();
                        }}>
                            {(editable || historical || canReopen || canRevise) && (
                                <>
                                    <DropdownMenuGroup>
                                        {saveFirst && (
                                            <DropdownMenuItem onSelect={() => setConfirmation({ action: 'review' })}>
                                                {t('Ajukan peninjauan')}
                                            </DropdownMenuItem>
                                        )}
                                        {editable && !saveFirst && (
                                            <DropdownMenuItem onSelect={() => post('save')}>{t('Simpan draf')}</DropdownMenuItem>
                                        )}
                                        {historical && (
                                            <DropdownMenuItem onSelect={() => navigate({ year, quarter })}>
                                                {t('Buka revisi terbaru')}
                                            </DropdownMenuItem>
                                        )}
                                        {canReopen && (
                                            <DropdownMenuItem onSelect={() => post('reopen')}>{t('Buka kembali draf')}</DropdownMenuItem>
                                        )}
                                        {canRevise && (
                                            <DropdownMenuItem onSelect={() => setConfirmation({ action: 'revise' })}>{t('Buat revisi')}</DropdownMenuItem>
                                        )}
                                    </DropdownMenuGroup>
                                    <DropdownMenuSeparator />
                                </>
                            )}
                            <DropdownMenuGroup>
                                <DropdownMenuItem onSelect={() => setPanel('history')}>
                                    <History className="size-4" aria-hidden="true" />{t('Riwayat revisi')}
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                    <Link href="/panduan/mining">{t('Panduan')}</Link>
                                </DropdownMenuItem>
                                {canSendFeedback && (
                                    <DropdownMenuItem onSelect={() => setPanel('feedback')}>
                                        {t('Kirim Masukan')}
                                    </DropdownMenuItem>
                                )}
                            </DropdownMenuGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            />

            <Card className="min-w-0">
                <div className="grid min-w-0 gap-x-5 gap-y-2.5 p-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-4">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-ob-ink-2">
                        <PeriodSelector report={report} busy={busy} onSelect={navigate} />
                        <RevisionStatus status={status} />
                        {revision > 0 && <span className="tabular-nums">{t('Revisi {{revision}}', { revision })}</span>}
                    </div>

                    {primaryAction && <div className="flex sm:col-start-2 sm:row-start-1 sm:justify-end">{primaryAction}</div>}

                    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 sm:col-start-1">
                        {issues > 0 ? (
                            <Button type="button" size="sm" variant="link" className="min-h-8 text-ob-wait" onClick={() => setPanel('issues')}>
                                <CircleAlert className="size-4" aria-hidden="true" />
                                {t('{{issueCount}} temuan validasi', { issueCount: issues })}
                            </Button>
                        ) : (
                            <span className="flex items-center gap-1.5 text-xs font-medium text-ob-pos">
                                <CheckCircle2 className="size-4" aria-hidden="true" />
                                {t('Tidak ada temuan validasi')}
                            </span>
                        )}
                        <p id="mining-next-step" role="status" className={cn('text-xs leading-relaxed text-ob-ink-2', !pending && dirty && 'text-ob-wait')}>
                            {nextStep}
                        </p>
                    </div>

                    <div className="flex min-w-0 flex-wrap items-center gap-2 max-sm:border-t max-sm:border-ob-line max-sm:pt-2.5 sm:col-start-2 sm:justify-end">
                        {revision > 0 && (editable || canFinalize) && excelButton(false)}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button ref={dataTrigger} type="button" size="sm" variant="outline" disabled={busy}>
                                    <Database className="size-4 max-sm:hidden" aria-hidden="true" />
                                    {t('Kelola data')}
                                    <ChevronDown className="size-3.5" aria-hidden="true" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="max-w-[calc(100vw-2rem)]" onCloseAutoFocus={(event) => {
                                if (panel === 'transactions') event.preventDefault();
                            }}>
                                <DropdownMenuGroup>
                                    <DropdownMenuItem onSelect={() => setPanel('mapping')}>
                                        <GitFork className="size-4" aria-hidden="true" />{t('Pemetaan kategori')}
                                    </DropdownMenuItem>
                                    {showTransactions && (
                                        <DropdownMenuItem onSelect={() => setPanel('transactions')}>
                                            {t('Analisis transaksi')}
                                        </DropdownMenuItem>
                                    )}
                                    {editable && (
                                        <DropdownMenuItem disabled={dirty} onSelect={() => post('refresh')}>
                                            <RefreshCw className="size-4" aria-hidden="true" />{t('Sinkronkan data')}
                                        </DropdownMenuItem>
                                    )}
                                    {showAi && (
                                        <DropdownMenuItem disabled={dirty} onSelect={() => setPanel('suggestions')}>
                                            <Sparkles className="size-4" aria-hidden="true" />{t('Usulan AI')}
                                        </DropdownMenuItem>
                                    )}
                                </DropdownMenuGroup>
                            </DropdownMenuContent>
                        </DropdownMenu>
                        {inlineSummary ? (
                            <Button type="button" size="sm" variant="outline" aria-expanded={summaryVisible}
                                aria-controls={summaryVisible ? 'mining-context' : undefined} onClick={() => setExpanded((current) => !current)}>
                                <ChartNoAxesCombined className="size-4 max-sm:hidden" aria-hidden="true" />{t('Ringkasan')}
                            </Button>
                        ) : (
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button type="button" size="sm" variant="outline">
                                        <ChartNoAxesCombined className="size-4 max-sm:hidden" aria-hidden="true" />{t('Ringkasan')}
                                    </Button>
                                </DialogTrigger>
                                <DialogContent size="sm" className="w-[calc(100%-2rem)]">
                                    <DialogHeader>
                                        <DialogTitle>{t('Ringkasan')}</DialogTitle>
                                        <DialogDescription>{t('Triwulan {{quarter}} · {{year}}', { quarter, year })}</DialogDescription>
                                    </DialogHeader>
                                    <PeriodMetrics report={report} className="grid gap-3 px-6 py-4" />
                                    <ReportSummary report={report} activeSheet={activeSheet} className="border-t border-ob-line px-6 py-4" />
                                </DialogContent>
                            </Dialog>
                        )}
                    </div>
                </div>
                <PeriodMetrics report={report} compact className="hidden grid-cols-3 divide-x divide-ob-line border-t border-ob-line md:grid" />
            </Card>

            {errors.length > 0 && (
                <ul role="alert" className="text-sm wrap-anywhere text-ob-late">
                    {Array.from(new Set(errors)).map((error) => <li key={error}>{error}</li>)}
                </ul>
            )}
            {report.flash?.success && !busy && !dirty && (
                <p role="status" className="flex items-center gap-2 text-xs font-medium text-ob-pos">
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />{report.flash.success}
                </p>
            )}

            <div className={cn('grid min-w-0 items-start gap-4', summaryVisible && 'grid-cols-[minmax(0,1fr)_clamp(17rem,20vw,22rem)]')}>
                <Card className="min-w-0 overflow-hidden" aria-busy={busy}>
                    <MiningMatrix
                        report={report}
                        manual={editable ? draft.manual : report.manual}
                        dirty={dirty}
                        activeSheet={activeSheet}
                        onSheetChange={setActiveSheet}
                        editable={editable && !busy}
                        onEdit={(selected, trigger) => {
                            cellTrigger.current = trigger;
                            setCell(selected);
                        }}
                    />
                </Card>
                {summaryVisible && (
                    <Card id="mining-context" className="min-w-0 overflow-hidden">
                        <div className="flex items-center gap-2 border-b border-ob-line px-4 py-3">
                            <ChartNoAxesCombined className="size-4" aria-hidden="true" />
                            <h2 className="text-sm font-semibold">{t('Ringkasan')}</h2>
                        </div>
                        <ReportSummary report={report} activeSheet={activeSheet} className="p-4" />
                    </Card>
                )}
            </div>

            {cell && (
                <CellDialog
                    key={cell.key}
                    cell={cell}
                    report={report}
                    dirty={dirty}
                    manual={draft.manual[cell.key]}
                    onClose={() => setCell(null)}
                    onApply={changeCell}
                    trigger={cellTrigger.current}
                />
            )}
            {panel === 'mapping' && (
                <MappingDialog report={report} mapping={editable ? draft.mapping : report.mapping} editable={editable} onChange={changeMapping} onOpenChange={closePanel} />
            )}
            {panel === 'history' && (
                <HistoryDialog report={report} onOpenChange={closePanel} onSelect={(selected) => navigate({ year, quarter, revision: selected })} />
            )}
            {panel === 'issues' && <IssuesDialog issues={matrix.issues} onOpenChange={closePanel} />}
            {canSendFeedback && (
                <FeedbackDialog
                    open={panel === 'feedback'}
                    onOpenChange={(open) => !open && closePanel()}
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        reportOptionsTrigger.current?.focus();
                    }}
                />
            )}
            {panel === 'suggestions' && showAi && (
                <SuggestionDialog key={report.token} report={report} mapping={draft.mapping} fallbackFocus={dataTrigger}
                    onClose={closePanel} onApply={applySuggestions} />
            )}
            {panel === 'transactions' && showTransactions && (
                <TransactionDialog
                    report={report}
                    token={draft.token}
                    mapping={draft.mapping}
                    mappingDirty={mappingDirty}
                    manual={draft.manual}
                    changes={draft.transactionChanges}
                    showAi={showAi}
                    fallbackFocus={dataTrigger}
                    onClose={closePanel}
                    onChange={changeTransactions}
                    onUndo={undoTransactionChange}
                />
            )}

            {confirmation && (
                <ConfirmDialog
                    open
                    onOpenChange={(open) => !open && setConfirmation(null)}
                    title={confirmAction ? t(confirmAction.title) : t('Lanjutkan tanpa menyimpan?')}
                    description={confirmAction ? t(confirmAction.description) : t('Simpan draf sebelum berpindah agar perubahan masuk ke laporan.')}
                    confirmLabel={confirmAction ? t(confirmAction.label) : t('Lanjutkan')}
                    variant="warning"
                    onConfirm={() => {
                        if ('action' in confirmation) {
                            post(confirmation.action);
                        } else {
                            setConfirmation(null);
                            confirmation.leave();
                        }
                    }}
                />
            )}
        </div>
    );
}

export default function MiningIndex() {
    const report = usePage<ReportProps>().props;

    return <MiningWorkspace key={`${report.company?.slug}:${report.year}:${report.quarter}:${report.revision}`} report={report} />;
}

MiningIndex.layout = (page: ReactNode) => <AppLayout showFloatingFeedbackButton={false} contentClassName="mx-auto max-w-[1920px] px-4 pb-6 sm:px-5 2xl:px-6">{page}</AppLayout>;
