import { Head, router, useForm, usePage } from '@inertiajs/react';
import { toast } from 'sonner';
import {
    BarChart3,
    DollarSign,
    Pencil,
    Plus,
    Search,
    Tag,
    Trash2,
    TrendingUp,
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
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { CurrencyInput } from '@/components/shared/currency-input';
import { DataTable, type ColumnDef } from '@/components/shared/data-table';
import { PageHeader } from '@/components/shared/page-header';
import { StatsCard } from '@/components/shared/stats-card';
import { TutorialButton } from '@/components/tutorial/tutorial-button';
import { t, tk } from '@/i18n';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import { formatCurrency, toastErrors } from '@/lib/utils';
import type { SharedProps } from '@/types';

/* ─────────────────────────────────── types ─── */

interface Service {
    id: number;
    name: string;
    type: string;
    price: number;
    created_at: string | null;
}

interface PaginatedServices {
    data: Service[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
}

interface Stats {
    total: number;
    avg_price: number;
    highest_price: number;
    by_type: Record<string, number>;
}

interface Filters {
    search?: string;
    type?: string;
    per_page?: number;
    sort?: string;
    direction?: string;
}

interface Props extends SharedProps {
    services: PaginatedServices;
    stats: Stats;
    types: string[];
    filters: Filters;
}

/* ─────────────────────────────────── helpers ─── */

/**
 * Kategori layanan = kode yang DISIMPAN (ServiceController::TYPES) sekaligus teks Indonesianya, jadi
 * kodenya adalah kunci terjemahan: tampilkan t(kode), simpan & saring tetap memakai kode. tk() menandai
 * keempat kode supaya pemindai ikut memeriksa kamusnya.
 */
const TYPE_COLORS: Record<string, 'blue' | 'green' | 'purple' | 'yellow'> = {
    [tk('Perizinan')]: 'blue',
    [tk('Administrasi Perpajakan')]: 'green',
    [tk('Digital Marketing')]: 'purple',
    [tk('Sistem Digital')]: 'yellow',
};

/** Opsi Combobox kategori: value = kode, label = terjemahannya. */
const typeOptions = (types: string[]) => types.map((type) => ({ value: type, label: t(type) }));

/* ─────────────────────────────────── service form ─── */

interface ServiceFormProps {
    form: {
        data: { name: string; type: string; price: number };
        errors: Partial<Record<'name' | 'type' | 'price', string>>;
        processing: boolean;
        setData(key: 'name' | 'type' | 'price', value: string | number): void;
    };
    types: string[];
    onCancel: () => void;
    title: string;
    submitLabel: string;
}

function ServiceForm({ form, types, onCancel, title, submitLabel }: ServiceFormProps) {
    return (
        <>
            <DialogHeader>
                <div className="flex items-center gap-4 py-2">
                    <div className="h-12 w-12 bg-ob-pos/12 rounded-xl flex items-center justify-center shrink-0">
                        <Tag className="w-6 h-6 text-ob-pos" />
                    </div>
                    <div>
                        <DialogTitle className="text-xl font-bold text-ob-ink">{title}</DialogTitle>
                        <p className="text-sm text-ob-ink-2">{t('Nama, kategori, dan harga layanan')}</p>
                    </div>
                </div>
            </DialogHeader>

            <div className="px-6 py-4 space-y-4">
                <Input
                    label={t('Nama Layanan *')}
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    error={form.errors.name}
                    placeholder={t('Contoh: Pembuatan NPWP Badan')}
                />

                <Combobox
                    label={t('Kategori *')}
                    options={typeOptions(types)}
                    value={form.data.type || null}
                    onChange={(v) => form.setData('type', v != null ? String(v) : '')}
                    placeholder={t('Pilih Kategori')}
                    clearable={false}
                    error={form.errors.type}
                />

                <CurrencyInput
                    label={t('Harga *')}
                    value={form.data.price}
                    onChange={(v) => form.setData('price', v)}
                    error={form.errors.price}
                />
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

export default function ServicesIndex() {
    const { services, stats, types, filters } = usePage<Props>().props;

    const [search, setSearch] = React.useState(filters.search ?? '');
    const [typeFilter, setTypeFilter] = React.useState(filters.type ?? '');

    const [createOpen, setCreateOpen] = React.useState(false);
    const [editTarget, setEditTarget] = React.useState<Service | null>(null);
    const [deleteTarget, setDeleteTarget] = React.useState<Service | null>(null);

    /* filter debounce — skip initial mount to avoid double request */
    const isMounted = React.useRef(false);
    React.useEffect(() => {
        if (!isMounted.current) { isMounted.current = true; return; }
        const timer = setTimeout(() => {
            router.get(companyUrl('/services'), { search: search || undefined, type: typeFilter || undefined, per_page: filters.per_page }, { preserveState: true, replace: true });
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    function handleTypeFilter(val: string) {
        setTypeFilter(val);
        router.get(companyUrl('/services'), { search: search || undefined, type: val || undefined, per_page: filters.per_page }, { preserveState: true, replace: true });
    }

    /* ── Create form ── */
    const createForm = useForm({ name: '', type: '', price: 0 });

    function submitCreate(e: React.FormEvent) {
        e.preventDefault();
        createForm.post(companyUrl('/services'), {
            onSuccess: () => { setCreateOpen(false); createForm.reset(); toast.success(t('Layanan berhasil ditambahkan.')); },
            onError: (errs) => toastErrors(errs, 'CreateService'),
        });
    }

    /* ── Edit form ── */
    const editForm = useForm({ name: '', type: '', price: 0 });

    function openEdit(s: Service) {
        editForm.setData({ name: s.name, type: s.type, price: s.price });
        setEditTarget(s);
    }

    function submitEdit(e: React.FormEvent) {
        e.preventDefault();
        if (!editTarget) return;
        editForm.put(companyUrl(`/services/${editTarget.id}`), {
            onSuccess: () => { setEditTarget(null); toast.success(t('Layanan berhasil diperbarui.')); },
            onError: (errs) => toastErrors(errs, 'UpdateService'),
        });
    }

    /* ── Delete ── */
    const deleteForm = useForm({});

    function confirmDelete() {
        if (!deleteTarget) return;
        deleteForm.delete(companyUrl(`/services/${deleteTarget.id}`), {
            onSuccess: () => { setDeleteTarget(null); toast.success(t('Layanan berhasil dihapus.')); },
            onError: (errs) => toastErrors(errs, 'DeleteService'),
        });
    }

    const activeFilters = [search, typeFilter].filter(Boolean).length;

    const columns: ColumnDef<Service, unknown>[] = [
        { id: 'name', header: t('Nama Layanan'), cell: ({ row }) => <span className="font-medium text-ob-ink">{row.original.name}</span> },
        {
            id: 'type',
            header: t('Kategori'),
            cell: ({ row }) => <Badge variant={TYPE_COLORS[row.original.type] ?? 'blue'}>{t(row.original.type)}</Badge>,
        },
        { id: 'price', header: t('Harga'), cell: ({ row }) => <span className="font-medium text-ob-ink">{formatCurrency(row.original.price)}</span> },
        { id: 'created_at', header: t('Dibuat'), cell: ({ row }) => <span className="text-xs text-ob-ink-2">{row.original.created_at}</span> },
        {
            id: 'actions',
            header: t('Aksi'),
            cell: ({ row }) => (
                <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon-sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => openEdit(row.original)} aria-label={t('Ubah Layanan')} />
                    <Button variant="ghost" size="icon-sm" icon={<Trash2 className="h-3.5 w-3.5 text-ob-late" />} onClick={() => setDeleteTarget(row.original)} aria-label={t('Hapus Layanan')} />
                </div>
            ),
        },
    ];

    return (
        <>
            <Head title={t('Layanan', { context: 'menu' })} />

            <div className="space-y-6">
                {/* Header */}
                <PageHeader
                    title={t('Layanan', { context: 'menu' })}
                    description={t('Katalog layanan dan harga')}
                    action={
                        <div className="flex items-center gap-2">
                            <TutorialButton slug="services" />
                            <Button variant="primary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                                {t('Tambah Layanan')}
                            </Button>
                        </div>
                    }
                />

                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <StatsCard label={t('Total Layanan')} value={stats.total} icon={<Tag className="w-6 h-6" />} color="blue" />
                    <StatsCard label={t('Rata-rata Harga')} value={formatCurrency(stats.avg_price)} icon={<BarChart3 className="w-6 h-6" />} color="green" />
                    <StatsCard label={t('Harga Tertinggi')} value={formatCurrency(stats.highest_price)} icon={<TrendingUp className="w-6 h-6" />} color="purple" />
                </div>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3 items-end">
                    <div className="w-full sm:w-64">
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={t('Cari layanan...')}
                            icon={<Search className="h-4 w-4" />}
                            iconRight={search ? (
                                <Button type="button" variant="ghost" size={null} className="h-auto rounded p-0 hover:bg-transparent" onClick={() => setSearch('')} aria-label={t('Hapus pencarian')}>
                                    <X className="h-3.5 w-3.5" />
                                </Button>
                            ) : undefined}
                        />
                    </div>

                    <div className="w-full sm:w-52">
                        <Combobox
                            options={typeOptions(types)}
                            value={typeFilter || null}
                            onChange={(v) => handleTypeFilter(v != null ? String(v) : '')}
                            placeholder={t('Semua Kategori')}
                        />
                    </div>

                    <span className="text-sm text-ob-ink-2 shrink-0 pb-0.5">
                        {t('{{from}}–{{to}} dari {{total}}', { from: services.from ?? 0, to: services.to ?? 0, total: services.total })}
                    </span>
                </div>

                {/* Table */}
                <div className="rounded-3xl border border-ob-line bg-ob-card overflow-hidden">
                    <DataTable columns={columns} data={services.data} emptyMessage={t('Belum ada layanan')} className="space-y-0 px-2" />

                    {services.last_page > 1 && (
                        <div className="flex items-center justify-between px-4 py-3 border-t border-ob-line">
                            <span className="text-sm text-ob-ink-2">
                                {t('Halaman {{page}} dari {{pages}}', { page: services.current_page, pages: services.last_page })}
                            </span>
                            <div className="flex gap-2">
                                <Button variant="outline" size="sm" disabled={services.current_page <= 1}
                                    onClick={() => router.get(companyUrl('/services'), { ...filters, page: services.current_page - 1 }, { preserveState: true })}>
                                    {t('Sebelumnya')}
                                </Button>
                                <Button variant="outline" size="sm" disabled={services.current_page >= services.last_page}
                                    onClick={() => router.get(companyUrl('/services'), { ...filters, page: services.current_page + 1 }, { preserveState: true })}>
                                    {t('Berikutnya')}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Create modal */}
            <Dialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o) createForm.reset(); }}>
                <DialogContent size="md">
                    <form onSubmit={submitCreate}>
                        <ServiceForm form={createForm} types={types} onCancel={() => { setCreateOpen(false); createForm.reset(); }} title={t('Tambah Layanan')} submitLabel={t('Simpan Layanan')} />
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit modal */}
            <Dialog open={!!editTarget} onOpenChange={(o) => { if (!o) setEditTarget(null); }}>
                <DialogContent size="md">
                    <form onSubmit={submitEdit}>
                        <ServiceForm form={editForm} types={types} onCancel={() => setEditTarget(null)} title={t('Ubah Layanan')} submitLabel={t('Perbarui Layanan')} />
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete confirm */}
            <ConfirmDialog
                open={!!deleteTarget}
                onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}
                title={t('Hapus Layanan')}
                description={deleteTarget ? t('Apakah Anda yakin ingin menghapus "{{name}}"?', { name: deleteTarget.name }) : ''}
                confirmLabel={t('Hapus Layanan')}
                loading={deleteForm.processing}
                onConfirm={confirmDelete}
            />
        </>
    );
}

ServicesIndex.layout = (page: React.ReactNode) => <AppLayout>{page}</AppLayout>;
