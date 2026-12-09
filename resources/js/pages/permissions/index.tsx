import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    Archive,
    BarChart3,
    Beaker,
    Bell,
    Bookmark,
    Briefcase,
    Calculator,
    Calendar,
    Check,
    CheckCircle,
    CircleAlert,
    Clipboard,
    Clock,
    Copy,
    DollarSign,
    Eye,
    EyeOff,
    FileText,
    Folder,
    FolderOpen,
    Heart,
    Inbox,
    Info,
    KeyRound,
    Lock,
    LockOpen,
    Pencil,
    Plus,
    Search,
    Settings,
    Shield,
    ShieldAlert,
    ShieldCheck,
    Star,
    Tag,
    Trash2,
    User,
    UserCog,
    Users as UsersIcon,
    Wrench,
    X,
    XCircle,
    Banknote,
} from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { StatsCard } from '@/components/shared/stats-card';
import { TutorialButton } from '@/components/tutorial/tutorial-button';
import { AppLayout } from '@/layouts/app-layout';
import { companyUrl } from '@/lib/company';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import { roleLabel } from '@/lib/roles';
import { izinLabel, modulIzinLabel } from './izin-label';
import type { SharedProps } from '@/types';

/* ─────────────────────────────────── types ─── */

interface RoleRow {
    id: number;
    name: string;
    icon: string;
    permissions_count: number;
    users_count: number;
    permission_ids: number[];
}

interface PermissionRow {
    id: number;
    name: string;
}

interface Props extends SharedProps {
    roles: RoleRow[];
    groupedPermissions: Record<string, PermissionRow[]>;
    totalPermissions: number;
    selectedRoleId: number;
    canManagePermissions: boolean;
}

/* ─────────────────────────────────── icon map ─── */

const AVAILABLE_ICONS = [
    'shield-check', 'shield-alert', 'user', 'user-cog', 'users',
    'banknote', 'dollar-sign', 'file-text', 'folder', 'briefcase',
    'bar-chart-3', 'settings', 'key-round', 'lock', 'lock-open',
    'eye', 'eye-off', 'pencil', 'trash-2', 'check-circle',
    'x-circle', 'circle-alert', 'info', 'star', 'heart',
    'bell', 'clipboard', 'copy', 'archive', 'inbox',
    'wrench', 'beaker', 'calculator', 'calendar', 'clock',
    'tag', 'bookmark',
] as const;

type IconName = (typeof AVAILABLE_ICONS)[number];

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
    // Lucide canonical names
    'shield-check': ShieldCheck,
    'shield-alert': ShieldAlert,
    user: User,
    'user-cog': UserCog,
    users: UsersIcon,
    banknote: Banknote,
    'dollar-sign': DollarSign,
    'file-text': FileText,
    folder: Folder,
    briefcase: Briefcase,
    'bar-chart-3': BarChart3,
    settings: Settings,
    'key-round': KeyRound,
    lock: Lock,
    'lock-open': LockOpen,
    eye: Eye,
    'eye-off': EyeOff,
    pencil: Pencil,
    'trash-2': Trash2,
    'check-circle': CheckCircle,
    'x-circle': XCircle,
    'circle-alert': CircleAlert,
    info: Info,
    star: Star,
    heart: Heart,
    bell: Bell,
    clipboard: Clipboard,
    copy: Copy,
    archive: Archive,
    inbox: Inbox,
    wrench: Wrench,
    beaker: Beaker,
    calculator: Calculator,
    calendar: Calendar,
    clock: Clock,
    tag: Tag,
    bookmark: Bookmark,
    // Heroicon legacy aliases (backward compat)
    'shield-exclamation': ShieldAlert,
    'user-group': UsersIcon,
    banknotes: Banknote,
    'currency-dollar': DollarSign,
    'document-text': FileText,
    'chart-bar': BarChart3,
    cog: Settings,
    key: KeyRound,
    'lock-closed': Lock,
    'eye-slash': EyeOff,
    trash: Trash2,
    'exclamation-circle': CircleAlert,
    'information-circle': Info,
    'document-duplicate': Copy,
    'archive-box': Archive,
};

function RoleIcon({ name, className }: { name: string; className?: string }) {
    const Cmp = ICON_MAP[name] ?? Shield;
    return <Cmp className={className} />;
}

/* ─────────────────────────────────── role form dialog ─── */

interface RoleFormData {
    name: string;
    icon: IconName;
}

function RoleFormDialog({
    open,
    onOpenChange,
    mode,
    editingRole,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    mode: 'create' | 'edit';
    editingRole: RoleRow | null;
}) {
    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm<RoleFormData>({
        name: '',
        icon: 'shield-check',
    });

    React.useEffect(() => {
        if (open && mode === 'edit' && editingRole) {
            setData({
                name: editingRole.name,
                icon: (editingRole.icon as IconName) ?? 'shield-check',
            });
        } else if (open && mode === 'create') {
            reset();
        }
        if (!open) clearErrors();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, mode, editingRole]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const opts = {
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
                toast.success(mode === 'create' ? t('Peran berhasil ditambahkan.') : t('Peran berhasil diperbarui.'));
                reset();
            },
            onError: () => toast.error(t('Periksa kembali isian form.')),
        };
        if (mode === 'create') post(companyUrl('/admin/roles'), opts);
        else if (editingRole) put(companyUrl(`/admin/roles/${editingRole.id}`), opts);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent size="lg" className="p-0 overflow-hidden">
                <form onSubmit={submit}>
                    <DialogHeader className="px-6 pt-6 pb-2">
                        <div className="flex items-center gap-4">
                            <div
                                className={cn(
                                    'h-12 w-12 rounded-xl flex items-center justify-center shrink-0',
                                    mode === 'create'
                                        ? 'bg-ob-pos/12'
                                        : 'bg-ob-act/12',
                                )}
                            >
                                {mode === 'create' ? (
                                    <Plus className="w-6 h-6 text-ob-pos" />
                                ) : (
                                    <Pencil className="w-6 h-6 text-ob-act" />
                                )}
                            </div>
                            <div>
                                <DialogTitle className="text-xl font-bold text-ob-ink">
                                    {mode === 'create' ? t('Tambah Peran') : t('Ubah Peran')}
                                </DialogTitle>
                                <p className="text-sm text-ob-ink-3">
                                    {t('Pilih nama dan ikon yang merepresentasikan peran ini')}
                                </p>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="px-6 py-4 space-y-5">
                        <Input
                            label={t('Nama Peran *')}
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            error={errors.name}
                            placeholder={t('Misal: supervisor, auditor, manajer')}
                            autoFocus
                            hint={t('Nama akan otomatis diubah ke huruf kecil')}
                        />

                        <div className="space-y-2">
                            <Label className="mb-1.5 block">
                                {t('Ikon Peran *')}
                            </Label>
                            <div className="grid grid-cols-6 sm:grid-cols-9 gap-2 max-h-64 overflow-y-auto p-2 rounded-2xl border border-ob-line bg-ob-inner">
                                {AVAILABLE_ICONS.map((iconName) => {
                                    const selected = data.icon === iconName;
                                    return (
                                        <Button
                                            key={iconName}
                                            type="button"
                                            variant="outline"
                                            size="icon"
                                            onClick={() => setData('icon', iconName)}
                                            className={cn(
                                                'rounded-xl',
                                                selected && 'border-ob-act-fill bg-ob-act/12 text-ob-act hover:bg-ob-act/12',
                                            )}
                                            aria-pressed={selected}
                                        >
                                            <RoleIcon name={iconName} className="w-4 h-4" />
                                        </Button>
                                    );
                                })}
                            </div>
                            {errors.icon && <p className="text-xs text-ob-late">{errors.icon}</p>}
                        </div>
                    </div>

                    <DialogFooter className="px-6 py-4">
                        <Button type="button" variant="zinc" onClick={() => onOpenChange(false)} disabled={processing} className="w-full sm:w-auto order-2 sm:order-1">
                            {t('Batal')}
                        </Button>
                        <Button type="submit" variant={mode === 'create' ? 'green' : 'blue'} loading={processing} className="w-full sm:w-auto order-1 sm:order-2">
                            {mode === 'create' ? t('Tambah Peran') : t('Simpan Perubahan')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

/* ─────────────────────────────────── main page ─── */

export default function PermissionsIndex() {
    const { roles, groupedPermissions, totalPermissions, selectedRoleId: initialRoleId, canManagePermissions, auth } = usePage<Props>().props;

    const [selectedRoleId, setSelectedRoleId] = React.useState<number>(initialRoleId || roles[0]?.id || 0);
    const [searchPermission, setSearchPermission] = React.useState('');

    const [roleCreateOpen, setRoleCreateOpen] = React.useState(false);
    const [editingRole, setEditingRole] = React.useState<RoleRow | null>(null);
    const [deletingRole, setDeletingRole] = React.useState<RoleRow | null>(null);
    const [deletingPermission, setDeletingPermission] = React.useState<PermissionRow | null>(null);
    const [confirmGrantAll, setConfirmGrantAll] = React.useState(false);
    const [confirmRevokeAll, setConfirmRevokeAll] = React.useState(false);
    const [deleteProcessing, setDeleteProcessing] = React.useState(false);

    const selectedRole = React.useMemo(() => roles.find((r) => r.id === selectedRoleId) ?? null, [roles, selectedRoleId]);
    // Role admin selalu memegang semua izin (disinkronkan tiap deploy); server juga menolak perubahan.
    const isAdminRole = selectedRole?.name === 'admin';
    const canEditRole = canManagePermissions && !isAdminRole;

    // Filter permissions by search
    const filteredGroups = React.useMemo(() => {
        if (!searchPermission.trim()) return groupedPermissions;
        const q = searchPermission.toLowerCase().trim();
        const result: Record<string, PermissionRow[]> = {};
        for (const [module, perms] of Object.entries(groupedPermissions)) {
            const moduleMatch = module.toLowerCase().includes(q) || modulIzinLabel(module).toLowerCase().includes(q);
            const filtered = moduleMatch ? perms : perms.filter((p) => p.name.toLowerCase().includes(q) || izinLabel(p.name).toLowerCase().includes(q));
            if (filtered.length > 0) result[module] = filtered;
        }
        return result;
    }, [groupedPermissions, searchPermission]);

    const moduleCount = Object.keys(groupedPermissions).length;

    const togglePermission = (permissionId: number) => {
        if (!canEditRole || !selectedRole) return;
        router.post(
            companyUrl('/admin/permissions/toggle'),
            { role_id: selectedRole.id, permission_id: permissionId },
            {
                preserveScroll: true,
                preserveState: true,
                only: ['roles'],
                onSuccess: () => {
                    // silent — UI updates from refreshed props
                },
                onError: () => toast.error(t('Gagal mengubah izin.')),
            },
        );
    };

    const syncModule = (module: string, action: 'grant' | 'revoke') => {
        if (!canManagePermissions || !selectedRole) return;
        router.post(
            companyUrl('/admin/permissions/sync-module'),
            { role_id: selectedRole.id, module, action },
            {
                preserveScroll: true,
                preserveState: true,
                only: ['roles'],
                onSuccess: () => {
                    toast.success(action === 'grant' ? t('Semua izin {{module}} diberikan.', { module: modulIzinLabel(module) }) : t('Semua izin {{module}} dicabut.', { module: modulIzinLabel(module) }));
                },
                onError: () => toast.error(t('Gagal memperbarui izin.')),
            },
        );
    };

    const syncAll = (action: 'grant' | 'revoke') => {
        if (!canManagePermissions || !selectedRole) return;
        router.post(
            companyUrl('/admin/permissions/sync-all'),
            { role_id: selectedRole.id, action },
            {
                preserveScroll: true,
                preserveState: true,
                only: ['roles'],
                onSuccess: () => {
                    toast.success(action === 'grant' ? t('Semua izin diberikan.') : t('Semua izin dicabut.'));
                    setConfirmGrantAll(false);
                    setConfirmRevokeAll(false);
                },
                onError: () => toast.error(t('Gagal memperbarui izin.')),
            },
        );
    };

    const confirmDeleteRole = () => {
        if (!deletingRole) return;
        setDeleteProcessing(true);
        router.delete(companyUrl(`/admin/roles/${deletingRole.id}`), {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(t('Peran berhasil dihapus.'));
                setDeletingRole(null);
                if (selectedRoleId === deletingRole.id && roles.length > 1) {
                    const next = roles.find((r) => r.id !== deletingRole.id);
                    if (next) setSelectedRoleId(next.id);
                }
            },
            onError: () => toast.error(t('Gagal menghapus peran.')),
            onFinish: () => setDeleteProcessing(false),
        });
    };

    const confirmDeletePermission = () => {
        if (!deletingPermission) return;
        setDeleteProcessing(true);
        router.delete(companyUrl(`/admin/permissions/${deletingPermission.id}`), {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(t('Izin berhasil dihapus.'));
                setDeletingPermission(null);
            },
            onError: () => toast.error(t('Gagal menghapus izin.')),
            onFinish: () => setDeleteProcessing(false),
        });
    };

    return (
        <TooltipProvider delayDuration={300}>
            <Head title={t('Izin & Peran', { context: 'menu' })} />

            <div className="space-y-6">
                <PageHeader
                    title={t('Izin & Peran', { context: 'menu' })}
                    description={t('Kelola peran sistem dan akses fitur untuk setiap peran')}
                    action={
                        <div className="flex items-center gap-2">
                            <TutorialButton slug="users-permissions" />
                            {canManagePermissions && (
                                <Button variant="primary" onClick={() => setRoleCreateOpen(true)}>
                                    <Plus className="w-4 h-4" />
                                    {t('Tambah Peran')}
                                </Button>
                            )}
                        </div>
                    }
                />

                {/* Stats Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <StatsCard label={t('Total Peran')} value={roles.length} icon={<UsersIcon />} color="blue" />
                    <StatsCard label={t('Total Izin')} value={totalPermissions} icon={<ShieldCheck />} color="green" />
                    <StatsCard label={t('Modul')} value={moduleCount} icon={<Folder />} color="purple" />
                </div>

                {/* Main Layout */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Role Sidebar */}
                    <div className="lg:col-span-3">
                        <div className="rounded-3xl border border-ob-line overflow-hidden bg-ob-card lg:sticky lg:top-6">
                            <div className="px-4 py-3 border-b border-ob-line bg-ob-inner">
                                <h3 className="font-semibold text-ob-ink flex items-center gap-2 text-sm">
                                    <UsersIcon className="w-4 h-4 text-ob-act" />
                                    {t('Daftar Peran')}
                                </h3>
                            </div>

                            <div className="p-2 space-y-1 max-h-[calc(100vh-22rem)] overflow-y-auto">
                                {roles.map((role) => {
                                    const active = role.id === selectedRoleId;
                                    return (
                                        <div key={role.id} className="group relative">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                onClick={() => setSelectedRoleId(role.id)}
                                                className={cn(
                                                    'h-auto w-full justify-start whitespace-normal rounded-2xl border px-3 py-3 text-left font-normal',
                                                    active
                                                        ? 'border-ob-act-fill/40 bg-ob-act/12'
                                                        : 'border-transparent',
                                                )}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className="h-10 w-10 rounded-xl bg-ob-act-fill flex items-center justify-center shrink-0">
                                                        <RoleIcon name={role.icon} className="w-5 h-5 text-white" />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="font-semibold text-sm text-ob-ink capitalize truncate">
                                                            {roleLabel(role.name)}
                                                        </div>
                                                        <div className="text-xs text-ob-ink-3 tabular-nums">
                                                            {t('{{count}} izin', { count: role.permissions_count })}
                                                            {role.users_count > 0 && ` • ${t('{{count}} pengguna', { count: role.users_count })}`}
                                                        </div>
                                                    </div>
                                                </div>
                                            </Button>

                                            {canManagePermissions && (
                                                <div className="absolute top-2 right-2 flex items-center gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setEditingRole(role);
                                                        }}
                                                        title={t('Ubah peran')}
                                                    >
                                                        <Pencil className="w-3.5 h-3.5 text-ob-act" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setDeletingRole(role);
                                                        }}
                                                        title={t('Hapus peran')}
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5 text-ob-late" />
                                                    </Button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Permission Panel */}
                    <div className="lg:col-span-9">
                        {selectedRole ? (
                            <div className="rounded-3xl border border-ob-line overflow-hidden bg-ob-card flex flex-col">
                                {/* Panel Header */}
                                <div className="px-5 py-4 border-b border-ob-line bg-ob-inner">
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                        <div className="flex items-center gap-3">
                                            <div className="h-12 w-12 rounded-xl bg-ob-act-fill flex items-center justify-center">
                                                <RoleIcon name={selectedRole.icon} className="w-6 h-6 text-white" />
                                            </div>
                                            <div>
                                                <h3 className="text-lg font-bold text-ob-ink capitalize">
                                                    {roleLabel(selectedRole.name)}
                                                </h3>
                                                <p className="text-xs text-ob-ink-3">
                                                    {isAdminRole
                                                        ? t('Selalu memiliki semua izin; izin baru otomatis diberikan tiap pembaruan.')
                                                        : t('{{granted}} dari {{count}} izin diberikan', { granted: selectedRole.permission_ids.length, count: totalPermissions })}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-2 items-center">
                                            <div className="w-full sm:w-56">
                                                <Input
                                                    value={searchPermission}
                                                    onChange={(e) => setSearchPermission(e.target.value)}
                                                    placeholder={t('Cari izin…')}
                                                    icon={<Search className="w-4 h-4" />}
                                                />
                                            </div>
                                            {canEditRole && (
                                                <>
                                                    <Button variant="outline" size="sm" onClick={() => setConfirmRevokeAll(true)}>
                                                        <X className="w-4 h-4 text-ob-late" />
                                                        {t('Cabut Semua')}
                                                    </Button>
                                                    <Button variant="green" size="sm" onClick={() => setConfirmGrantAll(true)}>
                                                        <Check className="w-4 h-4" />
                                                        {t('Beri Semua')}
                                                    </Button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Permissions */}
                                <div className="flex-1">
                                    {Object.keys(filteredGroups).length === 0 ? (
                                        <EmptyState
                                            icon={<Search className="w-10 h-10" />}
                                            title={t('Tidak ada izin yang cocok')}
                                            description={t('Coba ubah kata kunci pencarian Anda.')}
                                        />
                                    ) : (
                                        <div className="divide-y divide-ob-line-soft">
                                            {Object.entries(filteredGroups).map(([module, perms]) => (
                                                <div key={module}>
                                                    <div className="bg-ob-inner px-5 py-3 flex items-center justify-between sticky top-0 z-10 border-b border-ob-line">
                                                        <div className="flex items-center gap-2">
                                                            <FolderOpen className="w-4 h-4 text-ob-act" />
                                                            <h4 className="font-semibold text-sm text-ob-ink">{modulIzinLabel(module)}</h4>
                                                            <Badge variant="zinc" size="sm">{perms.length}</Badge>
                                                        </div>

                                                        {canEditRole && (
                                                            <div className="flex gap-1.5">
                                                                <Button variant="ghost" size="sm" onClick={() => syncModule(module, 'grant')}>
                                                                    <Check className="w-3.5 h-3.5 text-ob-pos" />
                                                                    {t('Semua')}
                                                                </Button>
                                                                <Button variant="ghost" size="sm" onClick={() => syncModule(module, 'revoke')}>
                                                                    <X className="w-3.5 h-3.5 text-ob-late" />
                                                                    {t('Tidak ada')}
                                                                </Button>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                                                        {perms.map((permission) => {
                                                            const checked = selectedRole.permission_ids.includes(permission.id);
                                                            return (
                                                                <div key={permission.id} className="group relative">
                                                                    <Label
                                                                        className={cn(
                                                                            'flex items-center justify-between gap-3 p-3 rounded-xl border leading-normal transition-colors',
                                                                            checked
                                                                                ? 'border-ob-act-fill/40 bg-ob-act/10'
                                                                                : 'border-ob-line bg-ob-inner hover:bg-ob-hover',
                                                                            !canEditRole ? 'cursor-not-allowed opacity-70' : 'cursor-pointer',
                                                                        )}
                                                                    >
                                                                        <span className="flex-1 min-w-0">
                                                                            <span
                                                                                className={cn(
                                                                                    'block text-xs',
                                                                                    checked
                                                                                        ? 'text-ob-act font-medium'
                                                                                        : 'text-ob-ink-2',
                                                                                )}
                                                                            >
                                                                                {izinLabel(permission.name)}
                                                                            </span>
                                                                            <span className="block font-mono text-[10px] text-ob-ink-3">
                                                                                {permission.name}
                                                                            </span>
                                                                        </span>
                                                                        <Checkbox
                                                                            checked={checked}
                                                                            disabled={!canEditRole}
                                                                            onCheckedChange={() => togglePermission(permission.id)}
                                                                        />
                                                                    </Label>

                                                                    {canManagePermissions && (
                                                                        <Tooltip>
                                                                            <TooltipTrigger asChild>
                                                                                <Button
                                                                                    type="button"
                                                                                    variant="red"
                                                                                    size="icon-sm"
                                                                                    onClick={() => setDeletingPermission(permission)}
                                                                                    className="absolute -top-2 -right-2 h-6 w-6 bg-ob-late text-white hover:bg-ob-late/90"
                                                                                    aria-label={t('Hapus izin')}
                                                                                >
                                                                                    <X className="w-3 h-3" />
                                                                                </Button>
                                                                            </TooltipTrigger>
                                                                            <TooltipContent>{t('Hapus izin')}</TooltipContent>
                                                                        </Tooltip>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-3xl border border-ob-line bg-ob-card py-20">
                                <EmptyState
                                    icon={<Shield className="w-12 h-12" />}
                                    title={t('Pilih peran')}
                                    description={t('Pilih salah satu peran di samping untuk melihat dan mengatur izinnya.')}
                                />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Role create/edit dialog */}
            <RoleFormDialog
                open={roleCreateOpen || editingRole !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setRoleCreateOpen(false);
                        setEditingRole(null);
                    }
                }}
                mode={editingRole ? 'edit' : 'create'}
                editingRole={editingRole}
            />

            {/* Delete role */}
            <ConfirmDialog
                open={deletingRole !== null}
                onOpenChange={(open) => !open && setDeletingRole(null)}
                onConfirm={confirmDeleteRole}
                title={t('Hapus Peran')}
                description={
                    deletingRole
                        ? deletingRole.users_count > 0
                            ? t('Peran "{{name}}" memiliki {{count}} pengguna. Mereka akan dipindahkan ke peran dengan izin paling sedikit.', { name: roleLabel(deletingRole.name), count: deletingRole.users_count })
                            : t('Apakah Anda yakin ingin menghapus peran "{{name}}"?', { name: roleLabel(deletingRole.name) })
                        : ''
                }
                variant={deletingRole && deletingRole.users_count > 0 ? 'warning' : 'danger'}
                confirmLabel={t('Hapus Peran')}
                loading={deleteProcessing}
            />

            {/* Delete permission */}
            <ConfirmDialog
                open={deletingPermission !== null}
                onOpenChange={(open) => !open && setDeletingPermission(null)}
                onConfirm={confirmDeletePermission}
                title={t('Hapus Izin')}
                description={
                    deletingPermission
                        ? t('Izin "{{name}}" akan dicabut dari semua peran sebelum dihapus. Lanjutkan?', { name: izinLabel(deletingPermission.name) })
                        : ''
                }
                variant="danger"
                confirmLabel={t('Hapus Izin')}
                loading={deleteProcessing}
            />

            {/* Grant all */}
            <ConfirmDialog
                open={confirmGrantAll}
                onOpenChange={setConfirmGrantAll}
                onConfirm={() => syncAll('grant')}
                title={t('Beri Semua Izin')}
                description={selectedRole ? t('Berikan semua izin ke peran "{{name}}"?', { name: roleLabel(selectedRole.name) }) : ''}
                variant="warning"
                confirmLabel={t('Beri Semua')}
            />

            {/* Revoke all */}
            <ConfirmDialog
                open={confirmRevokeAll}
                onOpenChange={setConfirmRevokeAll}
                onConfirm={() => syncAll('revoke')}
                title={t('Cabut Semua Izin')}
                description={selectedRole ? t('Cabut semua izin dari peran "{{name}}"?', { name: roleLabel(selectedRole.name) }) : ''}
                variant="danger"
                confirmLabel={t('Cabut Semua')}
            />
        </TooltipProvider>
    );
}

PermissionsIndex.layout = (page: React.ReactNode) => <AppLayout>{page}</AppLayout>;
