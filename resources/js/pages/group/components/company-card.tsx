import { ArrowRight, Check, FileText, Inbox, Lock, ReceiptText, Settings2, Wallet } from 'lucide-react';
import { StatsCard } from '@/components/shared/stats-card';
import * as React from 'react';
import { StatusPill, WidgetError } from '@/components/dashboard/widget';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { t, tk } from '@/i18n';
import { companyUrl } from '@/lib/company';
import { roleLabel } from '@/lib/roles';
import { cn, formatCurrency } from '@/lib/utils';
import type { CompanyFinance, GroupPeriod, Membership, MineSummary, Snapshot } from '../types';

/*
 * Kartu satu perusahaan. Kepala (nama, peran, Buka) dari database pusat dan langsung tampil;
 * isinya dari prop deferred perusahaan itu. Tautan memakai <a href> biasa ke /c/{slug}/…:
 * pindah perusahaan = pindah database, jadi muat ulang penuh (sama dengan pengalih di header).
 */

/** Rupiah tanpa patah baris di antara "Rp" dan angka. */
export const rp = (n: number) => formatCurrency(n).replace(' ', ' ');

/** Kepala kolom tabel data grafik (sr-only). */
const BULAN = tk('Bulan');

function CompanyHead({ m }: { m: Membership }) {
    const href = companyUrl('/dashboard', m.slug);

    return (
        <div className="flex items-center gap-3">
            <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-ob-line bg-ob-inner text-[13px] font-bold tracking-wide text-ob-ink-2"
            >
                {(m.abbreviation || m.name.slice(0, 3)).toUpperCase()}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                {/* Nama ikut menaut ke Ringkasan (pintasan tetikus); urutan Tab cukup lewat tombol Buka. */}
                <h3 className="line-clamp-2 text-base font-semibold leading-snug text-ob-ink">
                    <a href={href} tabIndex={-1} className="transition-colors duration-150 ease-out hover:text-ob-act">
                        {m.name}
                    </a>
                </h3>
                {m.role && (
                    <div className="flex min-w-0 items-center gap-2 text-xs text-ob-ink-3">
                        {/* Di layar sempit tombol Buka memakan tempat: label cukup untuk pembaca layar, badge tidak patah. */}
                        <span className="sr-only sm:not-sr-only">{t('Peran Anda')}</span>
                        <Badge variant="zinc" size="sm" className="truncate whitespace-nowrap">{roleLabel(m.role)}</Badge>
                    </div>
                )}
            </div>
            {/* Aksi utama kartu (halaman ini menggantikan "Pilih Perusahaan"), jadi tombol primer. */}
            <Button asChild variant="primary" size="md" className="group/buka shrink-0 pr-3.5">
                <a href={href} aria-label={t('Buka {{name}}', { name: m.name })}>
                    {t('Buka')}
                    <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform duration-150 ease-out group-hover/buka:translate-x-0.5" />
                </a>
            </Button>
        </div>
    );
}

/** Grafik mini 6 bulan: batang pemasukan (biru, bulan berjalan paling terang) + pengeluaran (arsir). */
function MiniChart({ chart }: { chart: CompanyFinance['chart'] }) {
    const max = Math.max(1, ...chart.income, ...chart.expenses);
    const h = (v: number) => `${Math.max(6, Math.round((Math.max(0, v) / max) * 100))}%`;
    const last = chart.labels.length - 1;

    return (
        <figure className="m-0 flex w-full shrink-0 gap-1.5 sm:w-[186px]">
            {chart.labels.map((label, i) => (
                <div key={label + i} aria-hidden="true" className="flex flex-1 flex-col items-center gap-1.5">
                    <div className="flex h-12 w-full items-end justify-center gap-0.5">
                        <span
                            className="w-[9px] rounded-t-sm rounded-b-none"
                            style={{ height: h(chart.income[i]), background: i === last ? 'var(--ob-bar-now)' : 'var(--ob-bar-past)' }}
                        />
                        <span className="ob-hatch w-[9px] rounded-t-sm rounded-b-none" style={{ height: h(chart.expenses[i]) }} />
                    </div>
                    <span className={cn('text-xs leading-none', i === last ? 'font-semibold text-ob-ink' : 'text-ob-ink-3')}>{label}</span>
                </div>
            ))}
            <div className="sr-only">
                {/* desain-abaikan: tabel ringkas kartu perusahaan dalam kartu agregat; DataTable (pagination/sorting) berlebihan */}
                <table>
                    <caption>{t('Pemasukan dan pengeluaran 6 bulan terakhir')}</caption>
                    <thead>
                        <tr>
                            <th scope="col">{t(BULAN)}</th>
                            <th scope="col">{t('Pemasukan')}</th>
                            <th scope="col">{t('Pengeluaran')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {chart.labels.map((label, i) => (
                            <tr key={label + i}>
                                <th scope="row">{label}</th>
                                <td>{rp(chart.income[i])}</td>
                                <td>{rp(chart.expenses[i])}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </figure>
    );
}

/** Figur arus kas bulan berjalan; label membawa penanda warna yang sama dengan grafik. */
export function FlowFigures({ income, expenses, net, month, className }: { income: number; expenses: number; net: number; month: string; className?: string }) {
    const item = 'flex min-w-0 items-center justify-between gap-1 sm:flex-col sm:items-start sm:justify-start';
    const dt = 'inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-ob-ink-2';
    const dd = 'm-0 whitespace-nowrap text-[15px] font-semibold text-ob-ink';

    return (
        <dl className={cn('m-0 grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-4', className)}>
            <div className={item}>
                <dt className={dt}>
                    <span aria-hidden="true" className="h-2.5 w-3.5 rounded-sm" style={{ background: 'var(--ob-bar-now)' }} />
                    {t('Pemasukan {{period}}', { period: month })}
                </dt>
                <dd className={dd}>{rp(income)}</dd>
            </div>
            <div className={item}>
                <dt className={dt}>
                    <span aria-hidden="true" className="ob-hatch h-2.5 w-3.5 rounded-sm" />
                    {t('Pengeluaran {{period}}', { period: month })}
                </dt>
                <dd className={dd}>{rp(expenses)}</dd>
            </div>
            <div className={item}>
                <dt className={dt}>{t('Arus bersih')}</dt>
                <dd className={cn(dd, net >= 0 ? 'text-ob-pos' : 'text-ob-neg')}>
                    <span className="sr-only">{net >= 0 ? t('naik') : t('turun')} </span>
                    {net >= 0 ? '+' : '−'}
                    {rp(Math.abs(net))}
                </dd>
            </div>
        </dl>
    );
}

const AllClear = ({ children }: { children: React.ReactNode }) => (
    <span className="inline-flex items-center gap-1.5">
        <Check aria-hidden="true" className="h-3.5 w-3.5 text-ob-pos" />
        {children}
    </span>
);

function Tiles({ children }: { children: React.ReactNode[] }) {
    const tiles = children.filter(Boolean);
    if (tiles.length === 0) return null;

    return <div className={cn('mt-auto grid gap-2.5', tiles.length > 1 && '@md:grid-cols-2')}>{tiles}</div>;
}

function MineTile({ kind, summary, slug }: { kind: 'reimbursements' | 'fund_requests'; summary: MineSummary; slug: string }) {
    const reimb = kind === 'reimbursements';

    return (
        <StatsCard
            inModal
            icon={reimb ? <ReceiptText aria-hidden="true" className="h-3.5 w-3.5" /> : <Wallet aria-hidden="true" className="h-3.5 w-3.5" />}
            label={reimb ? t('Reimbursement saya') : t('Pengajuan dana saya')}
            href={companyUrl(reimb ? '/reimbursements?tab=my' : '/fund-requests?tab=my', slug)}
            color={reimb ? 'blue' : 'indigo'}
            value={rp(summary.amount)}
            hint={
                <span className="flex flex-wrap items-center gap-1.5 @[16rem]/stat:justify-end">
                    {summary.pending > 0 && <StatusPill tone="wait">{t('{{count}} menunggu persetujuan', { count: summary.pending })}</StatusPill>}
                    {summary.approved > 0 && (
                        <StatusPill tone="act">
                            {reimb
                                ? t('{{count}} menunggu pembayaran', { count: summary.approved })
                                : t('{{count}} menunggu pencairan', { count: summary.approved })}
                        </StatusPill>
                    )}
                    {summary.pending + summary.approved === 0 && <AllClear>{t('Tidak ada yang sedang berjalan')}</AllClear>}
                </span>
            }
        />
    );
}

function FinanceBody({ m, snap, period }: { m: Membership; snap: Extract<Snapshot, { status: 'ok' }>; period: GroupPeriod }) {
    const f = snap.finance as CompanyFinance;
    const inv = snap.invoices;
    const actions = snap.actions;
    const pending = actions ? actions.reimbursements + actions.fund_requests : 0;

    return (
        <>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-5">
                <div className="flex min-w-0 flex-col gap-1">
                    <span className="whitespace-nowrap text-2xl font-semibold leading-tight tracking-[-0.01em] text-ob-ink">{rp(f.total_balance)}</span>
                    <span className="text-[13px] text-ob-ink-2">
                        {t('Total saldo · Bank {{bank}} · Kas {{cash}}', { bank: rp(f.total_bank), cash: rp(f.total_cash) })}
                    </span>
                </div>
                <MiniChart chart={f.chart} />
            </div>

            <FlowFigures income={f.income} expenses={f.expenses} net={f.net} month={period.month} className="border-t border-ob-line-soft pt-4" />

            <Tiles>
                {[
                    inv && (
                        <StatsCard
                            inModal
                            key="inv"
                            icon={<FileText aria-hidden="true" className="h-3.5 w-3.5" />}
                            label={t('Invoice belum dibayar')}
                            href={m.can.invoices ? companyUrl(inv.overdue > 0 ? '/invoices?status=overdue' : '/invoices', m.slug) : undefined}
                            color={inv.overdue > 0 ? 'red' : 'blue'}
                            value={rp(inv.amount)}
                            hint={
                                <span className="flex flex-wrap items-center gap-1.5 @[16rem]/stat:justify-end">
                                    {t('{{count}} invoice', { count: inv.count })}
                                    {inv.overdue > 0 ? (
                                        <StatusPill tone="late">{t('{{count}} lewat tempo', { count: inv.overdue })}</StatusPill>
                                    ) : (
                                        <AllClear>{t('tidak ada yang lewat tempo')}</AllClear>
                                    )}
                                </span>
                            }
                        />
                    ),
                    actions && (
                        <StatsCard
                            inModal
                            key="act"
                            icon={<Inbox aria-hidden="true" className="h-3.5 w-3.5" />}
                            label={t('Perlu tindakan Anda')}
                            href={
                                actions.reimbursements === 0 && actions.fund_requests > 0
                                    ? companyUrl('/fund-requests', m.slug)
                                    : m.can.reimbursements
                                      ? companyUrl('/reimbursements', m.slug)
                                      : undefined
                            }
                            color={pending > 0 ? 'yellow' : 'green'}
                            value={pending}
                            hint={
                                <span className="flex flex-wrap items-center gap-1.5 @[16rem]/stat:justify-end">
                                    {actions.reimbursements > 0 && (
                                        <StatusPill tone="wait">{t('{{count}} reimbursement', { count: actions.reimbursements })}</StatusPill>
                                    )}
                                    {actions.fund_requests > 0 && (
                                        <StatusPill tone="wait">{t('{{count}} pengajuan dana', { count: actions.fund_requests })}</StatusPill>
                                    )}
                                    {pending === 0 && <AllClear>{t('Semua sudah ditangani')}</AllClear>}
                                </span>
                            }
                        />
                    ),
                ]}
            </Tiles>
        </>
    );
}

/** Kotak putus-putus pengganti isi kartu (tanpa akses / belum siap). */
function Notice({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
    return (
        <div className="flex flex-1 items-center gap-3.5 rounded-2xl border border-dashed border-ob-line-strong p-4">
            <span aria-hidden="true" className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg bg-ob-chip text-ob-ink-2">
                {icon}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[13px] font-semibold text-ob-ink">{title}</span>
                <span className="text-xs leading-relaxed text-ob-ink-2">{description}</span>
            </span>
        </div>
    );
}

function NoFinanceBody({ m, snap }: { m: Membership; snap: Extract<Snapshot, { status: 'ok' }> }) {
    const mine = snap.mine;
    const hasMine = !!(mine?.reimbursements || mine?.fund_requests);

    return (
        <>
            <Notice
                icon={<Lock className="h-4 w-4" />}
                title={t('Ringkasan keuangan tidak ditampilkan')}
                description={
                    hasMine
                        ? t('Peran Anda di perusahaan ini tidak punya akses Ringkasan. Pengajuan milik Anda tetap terlihat di bawah.')
                        : t('Peran Anda di perusahaan ini tidak punya akses Ringkasan.')
                }
            />
            <Tiles>
                {[
                    mine?.reimbursements && <MineTile key="r" kind="reimbursements" summary={mine.reimbursements} slug={m.slug} />,
                    mine?.fund_requests && <MineTile key="f" kind="fund_requests" summary={mine.fund_requests} slug={m.slug} />,
                ]}
            </Tiles>
        </>
    );
}

function LoadingBody({ m }: { m: Membership }) {
    if (!m.can.dashboard) {
        return (
            <>
                <Skeleton className="h-[86px] flex-1 rounded-2xl" />
                <div className="mt-auto grid gap-2.5 sm:grid-cols-2">
                    <Skeleton className="h-[92px] rounded-2xl" />
                    <Skeleton className="h-[92px] rounded-2xl" />
                </div>
            </>
        );
    }

    return (
        <>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex flex-col gap-2">
                    <Skeleton className="h-7 w-52" />
                    <Skeleton className="h-3.5 w-64 max-w-full" />
                </div>
                <Skeleton className="h-[66px] w-full sm:w-[186px]" />
            </div>
            <div className="grid grid-cols-1 gap-2.5 border-t border-ob-line-soft pt-4 sm:grid-cols-3 sm:gap-4">
                {[0, 1, 2].map((i) => (
                    <div key={i} className="flex flex-col gap-1.5">
                        <Skeleton className="h-3 w-24" />
                        <Skeleton className="h-4 w-32" />
                    </div>
                ))}
            </div>
            <div className="mt-auto grid gap-2.5 sm:grid-cols-2">
                <Skeleton className="h-[92px] rounded-2xl" />
                <Skeleton className="h-[92px] rounded-2xl" />
            </div>
        </>
    );
}

export function CompanyCard({
    membership: m,
    snapshot,
    loading,
    period,
    onRetry,
}: {
    membership: Membership;
    snapshot: Snapshot | undefined;
    loading: boolean;
    period: GroupPeriod;
    onRetry: () => void;
}) {
    let body: React.ReactNode;

    if (loading || !snapshot) {
        body = <LoadingBody m={m} />;
    } else if (snapshot.status === 'error') {
        body = (
            <WidgetError
                title={t('Data perusahaan ini tidak dapat dimuat')}
                description={t('Kartu perusahaan lain tetap benar dan tidak terpengaruh.')}
                onRetry={onRetry}
            />
        );
    } else if (snapshot.status === 'not_ready') {
        body = (
            <Notice
                icon={<Settings2 className="h-4 w-4" />}
                title={t('Perusahaan ini belum siap dipakai')}
                description={t('Profil perusahaan atau peninjauan nomor invoice lama belum selesai. Buka perusahaan untuk melanjutkan penyiapan.')}
            />
        );
    } else if (snapshot.finance) {
        body = <FinanceBody m={m} snap={snapshot} period={period} />;
    } else {
        body = <NoFinanceBody m={m} snap={snapshot} />;
    }

    return (
        <article
            aria-busy={loading || !snapshot}
            className="@container flex min-w-0 flex-col gap-[18px] rounded-3xl border border-ob-line bg-ob-card p-[18px] sm:p-[22px]"
        >
            <CompanyHead m={m} />
            {body}
        </article>
    );
}
