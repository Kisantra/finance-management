import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
    AppWindow, ArrowLeftRight, Badge, Banknote, CalendarDays, ChartColumn, CheckSquare,
    ChevronRight, ChevronsUpDown, CircleHelp, CirclePlay, CircleUser, Component, Ellipsis,
    FileText, Hash, Inbox, KeyRound, Languages, LayoutDashboard, LayoutPanelTop, Link2, Loader,
    Menu, MessageSquare, Moon, MousePointer2, Palette, PanelRight, PanelsTopLeft, Pilcrow, RectangleEllipsis,
    RectangleHorizontal, Rows3, Ruler, ScanText, Search, SeparatorHorizontal, SlidersHorizontal,
    Sparkles, SquarePlus, Sun, Table2, Tag, TextCursorInput, ToggleLeft, Type, Upload, type LucideIcon,
} from 'lucide-react';
import { Toaster } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { TooltipButton, TooltipProvider } from '@/components/ui/tooltip';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import logo from '../../../public/favicon-96x96.png';
import { catalog } from './catalog';
import { Foundations } from './foundations';
import { copy, Viewer } from './viewer';

const foundations = [
    { id: 'colors', name: t('Warna'), icon: Palette, description: t('Salin nama token atau nilai warna yang digunakan dalam tema aktif.') },
    { id: 'type', name: t('Tipografi'), icon: Type, description: t('Bandingkan ukuran, ketebalan, dan tinggi baris teks antarmuka.') },
    { id: 'spacing', name: t('Jarak & radius'), icon: Ruler, description: t('Ukuran jarak antar-elemen dan lengkungan sudut komponen.') },
] as const;

const icons: Record<string, LucideIcon> = {
    Button: MousePointer2, Badge, Autocomplete: Search, Avatar: CircleUser, Card: RectangleHorizontal,
    Checkbox: CheckSquare, ColorInput: Palette, Combobox: ChevronsUpDown, DatePicker: CalendarDays,
    Dialog: AppWindow, DropdownMenu: Ellipsis, Input: TextCursorInput, Label: Tag, Popover: MessageSquare,
    ScrollArea: Rows3, SegmentedControl: RectangleEllipsis, Separator: SeparatorHorizontal, Sheet: PanelRight,
    Skeleton: Loader, Slider: SlidersHorizontal, Switch: ToggleLeft, Tabs: PanelsTopLeft, Textarea: Pilcrow,
    Tooltip: CircleHelp, BacaStruk: ScanText, BankLogo: Banknote, ConfirmDialog: AppWindow, CurrencyInput: Hash,
    DataTable: Table2, EmptyState: Inbox, FilePreviewDialog: FileText, FileUpload: Upload, FinancingBadge: Badge,
    FormSection: LayoutPanelTop, JournalBox: FileText, PageHeader: Type, Pagination: ArrowLeftRight,
    QuickAddCategoryDialog: SquarePlus, SaranKategori: Sparkles, StatsCard: ChartColumn, AppLink: Link2,
    PasswordInput: KeyRound, CashFlowChart: ChartColumn, LanguageSwitcher: Languages, TutorialButton: CirclePlay,
    Widget: LayoutDashboard,
};

const groups = ['Aksi', 'Formulir', 'Tampilan data', 'Navigasi', 'Tata letak', 'Overlay', 'Umpan balik', 'Keuangan', 'Domain'];
const sections = [
    { name: t('Fondasi'), items: [...foundations] },
    ...groups.map(name => ({
        name, items: catalog.filter(item => item.group === name).map(item => ({
            ...item, name: item.id, icon: icons[item.id] ?? Badge,
        })),
    })),
];

function Navigation({ active, close }: { active: string; close?: () => void }) {
    const [query, setQuery] = useState('');
    const nav = useRef<HTMLElement>(null);
    const filtered = sections.map(section => ({
        ...section,
        items: section.items.filter(item =>
            [item.name, section.name, item.description].join(' ').toLowerCase().includes(query.toLowerCase().trim()),
        ),
    })).filter(section => section.items.length);

    useLayoutEffect(() => {
        const el = nav.current;
        if (query && el) el.scrollTop = 0;
        else el?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    }, [active, query]);

    return (
        <>
            <div className="px-4 pb-5 pt-5">
                <div className="mb-6 flex items-center gap-3 px-2">
                    <img src={logo} alt="" width={36} height={36} />
                    <div><p className="text-lg font-bold tracking-tight">Obsidian</p>
                        <p className="text-xs text-ob-ink-2">Kisantra Finance</p>
                    </div>
                </div>
                <Input type="search" data-search="" aria-label={t('Cari komponen')} placeholder={t('Cari komponen')}
                    icon={<Search className="size-4" />} value={query} onChange={e => setQuery(e.target.value)}
                    onKeyDown={e => {
                        if (e.key === 'Enter') nav.current?.querySelector('a')?.click();
                    }}
                    iconRight={!query && !close ? <kbd className="flex size-5 -translate-y-0.5 items-center justify-center rounded-lg border border-ob-line-strong text-xs">/</kbd> : undefined} />
            </div>
            <nav ref={nav} aria-label={t('Katalog komponen')} className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 pb-6">
                {filtered.map(section => (
                    <section key={section.name}>
                        <h2 className="mb-2 flex justify-between px-3 text-[11px] font-semibold uppercase tracking-wider text-ob-ink-3">
                            {t(section.name)}<span className="tabular-nums">{section.items.length}</span>
                        </h2>
                        {section.items.map(({ id, name, icon: Icon }) => (
                            <Button key={id} variant="ghost" asChild className={cn(
                                'h-9 w-full justify-start gap-3 rounded-xl px-3 text-[13px]',
                                active === id && 'bg-ob-act/10 font-semibold text-ob-act hover:bg-ob-act/15 hover:text-ob-act',
                            )}>
                                <a href={'#' + id} aria-current={active === id ? 'page' : undefined}
                                    onClick={() => { setQuery(''); close?.(); }}>
                                    <Icon className="size-4 shrink-0" />{name}
                                </a>
                            </Button>
                        ))}
                    </section>
                ))}
                {!filtered.length && <p className="px-3 text-sm text-ob-ink-2">{t('Komponen tidak ditemukan.')}</p>}
            </nav>
        </>
    );
}

export function App() {
    const [id, setId] = useState(location.hash.slice(1));
    const [menu, setMenu] = useState(false);
    const [dark, setDark] = useState(() => localStorage.getItem('obsidian-theme') === 'dark');
    const foundation = foundations.find(item => item.id === id);
    const entry = catalog.find(item => item.id === id) ?? catalog.find(item => item.id === 'Button')!;
    const title = foundation?.name ?? entry.id;
    const active = foundation?.id ?? entry.id;
    useLayoutEffect(() => {
        document.documentElement.classList.toggle('dark', dark);
        localStorage.setItem('obsidian-theme', dark ? 'dark' : 'light');
    }, [dark]);
    useEffect(() => {
        document.title = title + ' · Obsidian · Kisantra Finance';
        window.scrollTo(0, 0);
    }, [title]);
    useEffect(() => {
        const change = () => setId(location.hash.slice(1));
        const search = (e: KeyboardEvent) => {
            if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey ||
                (e.target as Element).closest('input,textarea,[contenteditable],[role="dialog"]')) return;
            e.preventDefault();
            const input = document.querySelector<HTMLInputElement>('[data-search]');
            if (input?.offsetWidth) input.focus();
            else setMenu(true);
        };
        window.addEventListener('hashchange', change);
        window.addEventListener('keydown', search);
        return () => {
            window.removeEventListener('hashchange', change);
            window.removeEventListener('keydown', search);
        };
    }, []);

    return (
        <TooltipProvider delayDuration={250}>
            <aside className="fixed inset-y-0 left-0 hidden w-[272px] flex-col border-r border-ob-line bg-ob-card lg:flex">
                <Navigation active={active} />
            </aside>
            <Sheet open={menu} onOpenChange={setMenu}>
                <SheetContent size="sm">
                    <SheetTitle className="sr-only">{t('Katalog komponen')}</SheetTitle>
                    <SheetDescription className="sr-only">{t('Pilih fondasi atau komponen.')}</SheetDescription>
                    <Navigation active={active} close={() => setMenu(false)} />
                </SheetContent>
            </Sheet>
            <div className="lg:pl-[272px]">
                <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-ob-line bg-ob-card px-3 sm:px-6 lg:px-8">
                    <div className="flex items-center gap-2 text-[13px] font-medium">
                        <Button variant="ghost" size="icon-sm" className="lg:hidden" aria-label={t('Buka katalog')} onClick={() => setMenu(true)}><Menu className="size-5" /></Button>
                        <Component className="hidden size-4 text-ob-ink-3 lg:block" />
                        <span className="text-ob-ink-2">{t('Playground')}</span>
                        <ChevronRight className="size-3.5 text-ob-ink-3" />
                        {foundation ? t('Fondasi') : t(entry.group)}
                    </div>
                    <div className="flex items-center gap-1">
                        <TooltipButton variant="ghost" size="icon" tip={dark ? t('Tema terang') : t('Tema gelap')} onClick={() => setDark(!dark)}>
                            {dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
                        </TooltipButton>
                        <Button variant="outline" size="sm" aria-label={t('Salin tautan')} className="size-10 p-0 sm:w-auto sm:px-4"
                            onClick={() => copy(location.href.split('#')[0] + '#' + active, t('Tautan disalin'))}>
                            <Link2 className="size-4" /><span className="hidden sm:inline">{t('Salin tautan')}</span>
                        </Button>
                    </div>
                </header>
                <main className="mx-auto w-full max-w-[1184px] px-4 pb-14 pt-6 sm:px-6 lg:px-8 lg:pt-8">
                    <PageHeader className="mb-6 [overflow-wrap:anywhere]" title={title} description={foundation?.description ?? (entry.id === 'Button'
                        ? t('Bandingkan varian, ukuran, dan status tombol. Klik tombol untuk melihat responsnya.')
                        : entry.description)} />
                    {foundation ? <Foundations page={foundation.id} dark={dark} /> : <Viewer key={active} entry={entry} />}
                </main>
            </div>
            <Toaster theme={dark ? 'dark' : 'light'} />
        </TooltipProvider>
    );
}
