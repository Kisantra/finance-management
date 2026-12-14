import { Head, Link, router, usePage } from '@inertiajs/react';
import { CircleAlert, Download, GitFork, History, Landmark, RefreshCw, Save, Scale, TrendingUp } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';

import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { StatsCard } from '@/components/shared/stats-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { t, tk } from '@/i18n';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import { formatCurrency } from '@/lib/utils';
import { CellDialog, HistoryDialog, IssuesDialog, MappingDialog, RevisionStatus } from './dialogs';
import { MiningMatrix } from './matrix';
import { sameValues, type Action, type CellValue, type CellValues, type EditableCell, type Mapping, type Quarter, type ReportProps } from './report';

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

type Panel = 'history' | 'mapping' | 'issues';
type Period = { year: number; quarter: Quarter; revision?: number };
type Draft = { manual: CellValues; mapping: Mapping; token: string };
type Confirmation = { action: keyof typeof CONFIRM_ACTIONS } | { leave: () => void };

function PeriodSelector({ report, busy, onSelect }: { report: ReportProps; busy: boolean; onSelect: (period: Period) => void }) {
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

        onSelect({ year: numericYear, quarter });
    }

    return (
        <form className="grid min-w-0 grid-cols-[6rem_minmax(0,1fr)] items-end gap-2 sm:flex" onSubmit={submit}>
            <div className="sm:w-27">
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
                className="min-w-0 sm:w-44"
                label={t('Triwulan')}
                clearable={false}
                value={quarter}
                options={QUARTERS.map((value) => ({ value, label: t('Triwulan {{quarter}}', { quarter: value }) }))}
                onChange={(selected) => {
                    if (selected !== null) setQuarter(Number(selected) as Quarter);
                }}
                disabled={busy}
            />
            <Button type="submit" variant="outline" className="col-span-2 justify-self-start sm:mb-px" disabled={busy}>
                {t('Terapkan')}
            </Button>
        </form>
    );
}

function MiningWorkspace({ report }: { report: ReportProps }) {
    const { year, quarter, revision, status, history, matrix } = report;
    const latestRevision = Math.max(revision, ...history.map((entry) => entry.revision));
    const historical = revision < latestRevision;
    const editable = !historical && status === 'draft' && report.canEdit;
    const issues = matrix.issues.length;
    const bank = matrix.values[`a${String.fromCharCode(68 + quarter)}8`];
    const revenue = matrix.values.bJ10;
    const profit = matrix.values.bJ31;
    const money = (value: CellValue | undefined) => value == null ? '—' : formatCurrency(value);

    const [draft, setDraft] = useState<Draft>({ manual: report.manual, mapping: report.mapping, token: report.token });
    const dirty = editable && (!sameValues(draft.manual, report.manual) || !sameValues(draft.mapping, report.mapping));
    const [activeSheet, setActiveSheet] = useState(matrix.sheets[0]?.id ?? '');
    const [panel, setPanel] = useState<Panel | null>(null);
    const [cell, setCell] = useState<EditableCell | null>(null);
    const cellTrigger = useRef<HTMLButtonElement | null>(null);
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
                    setDraft({ manual: saved.manual, mapping: saved.mapping, token: saved.token });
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

    const confirmAction = confirmation && 'action' in confirmation ? CONFIRM_ACTIONS[confirmation.action] : null;
    const closePanel = () => setPanel(null);

    return (
        <div className="flex min-w-0 flex-col gap-5">
            <Head title={t('Laporan Pertambangan')} />
            <PageHeader
                title={t('Laporan Pertambangan')}
                description={t('Laporan produksi, penjualan, biaya, dan kewajiban per triwulan.')}
                action={(
                    <div className="flex flex-wrap items-center gap-2">
                        <Button asChild variant="ghost" size="sm">
                            <Link href="/panduan/mining">{t('Panduan')}</Link>
                        </Button>
                        <Button type="button" variant="outline" size="sm" disabled={pending !== null} onClick={() => setPanel('history')}>
                            <History className="size-4" aria-hidden="true" />
                            {t('Riwayat revisi')}
                        </Button>
                        {revision > 0 && (dirty || pending !== null ? (
                            <Button type="button" variant="outline" size="sm" disabled>
                                <Download className="size-4" aria-hidden="true" />
                                {t('Unduh Excel')}
                            </Button>
                        ) : (
                            <Button asChild variant="outline" size="sm">
                                <a href={companyUrl(`${REPORT_PATH}/export?year=${year}&quarter=${quarter}&revision=${revision}`)} download>
                                    <Download className="size-4" aria-hidden="true" />
                                    {t('Unduh Excel')}
                                </a>
                            </Button>
                        ))}
                    </div>
                )}
            />

            <Card>
                <CardContent className="flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
                    <PeriodSelector key={`${year}:${quarter}:${revision}`} report={report} busy={pending !== null} onSelect={navigate} />
                    <div className="flex flex-wrap items-center gap-2 pb-1 text-sm text-ob-ink-2">
                        <span className="font-semibold tabular-nums text-ob-ink">
                            {t('Triwulan {{quarter}} · {{year}}', { quarter, year })}
                        </span>
                        <RevisionStatus status={status} />
                        {revision > 0 && <span className="tabular-nums">{t('Revisi {{revision}}', { revision })}</span>}
                    </div>
                </CardContent>
                <Separator />
                <CardContent className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="flex flex-wrap items-center gap-2" aria-live="polite">
                        {dirty && <Badge variant="yellow">{t('Perubahan belum disimpan')}</Badge>}
                        {editable && (
                            <span className="text-xs text-ob-ink-2">
                                {t('Simpan draf untuk memperbarui hasil rumus dan validasi.')}
                            </span>
                        )}
                        {historical && <span className="text-sm text-ob-ink-2">{t('Riwayat hanya dapat dibaca.')}</span>}
                        {issues > 0 && (
                            <Button type="button" variant="yellow" size="sm" onClick={() => setPanel('issues')}>
                                <CircleAlert className="size-4" aria-hidden="true" />
                                {t('{{issueCount}} temuan validasi', { issueCount: issues })}
                            </Button>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {historical && (
                            <Button type="button" variant="outline" size="sm" disabled={pending !== null} onClick={() => navigate({ year, quarter })}>
                                {t('Buka revisi terbaru')}
                            </Button>
                        )}
                        {editable && (
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    loading={pending === 'refresh'}
                                    disabled={dirty || pending !== null}
                                    onClick={() => post('refresh')}
                                    icon={<RefreshCw className="size-4" aria-hidden="true" />}
                                >
                                    {t('Sinkronkan data')}
                                </Button>
                                <Button type="button" variant="outline" size="sm" disabled={pending !== null} onClick={() => setConfirmation({ action: 'review' })}>
                                    {t('Ajukan peninjauan')}
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={pending !== null}
                                    loading={pending === 'save'}
                                    onClick={() => post('save')}
                                    icon={<Save className="size-4" aria-hidden="true" />}
                                >
                                    {t('Simpan draf')}
                                </Button>
                            </>
                        )}
                        {!historical && status === 'review' && report.canEdit && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                loading={pending === 'reopen'}
                                disabled={pending !== null}
                                onClick={() => post('reopen')}
                            >
                                {t('Buka kembali draf')}
                            </Button>
                        )}
                        {!historical && status === 'review' && report.canFinalize && (
                            <Button type="button" size="sm" disabled={issues > 0 || pending !== null} onClick={() => setConfirmation({ action: 'finalize' })}>
                                {t('Tetapkan final')}
                            </Button>
                        )}
                        {!historical && status === 'final' && report.canEdit && (
                            <Button type="button" size="sm" disabled={pending !== null} onClick={() => setConfirmation({ action: 'revise' })}>
                                {t('Buat revisi')}
                            </Button>
                        )}
                    </div>
                </CardContent>
            </Card>

            {errors.length > 0 && (
                <Card role="alert">
                    <CardContent className="flex items-start gap-3 p-4 text-sm text-ob-late sm:px-5">
                        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <ul className="flex min-w-0 flex-col gap-1 wrap-break-word">
                            {Array.from(new Set(errors)).map((error) => <li key={error}>{error}</li>)}
                        </ul>
                    </CardContent>
                </Card>
            )}

            <div className="grid min-w-0 gap-3 wrap-anywhere lg:grid-cols-3">
                <StatsCard label={t('Kas akhir triwulan')} value={money(bank)} icon={<Landmark />} />
                <StatsCard label={t('Pendapatan sejak Januari')} value={money(revenue)} icon={<TrendingUp />} />
                <StatsCard label={t('Laba bersih sejak Januari')} value={money(profit)} icon={<Scale />}
                    color={profit == null ? 'blue' : Number(profit) < 0 ? 'orange' : 'green'} />
            </div>

            <Card className="min-w-0 overflow-hidden" aria-busy={pending !== null}>
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-2 sm:px-5">
                    <h2 className="text-base font-semibold">{t('Matriks laporan')}</h2>
                    <Button type="button" variant="outline" size="sm" disabled={pending !== null} onClick={() => setPanel('mapping')}>
                        <GitFork className="size-4" aria-hidden="true" />
                        {t('Pemetaan kategori')}
                    </Button>
                </div>
                <MiningMatrix
                    report={report}
                    manual={editable ? draft.manual : report.manual}
                    activeSheet={activeSheet}
                    onSheetChange={setActiveSheet}
                    editable={editable && pending === null}
                    onEdit={(selected, trigger) => {
                        cellTrigger.current = trigger;
                        setCell(selected);
                    }}
                />
            </Card>

            {cell && (
                <CellDialog
                    key={cell.key}
                    cell={cell}
                    automatic={report.automatic[cell.key]}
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

MiningIndex.layout = (page: ReactNode) => <AppLayout>{page}</AppLayout>;
