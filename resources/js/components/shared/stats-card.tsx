import { ChevronRight } from 'lucide-react';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface StatsCardProps {
    label: string;
    value: React.ReactNode;
    icon: React.ReactNode;
    color?: 'blue' | 'green' | 'purple' | 'red' | 'emerald' | 'yellow' | 'orange' | 'indigo';
    className?: string;
    valueClassName?: string;
    /** Buka daftar yang sesuai dengan angka ini. */
    onClick?: React.MouseEventHandler<HTMLButtonElement>;
    /** Navigasi dokumen penuh, misalnya saat berganti perusahaan. */
    href?: string;
    inModal?: boolean;
    /** Keterangan opsional di sisi kanan, mis. "Beban + Pendanaan". */
    hint?: React.ReactNode;
    /** Nilai pendukung yang sudah diformat, ditampilkan bersama keterangan. */
    hintValue?: React.ReactNode;
}

/* Satu makna per hue (Obsidian); warna tanpa makna semantik (ungu, indigo) jatuh ke netral. */
const tone: Record<NonNullable<StatsCardProps['color']>, string> = {
    blue: 'bg-ob-act/10 text-ob-act',
    green: 'bg-ob-pos/10 text-ob-pos',
    emerald: 'bg-ob-pos/10 text-ob-pos',
    red: 'bg-ob-late/10 text-ob-late',
    orange: 'bg-ob-neg/10 text-ob-neg',
    yellow: 'bg-ob-wait/10 text-ob-wait',
    purple: 'bg-ob-chip text-ob-ink-2',
    indigo: 'bg-ob-chip text-ob-ink-2',
};

export function StatsCard({ label, value, icon, color = 'blue', className, valueClassName, onClick, href, inModal = false, hint, hintValue }: StatsCardProps) {
    const id = React.useId();
    const hasHint = hint != null && typeof hint !== 'boolean' && (typeof hint !== 'string' || hint.trim() !== '');

    const longAmount = typeof value === 'string' && /\d[\d.,]{11,}/.test(value);
    const pillClass = cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold leading-snug @max-[11rem]/stat:gap-1 @max-[11rem]/stat:px-2 @max-[11rem]/stat:text-xs',
        tone[color] ?? tone.indigo,
    );
    const interactive = Boolean(onClick || href);
    const title = (
        <>
            <span aria-hidden="true" className="shrink-0 [&_svg]:size-4">{icon}</span>
            <span className="min-w-0 text-balance">{label}</span>
            {interactive && <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />}
        </>
    );

    return (
        <Card
            data-long-amount={longAmount || undefined}
            className={cn(
                '@container/stat relative isolate flex min-w-0 flex-col wrap-anywhere',
                inModal ? 'rounded-2xl bg-ob-inner p-4' : 'p-[22px]',
                interactive && 'transition-colors hover:border-ob-act focus-within:border-ob-act',
                className,
            )}
        >
            {!hasHint && (
                <svg
                    aria-hidden="true"
                    viewBox="0 0 144 128"
                    preserveAspectRatio="xMaxYMid slice"
                    className={cn(
                        'pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-1/3 max-w-40 [border-radius:inherit] opacity-15',
                        tone[color] ?? tone.indigo,
                        'bg-transparent',
                    )}
                >
                    {[36, 48, 60, 72, 84, 96, 108, 120].map(r => (
                        <circle key={r} cx="153" cy="104" r={r} fill="none" stroke="currentColor" />
                    ))}
                </svg>
            )}
            <div className="flex flex-1 flex-col justify-between gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                    {interactive ? (
                        <Button
                            asChild={Boolean(href)}
                            type={href ? undefined : 'button'}
                            variant={null}
                            size={null}
                            onClick={onClick}
                            aria-describedby={hasHint ? id + ' ' + id + '-hint' : id}
                            className={cn(pillClass, 'cursor-pointer text-left whitespace-normal after:absolute after:inset-0')}
                        >
                            {href ? <a href={href}>{title}</a> : title}
                        </Button>
                    ) : <div className={pillClass}>{title}</div>}
                    {hasHint && (
                        <div id={id + '-hint'} className="min-w-0 basis-full text-balance text-xs leading-snug text-ob-ink-2 @[16rem]/stat:flex-[1_1_7rem] @[16rem]/stat:text-right">
                            <div>{hint}</div>
                            {hintValue != null && (
                                <div className="text-[13px] font-semibold tabular-nums text-ob-ink">{hintValue}</div>
                            )}
                        </div>
                    )}
                </div>
                <div id={id} className={cn(
                    'text-balance font-semibold leading-tight tracking-tight tabular-nums text-ob-ink @max-[10rem]/stat:text-base',
                    longAmount ? 'text-[clamp(1rem,7.5cqi,1.5rem)]' : 'text-[clamp(1.125rem,11cqi,1.5rem)]',
                    valueClassName,
                )}>
                    {value}
                </div>
            </div>
        </Card>
    );
}
