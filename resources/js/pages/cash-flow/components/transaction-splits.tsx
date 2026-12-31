import { router } from '@inertiajs/react';
import axios from 'axios';
import {
    ArrowDownLeft,
    ArrowUpRight,
    ChevronRight,
    CircleHelp,
    Info,
    ChartPie,
    Wallet,
    History,
    Paperclip,
    Plus,
    X,
    Check,
    ListTree,
    Trash2,
} from 'lucide-react';
import * as React from 'react';
import { DonutChart } from '@/components/dashboard/donut-chart';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CurrencyInput } from '@/components/shared/currency-input';
import { FileUpload } from '@/components/shared/file-upload';
import { SaranKategori } from '@/components/shared/saran-kategori';
import { useCan } from '@/hooks/use-can';
import { t } from '@/i18n';
import { companyUrl } from '@/lib/company';
import { cn, formatCurrency as money, formatDate } from '@/lib/utils';
import type { CombinedRow, ExpenseRow, IncomeRow, FilterOption, Split } from '../types';
import './splits.css';

type Row = CombinedRow | ExpenseRow | IncomeRow;
type Direction = 'credit' | 'debit';
const sum = (parts: Split[]) => parts.reduce((a, b) => a + b.amount, 0);
const percent = (n: number, total: number) => (n === total && total > 0 ? 100 : Math.min(99, Math.floor((n * 100) / (total || 1))));
const baseUrl = (id: number) => companyUrl('/bank-transactions/' + id + '/splits');
const shareFormat = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 });
const colors = ['var(--ob-act)', 'var(--ob-pos)', 'var(--ob-wait)', 'var(--ob-ink-2)'];
const tones = ['text-ob-act bg-ob-act/10', 'text-ob-pos bg-ob-pos/10', 'text-ob-wait bg-ob-wait/10', 'text-ob-ink-2 bg-ob-chip'];
type Event = { user: string | null; date: string; action: 'add' | 'edit' | 'delete'; part: Split };

function summary(row: Row) {
    if (!row.splits?.length) return row.category_label;
    return t('{{count}} rincian', { count: row.splits.length }) + ' · ' + percent(sum(row.splits), row.amount) + '%';
}

export function SplitLink({ row, onOpen }: { row: Row; onOpen: (id: number) => void }) {
    if (!row.splits) return null;
    return (
        <Button
            id={'split-' + row.id}
            type="button"
            size="sm"
            variant="link"
            className={cn(
                'mt-1 h-auto gap-1 rounded-full px-2 py-1 text-xs',
                row.splits.length && sum(row.splits) === row.amount ? 'bg-ob-pos/10 text-ob-pos' : 'bg-ob-act/10 text-ob-act',
            )}
            onKeyDown={(e) => e.stopPropagation()}
            onClick={(e) => {
                e.stopPropagation();
                onOpen(row.id);
            }}
        >
            <ListTree className="size-3.5" />
            {row.splits.length ? summary(row) : t('Rincian')}
        </Button>
    );
}

type ManagerProps = {
    id?: number;
    parts: Split[];
    total: number;
    title: string;
    category: string;
    context?: string;
    type: Direction;
    options: FilterOption[];
    editable: boolean;
    close?: () => void;
    onDraft?: (items: Split[]) => void;
    onOptions?: (items: FilterOption[]) => void;
};

export function SplitManager({
    id,
    parts,
    total,
    title,
    category,
    context,
    type,
    options,
    editable,
    close,
    onDraft,
    onOptions,
}: ManagerProps) {
    const [mode, setMode] = React.useState<'list' | 'form' | 'remove' | 'help' | 'history'>('list');
    const [index, setIndex] = React.useState(-1);
    const [draft, setDraft] = React.useState<Split>({ amount: 0, category_id: null, description: '' });
    const [choices, setChoices] = React.useState(options);
    const [error, setError] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [events, setEvents] = React.useState<Event[]>([]);
    const [more, setMore] = React.useState(false);
    const [page, setPage] = React.useState(1);
    const [extras, setExtras] = React.useState(false);
    const header = React.useRef<HTMLDivElement>(null);
    const amount = sum(parts);
    const rest = total - amount;
    const progress = percent(amount, total);
    const current = parts[index];
    const limit = rest + (current?.amount || 0);
    const slices = parts.map((p, i) => ({ name: p.description, value: p.amount, color: colors[i % colors.length] }));
    if (rest > 0) slices.push({ name: t('Sisa'), value: rest, color: 'var(--ob-line)' });
    const DirectionIcon = type === 'credit' ? ArrowDownLeft : ArrowUpRight;
    const over = draft.amount - limit;
    const valid = draft.amount > 0 && over <= 0 && draft.description.trim() && draft.category_id;
    const list = () => {
        setError('');
        setMode('list');
    };
    React.useEffect(() => {
        setChoices(options);
    }, [options]);
    React.useEffect(() => {
        if (id) {
            header.current?.focus({ preventScroll: true });
            header.current?.closest('.split-panel')?.scrollIntoView({ block: 'start' });
        }
    }, [mode, id]);

    const open = (i: number) => {
        setIndex(i);
        setDraft(parts[i] ?? { description: '', amount: 0, category_id: null });
        setExtras(!!parts[i]?.note || !!parts[i]?.attachment || !!parts[i]?.attachment_name);
        setError('');
        setMode('form');
    };
    const history = async (n: number) => {
        if (!id) return;
        setBusy(true);
        setError('');
        try {
            const { data } = await axios.get(baseUrl(id) + '/history', { params: { page: n } });
            setPage(n);
            setEvents(data.events);
            setMore(data.more);
            setMode('history');
        } catch {
            setError(t('Riwayat rincian gagal dimuat. Coba lagi.'));
        } finally {
            setBusy(false);
        }
    };
    const save = async (remove = false) => {
        if (busy || !editable || (!remove && !valid)) return;
        const item = {
            ...draft,
            description: draft.description.trim(),
            category_label: choices.find((c) => c.value === draft.category_id)?.label.replace(/^↳\s*/, '') ?? draft.category_label,
        };
        if (onDraft) {
            onDraft(
                remove ? parts.filter((_, i) => i !== index) : current ? parts.map((o, i) => (i === index ? item : o)) : [...parts, item],
            );
            list();
            return;
        }
        if (!id) return;
        setBusy(true);
        setError('');
        try {
            const url = baseUrl(id) + (current?.id ? '/' + current.id : '');
            if (remove) await axios.delete(url);
            else {
                const body = new FormData();
                body.set('description', item.description);
                body.set('amount', String(item.amount));
                body.set('category_id', String(item.category_id));
                body.set('note', item.note ?? '');
                if (item.attachment) body.set('attachment', item.attachment);
                if (item.remove_attachment) body.set('remove_attachment', '1');
                await axios.post(url, body);
            }
            router.reload({ only: ['rows', 'stats', 'pagination', 'filters'], onSuccess: list, onFinish: () => setBusy(false) });
        } catch (e) {
            setBusy(false);
            setError(
                axios.isAxiosError(e) && e.response?.status === 422
                    ? e.response.data.message
                    : t('Rincian gagal disimpan. Periksa akses dan muat ulang transaksi.'),
            );
        }
    };
    const action =
        mode === 'form'
            ? current
                ? t('Ubah rincian')
                : t('Tambah rincian')
            : mode === 'help'
              ? t('Cara menghitung')
              : mode === 'history'
                ? t('Riwayat rincian')
                : mode === 'remove'
                  ? t('Hapus rincian?')
                  : t('Rincian transaksi');
    const proof = id && current?.attachment_name && (
        <a className="flex items-center gap-2 break-all text-ob-act" href={baseUrl(id) + '/' + current.id + '/attachment'}>
            <Paperclip className="size-4 shrink-0" />
            {current.attachment_name}
        </a>
    );
    const form = (
        <div className="space-y-4">
            <div className="rounded-2xl bg-ob-inner p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2 wrap-anywhere font-semibold">
                        <Wallet className="size-4 shrink-0 text-ob-act" />
                        {title}
                    </span>
                    <span className="wrap-anywhere text-xs text-ob-ink-2">
                        {t('Tersedia')} <strong className="block text-base text-ob-ink">{money(limit)}</strong>
                    </span>
                </div>
                {limit > 0 && (
                    <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-ob-line">
                        <span
                            className={cn('motion-safe:transition-all', over > 0 ? 'bg-ob-late' : 'bg-ob-act')}
                            style={{ width: Math.min(100, (draft.amount * 100) / limit) + '%' }}
                        />
                    </div>
                )}
            </div>
            <Textarea
                label={t('Deskripsi')}
                rows={2}
                value={draft.description}
                maxLength={255}
                placeholder={t('Ketik keperluan…')}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
            <CurrencyInput label={t('Jumlah')} value={draft.amount} onChange={(value) => setDraft({ ...draft, amount: value })} />
            {limit > 0 && draft.amount !== limit && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                    {over > 0 && (
                        <span role="alert" className="text-xs font-semibold text-ob-late">
                            {t('Melebihi sisa')} {money(over)}
                        </span>
                    )}
                    <Button type="button" size="sm" variant="outline" onClick={() => setDraft({ ...draft, amount: limit })}>
                        {t('Gunakan sisa')}
                    </Button>
                </div>
            )}
            <Combobox
                label={t('Kategori')}
                value={draft.category_id}
                onChange={(v) => setDraft({ ...draft, category_id: v ? Number(v) : null })}
                options={choices.filter((c) => !c.financing)}
                placeholder={t('Pilih kategori')}
            />
            <SaranKategori
                tipe={type}
                deskripsi={draft.description}
                jumlah={draft.amount}
                kategoriId={draft.category_id}
                opsi={choices.filter((c) => !c.financing)}
                onSaran={() => undefined}
                onOpsi={(items) => {
                    setChoices(items);
                    onOptions?.(items);
                }}
                onPakai={(category_id) => setDraft((d) => ({ ...d, category_id }))}
            />
            {draft.amount > 0 && over <= 0 && (
                <p className="text-xs text-ob-pos">
                    {over === 0
                        ? t('Seluruh nominal sudah terbagi.')
                        : t('Sisa {{amount}} masuk {{category}}.', { amount: money(-over), category })}
                </p>
            )}
            {extras ? (
                <>
                    <Textarea
                        label={t('Catatan')}
                        rows={2}
                        maxLength={2000}
                        value={draft.note ?? ''}
                        onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                    />
                    {!draft.remove_attachment && proof && (
                        <div className="flex flex-wrap items-center justify-between">
                            {proof}
                            <Button type="button" size="sm" variant="ghost" onClick={() => setDraft({ ...draft, remove_attachment: true })}>
                                {t('Hapus bukti')}
                            </Button>
                        </div>
                    )}
                    <FileUpload
                        label={t('Lampiran Bukti')}
                        value={draft.attachment ?? null}
                        onChange={(attachment) => setDraft({ ...draft, attachment })}
                        accept={['.pdf', '.jpg', '.jpeg', '.png']}
                        maxSizeMb={5}
                    />
                </>
            ) : (
                <Button type="button" size="sm" variant="link" onClick={() => setExtras(true)}>
                    <Paperclip className="size-4" />
                    {t('Catatan dan bukti')}
                </Button>
            )}
            {error && (
                <p role="alert" className="text-ob-late">
                    {error}
                </p>
            )}
            <div className="flex flex-wrap items-center gap-2 border-t border-ob-line pt-4">
                {current && (
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="red"
                        disabled={busy}
                        aria-label={t('Hapus rincian')}
                        onClick={() => setMode('remove')}
                    >
                        <Trash2 className="size-4" />
                    </Button>
                )}
                <Button type="button" variant="outline" disabled={busy} onClick={list}>
                    {t('Batal')}
                </Button>
                <Button type="button" className="flex-1" disabled={!valid} loading={busy} onClick={() => save()}>
                    {onDraft ? t('Terapkan rincian') : t('Simpan rincian')}
                </Button>
            </div>
        </div>
    );
    const confirm = (
        <div className="space-y-4">
            <p className="wrap-anywhere font-semibold">
                {current?.description} · {money(current?.amount ?? 0)}
            </p>
            <p>{t('Sisa menjadi {{amount}}. Saldo rekening tetap sama.', { amount: money(limit) })}</p>
            {error && (
                <p role="alert" className="text-ob-late">
                    {error}
                </p>
            )}
            <div className="flex gap-2">
                <Button type="button" variant="outline" disabled={busy} onClick={list}>
                    {t('Batal')}
                </Button>
                <Button type="button" variant="red" loading={busy} onClick={() => save(true)}>
                    {t('Hapus rincian')}
                </Button>
            </div>
        </div>
    );
    const editor = mode === 'form' ? form : mode === 'remove' ? confirm : null;
    const info = (
        <div className="space-y-4">
            <p>{t('Saldo rekening hanya berubah sekali, sesuai nominal transaksi.')}</p>
            <p className="rounded-xl bg-ob-inner p-4 font-semibold tabular-nums">
                {money(total)} − {money(amount)} = {money(rest)}
            </p>
            <p>
                {t(
                    'Sisa adalah nominal transaksi dikurangi total rincian. Sisa mengikuti kategori awal. Jika sudah lengkap, laporan hanya memakai kategori rincian.',
                )}
            </p>
            <Button type="button" variant="outline" onClick={list}>
                {t('Kembali ke rincian')}
            </Button>
        </div>
    );
    const panel = (
        <div className="space-y-3">
            {id && (
                <div className="split-heading flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                        <span
                            className={cn(
                                'grid size-10 shrink-0 place-items-center rounded-xl',
                                type === 'credit' ? 'text-ob-pos bg-ob-pos/10' : 'text-ob-neg bg-ob-neg/10',
                            )}
                        >
                            <DirectionIcon className="size-5" />
                        </span>
                        <div className="min-w-0">
                            <p className="wrap-anywhere text-base font-bold">{title}</p>
                            <p className="mt-0.5 wrap-anywhere text-xs text-ob-ink-2">{context}</p>
                        </div>
                    </div>
                    <strong className="wrap-anywhere text-xl font-bold tabular-nums">{money(total)}</strong>
                </div>
            )}
            {(id || parts.length > 0) && (
                <div className="split-balance rounded-2xl border border-ob-line bg-ob-inner p-4">
                    <div className="split-ring relative grid place-items-center">
                        <DonutChart
                            size={128}
                            thickness={14}
                            slices={slices}
                            className="h-auto w-full"
                            ariaLabel={
                                rest < 0 ? t('Total rincian melebihi nominal transaksi.') : t('Sudah dirincikan') + ' ' + progress + '%'
                            }
                        />
                        <strong
                            className={cn('absolute tabular-nums', rest < 0 ? 'text-ob-late' : rest === 0 ? 'text-ob-pos' : 'text-ob-ink')}
                        >
                            {rest < 0 ? '!' : progress + '%'}
                        </strong>
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="split-total">
                            <span className="flex items-center gap-1.5 text-xs font-medium text-ob-ink-2">
                                <ChartPie className="size-4 shrink-0 text-ob-act" />
                                {rest === 0 ? t('Selesai dirincikan') : amount ? t('Sudah dirincikan') : t('Belum dirincikan')}
                            </span>
                            <strong className="wrap-anywhere text-lg tabular-nums">{money(amount)}</strong>
                        </div>
                        <div className="split-total mt-2 border-t border-ob-line pt-2">
                            <span className="min-w-0 wrap-anywhere text-xs text-ob-ink-2">
                                {rest === 0
                                    ? t('Semua kategori sudah terisi')
                                    : rest < 0
                                      ? t('Melebihi sisa')
                                      : t('Sisa') + ' · ' + category}
                            </span>
                            <strong
                                className={cn(
                                    'wrap-anywhere text-base tabular-nums',
                                    rest < 0 ? 'text-ob-late' : rest === 0 ? 'text-ob-pos' : 'text-ob-ink',
                                )}
                            >
                                {money(Math.abs(rest))}
                            </strong>
                        </div>
                    </div>
                </div>
            )}
            {!!parts.length && (
                <div>
                    <div className="flex items-center justify-between pb-2 pt-1 font-semibold">
                        <span>{t('{{count}} rincian', { count: parts.length })}</span>
                        <span className="text-xs font-medium text-ob-ink-2">{t('Porsi dari total')}</span>
                    </div>
                    {parts.map((part, i) => (
                        <div key={part.id ?? i} className="border-t border-ob-line">
                            <Button
                                variant="ghost"
                                type="button"
                                disabled={!editable || busy}
                                className="split-entry h-auto w-full whitespace-normal text-ob-ink px-0 font-normal disabled:opacity-100 rounded-lg py-3 text-left enabled:hover:bg-ob-inner"
                                onClick={() => open(i)}
                            >
                                <span
                                    className={cn(
                                        'grid size-9 place-items-center rounded-xl font-bold tabular-nums',
                                        tones[i % tones.length],
                                    )}
                                >
                                    {String(i + 1).padStart(2, '0')}
                                </span>
                                <span className="min-w-0 wrap-anywhere">
                                    <strong className="block font-semibold text-ob-ink">
                                        {part.description}{' '}
                                        {(part.attachment_name || part.attachment) && <Paperclip className="inline size-3 text-ob-ink-2" />}
                                    </strong>
                                    <span className="text-xs text-ob-ink-2">{part.category_label}</span>
                                </span>
                                <strong className="wrap-anywhere text-right text-ob-ink tabular-nums">
                                    {money(part.amount)}
                                    <span className="mt-1 flex items-center justify-end gap-2 text-xs font-medium text-ob-ink-2">
                                        <span className="h-1.5 w-14 overflow-hidden rounded-full bg-ob-inner">
                                            <span
                                                className="block h-full rounded-full"
                                                style={{
                                                    width: Math.min(100, (part.amount * 100) / (total || 1)) + '%',
                                                    backgroundColor: colors[i % colors.length],
                                                }}
                                            />
                                        </span>
                                        {total > 0 ? shareFormat.format(part.amount / total) : '—'}
                                    </span>
                                </strong>
                                {editable && <ChevronRight className="size-4 text-ob-ink-3" />}
                            </Button>
                            {part.note && <p className="wrap-anywhere pb-2 text-xs text-ob-ink-2">{part.note}</p>}
                            {!editable && id && part.attachment_name && (
                                <a className="block break-all pb-2 text-ob-act" href={baseUrl(id) + '/' + part.id + '/attachment'}>
                                    {part.attachment_name}
                                </a>
                            )}
                        </div>
                    ))}
                </div>
            )}
            {(id || parts.length > 0) && (
                <p className="flex items-start gap-2 border-t border-ob-line pt-3 text-xs text-ob-ink-2">
                    <Info className="size-4 shrink-0" />
                    {rest === 0 ? t('Kategori awal tidak dihitung lagi.') : t('Sisa mengikuti kategori awal di laporan.')}
                </p>
            )}
            {error && mode === 'list' && (
                <p role="alert" className="text-ob-late">
                    {error}
                </p>
            )}
            {editable && rest > 0 && (
                <Button type="button" variant={id ? 'primary' : 'outline'} className="w-full" onClick={() => open(-1)}>
                    <Plus className="size-4" />
                    {!id && !parts.length ? t('Rinci transaksi ini') : t('Tambah rincian')}
                </Button>
            )}
            {id && rest === 0 && (
                <Button type="button" className="w-full" onClick={close}>
                    <Check className="size-4" />
                    {t('Kembali ke daftar')}
                </Button>
            )}
        </div>
    );
    if (!id)
        return (
            <div className="split-panel text-sm">
                {panel}
                <Dialog
                    open={!!editor}
                    onOpenChange={(open) => {
                        if (!open) list();
                    }}
                >
                    <DialogContent size="md" onKeyDown={(e) => e.stopPropagation()}>
                        <DialogHeader>
                            <DialogTitle>{action}</DialogTitle>
                        </DialogHeader>
                        <div className="min-h-0 overflow-y-auto px-5 py-4">{editor}</div>
                    </DialogContent>
                </Dialog>
            </div>
        );
    return (
        <Card
            role="region"
            aria-label={action}
            className="split-panel p-[22px] text-sm"
            onKeyDown={(e) => {
                if (e.key === 'Escape' && !busy && !e.defaultPrevented) {
                    if (mode === 'list') close?.();
                    else list();
                }
            }}
        >
            <div ref={header} tabIndex={-1} className="mb-4 flex items-center gap-1 border-b border-ob-line pb-3 outline-none">
                <h2 className="mr-auto text-base font-semibold">{action}</h2>
                {mode === 'list' && (
                    <>
                        <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={t('Riwayat rincian')}
                            onClick={() => history(1)}
                            disabled={busy}
                        >
                            <History className="size-4" />
                        </Button>
                        <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={t('Cara menghitung')}
                            onClick={() => setMode('help')}
                        >
                            <CircleHelp className="size-5" />
                        </Button>
                    </>
                )}
                <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={t('Tutup')}
                    disabled={busy}
                    onClick={mode === 'list' ? close : list}
                >
                    <X className="size-5" />
                </Button>
            </div>
            {mode === 'history' ? (
                <div className="space-y-3">
                    {!events.length && <p>{t('Belum ada perubahan rincian.')}</p>}
                    {events.map((event, i) => (
                        <div key={i} className="space-y-1 border-b border-ob-line pb-3">
                            <p className="text-xs text-ob-ink-2">
                                {event.date} · {event.user}
                            </p>
                            <p className="wrap-anywhere">
                                {event.action === 'add' ? t('Ditambahkan') : event.action === 'edit' ? t('Diubah') : t('Dihapus')} ·{' '}
                                {event.part.description}
                            </p>
                            <p className="wrap-anywhere font-semibold">
                                {event.part.category_label} · {money(event.part.amount)}
                            </p>
                        </div>
                    ))}
                    {page > 1 && (
                        <Button type="button" disabled={busy} variant="ghost" onClick={() => history(page - 1)}>
                            {t('Sebelumnya')}
                        </Button>
                    )}
                    {more && (
                        <Button type="button" disabled={busy} variant="ghost" onClick={() => history(page + 1)}>
                            {t('Berikutnya')}
                        </Button>
                    )}
                </div>
            ) : mode === 'help' ? (
                info
            ) : (
                (editor ?? panel)
            )}
        </Card>
    );
}

type WorkspaceProps = {
    row: Row;
    rows: Row[];
    options: FilterOption[];
    select: (id: number | null) => void;
};

export function SplitWorkspace({ row, rows, select, options }: WorkspaceProps) {
    const { can } = useCan();
    const income = row.category_type === 'income';
    const close = () => select(null);
    const visible = rows.filter(item => item.splits);
    return (
        <div className="split-container">
            <div className="split-layout">
                <aside className="min-w-0">
                    <Card className="p-[22px]">
                        {visible.map((item) => {
                            const plus = item.category_type === 'income';
                            const Icon = plus ? ArrowDownLeft : ArrowUpRight;
                            return (
                                <Button
                                    variant="ghost"
                                    type="button"
                                    key={item.id}
                                    aria-pressed={item.id === row.id}
                                    onClick={() => select(item.id)}
                                    className="split-entry h-auto w-full whitespace-normal font-normal disabled:opacity-100 border-b border-ob-line px-2 py-3 text-left text-sm last:border-0 hover:bg-ob-inner aria-pressed:rounded-xl aria-pressed:border-transparent aria-pressed:bg-ob-act/10 aria-pressed:text-ob-act"
                                >
                                    <span
                                        className={cn(
                                            'grid size-9 place-items-center rounded-xl',
                                            plus ? 'bg-ob-pos/10 text-ob-pos' : 'bg-ob-neg/10 text-ob-neg',
                                        )}
                                    >
                                        <Icon className="size-5" />
                                    </span>
                                    <span className="min-w-0">
                                        <strong className="block wrap-anywhere">{item.description}</strong>
                                        <span className="block wrap-anywhere text-xs text-ob-ink-2">{summary(item)}</span>
                                        {!!item.splits?.length && (
                                            <span className="mt-1 flex h-1 max-w-28 overflow-hidden rounded-full bg-ob-line">
                                                {item.splits.map((part, i) => (
                                                    <span
                                                        key={part.id}
                                                        style={{
                                                            width: (part.amount * 100) / item.amount + '%',
                                                            backgroundColor: colors[i % colors.length],
                                                        }}
                                                    />
                                                ))}
                                            </span>
                                        )}
                                    </span>
                                    <strong className={cn('wrap-anywhere text-right tabular-nums', plus ? 'text-ob-pos' : 'text-ob-neg')}>
                                        {plus ? '+' : '−'}
                                        {money(item.amount)}
                                    </strong>
                                    <ChevronRight className="size-4" />
                                </Button>
                            );
                        })}
                    </Card>
                </aside>
                <SplitManager
                    id={row.id}
                    key={row.id}
                    parts={row.splits ?? []}
                    total={row.amount}
                    title={row.description ?? ''}
                    category={row.category_label ?? ''}
                    context={[
                        formatDate('date' in row ? row.date : row.transaction_date),
                        'account_name' in row ? row.account_name : row.bank_name,
                    ].join(' · ')}
                    editable={can(income ? 'edit income' : 'edit expense')}
                    options={options}
                    type={income ? 'credit' : 'debit'}
                    close={close}
                />
            </div>
        </div>
    );
}
