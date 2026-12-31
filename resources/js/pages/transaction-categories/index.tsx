import { Head, router, useForm, usePage } from '@inertiajs/react';
import axios from 'axios';
import { ArrowDownLeft, ArrowUpRight, Briefcase, Building2, Car, ChartColumn, ChevronRight, ChevronsUpDown, CircleAlert, Ellipsis, Folder, MessageSquare, FolderTree, Layers, LockKeyhole, Megaphone, Monitor, Pencil, Plus, Receipt, Search, ShoppingBag, SlidersHorizontal, Sparkles, Trash2, TriangleAlert, Users, Wallet, X } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { FeedbackDialog } from '@/components/floating-feedback-button';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { SaranKategori } from '@/components/shared/saran-kategori';
import { TutorialButton } from '@/components/tutorial/tutorial-button';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useCan } from '@/hooks/use-can';
import { t, tk, Trans } from '@/i18n';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import { PL_GROUP_CONFIG, plGroupLabel } from '@/lib/pl-groups';
import { cn, toastErrors } from '@/lib/utils';
import { SaranGrupLrDialog } from '@/pages/reports/profit-loss/components/saran-grup-lr-dialog';
import type { SharedProps } from '@/types';
import { TemplateDialog } from './components/template-dialog';
import './categories.css';

interface Category {
    id: number;
    type: string;
    pl_group: string | null;
    label: string;
    parent_id: number | null;
    system: boolean;
    transactions_count: number;
    children_count: number;
    fund_request_items_count: number;
    reimbursements_count: number;
}

interface Props extends SharedProps {
    categories: { data: Category[] };
    stats: { total: number; parents: number; children: number; unclassified: number; suggestible: number };
    parentOptions: Category[];
    reassignOptions: Pick<Category, 'id' | 'label' | 'type'>[];
    filters: { search: string; type: string; pl_status: string; per_page: number; page: number; category: number; sort: string; direction: string };
}

const types: Record<string, string> = {
    expense: tk('Pengeluaran'), income: tk('Pemasukan'), financing: tk('Pendanaan'), transfer: tk('Transfer'), adjustment: tk('Penyesuaian'),
};
const usage = (c: Category) => c.transactions_count + c.fund_request_items_count + c.reimbursements_count;
const hasGroup = (type: string) => type === 'expense' || type === 'income';
const kind = (type: string) => type === 'expense' ? 'text-ob-neg' : type === 'income' ? 'text-ob-pos' : 'text-ob-ink-2';
function categoryIcon(cat: Category) {
    const icons = [
        [/transport|perjalan|kendaraan/i, Car], [/gaji|upah|karyawan|sdm/i, Users], [/iklan|pemasaran/i, Megaphone],
        [/alat|teknologi|perangkat/i, Monitor], [/pajak|bunga/i, Receipt], [/penjualan|barang/i, ShoppingBag],
        [/jasa|layanan/i, Briefcase], [/kantor|operasional/i, Building2], [/modal|dana|bank/i, Wallet],
    ] as const;
    return icons.find(([pattern]) => pattern.test(cat.label))?.[1] ?? Folder;
}

function Assistant({ onSelect }: { onSelect: (id: number) => void }) {
    const { can } = useCan();
    const [type, setType] = React.useState<'credit' | 'debit'>(can('create expense') ? 'debit' : 'credit');
    const [text, setText] = React.useState('');
    const [options, setOptions] = React.useState<{ value: number; label: string; disabled?: boolean }[]>([]);
    React.useEffect(() => {
        const controller = new AbortController();
        setOptions([]);
        axios.get(companyUrl('/api/transaction-categories'), { params: { type }, signal: controller.signal })
            .then(({ data }) => setOptions(data)).catch((error) => { if (!axios.isCancel(error)) toast.error(t('Saran tidak dapat dimuat. Coba lagi.')); });
        return () => controller.abort();
    }, [type]);
    return <>
        <DialogHeader><DialogTitle>{t('Asisten kategori AI')}</DialogTitle></DialogHeader>
        <div className="space-y-4 px-5 py-5">
            {can('create expense') && can('create income') ?
                <SegmentedControl variant="pill" value={type} onChange={setType} options={[{ value: 'debit', label: t('Pengeluaran') }, { value: 'credit', label: t('Pemasukan') }]} />
                : <p className="text-sm">{type === 'credit' ? t('Pemasukan') : t('Pengeluaran')}</p>}
            <Input autoFocus label={t('Deskripsi transaksi')} placeholder={type === 'debit' ? t('Contoh: Internet kantor') : t('Contoh: Pendapatan Jasa')} value={text} maxLength={255} onChange={e => setText(e.target.value)} />
            <p className="text-xs text-ob-ink-2">{t('Temukan kategori yang sesuai atau buat dari saran AI. Transaksi tidak akan dicatat.')}</p>
            <SaranKategori browse tipe={type} deskripsi={text} jumlah={0} opsi={options} kategoriId={null} onOpsi={setOptions} onSaran={() => undefined} onPakai={onSelect} />
        </div>
    </>;
}

export default function TransactionCategoriesIndex() {
    const { categories, stats, parentOptions, reassignOptions, filters, aiAktif } = usePage<Props>().props;
    const { can } = useCan();
    const manage = can('manage categories');
    const assistant = manage && aiAktif && (can('create income') || can('create expense'));
    const groupAdvice = manage && aiAktif && stats.suggestible > 0;
    const [modal, setModal] = React.useState<'template' | 'ai' | 'groups' | 'list' | 'form' | 'feedback' | null>(null);
    const [search, setSearch] = React.useState(filters.search);
    const [selected, setSelected] = React.useState(filters.category);
    const [editing, setEditing] = React.useState<Category | null>(null);
    const [deleteTarget, setDeleteTarget] = React.useState<Category | null>(null);
    const form = useForm({ type: '', label: '', parent_id: '', pl_group: '' });
    const close = () => setModal(null);
    const path = companyUrl('/transaction-categories');
    const status = filters.pl_status;
    const type = filters.type;
    const focusBack = React.useRef<HTMLElement | null>(null);
    const activeButton = React.useRef<HTMLButtonElement>(null);
    const matched = new Set(categories.data.map(c => c.parent_id ?? c.id));
    const parents = Object.keys(types).flatMap(key => parentOptions.filter(p => p.type === key && matched.has(p.id)));
    const preferred = categories.data.find(c => c.id === selected) ?? (filters.page > 1 ? categories.data[(filters.page - 1) * filters.per_page] : undefined);
    const active = parents.find(p => p.id === selected) ?? parents.find(p => p.id === (preferred?.parent_id ?? preferred?.id)) ?? parents.find(p => p.children_count && !p.system) ?? parents[0];
    const children = categories.data.filter(c => c.parent_id === active?.id);
    const max = children.reduce((highest, c) => Math.max(highest, usage(c)), 1);
    const Icon = active ? categoryIcon(active) : Folder;
    const parent = parentOptions.find(p => p.id === Number(form.data.parent_id));
    const groupOptions = Object.entries(PL_GROUP_CONFIG).filter(([, cfg]) => cfg.type === form.data.type).map(([value, cfg]) => ({ value, label: t(cfg.label) }));
    const description = [stats.parents && t('{{count}} kategori utama', { count: stats.parents }), stats.children && t('{{count}} subkategori', { count: stats.children })].filter(Boolean).join('   ·   ');
    const filtered = !!(search || type || status);
    const timer = React.useRef<number | undefined>(undefined);
    React.useEffect(() => () => window.clearTimeout(timer.current), []);
    React.useEffect(() => {
        setSearch(filters.search);
        setSelected(filters.category);
    }, [filters.category, filters.search, filters.type, filters.pl_status]);
    React.useEffect(() => {
        const el = activeButton.current;
        if (el && el.parentElement) {
            const box = el.getBoundingClientRect();
            const panel = el.parentElement.getBoundingClientRect();
            if (box.top < panel.top || box.bottom > panel.bottom) el.parentElement.scrollTop += box.top - panel.top - 40;
        }
    }, [active?.id, status, type, filters.search]);

    function visit(next: { type?: string; pl_status?: string; search?: string; category?: number } = {}) {
        window.clearTimeout(timer.current);
        const values = { type, pl_status: status, search, ...next };
        const data = Object.fromEntries(Object.entries({ ...values, sort: filters.sort, direction: filters.direction, per_page: filters.per_page }).filter(([, v]) => v !== ''));
        router.get(path, data, { preserveState: true, replace: true, preserveScroll: true });
    }

    function choose(id: number) {
        setSelected(id);
        close();
    }
    function reveal(id: number) {
        choose(id);
        setSearch('');
        visit({ category: id, type: '', pl_status: '', search: '' });
    }
    function start(cat?: Category, main?: Category) {
        if (!cat || document.activeElement?.getAttribute('role') !== 'menuitem') focusBack.current = document.activeElement as HTMLElement;
        setEditing(cat ?? null);
        form.clearErrors();
        form.setData({
            type: cat?.type ?? main?.type ?? (types[type] ? type : 'expense'),
            pl_group: cat ? cat.pl_group ?? '' : main?.pl_group ?? '',
            label: cat?.label ?? '',
            parent_id: String(cat?.parent_id ?? main?.id ?? ''),
        });
        setModal('form');
    }
    function save(e: React.FormEvent) {
        e.preventDefault();
        const success = (page: { props: Record<string, unknown> }) => {
            close();
            const target = Number(form.data.parent_id) || editing?.id || (page.props.parentOptions as Category[]).find(p => !parentOptions.some(prev => prev.id === p.id))?.id;
            if (target) {
                if (filtered && !editing) reveal(target);
                else choose(target);
            }
            toast.success(editing ? t('Kategori berhasil diperbarui.') : t('Kategori berhasil ditambahkan.'));
        };
        const options = { preserveScroll: true, onSuccess: success, onError: (errs: Record<string, string>) => toastErrors(errs, 'Category') };
        if (editing) form.put(path + '/' + editing.id, options);
        else form.post(path, options);
    }

    /* ── Delete ── */
    const [reassignToId, setReassignToId] = React.useState<number | null>(null);
    const [deleteProcessing, setDeleteProcessing] = React.useState(false);

    const deleteUsageCount = deleteTarget
        ? deleteTarget.transactions_count + deleteTarget.fund_request_items_count + deleteTarget.reimbursements_count
        : 0;

    const reassignTargetOptions = React.useMemo(
        () => reassignOptions
            .filter((o) => deleteTarget && o.type === deleteTarget.type && o.id !== deleteTarget.id)
            .map((o) => ({ value: o.id, label: o.label })),
        [reassignOptions, deleteTarget],
    );

    function openDelete(cat: Category) {
        setReassignToId(null);
        setDeleteTarget(cat);
    }

    function confirmDelete() {
        if (!deleteTarget) return;
        setDeleteProcessing(true);
        router.delete(companyUrl(`/transaction-categories/${deleteTarget.id}`), {
            data: reassignToId ? { reassign_to_id: reassignToId } : {},
            preserveScroll: true,
            onSuccess: () => { setDeleteTarget(null); setReassignToId(null); toast.success(t('Kategori berhasil dihapus.')); },
            onError: (errs) => toastErrors(errs, 'DeleteCategory'),
            onFinish: () => setDeleteProcessing(false),
        });
    }


    function actions(cat: Category) {
        if (cat.system) return <LockKeyhole className="mx-2 size-4 shrink-0 text-ob-ink-3" aria-label={t('Kategori sistem')} />;
        if (!manage) return null;
        return <DropdownMenu>
            <DropdownMenuTrigger asChild><Button onFocus={e => { focusBack.current = e.currentTarget; }} size="icon-sm" variant="ghost" aria-label={t('Tindakan untuk {{name}}', { name: cat.label })}><Ellipsis className="size-5" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-w-64">
                <DropdownMenuItem onSelect={() => start(cat)}><Pencil className="size-4" />{t('Ubah')}</DropdownMenuItem>
                <DropdownMenuItem disabled={cat.children_count > 0} onSelect={() => openDelete(cat)} className="text-ob-late">
                    <Trash2 className="size-4 shrink-0" />{cat.children_count ? t('Hapus atau pindahkan {{count}} subkategori terlebih dahulu', { count: cat.children_count }) : t('Hapus')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>;
    }
    function directory(mobile: boolean) {
        return <div className="cat-directory">
            {Object.entries(types).map(([key, label]) => {
                const group = parents.filter(c => c.type === key);
                if (!group.length) return null;
                const Mark = key === 'income' ? ArrowDownLeft : key === 'expense' ? ArrowUpRight : Layers;
                return <React.Fragment key={key}>
                    <h3 className={cn('mt-2 flex items-center gap-2 px-3 py-2 text-xs font-semibold', kind(key))}><Mark className="size-4" />{t(label)}</h3>
                    {group.map(p => {
                        const Glyph = categoryIcon(p);
                        const current = active?.id === p.id;
                        return <Button key={p.id} ref={!mobile && current ? activeButton : undefined} variant="ghost" size={null}
                            aria-pressed={current} onClick={() => choose(p.id)}
                            className={cn('min-h-11 w-full justify-start gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium whitespace-normal text-ob-ink', current && 'bg-ob-act/10 font-bold text-ob-act hover:bg-ob-act/15 hover:text-ob-act')}>
                            <Glyph className="size-4 shrink-0" />
                            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{p.label}</span>
                            {p.children_count > 0 && <span className="text-xs tabular-nums">{p.children_count}</span>}
                            <ChevronRight className="size-4 shrink-0" />
                        </Button>;
                    })}
                </React.Fragment>;
            })}
        </div>;
    }
    const createSub = active && manage && !active.system && <Button className="cat-add" onClick={() => start(undefined, active)}><Plus className="size-4" />{t('Tambah subkategori')}</Button>;
    const typeButton = (value: string, label: string) => <Button key={value} aria-pressed={type === value} variant="ghost" className="px-3 text-[13px] aria-pressed:bg-ob-invert aria-pressed:text-ob-invert-ink" onClick={() => visit({ type: value, pl_status: '' })}>{label}</Button>;
    const aiButton = <Button variant="outline" className="cat-ai" aria-label={t('Asisten kategori AI')}
        onClick={assistant && groupAdvice ? undefined : () => setModal(assistant ? 'ai' : 'groups')}>
        <Sparkles className="size-4 text-ob-act" /><span>{t('Asisten AI')}</span>
    </Button>;
    const groupLabel = (c: Category) => !hasGroup(c.type) ? t('Tidak masuk Laba Rugi') : c.pl_group ? plGroupLabel(c.pl_group) : manage && !c.system ? t('Pilih grup') : t('Belum diklasifikasi');
    const warn = (c: Category) => hasGroup(c.type) && !c.pl_group;
    return (
        <>
            <Head title={t('Kategori Transaksi', { context: 'menu' })} />
            <div className="category-page">
                <div className="cat-heading">
                    <PageHeader title={t('Kategori Transaksi', { context: 'menu' })} description={description} />
                    <div className="cat-tools">
                        <TutorialButton slug="transaction-categories" className="cat-tutorial" />
                        {assistant && groupAdvice ? <DropdownMenu>
                            <DropdownMenuTrigger asChild>{aiButton}</DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                {assistant && <DropdownMenuItem onSelect={() => setModal('ai')}><Search className="size-4" />{t('Cari dari deskripsi')}</DropdownMenuItem>}
                                {groupAdvice && <DropdownMenuItem onSelect={() => setModal('groups')}><ChartColumn className="size-4" />{t('Saran grup Laba Rugi')}</DropdownMenuItem>}
                            </DropdownMenuContent>
                        </DropdownMenu> : (assistant || groupAdvice) && aiButton}
                    </div>
                    {manage && stats.total > 0 && <div className="cat-create">
                        <Button variant="outline" onClick={() => setModal('template')}><Layers className="size-4 shrink-0" /><span className="cat-wide">{t('Pakai Template')}</span><span className="cat-narrow">{t('Template')}</span></Button>
                        <Button onClick={() => start()}><Plus className="size-4 shrink-0" /><span className="cat-wide">{t('Tambah kategori utama')}</span><span className="cat-narrow">{t('Kategori utama')}</span></Button>
                    </div>}
                </div>
                {stats.total > 0 && <div className="cat-toolbar">
                    <div className="min-w-0 flex-1">
                        <Input value={search} placeholder={t('Cari kategori atau subkategori…')} aria-label={t('Cari kategori')} icon={<Search className="size-4" />}
                            onChange={e => { const text = e.target.value; setSearch(text); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => visit({ search: text }), 260); }}
                            iconRight={search ? <Button size={null} variant="ghost" aria-label={t('Hapus pencarian')} onClick={() => { setSearch(''); visit({ search: '' }); }}><X className="size-4" /></Button> : undefined} />
                    </div>
                    <div className="cat-tabs">{typeButton('', t('Semua'))}{typeButton('income', t('Pemasukan'))}{typeButton('expense', t('Pengeluaran'))}</div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className={cn('cat-filter', type && 'cat-filtered', type && !['income','expense'].includes(type) && 'bg-ob-invert text-ob-invert-ink')} aria-label={t('Filter jenis transaksi')}>
                                <SlidersHorizontal className="size-4" /><span>{type && types[type] && !['income','expense'].includes(type) ? t(types[type]) : t('Lainnya')}</span>
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => visit({type: '', pl_status: ''})}>{t('Semua')}</DropdownMenuItem>
                            {Object.entries(types).map(([key, label]) => <DropdownMenuItem key={key} onSelect={() => visit({ type: key, pl_status: '' })}>{t(label)}</DropdownMenuItem>)}
                            <DropdownMenuItem onSelect={() => visit({ type: '', pl_status: 'classified' })}>{t('Sudah diklasifikasi')}</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    {(stats.unclassified > 0 || status) && <Button variant={status ? 'primary' : 'yellow'} className="cat-alert" onClick={() => { setSearch(''); visit({ type: '', search: '', pl_status: status ? '' : 'unclassified' }); }}>
                        <CircleAlert className="size-4" />{status === 'classified' ? t('Sudah diklasifikasi') : !stats.unclassified ? t('Hapus filter') : t('{{count}} belum punya grup', { count: stats.unclassified })}
                        {status ? <X className="size-4" /> : <ChevronRight className="size-4" />}
                    </Button>}
                </div>}
                {!active ? <div className="cat-panel flex flex-col items-center gap-3 px-4 py-9 text-center">
                    <FolderTree className="size-9 text-ob-act" />
                    <h2 className="text-lg font-bold">{stats.total ? t('Kategori tidak ditemukan') : t('Belum ada kategori')}</h2>
                    {filtered ? <Button variant="outline" onClick={() => {setSearch(''); visit({ type: '', search: '', pl_status: '' });}}>{t('Hapus filter')}</Button>
                        : manage && <><Button onClick={() => setModal('template')}>{t('Pakai Template')}</Button><Button variant="link" onClick={() => start()}>{t('Tambah kategori utama')}</Button></>}
                </div> : <div className="cat-layout">
                    <aside className="cat-panel cat-sidebar">
                        <h2 className="flex items-center justify-between px-3 pt-2 text-base font-bold">{t('Kategori utama')}<FolderTree className="size-5 text-ob-ink-3" /></h2>
                        {directory(false)}
                    </aside>
                    <section className="cat-panel cat-detail" aria-label={active.label}>
                        <div className="cat-summary">
                            <div className="cat-name">
                                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ob-act/10 text-ob-act"><Icon className="size-5" /></span>
                                <div className="min-w-0">
                                    <h2 className="text-lg leading-snug font-bold [overflow-wrap:anywhere]">{active.label}</h2>
                                    <p className={cn('mt-1 text-xs font-semibold', kind(active.type))}>{t(types[active.type])}{usage(active) > 0 && ' · ' + t('{{count}} pemakaian', { count: usage(active) })}</p>
                                </div>
                                <Button className="cat-picker" variant="ghost" size="icon" aria-label={t('Pilih kategori utama')} onClick={() => setModal('list')}><ChevronsUpDown className="size-5" /></Button>
                            </div>
                            <div className="cat-add-top">{createSub}</div>
                            {actions(active)}
                        </div>
                        <div className="cat-group">
                            <ChartColumn className="size-4 shrink-0 text-ob-ink-2" />
                            <span className="text-ob-ink-2">{t('Grup Laba Rugi')}</span>
                            {manage && !active.system && hasGroup(active.type)
                                ? <Button variant="ghost" size={null} className={cn('min-w-0 flex-1 justify-between whitespace-normal text-left text-[inherit] text-ob-ink',warn(active) && 'text-ob-wait')} onClick={() => start(active)}>{groupLabel(active)}<Pencil className="size-4 shrink-0" /></Button>
                                : <strong>{groupLabel(active)}</strong>}
                        </div>
                        {children.length ? <TooltipProvider delayDuration={100}>
                            <div className="cat-row cat-columns">
                                <span>{t('Subkategori')}</span>
                                <span className="cat-class">{t('Grup Laba Rugi')}</span>
                                <Tooltip><TooltipTrigger asChild><Button variant="ghost" size={null} className="justify-self-end text-xs font-medium underline decoration-dotted underline-offset-4">{t('Pemakaian')}</Button></TooltipTrigger>
                                    <TooltipContent className="max-w-64">{t('Jumlah transaksi yang terlihat, item pengajuan dana, dan reimbursement. Panjang batang dibandingkan dengan pemakaian tertinggi di daftar ini.')}</TooltipContent>
                                </Tooltip>
                            </div>
                            <ul key={active.id} className="cat-branches">
                                {children.map(c => <li key={c.id} className={cn('cat-row', selected === c.id && 'bg-ob-act/10')}>
                                    <div className="cat-branch">
                                        <span className={cn('cat-dot',warn(c) ? 'bg-ob-badge' : 'bg-ob-act')} />
                                        <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{c.label}</span>
                                    </div>
                                    {manage && !c.system && hasGroup(c.type) ?
                                        <Button variant="ghost" size={null} className={cn('cat-class', warn(c) && 'cat-warning')} onClick={() => start(c)}>{groupLabel(c)}{warn(c) && <CircleAlert className="size-3.5" />}</Button>
                                        : <span className={cn('cat-class',warn(c) && 'cat-warning')}>{groupLabel(c)}</span>}
                                    <div className="cat-usage">
                                        {usage(c) > 0 && <><div className="cat-track"><div className="h-full rounded-full bg-ob-act" style={{width: (usage(c) / max * 100) + '%'}} /></div><span>{usage(c).toLocaleString('id-ID')}</span></>}
                                        {!usage(c) && <span className="text-ob-ink-3" aria-label={t('Belum digunakan')}>—</span>}
                                    </div>
                                    <div className="cat-actions">{actions(c)}</div>
                                </li>)}
                            </ul>
                        </TooltipProvider> : <p className="py-5 text-center text-sm text-ob-ink-2">{active.children_count ? t('Tidak ada subkategori yang cocok.') : t('Belum ada subkategori')}</p>}
                        <div className="cat-add-bottom">{createSub}</div>
                    </section>
                </div>}
                <div className="mt-3 flex justify-end">
                    <Button variant="ghost" size="sm" onClick={() => setModal('feedback')}><MessageSquare className="size-4" />{t('Kirim Masukan')}</Button>
                </div>
            </div>
            <FeedbackDialog open={modal === 'feedback'} onOpenChange={open => !open && close()} />
            {manage && <TemplateDialog open={modal === 'template'} onOpenChange={open => !open && close()} />}
            {manage && <SaranGrupLrDialog open={modal === 'groups'} onOpenChange={open => !open && close()} />}
            <Dialog open={modal === 'list'} onOpenChange={open => !open && close()}>
                <DialogContent size="md">
                    <DialogHeader><DialogTitle>{t('Pilih kategori utama')}</DialogTitle></DialogHeader>
                    <div className="px-3 pb-3">{directory(true)}</div>
                </DialogContent>
            </Dialog>
            <Dialog open={modal === 'ai'} onOpenChange={open => !open && close()}>
                <DialogContent size="md">{modal === 'ai' && <Assistant onSelect={reveal} />}</DialogContent>
            </Dialog>
            <Dialog open={modal === 'form'} onOpenChange={open => !open && close()}>
                <DialogContent size="md" onCloseAutoFocus={e => {
                    if (focusBack.current?.isConnected) { e.preventDefault(); focusBack.current.focus({ preventScroll: true }); }
                }}>
                    <form onSubmit={save}>
                        <DialogHeader><DialogTitle>{editing ? parent ? t('Ubah subkategori') : t('Ubah kategori utama') : parent ? t('Tambah subkategori') : t('Tambah kategori utama')}</DialogTitle></DialogHeader>
                        <div className="space-y-4 px-5 py-5">
                            {parent && !editing && <div className="rounded-xl bg-ob-act/10 p-3 text-sm">
                                <p className="flex items-center gap-2 font-semibold text-ob-act [overflow-wrap:anywhere]"><Folder className="size-4 shrink-0" />{parent.label}</p>
                                <p className="mt-1 text-xs text-ob-ink-2">{t('Kategori utama')} · {t(types[parent.type])}</p>
                            </div>}
                            <Input autoFocus required maxLength={255} label={parent ? t('Nama subkategori') : t('Nama kategori utama')} value={form.data.label} onChange={e => form.setData('label', e.target.value)} error={form.errors.label}
                                placeholder={parent ? t('Contoh: Biaya kurir') : t('Contoh: Pelatihan')} />
                            {!parent && <Combobox label={t('Jenis transaksi')} value={form.data.type} disabled={!!editing?.children_count} clearable={false}
                                options={Object.entries(types).map(([value,label]) => ({value,label:t(label)}))}
                                onChange={value => form.setData({ ...form.data, type: String(value), pl_group: '' })} error={form.errors.type} />}
                            {editing && !editing.children_count && <Combobox label={t('Kategori utama')}
                                options={parentOptions.filter(p => p.type === form.data.type && p.id !== editing.id && !p.system).map(p => ({ value: p.id, label: p.label }))}
                                value={parent?.id ?? null} placeholder={t('Kategori mandiri')}
                                onChange={value => form.setData({ ...form.data, parent_id: value ? String(value) : '', pl_group: form.data.pl_group || parentOptions.find(p => p.id === value)?.pl_group || '' })}
                                error={form.errors.parent_id} />}
                            {!!groupOptions.length && <>
                                <Combobox label={t('Grup Laba Rugi (opsional)')} options={groupOptions} value={form.data.pl_group || null}
                                    onChange={v => form.setData('pl_group', v ? String(v) : '')} placeholder={t('Belum diklasifikasi')} clearable={!!editing || !parent?.pl_group} error={form.errors.pl_group} />
                                {!editing && (parent?.pl_group === form.data.pl_group || !parent && form.data.pl_group) && <p className="text-xs text-ob-ink-2">{parent ? t('Mengikuti kategori utama. Anda bisa memilih grup lain.') : t('Subkategori baru akan mengikuti grup ini.')}</p>}
                            </>}
                            {form.errors.parent_id && !editing && <p role="alert" className="text-sm text-ob-late">{form.errors.parent_id}</p>}
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="zinc" onClick={close}>{t('Batal')}</Button>
                            <Button type="submit" loading={form.processing} disabled={!form.data.label.trim()}>{editing ? t('Simpan Perubahan') : parent ? t('Simpan subkategori') : t('Simpan kategori utama')}</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
            {/* Delete confirm — unused category */}
            <ConfirmDialog
                open={!!deleteTarget && deleteUsageCount === 0}
                onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}
                title={t('Hapus Kategori')}
                description={deleteTarget ? t('Hapus kategori "{{name}}"?', { name: deleteTarget.label }) : ''}
                confirmLabel={t('Hapus')}
                loading={deleteProcessing}
                onConfirm={confirmDelete}
            />

            {/* Delete + reassign — category in use */}
            <Dialog open={!!deleteTarget && deleteUsageCount > 0} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
                <DialogContent size="md">
                    <DialogHeader>
                        <DialogTitle>{t('Hapus Kategori')}</DialogTitle>
                    </DialogHeader>
                    {deleteTarget && (
                        <div className="p-6 space-y-4">
                            <div className="flex gap-3 rounded-2xl border border-ob-wait/30 bg-ob-wait/12 p-3">
                                <TriangleAlert className="w-5 h-5 shrink-0 text-ob-wait mt-0.5" />
                                <div className="text-sm text-ob-ink">
                                    <p>
                                        <Trans
                                            i18nKey='Kategori <b>"{{name}}"</b> masih digunakan oleh:'
                                            values={{ name: deleteTarget.label }}
                                            components={{ b: <span className="font-medium" /> }}
                                        />
                                    </p>
                                    <ul className="mt-1 list-disc list-inside text-ob-ink-2">
                                        {deleteTarget.transactions_count > 0 && (
                                            <li>{t('{{count}} transaksi', { count: deleteTarget.transactions_count })}</li>
                                        )}
                                        {deleteTarget.fund_request_items_count > 0 && (
                                            <li>{t('{{count}} item pengajuan dana', { count: deleteTarget.fund_request_items_count })}</li>
                                        )}
                                        {deleteTarget.reimbursements_count > 0 && (
                                            <li>{t('{{count}} reimbursement', { count: deleteTarget.reimbursements_count })}</li>
                                        )}
                                    </ul>
                                    <p className="mt-1">
                                        {t('Pilih kategori pengganti — semua data di atas akan dipindahkan ke sana sebelum kategori ini dihapus.')}
                                    </p>
                                </div>
                            </div>
                            <Combobox
                                label={t('Pindahkan ke Kategori *')}
                                options={reassignTargetOptions}
                                value={reassignToId}
                                onChange={(v) => setReassignToId(v ? Number(v) : null)}
                                placeholder={t('Pilih kategori pengganti')}
                            />
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="zinc" size="sm" onClick={() => setDeleteTarget(null)}>{t('Batal')}</Button>
                        <Button
                            variant="red"
                            size="sm"
                            onClick={confirmDelete}
                            disabled={deleteProcessing || !reassignToId}
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                            {t('Pindahkan & Hapus')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

TransactionCategoriesIndex.layout = (page: React.ReactNode) => <AppLayout showFloatingFeedbackButton={false}>{page}</AppLayout>;
