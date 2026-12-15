import { router, usePage } from '@inertiajs/react';
import { ChevronDown, LogOut, Moon, Sun } from 'lucide-react';
import * as React from 'react';
import { AppLink } from '@/components/app-link';
import { LanguageSwitcher } from '@/components/language-switcher';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import type { SharedProps } from '@/types';

/*
 * Kerangka Semua perusahaan. Halaman ini berada di LUAR /c/{company}, jadi tanpa rel
 * navigasi (isinya milik satu perusahaan); kontrolnya mengikuti header aplikasi: pil
 * bg-ob-rail tanpa garis bawah.
 */

const PILL =
    'flex h-11 shrink-0 items-center justify-center rounded-full border border-ob-line bg-ob-rail text-ob-ink transition-colors duration-150 ease-out hover:bg-ob-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ob-act-fill data-[state=open]:bg-ob-hover';

/** Tema tersimpan di localStorage 'theme' yang sama dengan AppLayout (dibaca app.blade.php sebelum render). */
function ThemeToggle() {
    const [dark, setDark] = React.useState(() => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'));

    React.useEffect(() => {
        document.documentElement.classList.toggle('dark', dark);
        localStorage.setItem('theme', dark ? 'dark' : 'light');
    }, [dark]);

    return (
        <button /* desain-abaikan: tombol tema = pil header bg-ob-rail yang sama dengan AppLayout */
            type="button"
            onClick={() => setDark((d) => !d)}
            aria-label={dark ? t('Ganti ke tema terang') : t('Ganti ke tema gelap')}
            className={cn(PILL, 'w-11')}
        >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
    );
}

function AccountMenu({ companyCount, platform }: { companyCount?: number; platform: boolean }) {
    const { auth } = usePage<SharedProps>().props;
    const user = auth.user;
    const initials = user?.name
        ? user.name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase()
        : 'U';

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button /* desain-abaikan: pemicu menu akun = pil header bg-ob-rail yang sama dengan AppLayout; Button tidak cocok sebagai kontrol header */
                    type="button"
                    aria-label={t('Akun: {{name}}', { name: user?.name ?? t('Pengguna', { context: 'nama' }) })}
                    className={cn(PILL, 'gap-2.5 pl-1.5 pr-1.5 sm:pr-3.5')}
                >
                    <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-ob-chip text-xs font-bold text-ob-ink">
                        {initials}
                    </span>
                    <span aria-hidden="true" className="hidden flex-col items-start leading-tight sm:flex">
                        <span className="max-w-40 truncate text-[13px] font-semibold text-ob-ink">{user?.name}</span>
                        {companyCount !== undefined && (
                            <span className="text-xs text-ob-ink-2">{t('{{count}} perusahaan', { count: companyCount })}</span>
                        )}
                    </span>
                    <ChevronDown className="hidden h-4 w-4 text-ob-ink-3 sm:block" />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate text-xs font-normal text-ob-ink-3">{user?.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {!platform && auth.isPlatformAdmin && (
                    <DropdownMenuItem asChild>
                        <AppLink href="/platform/features">{t('Platform Admin')}</AppLink>
                    </DropdownMenuItem>
                )}
                {/* Lewat klien Inertia agar token CSRF selalu segar (riwayat "419 PAGE EXPIRED"). */}
                <DropdownMenuItem onSelect={() => router.post('/logout')} className="text-ob-late">
                    <LogOut className="h-4 w-4 opacity-80" /> {t('Keluar')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function GroupShell({ companyCount, platform = false, children }: { companyCount?: number; platform?: boolean; children: React.ReactNode }) {
    const title = platform ? t('Platform Admin') : t('Semua perusahaan');

    return (
        <div className="ob-motion flex min-h-dvh flex-col bg-ob-page text-ob-ink">
            <a
                href="#isi"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ob-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
            >
                {t('Lewati ke isi')}
            </a>

            {/* Lebar & padding sama dengan konten AppLayout (1600 px), dan sama persis dengan <main> di bawah agar logo sejajar judul. */}
            <header>
                <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center gap-2 px-4 sm:gap-3 md:h-[84px] md:px-8">
                    <a href={platform ? '/platform/features' : '/grup'} className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ob-act-fill">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-ob-line bg-ob-inner">
                            <img src="/images/kisantra.png" alt="" className="h-6 w-6 object-contain" />
                        </span>
                        <span className="hidden min-w-0 flex-col leading-tight sm:flex">
                            <span className="truncate text-[13px] font-semibold text-ob-ink">Kisantra Finance</span>
                            <span className="truncate text-xs text-ob-ink-3">{title}</span>
                        </span>
                        <span className="sr-only sm:hidden">{title}</span>
                    </a>

                    <div className="ml-auto flex items-center gap-2">
                        <LanguageSwitcher compact className="h-11 bg-ob-rail px-4" />
                        <ThemeToggle />
                        <AccountMenu companyCount={companyCount} platform={platform} />
                    </div>
                </div>
            </header>

            <main id="isi" className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 px-4 pb-10 md:px-8">
                {children}
            </main>
        </div>
    );
}
