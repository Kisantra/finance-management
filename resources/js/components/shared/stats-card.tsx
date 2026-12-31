import * as React from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatsCardProps {
    label: string;
    value: React.ReactNode;
    icon: React.ReactNode;
    color?: 'blue' | 'green' | 'purple' | 'red' | 'emerald' | 'yellow' | 'orange' | 'indigo';
    className?: string;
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

export function StatsCard({ label, value, icon, color = 'blue', className, inModal = false, hint, hintValue }: StatsCardProps) {
    const hasHint = hint != null && typeof hint !== 'boolean' && (typeof hint !== 'string' || hint.trim() !== '');

    const longAmount = typeof value === 'string' && /\d[\d.,]{11,}/.test(value);

    return (
        <Card
            className={cn(
                '@container/stat relative isolate flex min-w-0 flex-col wrap-anywhere',
                inModal ? 'rounded-2xl bg-ob-inner p-4' : 'p-[22px]',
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
                    <div
                        className={cn(
                            'inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold leading-snug',
                            tone[color] ?? tone.indigo,
                        )}
                    >
                        <span aria-hidden="true" className="shrink-0 [&_svg]:size-4">{icon}</span>
                        <span className="min-w-0 text-balance">{label}</span>
                    </div>
                    {hasHint && (
                        <div className="min-w-0 basis-full text-balance text-xs leading-snug text-ob-ink-2 @[16rem]/stat:flex-[1_1_7rem] @[16rem]/stat:text-right">
                            <div>{hint}</div>
                            {hintValue != null && (
                                <div className="text-[13px] font-semibold tabular-nums text-ob-ink">{hintValue}</div>
                            )}
                        </div>
                    )}
                </div>
                <div className={cn(
                    'text-balance font-semibold leading-tight tracking-tight tabular-nums text-ob-ink',
                    longAmount ? 'text-[clamp(1rem,7.5cqi,1.5rem)]' : 'text-[clamp(1.125rem,11cqi,1.5rem)]',
                )}>
                    {value}
                </div>
            </div>
        </Card>
    );
}
