import { usePage } from '@inertiajs/react';
import { Player, type PlayerRef } from '@remotion/player';
import type { Tutorial, Tutorials } from '@video/components/tutorial';
import type { RoleKey } from '@video/roles';
import { prefetchTutorialAudio } from '@video/sfx';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { t } from '@/i18n';
import { roleLabel } from '@/lib/roles';
import { cn } from '@/lib/utils';
import { primaryRoleKey, visibleRoleKeys } from './access';

const PILL = 'h-auto shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ob-act-fill';

export function duration(frames: number): string {
    const seconds = Math.round(frames / 30);
    return seconds < 60 ? t('{{seconds}} dtk', { seconds }) : t('{{minutes}} mnt {{seconds}} dtk', { minutes: Math.floor(seconds / 60), seconds: seconds % 60 });
}

/**
 * Tab video per role + Player + bab. Komposisi Remotion diputar langsung lewat @remotion/player (tanpa MP4).
 * Modul ini berat (Remotion) — selalu dimuat lazy lewat TutorialVideosLazy.
 */
/** Tab tambahan di depan tab peran, mis. video "Sekilas" (MP4) di halaman panduan. */
export type LeadingTab = { key: string; label: string; meta: string; render: () => React.ReactNode };

export interface TutorialVideosProps {
    tutorials: Tutorials;
    autoPlay?: boolean;
    fitViewport?: boolean;
    /** Tab peran yang tampil. Default: sesuai peran pengguna yang login (dialog Tutorial di aplikasi). */
    roleKeys?: RoleKey[];
    /** Tab yang dibuka pertama (kunci peran atau `leading.key`). */
    initial?: string;
    leading?: LeadingTab;
}

export default function TutorialVideos({ tutorials, autoPlay = false, fitViewport = false, roleKeys, initial, leading }: TutorialVideosProps) {
    const roles = usePage<{ auth: { roles?: string[] } }>().props.auth.roles ?? [];
    const keys = (roleKeys ?? visibleRoleKeys(roles)).filter((k) => tutorials[k]);
    const tabs: string[] = [...(leading ? [leading.key] : []), ...keys];
    const fallback = leading?.key ?? (roleKeys ? keys[0] : keys.includes(primaryRoleKey(roles)) ? primaryRoleKey(roles) : keys.at(-1));
    const [tab, setTab] = React.useState<string | undefined>(initial && tabs.includes(initial) ? initial : fallback);
    const [audioReady, setAudioReady] = React.useState(false);
    const showsRoleVideo = Boolean(tab && tutorials[tab as RoleKey]);

    React.useEffect(() => {
        if (!showsRoleVideo) return;

        let mounted = true;
        const assets = prefetchTutorialAudio();
        void Promise.allSettled(assets.map((asset) => asset.waitUntilDone())).then(() => {
            if (mounted) setAudioReady(true);
        });

        return () => {
            mounted = false;
            assets.forEach((asset) => asset.free());
        };
    }, [showsRoleVideo]);

    // Di layar sempit daftar tab menggulir ke samping: geser agar tab aktif terlihat (tanpa menggulir halaman).
    const tablist = React.useRef<HTMLDivElement>(null);
    React.useEffect(() => {
        const list = tablist.current;
        const el = list?.querySelector<HTMLElement>('[aria-selected="true"]');
        if (list && el && list.scrollWidth > list.clientWidth) list.scrollLeft = el.offsetLeft - list.clientWidth / 2 + el.offsetWidth / 2;
    }, [tab]);

    if (!tab || (tab !== leading?.key && !tutorials[tab as RoleKey])) {
        return <p className="rounded-2xl bg-ob-inner p-5 text-[13px] text-ob-ink-2">{t('Belum ada video tutorial untuk peran Anda di modul ini.')}</p>;
    }

    const tabButton = (key: string, label: string, meta: string) => {
        const on = tab === key;
        return (
            <Button
                key={key}
                type="button"
                variant="ghost"
                role="tab"
                aria-selected={on}
                onClick={() => {
                    if (key === leading?.key) setAudioReady(false);
                    setTab(key);
                }}
                className={cn(PILL, on ? 'bg-ob-invert font-semibold text-ob-invert-ink hover:bg-ob-invert hover:text-ob-invert-ink' : 'font-medium text-ob-ink-2 hover:bg-transparent hover:text-ob-ink')}
            >
                {label} <span className={cn('tabular-nums', on ? 'opacity-70' : 'text-ob-ink-3')}>· {meta}</span>
            </Button>
        );
    };

    let content = <Skeleton className="aspect-video w-full rounded-2xl" />;
    if (leading && tab === leading.key) {
        content = <>{leading.render()}</>;
    } else if (audioReady) {
        content = <TutorialPlayer key={tab} tutorial={tutorials[tab as RoleKey]!} autoPlay={autoPlay} fitViewport={fitViewport} />;
    }

    return (
        <div>
            {tabs.length > 1 && (
                <div ref={tablist} role="tablist" aria-label={t('Video per peran')} className="ob-no-scrollbar relative mb-4 flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-ob-line bg-ob-rail p-[3px]">
                    {leading && tabButton(leading.key, leading.label, leading.meta)}
                    {keys.map((key) => tabButton(key, roleLabel(tutorials[key]!.role.spatie), duration(tutorials[key]!.frames)))}
                </div>
            )}
            {content}
        </div>
    );
}

function TutorialPlayer({ tutorial, autoPlay, fitViewport }: { tutorial: Tutorial; autoPlay: boolean; fitViewport: boolean }) {
    const playerRef = React.useRef<PlayerRef>(null);
    const [chapter, setChapter] = React.useState(0);

    // Player baru terpasang setelah wadahnya tampil; callback ref memasang listener saat itu.
    const attach = React.useCallback(
        (player: PlayerRef | null) => {
            playerRef.current = player;
            player?.addEventListener('frameupdate', ({ detail }) => {
                const index = tutorial.chapters.findLastIndex((c) => detail.frame >= c.frame);
                setChapter((current) => (current === index ? current : index));
            });
        },
        [tutorial],
    );

    const jump = (frame: number) => {
        playerRef.current?.seekTo(frame);
        playerRef.current?.play();
    };

    return (
        // Di dialog, lebar video dibatasi tinggi layar agar judul, tab, video, dan bab muat tanpa menggulir.
        <div role="tabpanel" aria-label={t('Tutorial {{module}}', { module: roleLabel(tutorial.role.spatie) })} className="mx-auto w-full" style={fitViewport ? { maxWidth: 'calc((100dvh - 19rem) * 16 / 9)' } : undefined}>
            {/* Video memakai token terang (sama dengan screenshot-nya) walau aplikasi sedang mode gelap. */}
            <div className="ob-light overflow-hidden rounded-2xl border border-ob-line bg-ob-page">
                <Player
                    ref={attach}
                    component={tutorial.component}
                    durationInFrames={tutorial.frames}
                    fps={30}
                    compositionWidth={1920}
                    compositionHeight={1080}
                    style={{ width: '100%', aspectRatio: '16 / 9' }}
                    controls
                    autoPlay={autoPlay}
                    // Tanpa autoplay, tampilkan frame saat judul intro sudah muncul (frame 0 masih kosong karena fade-in).
                    initialFrame={autoPlay ? 0 : Math.min(60, tutorial.frames - 1)}
                    clickToPlay
                    // CSP pratinjau mengizinkan Blob dari aset audio lokal. Tag bersama Remotion memakai data:.
                    numberOfSharedAudioTags={0}
                />
            </div>

            <nav aria-label={t('Bab tutorial')} className="ob-no-scrollbar mt-4 flex max-w-full gap-1.5 overflow-x-auto">
                {tutorial.chapters.map((c, i) => (
                    <Button
                        key={c.label}
                        type="button"
                        variant="ghost"
                        aria-current={chapter === i ? 'step' : undefined}
                        onClick={() => jump(c.frame)}
                        className={cn(PILL, chapter === i ? 'bg-ob-invert font-semibold text-ob-invert-ink hover:bg-ob-invert hover:text-ob-invert-ink' : 'bg-ob-inner font-medium text-ob-ink-2 hover:bg-ob-hover hover:text-ob-ink')}
                    >
                        {c.label}
                    </Button>
                ))}
            </nav>
        </div>
    );
}
