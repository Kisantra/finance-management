import { Head, router, useForm, usePage } from '@inertiajs/react';
import { toast } from 'sonner';
import {
    FolderOpen,
    FolderTree,
    GitBranch,
    Layers,
    LayoutTemplate,
    Pencil,
    Plus,
    Search,
    TriangleAlert,
    Trash2,
    X,
} from 'lucide-react';
import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable, type ColumnDef } from '@/components/shared/data-table';
import { PageHeader } from '@/components/shared/page-header';
import { StatsCard } from '@/components/shared/stats-card';
import { TutorialButton } from '@/components/tutorial/tutorial-button';
import { useCan } from '@/hooks/use-can';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import { cn, toastErrors } from '@/lib/utils';
import type { SharedProps } from '@/types';
import { PL_GROUP_CONFIG } from '@/lib/pl-groups';
import { TemplateDialog } from './components/template-dialog';
import { t, tk, Trans } from '@/i18n';

/* ─────────────────────────────────── types ─── */

interface Category {
    id: number;
    type: string;
    pl_group: string | null;
    label: string;
    parent_id: number | null;
    parent_label: string | null;
    transactions_count: number;
    children_count: number;
    fund_request_items_count: number;
    reimbursements_count: number;
}

interface ParentOption {
    id: number;
    label: string;
    type: string;
    pl_group?: string | null;
}

interface PaginatedCategories {
    data: Category[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
}

interface Stats {
    total: number;
    parents: number;
    children: number;
    unclassified: number;
}

interface Filters {
    search?: string;
    type?: string;
    pl_status?: string;
    per_page?: number;
}

interface Props extends SharedProps {
    categories: PaginatedCategories;
    stats: Stats;
    parentOptions: ParentOption[];
    reassignOptions: ParentOption[];
    filters: Filters;
}

/* ─────────────────────────────────── helpers ─── */

// Pendanaan bernada netral (outline), sama dengan penanda Pendanaan di Arus Kas: ia jenis uang yang
// tidak masuk Laba Rugi, bukan arah keluar — oranye (ob-neg) dulu membacanya seperti pengeluaran.
const TYPE_CONFIG: Record<string, { label: string; color: 'green' | 'red' | 'blue' | 'purple' | 'orange' | 'outline' }> = {
    income: { label: tk('Pemasukan'), color: 'green' },
    expense: { label: tk('Pengeluaran'), color: 'red' },
    financing: { label: tk('Pendanaan'), color: 'outline' },
    transfer: { label: tk('Transfer'), color: 'purple' },
    adjustment: { label: tk('Penyesuaian'), color: 'blue' },
};

/* ─────────────────────────────────── category form ─── */

type CategoryFormField = 'type' | 'pl_group' | 'label' | 'parent_id';

interface CategoryFormProps {
    form: {
        data: { type: string; pl_group: string; label: string; parent_id: string };
        errors: Partial<Record<CategoryFormField, string>>;
        processing: boolean;
        setData(key: CategoryFormField, value: string): void;
    };
    parentOptions: ParentOption[];
    onCancel: () => void;
    title: string;
    submitLabel: string;
}

function CategoryForm({ form, parentOptions, onCancel, title, submitLabel }: CategoryFormProps) {
    const availableParents = parentOptions.filter((p) => p.type === form.data.type);
    const plGroupOptions = Object.entries(PL_GROUP_CONFIG)
        .filter(([, cfg]) => cfg.type === form.data.type)
        .map(([val, cfg]) => ({ value: val, label: t(cfg.label) }));

    return (
        <>
            <DialogHeader>
                <div className="flex items-center gap-4 py-2">
                    <div className="h-12 w-12 bg-ob-act/12 rounded-xl flex items-center justify-center shrink-0">
                        <FolderTree className="w-6 h-6 text-ob-act" />
                    </div>
                    <div>
                        <DialogTitle className="text-xl font-bold text-ob-ink">{title}</DialogTitle>
                        <p className="text-sm text-ob-ink-2">{t('Tipe, nama, dan induk kategori')}</p>
                    </div>
                </div>
            </DialogHeader>

            <div className="px-6 py-4 space-y-4">
                <SegmentedControl
                    label={t('Tipe *')}
                    value={form.data.type}
                    onChange={(val) => { form.setData('type', val); form.setData('parent_id', ''); form.setData('pl_group', ''); }}
                    columns={2}
                    error={form.errors.type}
                    options={Object.entries(TYPE_CONFIG).map(([val, cfg]) => ({
                        value: val,
                        label: t(cfg.label),
                        activeClassName: 'border-ob-act-fill bg-ob-act/12 text-ob-act',
                    }))}
                />

                <Input
                    label={t('Nama Kategori *')}
                    value={form.data.label}
                    onChange={(e) => form.setData('label', e.target.value)}
                    error={form.errors.label}
                    placeholder={t('Contoh: Gaji Karyawan')}
                />

                {plGroupOptions.length > 0 && (
                    <Combobox
                        label={t('Grup Laba Rugi (opsional)')}
                        options={plGroupOptions}
                        value={form.data.pl_group || null}
                        onChange={(v) => form.setData('pl_group', v != null ? String(v) : '')}
                        placeholder={t('Belum diklasifikasi')}
                        error={form.errors.pl_group}
                    />
                )}

                {availableParents.length > 0 && (
                    <Combobox
                        label={t('Kategori induk (opsional)')}
                        options={availableParents.map((p) => ({ value: p.id, label: p.label }))}
                        value={form.data.parent_id ? Number(form.data.parent_id) : null}
                        onChange={(v) => {
                            form.setData('parent_id', v != null ? String(v) : '');
                            // Grup L/R kosong ikut induknya (sama dengan server); pilihan pengguna tidak ditimpa.
                            const induk = availableParents.find((p) => p.id === Number(v));
                            if (!form.data.pl_group && induk?.pl_group) form.setData('pl_group', induk.pl_group);
                        }}
                        placeholder={t('Tanpa induk')}
                        error={form.errors.parent_id}
                    />
                )}
            </div>

            <DialogFooter>
                <Button variant="zinc" onClick={onCancel} disabled={form.processing} className="w-full sm:w-auto order-2 sm:order-1">
                    {t('Batal')}
                </Button>
                <Button type="submit" variant="primary" loading={form.processing} className="w-full sm:w-auto order-1 sm:order-2">
                    {submitLabel}
                </Button>
            </DialogFooter>
        </>
    );
}

/* ─────────────────────────────────── main page ─── */

export default function TransactionCategoriesIndex() {
    const { categories, stats, parentOptions, reassignOptions, filters } = usePage<Props>().props;
    const { can } = useCan();

    const [search, setSearch] = React.useState(filters.search ?? '');
    const [typeFilter, setTypeFilter] = React.useState(filters.type ?? '');
    const [plStatus, setPlStatus] = React.useState(filters.pl_status ?? '');

    const [createOpen, setCreateOpen] = React.useState(false);
    const [templateOpen, setTemplateOpen] = React.useState(false);
    const [editTarget, setEditTarget] = React.useState<Category | null>(null);
    const [deleteTarget, setDeleteTarget] = React.useState<Category | null>(null);

    /* filter debounce — skip initial mount to avoid double request */
    const isMounted = React.useRef(false);
    React.useEffect(() => {
        if (!isMounted.current) { isMounted.current = true; return; }
        const timer = setTimeout(() => {
            router.get(companyUrl('/transaction-categories'), { search: search || undefined, type: typeFilter || undefined, pl_status: plStatus || undefined, per_page: filters.per_page }, { preserveState: true, replace: true });
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    function handleTypeFilter(val: string) {
        setTypeFilter(val);
        router.get(companyUrl('/transaction-categories'), { search: search || undefined, type: val || undefined, pl_status: plStatus || undefined, per_page: filters.per_page }, { preserveState: true, replace: true });
    }

    function toggleUnclassified() {
        const next = plStatus === 'unclassified' ? '' : 'unclassified';
        setPlStatus(next);
        router.get(companyUrl('/transaction-categories'), { search: search || undefined, type: typeFilter || undefined, pl_status: next || undefined, per_page: filters.per_page }, { preserveState: true, replace: true });
    }

    /* ── Create form ── */
    const createForm = useForm({ type: '', pl_group: '', label: '', parent_id: '' });

    function submitCreate(e: React.FormEvent) {
        e.preventDefault();
        createForm.post(companyUrl('/transaction-categories'), {
            onSuccess: () => { setCreateOpen(false); createForm.reset(); toast.success(t('Kategori berhasil ditambahkan.')); },
            onError: (errs) => toastErrors(errs, 'CreateCategory'),
        });
    }

    /* ── Edit form ── */
    const editForm = useForm({ type: '', pl_group: '', label: '', parent_id: '' });

    function openEdit(cat: Category) {
        editForm.setData({ type: cat.type, pl_group: cat.pl_group ?? '', label: cat.label, parent_id: cat.parent_id ? String(cat.parent_id) : '' });
        setEditTarget(cat);
    }

    function submitEdit(e: React.FormEvent) {
        e.preventDefault();
        if (!editTarget) return;
        editForm.put(companyUrl(`/transaction-categories/${editTarget.id}`), {
            onSuccess: () => { setEditTarget(null); toast.success(t('Kategori berhasil diperbarui.')); },
            onError: (errs) => toastErrors(errs, 'UpdateCategory'),
        });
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

    const columns: ColumnDef<Category, unknown>[] = [
        {
            id: 'type',
            header: t('Tipe'),
            cell: ({ row }) => {
                const cat = row.original;
                const cfg = TYPE_CONFIG[cat.type];
                return <Badge variant={cfg?.color ?? 'blue'}>{cfg ? t(cfg.label) : cat.type}</Badge>;
            },
        },
        {
            id: 'label',
            header: t('Nama'),
            cell: ({ row }) => {
                const cat = row.original;
                return (
                    <span className="font-medium text-ob-ink">
                        {cat.parent_label && <span className="text-ob-ink-3 font-normal mr-1">↳</span>}
                        {cat.label}
                        {cat.children_count > 0 && (
                            <span className="ml-2 text-xs text-ob-ink-3">{t('({{count}} sub)', { count: cat.children_count })}</span>
                        )}
                    </span>
                );
            },
        },
        {
            id: 'parent',
            header: t('Induk'),
            cell: ({ row }) => <span className="text-ob-ink-2">{row.original.parent_label ?? <span className="text-xs text-ob-ink-3">—</span>}</span>,
        },
        {
            id: 'pl_group',
            header: t('Grup L/R'),
            cell: ({ row }) => {
                const cat = row.original;
                if (cat.pl_group) {
                    return <Badge variant="zinc">{PL_GROUP_CONFIG[cat.pl_group] ? t(PL_GROUP_CONFIG[cat.pl_group].label) : cat.pl_group}</Badge>;
                }
                return cat.type === 'financing'
                    ? <span className="text-xs text-ob-ink-3">{t('Tidak masuk Laba Rugi')}</span>
                    : <span className="text-xs text-ob-ink-3">—</span>;
            },
        },
        {
            id: 'usage',
            header: t('Digunakan'),
            cell: ({ row }) => {
                const cat = row.original;
                const usage = cat.transactions_count + cat.fund_request_items_count + cat.reimbursements_count;
                return usage > 0 ? (
                    <Badge variant="green">{t('{{count}} pemakaian', { count: usage })}</Badge>
                ) : (
                    <span className="text-xs text-ob-ink-3">{t('Belum digunakan')}</span>
                );
            },
        },
        {
            id: 'actions',
            header: t('Aksi'),
            cell: ({ row }) => {
                const cat = row.original;
                return (
                    <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => openEdit(cat)} />
                        {cat.children_count > 0 ? (
                            <TooltipProvider delayDuration={0}>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <span tabIndex={0}>
                                            <Button variant="ghost" size="icon-sm" icon={<Trash2 className="h-3.5 w-3.5 text-ob-late" />} disabled />
                                        </span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        {t('Hapus atau pindahkan {{count}} subkategori terlebih dahulu', { count: cat.children_count })}
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        ) : (
                            <Button variant="ghost" size="icon-sm" icon={<Trash2 className="h-3.5 w-3.5 text-ob-late" />} onClick={() => openDelete(cat)} />
                        )}
                    </div>
                );
            },
        },
    ];

    return (
        <>
            <Head title={t('Kategori Transaksi', { context: 'menu' })} />

            <div className="space-y-6">
                <PageHeader
                    title={t('Kategori Transaksi', { context: 'menu' })}
                    description={t('Kelola kategori pemasukan, pengeluaran, dan transfer')}
                    action={
                        <div className="flex flex-wrap items-center gap-2">
                            <TutorialButton slug="transaction-categories" />
                            {can('manage categories') && (
                                <Button variant="outline" size="md" icon={<LayoutTemplate className="h-4 w-4" />} onClick={() => setTemplateOpen(true)}>
                                    {t('Pakai Template')}
                                </Button>
                            )}
                            <Button variant="primary" size="md" icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                                {t('Tambah Kategori')}
                            </Button>
                        </div>
                    }
                />

                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <StatsCard label={t('Total Kategori')} value={stats.total} icon={<Layers className="w-6 h-6" />} color="blue" />
                    <StatsCard label={t('Kategori induk')} value={stats.parents} icon={<FolderOpen className="w-6 h-6" />} color="green" />
                    <StatsCard label={t('Subkategori')} value={stats.children} icon={<GitBranch className="w-6 h-6" />} color="purple" />
                    <StatsCard label={t('Belum diklasifikasi')} value={stats.unclassified} icon={<TriangleAlert className="w-6 h-6" />} color={stats.unclassified > 0 ? 'red' : 'green'} />
                </div>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3 items-end">
                    <div className="w-full sm:w-64">
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={t('Cari kategori...')}
                            icon={<Search className="h-4 w-4" />}
                            iconRight={search ? (
                                <Button type="button" variant="ghost" size={null} className="h-auto rounded p-0 hover:bg-transparent" onClick={() => setSearch('')}>
                                    <X className="h-3.5 w-3.5" />
                                </Button>
                            ) : undefined}
                        />
                    </div>

                    <div className="w-full sm:w-48">
                        <Combobox
                            options={Object.entries(TYPE_CONFIG).map(([val, cfg]) => ({ value: val, label: t(cfg.label) }))}
                            value={typeFilter || null}
                            onChange={(v) => handleTypeFilter(v != null ? String(v) : '')}
                            placeholder={t('Semua Tipe')}
                        />
                    </div>

                    <Button
                        variant={plStatus === 'unclassified' ? 'red' : 'outline'}
                        size="sm"
                        icon={<TriangleAlert className="h-4 w-4" />}
                        onClick={toggleUnclassified}
                        className="shrink-0"
                    >
                        {t('Belum diklasifikasi')}
                    </Button>

                    <span className="text-sm text-ob-ink-2 shrink-0 pb-0.5">
                        {t('{{from}}–{{to}} dari {{total}}', { from: categories.from ?? 0, to: categories.to ?? 0, total: categories.total })}
                    </span>
                </div>

                {/* Table */}
                <div className="rounded-3xl border border-ob-line bg-ob-card overflow-hidden">
                    <DataTable columns={columns} data={categories.data} emptyMessage={t('Belum ada kategori')} className="space-y-0 px-2" />

                    {categories.last_page > 1 && (
                        <div className="flex items-center justify-between px-4 py-3 border-t border-ob-line">
                            <span className="text-sm text-ob-ink-2">
                                {t('Halaman {{current}} dari {{last}}', { current: categories.current_page, last: categories.last_page })}
                            </span>
                            <div className="flex gap-2">
                                <Button variant="outline" size="sm" disabled={categories.current_page <= 1}
                                    onClick={() => router.get(companyUrl('/transaction-categories'), { ...filters, page: categories.current_page - 1 }, { preserveState: true })}>
                                    {t('Sebelumnya')}
                                </Button>
                                <Button variant="outline" size="sm" disabled={categories.current_page >= categories.last_page}
                                    onClick={() => router.get(companyUrl('/transaction-categories'), { ...filters, page: categories.current_page + 1 }, { preserveState: true })}>
                                    {t('Berikutnya')}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Pakai Template — pratinjau dimuat saat dialog dibuka */}
            {can('manage categories') && <TemplateDialog open={templateOpen} onOpenChange={setTemplateOpen} />}

            {/* Create modal */}
            <Dialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o) createForm.reset(); }}>
                <DialogContent size="md">
                    <form onSubmit={submitCreate}>
                        <CategoryForm form={createForm} parentOptions={parentOptions} onCancel={() => { setCreateOpen(false); createForm.reset(); }} title={t('Tambah Kategori')} submitLabel={t('Simpan Kategori')} />
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit modal */}
            <Dialog open={!!editTarget} onOpenChange={(o) => { if (!o) setEditTarget(null); }}>
                <DialogContent size="md">
                    <form onSubmit={submitEdit}>
                        <CategoryForm form={editForm} parentOptions={parentOptions} onCancel={() => setEditTarget(null)} title={t('Ubah Kategori')} submitLabel={t('Perbarui Kategori')} />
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

TransactionCategoriesIndex.layout = (page: React.ReactNode) => <AppLayout>{page}</AppLayout>;
