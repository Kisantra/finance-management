import { tk } from '@/i18n';
import type { SharedProps } from '@/types';

export type Quarter = 1 | 2 | 3 | 4;
export type Status = 'draft' | 'review' | 'final';
export type Action = 'save' | 'review' | 'reopen' | 'finalize' | 'revise' | 'refresh';
export type CellValue = string | number;
export type InputKind = 'money' | 'volume' | 'text';
export type InputSource = 'finance' | 'unmapped' | 'unavailable' | 'manual' | 'override' | 'review';
export type Source = InputSource | 'formula';
export type CellValues = Record<string, CellValue>;
export type Mapping = Record<string, string>;
export type TransactionChanges = Record<string, { target: string | null; fingerprint: string; label?: string }>;

export interface ReportColumn {
    id: string;
    label: string;
    period: number;
    unit?: string;
}

export interface ReportRow {
    id: number;
    label: string;
    kind: 'item' | 'section' | 'total';
    unit: string;
}

export interface ReportSheet {
    id: string;
    title: string;
    columns: ReportColumn[];
    rows: ReportRow[];
}

export interface ReportMatrix {
    sheets: ReportSheet[];
    values: CellValues;
    inputs: Record<string, InputKind>;
    sources: Record<string, InputSource>;
    originalSources?: Record<string, InputSource>;
    formulas: Record<string, string>;
    issues: string[];
    transactionSources?: Record<string, { category: number; transaction: number }>;
}

export interface ReportRevision {
    revision: number;
    status: Status;
    updatedAt: string;
}

export interface ReportProps extends SharedProps {
    year: number;
    quarter: Quarter;
    revision: number;
    status: Status;
    token: string;
    history: ReportRevision[];
    categories: { id: number; name: string }[];
    targets: { id: string; label: string }[];
    mapping: Mapping;
    transactionMapping?: Mapping;
    transactionCoverage?: {
        total: number;
        mapped: number;
        overridden: number;
        excluded: number;
        unmapped: number;
        stale: number;
        from?: string;
    } | null;
    manual: CellValues;
    automatic: Record<string, number>;
    matrix: ReportMatrix;
    canEdit: boolean;
    canFinalize: boolean;
    canViewBank: boolean;
}

export interface EditableCell {
    key: string;
    sheetId: string;
    row: ReportRow;
    column: ReportColumn;
    input: InputKind;
    source: Source;
}

export const STATUS_LABEL = {
    draft: tk('Draf'),
    review: tk('Dalam peninjauan'),
    final: tk('Final'),
};

export const SOURCE_LABEL = {
    finance: tk('Otomatis dari FM'),
    unmapped: tk('Belum dipetakan'),
    unavailable: tk('Data FM belum tersedia'),
    override: tk('Pengganti manual'),
    review: tk('Perlu verifikasi'),
    formula: tk('Rumus'),
    manual: tk('Isian manual'),
};

const ratioColumns: Record<string, string> = { b: 'K', c: 'J', d: 'K', f: 'J' };
const decimal = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 });
const percent = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 2 });

export function formatCell(value: CellValue | undefined, sheetId: string, columnId: string): string {
    if (value === undefined || value === '') return '—';
    if (typeof value === 'string') return value;
    return (ratioColumns[sheetId] === columnId ? percent : decimal).format(value);
}

export function sameValues<T>(left: Record<string, T>, right: Record<string, T>): boolean {
    const keys = Object.keys(left);
    return keys.length === Object.keys(right).length && keys.every((key) => left[key] === right[key]);
}
