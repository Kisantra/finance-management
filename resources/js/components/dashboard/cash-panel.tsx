import { router, usePage } from '@inertiajs/react';
import { endOfMonth, startOfMonth, subMonths } from 'date-fns';
import { ArrowRight, CalendarDays, Check, ChevronDown, ChevronRight, Info, Landmark, Plus, Wallet } from 'lucide-react';
import * as React from 'react';
import { AppLink } from '@/components/app-link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { useCan } from '@/hooks/use-can';
import { formatTanggal, t } from '@/i18n';
import { companyUrl } from '@/lib/company';
import { cn, formatCurrency, toLocalIso } from '@/lib/utils';
import { CashFlowChart } from './cash-flow-chart';
import { FlowRibbon, signedAmount, type FlowPart } from './flow-ribbon';
import { HomeDialog } from './home-dialog';
import { RangeCalendar, rangeLabel } from './range-calendar';
import type { BankAccount, ChartPeriod, DashboardProps } from './types';
import { WidgetError } from './widget';

type View = 'flow' | 'trend' | 'categories';
type Direction = Exclude<FlowPart, 'net'>;
type Panel = 'accounts' | 'range' | 'net' | number;
interface Filters {
    period: ChartPeriod;
    from?: string | null;
    to?: string | null;
    account: number | null;
}

const date = (value: string) => new Date(value + 'T00:00:00');

function useChart() {
    const { cashFlowChart: chart, company, auth } = usePage<DashboardProps>().props;
    const filters: Filters = {
        period: chart.period,
        account: chart.account?.id ?? null,
        ...(chart.period === 'range' && chart.range),
    };
    const [view, setView] = React.useState<View>(() => ['weekly', 'yearly'].includes(chart.period) ? 'trend' : 'flow');
    const [loading, setLoading] = React.useState(false);
    const [failed, setFailed] = React.useState<Filters | null>(null);
    const storageKey = `dashboard.chart.${company?.slug}.${auth.user?.id}`;

    const load = (next: Filters) => {
        const fail = () => {
            setFailed(next);
            return false;
        };
        setFailed(null);
        router.get(companyUrl('/dashboard'), {
            chart_period: next.period, chart_account: next.account ?? '',
            chart_from: next.from ?? '', chart_to: next.to ?? '',
        }, {
            only: ['cashFlowChart', 'incomeByCategory', 'expensesByCategory', 'recentTransactions'],
            replace: true, preserveState: true, preserveScroll: true,
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
            onError: fail, onHttpException: fail, onNetworkError: fail,
            onSuccess: () => {
                try {
                    localStorage.setItem(storageKey, JSON.stringify(next));
                } catch { /* Penyimpanan lokal opsional. */ }
            },
        });
    };

    React.useEffect(() => {
        if (window.location.search.includes('chart_')) return;
        try {
            const saved = JSON.parse(localStorage.getItem(storageKey) || 'null') as Filters | null;
            if (!saved || !['weekly', 'monthly', 'yearly', 'range'].includes(saved.period)) return;
            if (saved.period === 'weekly' || saved.period === 'yearly') setView('trend');
            if (saved.period !== 'monthly' || saved.account) load(saved);
        } catch { /* Abaikan preferensi yang rusak. */ }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const changeView = (next: View) => {
        setView(next);
        if (next !== 'trend' && ['weekly', 'yearly'].includes(filters.period)) load({ account: filters.account, period: 'monthly' });
    };

    return { view, changeView, filters, load, failed, loading };
}

function AccountSummary({ account, showNumber }: { account: BankAccount; showNumber?: boolean }) {
    const cash = account.type === 'cash';
    const bank = (account.bank ?? '').trim();
    const initials = bank.includes(' ') ? bank.split(/\s+/).map(w => w[0]).join('') : bank;
    return (
        <>
            <span className="home-icon bg-ob-inner text-xs text-ob-ink-2" aria-hidden="true">
                {cash ? <Wallet /> : initials.slice(0, 3).toUpperCase() || <Landmark />}
            </span>
            <span className="min-w-0 flex-1">{account.name}
                <span className="home-sub">{cash ? t('Kas tunai') : showNumber ? bank : t('Bank')}{showNumber && account.account_number && ' · ' + account.account_number}</span>
            </span>
            <span className="text-right tabular-nums" data-long-amount={Math.abs(account.balance) >= 1e10 || undefined}>{formatCurrency(account.balance)}</span>
        </>
    );
}

export function AccountPreview() {
    const { can } = useCan();
    const { bankAccounts, stats } = usePage<DashboardProps>().props;
    if (!can('view bank-accounts') || !bankAccounts.length || stats.pending_invoices_count > 1) return null;

    return (
        <Card className="home-card home-preview">
            <div className="mb-1 flex items-center justify-between gap-2">
                <h2 className="home-heading">{t('Rekening')}</h2>
                <Button asChild variant="link" size={null} className="py-1 text-[13px]">
                    <AppLink href="/bank-accounts">{t('Semua')}<ArrowRight className="size-4" /></AppLink>
                </Button>
            </div>
            <div className="divide-y divide-ob-line">
                {bankAccounts.slice(0, 2).map(account => (
                    <Button key={account.id} variant="ghost" asChild size={null} className="home-choice home-account-row">
                        <AppLink href={`/bank-accounts?account=${account.id}`}>
                            <AccountSummary account={account} />
                            <ChevronRight className="size-4 text-ob-ink-2" />
                        </AppLink>
                    </Button>
                ))}
            </div>
        </Card>
    );
}

export function CashPanel() {
    const { can } = useCan();
    const {
        stats, period, bankAccounts, cashFlowChart: chart, expensesByCategory, incomeByCategory,
        accountSelectionLimited, ownTransactionsOnly, categoryRows,
    } = usePage<DashboardProps>().props;
    const { view, changeView, filters, load, failed, loading } = useChart();
    const [direction, setDirection] = React.useState<Direction>('expense');
    const [panel, setPanel] = React.useState<Panel | null>(null);
    const [details, setDetails] = React.useState<'loading' | 'error' | 'ready'>('loading');

    const selected = bankAccounts.find(a => a.id === filters.account);
    const accountName = selected?.name ?? t('Semua rekening');
    const balance = selected?.balance ?? stats.total_balance;
    const today = date(period.to);
    const currentMonth = view !== 'trend' && filters.period !== 'range';
    const from = currentMonth ? date(period.from) : date(chart.range.from);
    const to = currentMonth ? endOfMonth(today) : date(chart.range.to);
    const fullMonth = from.getDate() === 1 && toLocalIso(to) === toLocalIso(endOfMonth(from));
    const range = fullMonth ? formatTanggal(from, 'bulanPendek') : rangeLabel(from, to);
    const rangeButton = view !== 'trend' || filters.period === 'range' || filters.period === 'weekly'
        ? range
        : filters.period === 'yearly' ? from.getFullYear() + '–' + to.getFullYear()
            : formatTanggal(from, { month: 'short' }) + '–' + formatTanggal(to, { month: 'short', year: '2-digit' });
    const sum = (values: number[]) => currentMonth ? (values[values.length - 1] ?? 0) : values.reduce((a, b) => a + b, 0);
    const income = sum(chart.income);
    const expenses = sum(chart.expenses);
    const net = income - expenses;
    const categories = direction === 'income' ? incomeByCategory : expensesByCategory;
    const categoryTotal = direction === 'income' ? income : expenses;
    const picked = typeof panel === 'number' ? categories[panel] : null;
    const canSeeAll = can('view income') && can('view expense');
    const query = new URLSearchParams({ date_from: toLocalIso(from), date_to: toLocalIso(to) });
    if (selected) query.set('bank_accounts', String(selected.id));
    const close = () => setPanel(null);
    const applyRange = (start: string, end: string) => {
        close();
        load({ period: 'range', from: start, to: end, account: filters.account });
    };
    const selectAccount = (account: number | null) => {
        close();
        if (account !== filters.account) load({ ...filters, account });
    };
    const openPart = (part: FlowPart) => {
        if (part === 'net') return setPanel('net');
        setDirection(part);
        changeView('categories');
    };
    const openCategory = (index: number) => {
        setPanel(index);
        setDetails('loading');
        const fail = () => {
            setDetails('error');
            return false;
        };
        router.reload({
            only: ['categoryRows'], preserveUrl: true, data: { direction, category_index: index },
            onSuccess: () => setDetails('ready'), onError: fail, onHttpException: fail, onNetworkError: fail,
        });
    };

    if (bankAccounts.length === 0) {
        const allowed = can('view bank-accounts') && can('create bank-accounts') && !accountSelectionLimited;
        return (
            <Card className="home-card home-cash">
                <span className="home-icon mb-4 bg-ob-act/10 text-ob-act"><Landmark /></span>
                <h2 className="home-heading">{allowed ? t('Tambahkan rekening pertama') : t('Belum ada rekening yang tersedia')}</h2>
                <p className="mt-1 text-sm text-ob-ink-2">
                    {allowed ? t('Mulai dengan saldo awal untuk melihat uang masuk dan keluar di Beranda.') : t('Hubungi administrator untuk memeriksa akses rekening Anda.')}
                </p>
                {allowed && (
                    <Button asChild className="mt-5"><AppLink href="/bank-accounts?create=1"><Plus className="size-4" />{t('Tambah rekening')}</AppLink></Button>
                )}
            </Card>
        );
    }

    const insight = net < 0
        ? t('Pengeluaran melebihi pemasukan sebesar {{amount}}.', { amount: formatCurrency(-net) })
        : income === 0 ? t('Belum ada arus kas pada periode ini.')
            : t('{{percent}}% pemasukan digunakan untuk pengeluaran.', { percent: Math.round(expenses / income * 100) });
    const accountList = (
        <div className="divide-y divide-ob-line">
            {bankAccounts.map(a => (
                <Button key={a.id} variant="ghost" size={null} className="home-choice home-account-row" onClick={() => selectAccount(a.id)}>
                    <AccountSummary account={a} showNumber />
                    {a.id === selected?.id ? <Check className="size-4 text-ob-act" /> : <ChevronRight className="size-4 text-ob-ink-2" />}
                </Button>
            ))}
        </div>
    );

    return (
        <>
            <Card className="home-card home-cash" aria-busy={loading}>
                <div className="home-balance-head">
                    <h2 className="home-caption"><Wallet />{t('Saldo saat ini')}</h2>
                    <Button variant="outline" size="sm" className="home-filter" onClick={() => setPanel('accounts')} aria-label={t('Pilih rekening, {{account}}', { account: accountName })}>
                        <Landmark className="size-4 text-ob-ink-2" />
                        <span className="truncate">{selected ? selected.name : <><span className="home-wide">{accountName}</span><span className="home-compact">{t('Semua')}</span></>}</span>
                        <ChevronDown className="size-3.5 shrink-0 text-ob-ink-2" />
                    </Button>
                </div>
                <p className={cn('home-balance', Math.abs(balance) >= 1e10 && 'home-large')}>{formatCurrency(balance)}</p>
                <div className="home-deposits">
                    {selected ? (
                        <span className="min-w-0 wrap-anywhere">{selected.name} · {selected.type === 'cash' ? t('Kas tunai') : selected.bank}</span>
                    ) : (
                        <>
                            <span><i className="bg-ob-act" />{t('Bank {{amount}}', { amount: formatCurrency(stats.total_bank) })}</span>
                            <span><i className="bg-ob-ink-2" />{t('Kas {{amount}}', { amount: formatCurrency(stats.total_cash) })}</span>
                        </>
                    )}
                    <Button variant="link" size={null} className="home-accounts-link ml-auto text-[13px]" onClick={() => setPanel('accounts')}>
                        {t('{{count}} rekening', { count: bankAccounts.length })} <ArrowRight className="size-4" />
                    </Button>
                </div>
                {(accountSelectionLimited || ownTransactionsOnly) && (
                    <p className="mt-2 text-xs font-medium text-ob-ink-2">
                        {ownTransactionsOnly ? t('Saldo asli rekening · Hanya transaksi Anda') : t('Hanya rekening yang diizinkan')}
                    </p>
                )}

                <div className="home-flow-top">
                    <h2 className="home-heading">{t('Arus kas')}</h2>
                    <SegmentedControl<View>
                        variant="pill" layout="inline" label={t('Tampilan arus kas')}
                        className={cn('home-toggle home-view', view === 'categories' && 'home-category-active')}
                        value={view} onChange={changeView}
                        options={[{ value: 'flow', label: t('Aliran') }, { value: 'trend', label: t('Tren') }, { value: 'categories', label: t('Kategori') }]}
                    />
                    <Button variant="outline" size="sm" className="home-filter home-date" onClick={() => setPanel('range')} aria-label={t('Periode arus kas, {{period}}', { period: range })}>
                        <CalendarDays className="size-4 text-ob-ink-2" /><span>{rangeButton}</span><ChevronDown className="size-3.5 shrink-0 text-ob-ink-2" />
                    </Button>
                </div>

                {failed ? (
                    <WidgetError title={t('Grafik tidak dapat dimuat')} description={t('Filter belum diterapkan. Periksa koneksi lalu coba lagi.')} onRetry={() => load(failed)} />
                ) : loading ? (
                    <div role="status"><span className="sr-only">{t('Memuat grafik')}</span><Skeleton className="h-36 w-full rounded-2xl" /></div>
                ) : view === 'trend' ? (
                    <div className="home-trend">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                            <SegmentedControl<ChartPeriod>
                                label={t('Periode grafik')} variant="pill" layout="inline" className="home-toggle"
                                value={filters.period} onChange={period => load({ period, account: filters.account })}
                                options={[{ value: 'weekly', label: t('Mingguan') }, { value: 'monthly', label: t('Bulanan') }, { value: 'yearly', label: t('Tahunan') }]}
                            />
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ob-ink-2">
                                <span><i className="bg-ob-act" />{t('Masuk')}</span><span><i className="bg-ob-neg" />{t('Keluar')}</span>
                            </div>
                        </div>
                        <CashFlowChart {...chart} height={100} />
                    </div>
                ) : view === 'categories' ? (
                    <div>
                        <SegmentedControl<Direction>
                            label={t('Rincian per kategori')} variant="pill" layout="inline" className="home-toggle mb-2"
                            value={direction} onChange={setDirection}
                            options={[{ value: 'expense', label: t('Pengeluaran') }, { value: 'income', label: t('Pemasukan') }]}
                        />
                        {categories.map((category, index) => (
                            <Button key={index} variant="ghost" size={null} className="home-category" data-long-amount={category.value >= 1e10 || undefined} onClick={() => openCategory(index)}>
                                <span>{category.name}</span>
                                <span className="text-xs font-medium tabular-nums text-ob-ink-2">{Math.round(category.value / Math.max(1, categoryTotal) * 100)}%</span>
                                <span className="text-right tabular-nums">{formatCurrency(category.value)}</span>
                                <ChevronRight className="size-3.5 text-ob-ink-3" />
                            </Button>
                        ))}
                        {!categories.length && <p className="py-4 text-sm text-ob-ink-2">{direction === 'expense' ? t('Belum ada pengeluaran') : t('Belum ada pemasukan')}</p>}
                    </div>
                ) : income || expenses ? (
                    <FlowRibbon income={income} expenses={expenses} onOpen={openPart} />
                ) : (
                    <p className="py-4 text-sm text-ob-ink-2">{t('Tidak ada uang masuk atau keluar. Coba pilih periode lain.')}</p>
                )}

                {!loading && !failed && (
                    <div className="home-flow-footer">
                        {view === 'trend' ? (
                            <>
                                <Button variant="ghost" size={null} className="text-[13px]" onClick={() => setPanel('net')}>
                                    <Info className="size-4" />{t('Arus bersih')}
                                </Button>
                                <strong className={cn('text-sm font-semibold tabular-nums', net < 0 ? 'text-ob-neg' : 'text-ob-act')}>{signedAmount(net)}</strong>
                            </>
                        ) : (
                            <>
                                <span className="home-insight"><Info className="size-4 shrink-0" />{insight}</span>
                                <Button variant="link" size={null} className="home-calc" onClick={() => setPanel('net')}>
                                    <Info className="size-4" />{t('Cara hitung')}<ArrowRight className="size-4" />
                                </Button>
                                <Button variant="link" size={null} className="home-mobile-category" onClick={() => changeView(view === 'categories' ? 'flow' : 'categories')}>
                                    {view === 'categories' ? t('Aliran') : t('Kategori')}<ArrowRight className="size-4" />
                                </Button>
                            </>
                        )}
                    </div>
                )}
            </Card>

            {panel === 'accounts' && (
                <HomeDialog title={t('Rekening dan kas')} description={t('Saldo saat ini · {{amount}}', { amount: formatCurrency(stats.total_balance) })} onClose={close}>
                    <Button onClick={() => selectAccount(null)} className="mb-2 w-full" variant={selected ? 'outline' : 'primary'}>
                        <Landmark className="size-4" />{t('Semua rekening')}
                    </Button>
                    {accountList}
                    {can('view bank-accounts') && (
                        <Button asChild variant="outline" className="mt-3 w-full">
                            <AppLink href={selected ? `/bank-accounts?account=${selected.id}` : '/bank-accounts'}>{t('Buka Kas & Bank')}<ArrowRight className="size-4" /></AppLink>
                        </Button>
                    )}
                </HomeDialog>
            )}
            {panel === 'range' && (
                <HomeDialog title={t('Rentang tanggal')} description={range} onClose={close}>
                    <div className="mb-4 flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={() => {
                            close();
                            if (view === 'trend') applyRange(period.from, toLocalIso(endOfMonth(today)));
                            else load({ period: 'monthly', account: filters.account });
                        }}>
                            {t('Bulan ini')}
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => {
                            const prev = subMonths(today, 1);
                            applyRange(toLocalIso(startOfMonth(prev)), toLocalIso(endOfMonth(prev)));
                        }}>
                            {t('Bulan lalu')}
                        </Button>
                    </div>
                    <RangeCalendar from={toLocalIso(from)} to={toLocalIso(to)} onApply={applyRange} />
                </HomeDialog>
            )}
            {panel === 'net' && (
                <HomeDialog title={t('Cara menghitung')} description={accountName + ' · ' + range} onClose={close}>
                    <div className="grid gap-4 text-sm">
                        <div className="home-pair"><span>{t('Pemasukan')}</span><strong className="text-ob-pos">{formatCurrency(income)}</strong></div>
                        <div className="home-pair"><span>{t('Pengeluaran')}</span><strong className="text-ob-neg">− {formatCurrency(expenses)}</strong></div>
                        <div className="home-pair border-t border-ob-line pt-4"><strong>{t('Arus bersih')}</strong><strong className={net < 0 ? 'text-ob-neg' : 'text-ob-act'}>{signedAmount(net)}</strong></div>
                        <div className="mt-2">
                            <p className="font-semibold">{t('Yang dihitung')}</p>
                            <p className="mt-1 text-[13px] leading-relaxed text-ob-ink-2">
                                {t('Pemasukan mencakup pembayaran invoice dan uang masuk lainnya.')}
                                {' '}{selected
                                    ? t('Transfer ke atau dari rekening ini ikut dihitung.')
                                    : t('Transfer antar-rekening sendiri dikecualikan. Biaya admin tetap masuk pengeluaran.')}
                                {ownTransactionsOnly && ' ' + t('Hanya transaksi Anda yang dihitung. Saldo rekening tetap saldo asli.')}
                            </p>
                        </div>
                        {canSeeAll && <Button asChild><AppLink href={`/cash-flow/all?${query}`}>{t('Lihat transaksi')}<ArrowRight className="size-4" /></AppLink></Button>}
                    </div>
                </HomeDialog>
            )}
            {typeof panel === 'number' && picked && (
                <HomeDialog title={picked.name} description={range + ' · ' + formatCurrency(picked.value)} onClose={close}>
                    {details === 'loading' ? <Skeleton className="h-24 rounded-xl" /> : details === 'error' ? (
                        <WidgetError title={t('Rincian tidak dapat dimuat')} onRetry={() => openCategory(panel)} />
                    ) : (
                        <div className="divide-y divide-ob-line">
                            {categoryRows?.map((row, index) => (
                                <div key={index} className="home-pair py-3 text-[13px]">
                                    <span className="font-semibold text-ob-ink">{row.description}<span className="home-sub">{formatTanggal(row.date)}</span></span>
                                    <strong className={direction === 'income' ? 'text-ob-pos' : 'text-ob-neg'}>{formatCurrency(row.amount)}</strong>
                                </div>
                            ))}
                            {categoryRows?.length === 8 && <p className="pt-3 text-xs text-ob-ink-2">{t('Menampilkan hingga 8 rincian terbaru.')}</p>}
                            {!categoryRows?.length && <p className="py-3 text-sm text-ob-ink-2">{t('Tidak ada rincian untuk ditampilkan.')}</p>}
                        </div>
                    )}
                    <Button variant="outline" onClick={close} className="mt-3 w-full">{t('Kembali ke kategori')}</Button>
                </HomeDialog>
            )}
        </>
    );
}
