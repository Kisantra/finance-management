import type { SharedProps } from '@/types';

interface FinancialOverview {
    total_income: number;
    total_profit: number;
    total_outstanding: number;
    total_hpp: number;
    total_pp: number;
    total_balance: number;
}

interface Stats {
    total_balance: number;
    /** Rincian total_balance: rekening bank + kas tunai. */
    total_bank: number;
    total_cash: number;
    income_this_month: number;
    expenses_this_month: number;
    net_this_month: number;
    pending_invoices_count: number;
    pending_invoices_amount: number;
    overdue_count: number;
}

export type ChartPeriod = 'weekly' | 'monthly' | 'yearly' | 'range';

interface CashFlowChartData {
    period: ChartPeriod;
    granularity: 'daily' | 'weekly' | 'monthly' | 'yearly';
    range: { from: string; to: string };
    account: { id: number; label: string } | null;
    labels: string[];
    income: number[];
    expenses: number[];
}

interface CategoryExpense {
    name: string;
    value: number;
}

export interface BankAccount {
    journal_name: string;
    id: number;
    /** `cash` = kas tunai (bank "Tunai", nomor berupa kode KAS-xxxx). */
    type: 'bank' | 'cash';
    name: string;
    bank: string;
    account_number: string;
    balance: number;
}

export interface PendingInvoice {
    id: number;
    invoice_number: string | null;
    client: string;
    total_amount: number;
    paid: number;
    remaining: number;
    due_date: string | null;
    status: string;
    days_until_due: number | null;
}

export interface RecentTransaction {
    category?: string | null;
    reference: string | null;
    invoice_id?: number;
    date: string;
    description: string;
    type: 'income' | 'expense';
    amount: number;
    account: string;
}

export interface DashboardProps extends SharedProps {
    ownTransactionsOnly: boolean;
    accountSelectionLimited: boolean;
    generatedAt: string;
    period: { from: string; to: string; label: string };
    financialOverview: FinancialOverview | null;
    stats: Stats;
    cashFlowChart: CashFlowChartData;
    accountOptions: { id: number; label: string }[];
    expensesByCategory: CategoryExpense[];
    incomeByCategory: CategoryExpense[];
    bankAccounts: BankAccount[];
    pendingInvoices: PendingInvoice[];
    recentTransactions: RecentTransaction[];
    categoryRows?: Pick<RecentTransaction, 'description' | 'date' | 'amount'>[];
}
