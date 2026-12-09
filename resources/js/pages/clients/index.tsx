import { Head, router, useForm, usePage } from '@inertiajs/react';
import { toast } from 'sonner';
import {
    Building2,
    Mail,
    MapPin,
    Pencil,
    Phone,
    Plus,
    Search,
    Trash2,
    User,
    Users,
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
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable, type ColumnDef } from '@/components/shared/data-table';
import { FormSection } from '@/components/shared/form-section';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { StatsCard } from '@/components/shared/stats-card';
import { TutorialButton } from '@/components/tutorial/tutorial-button';
import { t } from '@/i18n';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import { cn, formatCurrency, toastErrors } from '@/lib/utils';
import type { SharedProps } from '@/types';

/* ─────────────────────────────────── types ─── */

interface Client {
    id: number;
    name: string;
    alias: string | null;
    /** Kode di nomor invoice: alias, atau inisial nama bila alias kosong (InvoiceNumberService::clientCode). */
    invoice_code: string;
    type: 'individual' | 'company';
    email: string | null;
    NPWP: string | null;
    KPP: string | null;
    EFIN: string | null;
    status: 'Active' | 'Inactive';
    account_representative: string | null;
    ar_phone_number: string | null;
    person_in_charge: string | null;
    address: string | null;
    invoices_count: number;
    total_invoice_amount: number;
    paid_invoice_amount: number;
}

interface PaginatedClients {
    data: Client[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
}

interface Stats {
    total: number;
    active: number;
    individual: number;
    company: number;
}

interface Filters {
    search?: string;
    type?: string;
    status?: string;
    per_page?: number;
    sort?: string;
    direction?: string;
}

interface Props extends SharedProps {
    clients: PaginatedClients;
    stats: Stats;
    filters: Filters;
}

/* ─────────────────────────────────── blank form ─── */

const blankForm = {
    name: '',
    alias: '',
    type: 'individual' as 'individual' | 'company',
    email: '',
    NPWP: '',
    KPP: '',
    EFIN: '',
    status: 'Active' as 'Active' | 'Inactive',
    account_representative: '',
    ar_phone_number: '',
    person_in_charge: '',
    address: '',
};

/* ─────────────────────────────────── client form ─── */

function ClientForm({
    data,
    setData,
    errors,
    processing,
    onCancel,
    title,
    submitLabel,
}: {
    data: typeof blankForm;
    setData: (field: keyof typeof blankForm, value: string) => void;
    errors: Partial<Record<keyof typeof blankForm, string>>;
    processing: boolean;
    onCancel: () => void;
    title: string;
    submitLabel: string;
}) {
    return (
        <>
            <DialogHeader>
                <div className="flex items-center gap-4 py-2">
                    <div className="h-12 w-12 bg-ob-act/12 rounded-xl flex items-center justify-center shrink-0">
                        <Users className="w-6 h-6 text-ob-act" />
                    </div>
                    <div>
                        <DialogTitle className="text-xl font-bold text-ob-ink">
                            {title}
                        </DialogTitle>
                        <p className="text-sm text-ob-ink-2">
                            {t('Informasi klien dan kontak')}
                        </p>
                    </div>
                </div>
            </DialogHeader>

            <div className="px-6 py-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Left column */}
                    <FormSection title={t('Informasi Dasar')}>
                        <Input
                            label={t('Nama Klien *')}
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            error={errors.name}
                            placeholder={t('PT. Nama Perusahaan / Nama Individu')}
                        />

                        <Input
                            label={t('Alias')}
                            value={data.alias}
                            onChange={(e) => setData('alias', e.target.value.toUpperCase())}
                            error={errors.alias}
                            maxLength={10}
                            placeholder={t('Mis. SMA')}
                            hint={t('Kode klien di nomor invoice, mis. 001/INV/KSN-SMA/I/2026. Huruf dan angka, maks. 10. Kosongkan untuk memakai inisial nama.')}
                        />

                        <SegmentedControl
                            label={t('Tipe Klien *')}
                            value={data.type}
                            onChange={(kind) => setData('type', kind)}
                            columns={2}
                            error={errors.type}
                            options={[
                                { value: 'individual', label: t('Individu'), icon: <User className="h-4 w-4" />, activeClassName: 'border-ob-act-fill bg-ob-act/12 text-ob-act' },
                                { value: 'company', label: t('Perusahaan'), icon: <Building2 className="h-4 w-4" />, activeClassName: 'border-ob-act-fill bg-ob-act/12 text-ob-act' },
                            ]}
                        />

                        <SegmentedControl
                            label={t('Status *')}
                            value={data.status}
                            onChange={(status) => setData('status', status)}
                            columns={2}
                            error={errors.status}
                            options={[
                                { value: 'Active', label: t('Aktif'), activeClassName: 'border-ob-pos/30 bg-ob-pos/12 text-ob-pos' },
                                { value: 'Inactive', label: t('Tidak Aktif'), activeClassName: 'border-ob-late/30 bg-ob-late/12 text-ob-late' },
                            ]}
                        />

                        <Input
                            label={t('Email')}
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            error={errors.email}
                            icon={<Mail className="h-4 w-4" />}
                            placeholder="email@perusahaan.com"
                        />

                        <Input
                            label={t('Alamat')}
                            value={data.address}
                            onChange={(e) => setData('address', e.target.value)}
                            error={errors.address}
                            icon={<MapPin className="h-4 w-4" />}
                            placeholder={t('Alamat lengkap')}
                        />
                    </FormSection>

                    {/* Right column */}
                    <FormSection title={t('Data Pajak & Kontak')}>
                        <Input
                            label={t('NPWP')}
                            value={data.NPWP}
                            onChange={(e) => setData('NPWP', e.target.value)}
                            error={errors.NPWP}
                            placeholder="XX.XXX.XXX.X-XXX.XXX"
                        />

                        <Input
                            label={t('KPP')}
                            value={data.KPP}
                            onChange={(e) => setData('KPP', e.target.value)}
                            error={errors.KPP}
                            placeholder={t('Kode KPP')}
                        />

                        <Input
                            label={t('EFIN')}
                            value={data.EFIN}
                            onChange={(e) => setData('EFIN', e.target.value)}
                            error={errors.EFIN}
                            placeholder={t('Electronic Filing Identification Number')}
                        />

                        <Input
                            label={t('PIC (Penanggung Jawab)')}
                            value={data.person_in_charge}
                            onChange={(e) => setData('person_in_charge', e.target.value)}
                            error={errors.person_in_charge}
                            placeholder={t('Nama PIC')}
                        />

                        <Input
                            label={t('Account Representative')}
                            value={data.account_representative}
                            onChange={(e) => setData('account_representative', e.target.value)}
                            error={errors.account_representative}
                            placeholder={t('Nama AR')}
                        />

                        <Input
                            label={t('No. HP AR')}
                            value={data.ar_phone_number}
                            onChange={(e) => setData('ar_phone_number', e.target.value)}
                            error={errors.ar_phone_number}
                            icon={<Phone className="h-4 w-4" />}
                            placeholder="08xx-xxxx-xxxx"
                        />
                    </FormSection>
                </div>
            </div>

            <DialogFooter>
                <Button variant="zinc" onClick={onCancel} disabled={processing} className="w-full sm:w-auto order-2 sm:order-1">
                    {t('Batal')}
                </Button>
                <Button type="submit" variant="primary" loading={processing} className="w-full sm:w-auto order-1 sm:order-2">
                    {submitLabel}
                </Button>
            </DialogFooter>
        </>
    );
}

/* ─────────────────────────────────── main page ─── */

export default function ClientsIndex() {
    const { clients, stats, filters } = usePage<Props>().props;

    const [search, setSearch] = React.useState(filters.search ?? '');
    const [typeFilter, setTypeFilter] = React.useState(filters.type ?? '');
    const [statusFilter, setStatusFilter] = React.useState(filters.status ?? '');

    const [createOpen, setCreateOpen] = React.useState(false);
    const [editTarget, setEditTarget] = React.useState<Client | null>(null);
    const [deleteTarget, setDeleteTarget] = React.useState<Client | null>(null);

    /* filter debounce — skip initial mount to avoid double request */
    const isMounted = React.useRef(false);
    React.useEffect(() => {
        if (!isMounted.current) { isMounted.current = true; return; }
        const timer = setTimeout(() => applyFilters(), 300);
        return () => clearTimeout(timer);
    }, [search]);

    function applyFilters(overrides: Partial<Filters> = {}) {
        router.get(companyUrl('/clients'), {
            search: (overrides.search ?? search) || undefined,
            type: (overrides.type ?? typeFilter) || undefined,
            status: (overrides.status ?? statusFilter) || undefined,
            per_page: filters.per_page,
        }, { preserveState: true, replace: true });
    }

    function handleTypeFilter(val: string) {
        setTypeFilter(val);
        router.get(companyUrl('/clients'), { search: search || undefined, type: val || undefined, status: statusFilter || undefined, per_page: filters.per_page }, { preserveState: true, replace: true });
    }

    function handleStatusFilter(val: string) {
        setStatusFilter(val);
        router.get(companyUrl('/clients'), { search: search || undefined, type: typeFilter || undefined, status: val || undefined, per_page: filters.per_page }, { preserveState: true, replace: true });
    }

    /* ── Create form ── */
    const createForm = useForm(blankForm);

    function submitCreate(e: React.FormEvent) {
        e.preventDefault();
        createForm.post(companyUrl('/clients'), {
            onSuccess: () => { setCreateOpen(false); createForm.reset(); toast.success(t('Klien berhasil ditambahkan.')); },
            onError: (errs) => toastErrors(errs, 'CreateClient'),
        });
    }

    /* ── Edit form ── */
    const editForm = useForm(blankForm);

    function openEdit(client: Client) {
        editForm.setData({
            name: client.name,
            alias: client.alias ?? '',
            type: client.type,
            email: client.email ?? '',
            NPWP: client.NPWP ?? '',
            KPP: client.KPP ?? '',
            EFIN: client.EFIN ?? '',
            status: client.status,
            account_representative: client.account_representative ?? '',
            ar_phone_number: client.ar_phone_number ?? '',
            person_in_charge: client.person_in_charge ?? '',
            address: client.address ?? '',
        });
        setEditTarget(client);
    }

    function submitEdit(e: React.FormEvent) {
        e.preventDefault();
        if (!editTarget) return;
        editForm.put(companyUrl(`/clients/${editTarget.id}`), {
            onSuccess: () => { setEditTarget(null); toast.success(t('Klien berhasil diperbarui.')); },
            onError: (errs) => toastErrors(errs, 'UpdateClient'),
        });
    }

    /* ── Delete ── */
    const deleteForm = useForm({});

    function confirmDelete() {
        if (!deleteTarget) return;
        deleteForm.delete(companyUrl(`/clients/${deleteTarget.id}`), {
            onSuccess: () => { setDeleteTarget(null); toast.success(t('Klien berhasil dihapus.')); },
            onError: (errs) => toastErrors(errs, 'DeleteClient'),
        });
    }

    const activeFilters = [search, typeFilter, statusFilter].filter(Boolean).length;

    const columns: ColumnDef<Client, unknown>[] = [
        {
            id: 'name',
            header: t('Nama'),
            cell: ({ row }) => {
                const client = row.original;
                return (
                    /* max-w + wrap-break-word: nama tanpa spasi (uji batas 255 karakter)
                       melebarkan tabel sampai kolom lain terdorong keluar layar. */
                    <div className="max-w-xs">
                        <div className="font-medium text-ob-ink wrap-break-word">
                            {client.name}
                            <span className="ml-2 rounded bg-ob-chip px-1.5 py-0.5 align-middle font-mono text-[11px] font-normal text-ob-ink-2">
                                <span className="sr-only">{client.alias ? t('Alias di nomor invoice:') : t('Inisial di nomor invoice:')}{' '}</span>
                                {client.invoice_code}
                            </span>
                        </div>
                        {client.NPWP && <div className="text-xs text-ob-ink-3 wrap-break-word">{client.NPWP}</div>}
                    </div>
                );
            },
        },
        {
            id: 'type',
            header: t('Tipe'),
            cell: ({ row }) => (
                <Badge variant={row.original.type === 'company' ? 'purple' : 'blue'}>
                    {row.original.type === 'company' ? t('Perusahaan') : t('Individu')}
                </Badge>
            ),
        },
        {
            id: 'contact',
            header: t('Kontak'),
            cell: ({ row }) => (
                <div className="text-ob-ink-2">
                    {row.original.person_in_charge && <div>{row.original.person_in_charge}</div>}
                    {row.original.email && <div className="text-xs">{row.original.email}</div>}
                </div>
            ),
        },
        {
            id: 'status',
            header: t('Status'),
            cell: ({ row }) => (
                <Badge variant={row.original.status === 'Active' ? 'green' : 'zinc'}>
                    {row.original.status === 'Active' ? t('Aktif') : t('Tidak Aktif')}
                </Badge>
            ),
        },
        {
            id: 'invoices',
            header: t('Invoice'),
            cell: ({ row }) => <span className="text-ob-ink-2">{row.original.invoices_count}</span>,
        },
        {
            id: 'financial',
            header: t('Finansial'),
            cell: ({ row }) => {
                const client = row.original;
                return (
                    <div>
                        <div className="text-xs text-ob-ink-3">{t('Total')}</div>
                        <div className="font-medium text-ob-ink text-xs">{formatCurrency(client.total_invoice_amount)}</div>
                        <div className="text-xs text-ob-late">{t('Sisa tagihan {{amount}}', { amount: formatCurrency(client.total_invoice_amount - client.paid_invoice_amount) })}</div>
                    </div>
                );
            },
        },
        {
            id: 'actions',
            header: t('Aksi'),
            cell: ({ row }) => (
                <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon-sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => openEdit(row.original)} />
                    <Button variant="ghost" size="icon-sm" icon={<Trash2 className="h-3.5 w-3.5 text-ob-late" />} onClick={() => setDeleteTarget(row.original)} />
                </div>
            ),
        },
    ];

    return (
        <>
            <Head title={t('Klien', { context: 'menu' })} />

            <div className="space-y-6">
                {/* Header */}
                <PageHeader
                    title={t('Klien', { context: 'menu' })}
                    description={t('Kelola data klien dan informasi kontak')}
                    action={
                        <div className="flex items-center gap-2">
                            <TutorialButton slug="clients" />
                            <Button variant="primary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                                {t('Tambah Klien')}
                            </Button>
                        </div>
                    }
                />

                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <StatsCard label={t('Total Klien')} value={stats.total} icon={<Users className="w-6 h-6" />} color="blue" />
                    <StatsCard label={t('Klien Aktif')} value={stats.active} icon={<User className="w-6 h-6" />} color="green" />
                    <StatsCard label={t('Individu')} value={stats.individual} icon={<User className="w-6 h-6" />} color="purple" />
                    <StatsCard label={t('Perusahaan')} value={stats.company} icon={<Building2 className="w-6 h-6" />} color="indigo" />
                </div>

                {/* Filters */}
                <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="relative">
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={t('Cari nama, email, NPWP...')}
                                icon={<Search className="h-4 w-4" />}
                                className={search ? 'pr-8' : ''}
                            />
                            {search && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size={null}
                                    onClick={() => { setSearch(''); applyFilters({ search: '' }); }}
                                    className="absolute right-3 top-1/2 h-auto -translate-y-1/2 rounded p-0 text-ob-ink-3 hover:bg-transparent hover:text-ob-ink-2"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </Button>
                            )}
                        </div>

                        <Combobox
                            options={[
                                { value: 'individual', label: t('Individu') },
                                { value: 'company', label: t('Perusahaan') },
                            ]}
                            value={typeFilter || null}
                            onChange={(v) => handleTypeFilter(v ? String(v) : '')}
                            placeholder={t('Semua Tipe')}
                        />

                        <Combobox
                            options={[
                                { value: 'Active', label: t('Aktif') },
                                { value: 'Inactive', label: t('Tidak Aktif') },
                            ]}
                            value={statusFilter || null}
                            onChange={(v) => handleStatusFilter(v ? String(v) : '')}
                            placeholder={t('Semua Status')}
                        />
                    </div>

                    <div className="flex items-center gap-3">
                        {activeFilters > 0 && (
                            <Badge variant="blue">{t('{{count}} filter aktif', { count: activeFilters })}</Badge>
                        )}
                        <span className="text-sm text-ob-ink-2">
                            {t('{{from}}–{{to}} dari {{count}} klien', { from: clients.from ?? 0, to: clients.to ?? 0, count: clients.total })}
                        </span>
                        {activeFilters > 0 && (
                            <Button
                                variant="link"
                                size={null}
                                onClick={() => { setSearch(''); setTypeFilter(''); setStatusFilter(''); applyFilters({ search: '', type: '', status: '' }); }}
                                className="text-xs"
                            >
                                {t('Hapus filter')}
                            </Button>
                        )}
                    </div>
                </div>

                {/* Table */}
                <div className="rounded-3xl border border-ob-line bg-ob-card overflow-hidden">
                    <DataTable columns={columns} data={clients.data} emptyMessage={t('Belum ada klien')} className="space-y-0 px-2" />

                    {/* Pagination */}
                    <div className="px-4 py-3 border-t border-ob-line">
                        <Pagination
                            meta={{
                                current_page: clients.current_page,
                                last_page: clients.last_page,
                                per_page: clients.per_page,
                                total: clients.total,
                                from: clients.from,
                                to: clients.to,
                            }}
                            onPageChange={(page) => router.get(companyUrl('/clients'), { ...filters, page }, { preserveState: true })}
                        />
                    </div>
                </div>
            </div>

            {/* Create modal */}
            <Dialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o) createForm.reset(); }}>
                <DialogContent size="3xl">
                    <form onSubmit={submitCreate}>
                        <ClientForm
                            data={createForm.data}
                            setData={(f, v) => createForm.setData(f, v)}
                            errors={createForm.errors}
                            processing={createForm.processing}
                            onCancel={() => { setCreateOpen(false); createForm.reset(); }}
                            title={t('Tambah Klien')}
                            submitLabel={t('Simpan Klien')}
                        />
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit modal */}
            <Dialog open={!!editTarget} onOpenChange={(o) => { if (!o) setEditTarget(null); }}>
                <DialogContent size="3xl">
                    <form onSubmit={submitEdit}>
                        <ClientForm
                            data={editForm.data}
                            setData={(f, v) => editForm.setData(f, v)}
                            errors={editForm.errors}
                            processing={editForm.processing}
                            onCancel={() => setEditTarget(null)}
                            title={t('Ubah Klien')}
                            submitLabel={t('Perbarui Klien')}
                        />
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete confirm */}
            <ConfirmDialog
                open={!!deleteTarget}
                onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}
                title={t('Hapus Klien')}
                description={
                    deleteTarget
                        ? deleteTarget.invoices_count > 0
                            // Penghapusan klien yang masih punya invoice DITOLAK server.
                            // Teks lama ("semua invoice terkait akan ikut dihapus")
                            // menjanjikan perilaku destruktif yang sudah tidak berlaku.
                            ? t('"{{name}}" masih memiliki {{count}} invoice. Klien tidak dapat dihapus selama datanya masih terkait — hapus atau alihkan invoice tersebut terlebih dahulu.', { name: deleteTarget.name, count: deleteTarget.invoices_count })
                            : t('Apakah Anda yakin ingin menghapus "{{name}}"?', { name: deleteTarget.name })
                        : ''
                }
                confirmLabel={t('Hapus Klien')}
                loading={deleteForm.processing}
                onConfirm={confirmDelete}
            />
        </>
    );
}

ClientsIndex.layout = (page: React.ReactNode) => <AppLayout>{page}</AppLayout>;
