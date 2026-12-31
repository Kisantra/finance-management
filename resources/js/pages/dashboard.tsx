import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronRight, FileText, Plus } from 'lucide-react';
import * as React from 'react';
import { AppLink } from '@/components/app-link';
import { TutorialButton } from '@/components/tutorial/tutorial-button';
import { Button } from '@/components/ui/button';
import { useCan } from '@/hooks/use-can';
import { formatTanggal, t } from '@/i18n';
import { AppLayout } from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import { AccountPreview, CashPanel } from '@/components/dashboard/cash-panel';
import { HomeDialog } from '@/components/dashboard/home-dialog';
import { InvoiceQueue, Performance, RecentActivity } from '@/components/dashboard/overview';
import type { DashboardProps } from '@/components/dashboard/types';
import { TransactionFormDialog } from './bank-accounts/components/transaction-form-dialog';
import { TransferDialog } from './bank-accounts/components/transfer-dialog';
import './dashboard.css';

type Entry = 'menu' | 'credit' | 'debit' | 'transfer';

function Header({ generatedAt, period, bankAccounts, cashFlowChart }: DashboardProps) {
    const { can } = useCan();
    const [entry, setEntry] = React.useState<Entry | null>(null);
    const opener = React.useRef<HTMLButtonElement | null>(null);
    React.useEffect(() => {
        if (!entry && opener.current) {
            opener.current.focus({ preventScroll: true });
            opener.current = null;
        }
    }, [entry]);

    const accounts = bankAccounts.map(a => ({ ...a, account_name: a.name, bank_name: a.bank }));
    const selected = cashFlowChart.account?.id;
    const actions = [
        { type: 'credit', permission: 'create income', label: t('Pemasukan'), hint: t('Catat uang yang masuk.'), icon: ArrowDownLeft, tone: 'bg-ob-pos/10 text-ob-pos' },
        { type: 'debit', permission: 'create expense', label: t('Pengeluaran'), hint: t('Catat pembayaran dari rekening.'), icon: ArrowUpRight, tone: 'bg-ob-neg/10 text-ob-neg' },
        { type: 'transfer', permission: 'create transfer', label: t('Transfer'), hint: t('Pindahkan dana antar-rekening.'), icon: ArrowLeftRight, tone: 'bg-ob-rail text-ob-ink-2' },
    ] as const;
    const choices = actions.filter(a => can(a.permission) && can('view categories') && accounts.length >= (a.type === 'transfer' ? 2 : 1));
    const invoice = can('create invoices');
    const close = () => setEntry(null);

    return (
        <header className="home-header">
            <div className="min-w-0">
                <h1 className="font-bold tracking-tight text-ob-ink">{t('Beranda')}</h1>
                <p className="text-[13px] text-ob-ink-2 home-wide">{t('{{date}} · data per {{time}}', { date: formatTanggal(period.to, 'hari'), time: generatedAt })}</p>
                <p className="text-xs text-ob-ink-2 home-compact">{formatTanggal(period.to)} · {generatedAt}</p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
                <TutorialButton slug="dashboard" className="home-tutorial" />
                {invoice && (
                    <Button asChild variant="outline" className={choices.length ? 'home-wide' : 'home-new-invoice'}>
                        <AppLink href="/invoices/create"><FileText className="size-4" />{t('Buat invoice')}</AppLink>
                    </Button>
                )}
                {choices.length > 0 && (
                    <Button className="home-create" onClick={event => {
                        opener.current = event.currentTarget;
                        setEntry('menu');
                    }}>
                        <Plus className="size-4" />
                        <span className="home-wide">{t('Catat transaksi')}</span>
                        <span className="home-compact">{t('Catat')}</span>
                    </Button>
                )}
            </div>
            {entry === 'menu' && (
                <HomeDialog title={t('Catat transaksi')} description={t('Pilih jenis pencatatan.')} onClose={close}>
                    <div className="divide-y divide-ob-line">
                        {choices.map(({ type, label, hint, icon: Icon, tone }) => (
                            <Button variant="ghost" size={null} className="home-choice" key={type} onClick={() => setEntry(type)}>
                                <span className={cn('home-icon', tone)}><Icon /></span>
                                <span className="flex-1">{label}<span className="home-sub">{hint}</span></span>
                                <ChevronRight className="size-4 text-ob-ink-3" />
                            </Button>
                        ))}
                        {invoice && (
                            <Button asChild variant="ghost" size={null} className="home-choice">
                                <AppLink href="/invoices/create">
                                    <span className="home-icon bg-ob-act/10 text-ob-act"><FileText /></span>
                                    <span className="flex-1">{t('Buat invoice')}<span className="home-sub">{t('Siapkan tagihan untuk klien.')}</span></span>
                                    <ChevronRight className="size-4 text-ob-ink-3" />
                                </AppLink>
                            </Button>
                        )}
                    </div>
                </HomeDialog>
            )}
            {entry === 'transfer' && <TransferDialog open accounts={accounts} fromAccountId={selected} onOpenChange={open => !open && close()} />}
            {(entry === 'debit' || entry === 'credit') && (
                <TransactionFormDialog open accountId={selected ?? accounts[0].id} accounts={accounts} type={entry} onOpenChange={open => !open && close()} />
            )}
        </header>
    );
}

export default function Dashboard(props: DashboardProps) {
    const limited = props.ownTransactionsOnly || props.accountSelectionLimited;
    const empty = !props.bankAccounts.length && !props.stats.pending_invoices_count && !props.financialOverview?.total_income;

    return (
        <div className="home @container/home">
            <Header {...props} />
            <div className={cn('home-grid', limited && 'home-limited')}>
                <div className="home-stream">
                    <CashPanel />
                    {!empty && <RecentActivity compact={!limited} />}
                </div>
                {!limited && (
                    <div className="home-aside">
                        <InvoiceQueue />
                        {!empty && <Performance />}
                        <AccountPreview />
                    </div>
                )}
            </div>
        </div>
    );
}

Dashboard.layout = (page: React.ReactNode) => <AppLayout showFloatingFeedbackButton={false}>{page}</AppLayout>;
