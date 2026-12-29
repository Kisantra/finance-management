import { usePage } from '@inertiajs/react';
import {
    BarChart3,
    BookOpen,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    FileText,
    Home,
    Landmark,
    Moon,
    ShieldCheck,
    Sun,
    TrendingUp,
    Users,
    X,
} from 'lucide-react';
import * as React from 'react';
import { AppLink } from '@/components/app-link';
import { Button } from '@/components/ui/button';
import { t, tk } from '@/i18n';
import { appPath } from '@/lib/company';
import { cn } from '@/lib/utils';
import type { SharedProps } from '@/types';

/*
 * Rel navigasi Obsidian: "rel yang membuka labelnya".
 * Ciut 76 px = kolom ikon grup. Lebar 260 px = kolom ikon yang sama + panel label 184 px,
 * tanpa garis pemisah; ikon dan label duduk di baris 48 px yang sama. Grup aktif = satu pil
 * (bg-ob-invert) yang dimulai di belakang ikon dan berakhir di ujung label — saat diciutkan,
 * pil yang sama tinggal di ikonnya. Hanya satu grup terbuka (accordion). Spesifikasi:
 * artboard "Navigasi" di kanvas desain dan docs/DESIGN.md → Obsidian.
 */

export const RAIL_WIDTH = 76;
export const RAIL_EXPANDED_WIDTH = 260;

interface SidebarProps {
    open: boolean;
    collapsed: boolean;
    onClose: () => void;
    onToggleCollapse: () => void;
    darkMode: boolean;
    onToggleDark: () => void;
}

type BadgeKey = 'reimbursements' | 'fund_requests';

interface NavItem {
    label: string;
    href: string;
    /** Array = cukup salah satu izin. */
    permission?: string | string[];
    /** Array = item aktif bila URL cocok dengan salah satu prefix. */
    matchPrefix: string | string[];
    badgeKey?: BadgeKey;
    requiredModule?: string;
    requiresPlatformAdmin?: boolean;
    requiresSystemOwner?: boolean;
}

interface NavGroup {
    key: string;
    label: string;
    icon: React.ReactNode;
    /** Grup tanpa sub-item adalah tautan langsung. */
    href?: string;
    matchPrefix?: string;
    permission?: string;
    items: NavItem[];
}

const ICON = 'w-5 h-5 shrink-0';

/**
 * Label menu = kunci terjemahan dengan konteks 'menu' (tk(…, 'menu') → kunci kamus "Invoice_menu"), karena
 * kata yang sama dipakai halaman sebagai label tunggal (EN: menu "Invoices" vs kolom "Invoice").
 * Diterjemahkan saat render lewat menu().
 */
const NAV: NavGroup[] = [
    {
        key: 'ringkasan',
        label: tk('Ringkasan', 'menu'),
        icon: <Home className={ICON} />,
        href: '/dashboard',
        matchPrefix: '/dashboard',
        permission: 'view dashboard',
        items: [],
    },
    {
        key: 'keuangan',
        label: tk('Keuangan', 'menu'),
        icon: <FileText className={ICON} />,
        items: [
            { label: tk('Invoice', 'menu'), href: '/invoices', permission: 'view invoices', matchPrefix: '/invoices' },
            { label: tk('Invoice Berulang', 'menu'), href: '/recurring-invoices', permission: 'view recurring-invoices', matchPrefix: '/recurring-invoices' },
            { label: tk('Kas & Bank', 'menu'), href: '/bank-accounts', permission: 'view bank-accounts', matchPrefix: '/bank-accounts' },
        ],
    },
    {
        key: 'arus-kas',
        label: tk('Arus Kas', 'menu'),
        icon: <TrendingUp className={ICON} />,
        items: [
            // Satu menu bertab (Semua / Pemasukan / Pengeluaran); /cash-flow mengarahkan ke tab pertama yang diizinkan.
            {
                label: tk('Pemasukan & Pengeluaran', 'menu'),
                href: '/cash-flow',
                permission: ['view income', 'view expense'],
                matchPrefix: ['/cash-flow/all', '/cash-flow/income', '/cash-flow/expenses'],
            },
            { label: tk('Transfer & Penyesuaian', 'menu'), href: '/cash-flow/transfers', permission: 'view transfer', matchPrefix: '/cash-flow/transfers' },
        ],
    },
    {
        key: 'operasional',
        label: tk('Operasional', 'menu'),
        icon: <ClipboardList className={ICON} />,
        items: [
            { label: tk('Reimbursement', 'menu'), href: '/reimbursements', permission: 'view reimbursements', matchPrefix: '/reimbursements', badgeKey: 'reimbursements' },
            { label: tk('Pengajuan Dana', 'menu'), href: '/fund-requests', permission: 'view fund requests', matchPrefix: '/fund-requests', badgeKey: 'fund_requests' },
            { label: tk('Kategori Transaksi', 'menu'), href: '/transaction-categories', permission: 'view categories', matchPrefix: '/transaction-categories' },
        ],
    },
    {
        key: 'utang-piutang',
        label: tk('Utang & Piutang', 'menu'),
        icon: <Landmark className={ICON} />,
        items: [
            { label: tk('Utang', 'menu'), href: '/loans', permission: 'view loans', matchPrefix: '/loans' },
            { label: tk('Piutang', 'menu'), href: '/receivables', permission: 'view receivables', matchPrefix: '/receivables' },
        ],
    },
    {
        key: 'master-data',
        label: tk('Master Data', 'menu'),
        icon: <Users className={ICON} />,
        items: [
            { label: tk('Klien', 'menu'), href: '/clients', permission: 'view clients', matchPrefix: '/clients' },
            { label: tk('Layanan', 'menu'), href: '/services', permission: 'view services', matchPrefix: '/services' },
        ],
    },
    {
        key: 'laporan',
        label: tk('Laporan', 'menu'),
        icon: <BarChart3 className={ICON} />,
        items: [
            { label: tk('Laba Rugi', 'menu'), href: '/reports/profit-loss', permission: 'view profit-loss', matchPrefix: '/reports/profit-loss' },
            { label: tk('Laporan Pertambangan', 'menu'), href: '/reports/mining', permission: 'view mining reports', matchPrefix: '/reports/mining', requiredModule: 'mining' },
        ],
    },
    {
        key: 'administrasi',
        label: tk('Administrasi', 'menu'),
        icon: <ShieldCheck className={ICON} />,
        items: [
            { label: tk('Pengguna', 'menu'), href: '/admin/users', permission: 'manage users', matchPrefix: '/admin/users' },
            { label: tk('Perusahaan', 'menu'), href: '/admin/companies', permission: 'manage companies', matchPrefix: '/admin/companies' },
            { label: tk('Izin & Peran', 'menu'), href: '/admin/permissions', permission: 'view permissions', matchPrefix: '/admin/permissions' },
            { label: tk('Platform Admin', 'menu'), href: '/platform/features', matchPrefix: '/platform', requiresPlatformAdmin: true },
            { label: tk('Kepemilikan Sistem', 'menu'), href: '/platform/ownership', matchPrefix: '/platform/ownership', requiresSystemOwner: true },
            { label: tk('Masukan', 'menu'), href: '/feedbacks', permission: 'view feedbacks', matchPrefix: '/feedbacks' },
        ],
    },
    {
        key: 'panduan',
        label: tk('Panduan', 'menu'),
        icon: <BookOpen className={ICON} />,
        href: '/panduan',
        matchPrefix: '/panduan',
        items: [],
    },
];

/** Terjemahan label menu (konteks 'menu'). */
const menu = (label: string) => t(label, { context: 'menu' });

function matches(url: string, prefix: string | string[]): boolean {
    if (Array.isArray(prefix)) {
        return prefix.some((p) => matches(url, p));
    }
    return url === prefix || url.startsWith(prefix + '/') || url.startsWith(prefix + '?');
}

function CountBadge({ count, className }: { count: number; className?: string }) {
    if (count <= 0) return null;
    return (
        <span
            className={cn(
                'inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-ob-badge px-1.5 text-xs font-bold text-ob-badge-ink',
                className,
            )}
        >
            {count > 99 ? '99+' : count}
        </span>
    );
}

/** Tooltip terang di kanan ikon saat rel diciutkan. */
function RailTooltip({ label, hint }: { label: string; hint?: string }) {
    return (
        <span
            role="tooltip"
            className="pointer-events-none absolute left-[60px] top-1/2 z-50 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-ob-invert px-2.5 py-1.5 text-xs font-semibold text-ob-invert-ink group-hover:inline-flex group-focus-visible:inline-flex items-center gap-2"
        >
            {label}
            {hint && <span className="font-medium opacity-60">{hint}</span>}
        </span>
    );
}

export function Sidebar({ open, collapsed, onClose, onToggleCollapse, darkMode, onToggleDark }: SidebarProps) {
    const { auth, actionCounts, enabledModules } = usePage<SharedProps>().props;
    const permissions = auth.permissions;
    const currentUrl = appPath(usePage().url);

    const can = (permission?: string | string[]) =>
        !permission ||
        (Array.isArray(permission) ? permission.some((p) => permissions.includes(p)) : permissions.includes(permission));

    /* Drawer di layar kecil selalu lebar; ciut hanya berlaku di desktop. */
    const isCollapsed = collapsed && !open;

    const groups = React.useMemo(
        () =>
            NAV.map((g) => ({
                ...g,
                items: g.items.filter((i) =>
                    can(i.permission) &&
                    (!i.requiredModule || enabledModules?.includes(i.requiredModule)) &&
                    (!i.requiresPlatformAdmin || auth.isPlatformAdmin) &&
                    (!i.requiresSystemOwner || auth.user?.is_system_owner),
                ),
            })).filter((g) => (g.href ? can(g.permission) : g.items.length > 0)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [permissions, enabledModules, auth.isPlatformAdmin, auth.user?.is_system_owner],
    );

    const activeGroupKey = React.useMemo(() => {
        const hit = groups.find(
            (g) =>
                (g.matchPrefix && matches(currentUrl, g.matchPrefix)) ||
                g.items.some((i) => matches(currentUrl, i.matchPrefix)),
        );
        return hit?.key ?? null;
    }, [groups, currentUrl]);

    /* Satu grup terbuka; mengikuti halaman aktif, bisa dibuka manual, menutup yang lain. */
    const [openKey, setOpenKey] = React.useState<string | null>(activeGroupKey);
    React.useEffect(() => setOpenKey(activeGroupKey), [activeGroupKey]);

    /* Flyout untuk rel ciut: posisi tetap (fixed) supaya tidak terpotong oleh area gulir. */
    const [flyout, setFlyout] = React.useState<{ key: string; top: number } | null>(null);
    const asideRef = React.useRef<HTMLElement>(null);

    React.useEffect(() => {
        const onDown = (e: MouseEvent) => {
            if (asideRef.current && !asideRef.current.contains(e.target as Node)) {
                setFlyout(null);
            }
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setFlyout(null);
            }
        };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, []);

    React.useEffect(() => {
        setFlyout(null);
    }, [currentUrl, isCollapsed]);

    const badgeOf = (item: NavItem) => (item.badgeKey ? actionCounts?.[item.badgeKey] ?? 0 : 0);
    const groupBadge = (g: NavGroup) => g.items.reduce((n, i) => n + badgeOf(i), 0);


    const rowBase =
        'group relative flex h-12 items-center rounded-xl text-[13px] transition-colors duration-150 ob-motion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ob-act-fill focus-visible:ring-offset-2 focus-visible:ring-offset-ob-rail';
    const rowIdle = 'text-ob-ink-3 hover:bg-ob-hover hover:text-ob-ink font-medium';
    const rowActive = 'bg-ob-invert text-ob-invert-ink font-semibold';

    const flyoutGroup = flyout ? groups.find((g) => g.key === flyout.key) : null;

    return (
        <aside
            ref={asideRef}
            aria-label={t('Navigasi utama')}
            style={{ width: isCollapsed ? RAIL_WIDTH : RAIL_EXPANDED_WIDTH }}
            className={cn(
                'fixed lg:relative z-50 lg:z-auto h-full flex shrink-0 flex-col bg-ob-rail border-r border-ob-line',
                'ob-motion transition-[width,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
                // lg:translate-none, bukan lg:translate-x-0: nilai translate apa pun (termasuk 0) membuat
                // stacking context, sehingga flyout & tooltip rel (z-50) tertutup konten utama.
                open ? 'translate-x-0' : '-translate-x-full lg:translate-none',
            )}
            data-sidebar-collapsed={isCollapsed}
        >
            {/* Header: logo + nama (label memudar masuk saat rel dibuka) */}
            <div className="flex h-11 items-center gap-3 pl-[14px] pr-3 mt-5 mb-[18px]">
                <span
                    aria-label="Kisantra"
                    className="flex h-11 w-12 shrink-0 items-center justify-center rounded-xl border border-ob-line bg-ob-inner"
                >
                    <img src="/images/kisantra.png" alt="" className="h-6 w-6 object-contain" />
                </span>
                {!isCollapsed && (
                    <span className="min-w-0 flex-1 leading-tight ob-fade-in">
                        <span className="block truncate text-[13px] font-semibold text-ob-ink">Kisantra Finance</span>
                        <span className="block truncate text-xs text-ob-ink-3">Finance Management</span>
                    </span>
                )}
                {open && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={onClose}
                        aria-label={t('Tutup navigasi')}
                        className="lg:hidden h-9 w-9 rounded-lg text-ob-ink-3"
                    >
                        <X className="h-4 w-4" />
                    </Button>
                )}
            </div>

            {/* Grup */}
            <nav className="ob-scroll flex-1 min-h-0 pr-3" aria-label={t('Menu')}>
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0 pl-[14px]">
                    {groups.map((g) => {
                        const isActive = g.key === activeGroupKey;
                        const isOpen = !isCollapsed && g.key === openKey && g.items.length > 0;
                        const badge = groupBadge(g);
                        const iconBox = (
                            <span className="relative flex h-12 w-12 shrink-0 items-center justify-center">
                                {g.icon}
                                {isCollapsed && (
                                    <CountBadge count={badge} className="absolute right-1 top-1" />
                                )}
                            </span>
                        );
                        const label = !isCollapsed && (
                            <span className="min-w-0 flex-1 truncate pl-0.5">{menu(g.label)}</span>
                        );

                        /* Grup tanpa sub-item: tautan langsung. */
                        if (g.href) {
                            return (
                                <li key={g.key}>
                                    <AppLink
                                        href={g.href}
                                        onClick={onClose}
                                        aria-current={isActive ? 'page' : undefined}
                                        className={cn(rowBase, isActive ? rowActive : rowIdle)}
                                    >
                                        {iconBox}
                                        {label}
                                        {isCollapsed && <RailTooltip label={menu(g.label)} />}
                                    </AppLink>
                                </li>
                            );
                        }

                        const onGroupClick = (e: React.MouseEvent<HTMLButtonElement>) => {
                            if (isCollapsed) {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setFlyout((f) => (f?.key === g.key ? null : { key: g.key, top: rect.top }));
                            } else {
                                setOpenKey((k) => (k === g.key ? null : g.key));
                            }
                        };

                        return (
                            <li key={g.key}>
                                {/* desain-abaikan: baris navigasi rel (ikon + label + lencana, gaya rowBase) bukan tombol aksi; Button memaksa tinggi/rata tengah */}
                                <button
                                    type="button"
                                    onClick={onGroupClick}
                                    aria-expanded={isCollapsed ? flyout?.key === g.key : isOpen}
                                    aria-haspopup={isCollapsed ? 'menu' : undefined}
                                    aria-current={isActive ? 'true' : undefined}
                                    className={cn(rowBase, 'w-full text-left', isActive ? rowActive : rowIdle)}
                                >
                                    {iconBox}
                                    {label}
                                    {!isCollapsed && (
                                        badge > 0 ? (
                                            <CountBadge count={badge} className="mr-3.5" />
                                        ) : (
                                            <ChevronRight
                                                className={cn(
                                                    'mr-3 h-3.5 w-3.5 shrink-0 transition-transform duration-150',
                                                    isOpen && 'rotate-90',
                                                    isActive ? 'text-ob-invert-ink' : 'text-ob-ink-3',
                                                )}
                                            />
                                        )
                                    )}
                                    {isCollapsed && (
                                        <RailTooltip label={menu(g.label)} hint={g.items.map((i) => menu(i.label)).join(' · ')} />
                                    )}
                                </button>

                                {/* Sub-item: menggantung di garis pandu dari ikon grupnya */}
                                {isOpen && (
                                    <ul className="relative m-0 mt-1 mb-2 ml-6 list-none py-0.5 pl-[22px] pr-0 flex flex-col gap-0.5 ob-fade-in">
                                        <span aria-hidden="true" className="absolute left-0 top-1 bottom-1 w-px bg-ob-line-strong" />
                                        {g.items.map((item) => {
                                            const cur = matches(currentUrl, item.matchPrefix);
                                            const count = badgeOf(item);
                                            return (
                                                <li key={item.href}>
                                                    <AppLink
                                                        href={item.href}
                                                        onClick={onClose}
                                                        aria-current={cur ? 'page' : undefined}
                                                        className={cn(
                                                            'flex h-[34px] items-center justify-between gap-2 rounded-lg pl-3.5 pr-3 text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ob-act-fill',
                                                            cur
                                                                ? 'bg-ob-inner font-semibold text-ob-ink'
                                                                : 'font-medium text-ob-ink-2 hover:bg-ob-hover hover:text-ob-ink',
                                                        )}
                                                    >
                                                        <span className="truncate">{menu(item.label)}</span>
                                                        {count > 0 && (
                                                            <span className={cn('text-xs font-medium', cur ? 'text-ob-ink-2' : 'text-ob-ink-3')}>
                                                                {count}
                                                            </span>
                                                        )}
                                                    </AppLink>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </nav>

            {/* Flyout grup untuk rel ciut */}
            {isCollapsed && flyout && flyoutGroup && (
                <div
                    role="menu"
                    aria-label={menu(flyoutGroup.label)}
                    style={{ top: flyout.top, left: RAIL_WIDTH + 8 }}
                    className="fixed z-50 flex w-48 flex-col gap-0.5 rounded-2xl border border-ob-line bg-ob-card p-2 shadow-xl shadow-black/20 ob-fade-in"
                >
                    <span className="px-2.5 pt-1.5 pb-2 text-xs font-semibold text-ob-ink-3">{menu(flyoutGroup.label)}</span>
                    {flyoutGroup.items.map((item) => {
                        const cur = matches(currentUrl, item.matchPrefix);
                        const count = badgeOf(item);
                        return (
                            <AppLink
                                key={item.href}
                                href={item.href}
                                role="menuitem"
                                onClick={() => setFlyout(null)}
                                className={cn(
                                    'flex h-[34px] items-center justify-between rounded-lg px-2.5 text-[13px]',
                                    cur ? 'bg-ob-inner font-semibold text-ob-ink' : 'font-medium text-ob-ink-2 hover:bg-ob-hover hover:text-ob-ink',
                                )}
                            >
                                <span className="truncate">{menu(item.label)}</span>
                                {count > 0 && <span className="text-xs text-ob-ink-3">{count}</span>}
                            </AppLink>
                        );
                    })}
                </div>
            )}

            {/* Pengalih tema (akun kini ada di header) */}
            <div className="mt-2 pl-[14px] pr-3 pb-2.5">
                {isCollapsed ? (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={onToggleDark}
                        aria-label={darkMode ? t('Ganti ke tema terang') : t('Ganti ke tema gelap')}
                        className="group relative h-12 w-12 rounded-xl text-ob-ink-3"
                    >
                        {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                        <RailTooltip label={darkMode ? t('Tema terang') : t('Tema gelap')} />
                    </Button>
                ) : (
                    <div role="group" aria-label={t('Tema')} className="flex gap-0.5 rounded-full border border-ob-line bg-ob-card p-[3px]">
                        {(
                            [
                                { dark: true, label: t('Gelap'), icon: <Moon className="h-3.5 w-3.5" /> },
                                { dark: false, label: t('Terang'), icon: <Sun className="h-3.5 w-3.5" /> },
                            ] as const
                        ).map((opt) => {
                            const pressed = darkMode === opt.dark;
                            return (
                                <Button
                                    key={opt.label}
                                    type="button"
                                    variant="ghost"
                                    aria-pressed={pressed}
                                    onClick={() => !pressed && onToggleDark()}
                                    className={cn(
                                        'h-8 flex-1 gap-1.5 px-0 text-xs',
                                        pressed ? 'bg-ob-invert font-semibold text-ob-invert-ink hover:bg-ob-invert hover:text-ob-invert-ink' : 'font-medium text-ob-ink-2 hover:bg-transparent hover:text-ob-ink',
                                    )}
                                >
                                    {opt.icon}
                                    {opt.label}
                                </Button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Ciut / lebar (desktop) */}
            <div className="hidden lg:block pl-[14px] pr-3 pb-5">
                <Button
                    type="button"
                    variant="ghost"
                    onClick={onToggleCollapse}
                    aria-expanded={!isCollapsed}
                    aria-label={isCollapsed ? t('Perlebar navigasi, pintasan [') : t('Ciutkan navigasi, pintasan [')}
                    className={cn(
                        'group relative h-9 gap-2.5 rounded-xl border border-ob-line px-0 text-xs font-medium text-ob-ink-3',
                        isCollapsed ? 'w-12 justify-center' : 'w-full px-3.5',
                    )}
                >
                    {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                    {!isCollapsed && <span className="flex-1 text-left">{t('Ciutkan')}</span>}
                    {!isCollapsed && (
                        <kbd className="rounded-sm border border-ob-line px-1.5 text-xs leading-[18px]">[</kbd>
                    )}
                    {isCollapsed && <RailTooltip label={t('Perlebar')} hint="[" />}
                </Button>
            </div>
        </aside>
    );
}
