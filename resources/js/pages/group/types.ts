/** Prop halaman Semua perusahaan (GroupOverviewController / GroupOverviewService). */

export interface Membership {
    slug: string;
    name: string;
    abbreviation: string | null;
    /** Nama peran di perusahaan itu (peran bisa berbeda per perusahaan). */
    role: string | null;
    can: {
        dashboard: boolean;
        invoices: boolean;
        reimbursements: boolean;
        fund_requests: boolean;
        /** Punya antrean tinjau/bayar/cairkan reimbursement atau pengajuan dana. */
        act: boolean;
    };
}

export interface CompanyFinance {
    total_balance: number;
    total_bank: number;
    total_cash: number;
    income: number;
    expenses: number;
    net: number;
    /** 6 bulan terakhir, semua rekening (label dari server). */
    chart: { labels: string[]; income: number[]; expenses: number[] };
}

export interface InvoiceSummary {
    count: number;
    amount: number;
    overdue: number;
}

export interface MineSummary {
    pending: number;
    approved: number;
    amount: number;
}

export type Snapshot =
    | {
          status: 'ok';
          finance: CompanyFinance | null;
          invoices: InvoiceSummary | null;
          actions: { reimbursements: number; fund_requests: number } | null;
          mine: { reimbursements: MineSummary | null; fund_requests: MineSummary | null } | null;
      }
    | { status: 'not_ready' }
    | { status: 'error' };

export interface GroupPeriod {
    /** "November 2026" */
    label: string;
    /** "Nov" */
    month: string;
}
