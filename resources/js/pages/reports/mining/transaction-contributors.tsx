import { useEffect, useState, type ReactNode } from 'react';

import { EmptyState } from '@/components/shared/empty-state';
import { Pagination } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { formatTanggal, t } from '@/i18n';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { ReportProps } from './report';

interface Contributor {
    id: number;
    date: string;
    direction: 'credit' | 'debit';
    amount: number;
    method: 'category' | 'transaction';
}

interface ContributorPage {
    data: Contributor[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    revision: number;
    manual_override: boolean;
    automatic_amount: number | null;
}

type State = { status: 'loading' } | { status: 'error' | 'unavailable' | 'stale' } | { status: 'ready'; result: ContributorPage };

interface Props {
    report: Pick<ReportProps, 'year' | 'quarter' | 'revision' | 'token' | 'canViewBank' | 'matrix' | 'transactionCoverage'>;
    cell: string;
    row: string;
    column: string;
    dirty: boolean;
    manualOverride: boolean;
    children?: ReactNode;
}

export function TransactionCoverageNote({ report }: { report: Pick<ReportProps, 'year' | 'transactionCoverage'> }) {
    const from = report.transactionCoverage?.from;
    if (!from || from === `${report.year}-01-01`) return null;

    return (
        <p className="text-xs leading-relaxed text-ob-wait">
            {t('Rincian sumber angka tersedia mulai {{date}}. Angka periode sebelumnya berasal dari laporan lama.', { date: formatTanggal(from) })}
        </p>
    );
}

export function TransactionContributors({ report, cell, row, column, dirty, manualOverride, children }: Props) {
    const [open, setOpen] = useState(false);
    const [page, setPage] = useState(1);
    const [retry, setRetry] = useState(0);
    const [state, setState] = useState<State>({ status: 'loading' });
    const { year, quarter, revision, token } = report;
    const visible = report.canViewBank && Boolean(report.matrix.transactionSources?.[cell]);
    const address = cell.slice(1);

    useEffect(() => {
        if (!open || !visible) return;

        const request = new AbortController();
        const params = new URLSearchParams({ year: String(year), quarter: String(quarter), cell, page: String(page), token });
        if (revision > 0) params.set('revision', String(revision));

        async function load() {
            try {
                const response = await api(`/reports/mining/transaction-contributors?${params}`, { signal: request.signal });
                if (request.signal.aborted) return;
                if (response.status === 404) {
                    setState({ status: 'unavailable' });
                    return;
                }
                if (response.status === 409 || response.status === 422) {
                    setState({ status: 'stale' });
                    return;
                }
                if (!response.ok) throw new Error();
                const result = await response.json() as ContributorPage;
                if (!Array.isArray(result?.data)) throw new Error();
                if (!request.signal.aborted) {
                    setState(result.revision === revision ? { status: 'ready', result } : { status: 'stale' });
                }
            } catch {
                if (!request.signal.aborted) setState({ status: 'error' });
            }
        }

        void load();
        return () => request.abort();
    }, [open, visible, cell, page, retry, year, quarter, revision, token]);

    if (!visible) return null;

    const result = state.status === 'ready' ? state.result : null;
    const showOverride = result && (manualOverride || result.manual_override);

    return (
        <Dialog open={open} onOpenChange={(next) => {
            if (next) {
                setPage(1);
                setState({ status: 'loading' });
            }
            setOpen(next);
        }}>
            <DialogTrigger asChild>
                <Button type="button" variant="link" size="sm" className="h-auto min-h-8 w-fit px-0 text-left"
                    aria-label={t('Lihat transaksi sumber untuk {{row}}, {{column}} · {{address}}', { row, column, address })}>
                    {children ?? t('Lihat transaksi sumber')}
                </Button>
            </DialogTrigger>
            <DialogContent size="lg" className="flex max-h-[90dvh] w-[calc(100%-2rem)] flex-col overflow-hidden">
                <DialogHeader className="shrink-0">
                    <DialogTitle>{t('Transaksi sumber')}</DialogTitle>
                    <DialogDescription className="wrap-anywhere">
                        {row} · {column} ({address}) · {revision > 0 ? t('Revisi {{revision}}', { revision }) : t('Draf awal')}
                    </DialogDescription>
                </DialogHeader>
                <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
                    <div className="grid gap-3">
                        {dirty && (
                            <p role="status" className="text-xs leading-relaxed text-ob-wait">
                                {revision > 0
                                    ? t('Daftar mengikuti revisi tersimpan. Simpan draf untuk menghitung ulang sumber transaksi.')
                                    : t('Daftar mengikuti penghitungan awal. Simpan draf untuk menghitung ulang sumber transaksi.')}
                            </p>
                        )}
                        <TransactionCoverageNote report={report} />
                        {state.status === 'loading' && (
                            <div role="status" className="grid gap-2">
                                <p className="text-sm text-ob-ink-2">{t('Memuat transaksi…')}</p>
                                <Skeleton className="h-12 w-full" aria-hidden="true" />
                            </div>
                        )}
                        {state.status === 'unavailable' && <EmptyState title={t('Rincian transaksi belum tersedia untuk sel ini.')} />}
                        {state.status === 'stale' && (
                            <p role="alert" className="text-sm text-ob-late">{t('Laporan telah berubah. Muat ulang untuk melihat transaksi sumber.')}</p>
                        )}
                        {state.status === 'error' && (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p role="alert" className="text-sm text-ob-late">{t('Transaksi gagal dimuat. Coba lagi.')}</p>
                                <Button type="button" variant="outline" size="sm" onClick={() => {
                                    setState({ status: 'loading' });
                                    setRetry((value) => value + 1);
                                }}>{t('Coba lagi')}</Button>
                            </div>
                        )}
                        {result && (
                            <>
                                {(result.automatic_amount !== null || showOverride) && (
                                    <div className="grid gap-1.5 rounded-2xl border border-ob-line bg-ob-inner p-3">
                                        {result.automatic_amount !== null && (
                                            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                                                <span className="text-sm text-ob-ink-2">{t('Nilai otomatis')}</span>
                                                <strong className="text-sm font-semibold tabular-nums">{formatCurrency(result.automatic_amount)}</strong>
                                            </div>
                                        )}
                                        {showOverride && (
                                            <p className="text-xs leading-relaxed text-ob-wait">
                                                {result.manual_override
                                                    ? t('Pada revisi tersimpan, isian manual menggantikan nilai otomatis ini.')
                                                    : t('Isian manual di draf akan menggantikan nilai otomatis ini setelah disimpan.')}
                                            </p>
                                        )}
                                    </div>
                                )}
                                <p className="text-xs text-ob-ink-2">
                                    {t('{{count}} transaksi', { count: result.total })} · {t('Nominal menunjukkan kontribusi ke sel.')}
                                </p>
                                {result.data.length > 0 ? (
                                    <ul className="divide-y divide-ob-line-soft border-y border-ob-line-soft">
                                        {result.data.map(({ id, date, direction, amount, method }) => (
                                            <li key={id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-2.5">
                                                <div className="grid gap-1">
                                                    <p className="text-sm font-medium">{t('Transaksi #{{id}}', { id })}</p>
                                                    <p className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-ob-ink-2">
                                                        <time dateTime={date}>{formatTanggal(date)}</time>
                                                        <span>{direction === 'credit' ? t('Masuk') : t('Keluar')}</span>
                                                        <span>{method === 'category' ? t('Pemetaan kategori') : t('Pemetaan per transaksi')}</span>
                                                    </p>
                                                </div>
                                                <span className="text-sm font-medium tabular-nums">
                                                    {amount < 0 ? '−' : amount > 0 ? '+' : ''}{formatCurrency(Math.abs(amount))}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                ) : <EmptyState title={t('Tidak ada transaksi sumber di halaman ini.')} />}
                                <Pagination meta={result} onPageChange={(next) => {
                                    if (next === page) return;
                                    setState({ status: 'loading' });
                                    setPage(next);
                                }} />
                            </>
                        )}
                    </div>
                </div>
                <DialogFooter className="shrink-0">
                    <DialogClose asChild><Button type="button" variant="outline">{t('Tutup')}</Button></DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
