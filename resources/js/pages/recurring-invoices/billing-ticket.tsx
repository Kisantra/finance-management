import { Button } from '@/components/ui/button';
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { formatTanggal, t, bahasaAktif } from '@/i18n';
import { cn, formatCurrency } from '@/lib/utils';
import { ChevronLeft, ChevronRight, RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
import { useId } from 'react';

function Receipt() {
    return (
        <svg
            viewBox="0 0 150 136"
            aria-hidden
            className="absolute right-3 top-4 w-16 @max-xs:hidden @lg:w-20 @3xl:static @3xl:w-28 shrink-0 ob-light "
            strokeLinecap="round"
        >
            <path className="fill-ob-act" d="M12 47 80 11 138 40V99L70 135 12 105Z" />
            <path fill="var(--sky)" d="M12 47 80 11 138 40 70 76Z" />
            {[12, 6, 0].map((y) => (
                <path
                    key={y}
                    transform={`translate(0 ${y})`}
                    className="fill-ob-card stroke-ob-ink-3"
                    d="M17 64 77 32 129 57V70L69 102 17 77Z"
                />
            ))}
            <path className="fill-ob-card" d="M17 64V22L33 14 40 17 48 7 55 10 63 0 77 7V32L129 57 69 89Z" />
            <path className="stroke-ob-chip" d="M17 64 77 32" />
            <path className="stroke-ob-act-fill" strokeWidth="4" d="M26 32 53 18M90 65 106 57" />
            <path
                className="stroke-ob-ink-2"
                opacity=".55"
                strokeWidth="2"
                d="M26 41 65 21M26 49 55 34M40 62 72 45M50 67 82 50M60 72 78 62"
            />
            <path className="fill-ob-act-fill" d="M12 72 69 101 138 65V99L70 135 12 105Z" />
            <path className="fill-ob-act" d="M69 101 138 65V99L70 135Z" />
            <path stroke="var(--sky)" strokeWidth="2" fill="none" d="M12 72 69 101 138 65" />
            <path className="stroke-ob-card" strokeWidth="3" d="M29 91 50 102" />
            <circle cx="125" cy="107" r="19" className="fill-ob-card stroke-ob-ink" strokeWidth="4" />
            <RefreshCw x={115} y={97} size={20} className="text-ob-act-fill" />
        </svg>
    );
}

export const percent = (value: number) => value.toLocaleString(bahasaAktif(), { style: 'percent', maximumFractionDigits: 1 });

interface Props {
    year: number;
    month: number;
    totals: number[];
    annual: boolean;
    contracts?: { equivalent: number; count: number; monthly: number; scheduled: number[] } | null;
    onChange: (month: number, year: number) => void;
}

export function BillingTicket({ year, month, totals, annual, contracts, onChange }: Props) {
    const pattern = useId();
    const values = totals.slice(1);
    const peak = Math.max(...values, 1);
    const heights = values.map((value) => 75 - (value / peak) * 68);
    const curve = heights
        .map((y, i) => (i ? `C${50 * i} ${heights[i - 1]} ${50 * i} ${y} ${50 * i + 25} ${y}` : `M25 ${y}`))
        .join(' ');
    const amount = contracts ? contracts.equivalent : annual ? values.reduce((a, b) => a + b, 0) : totals[month];
    const previous = totals[month - 1];
    const change = previous ? (amount - previous) / previous : null;
    const Trend = amount < previous ? TrendingDown : TrendingUp;
    const period = (
        <div className="flex items-center gap-2 text-sm font-semibold @max-xs:text-xs @max-xs:gap-1">
            <Button
                variant={null}
                size={null}
                aria-label={t('Bulan sebelumnya')}
                className="p-1 hover:bg-ob-hover"
                disabled={year === 2000 && month === 1}
                onClick={() => (month === 1 ? onChange(12, year - 1) : onChange(month - 1, year))}
            >
                <ChevronLeft size={16} />
            </Button>
            {formatTanggal(new Date(year, month - 1, 1), 'bulan')}
            <Button
                variant={null}
                size={null}
                aria-label={t('Bulan berikutnya')}
                className="p-1 hover:bg-ob-hover"
                disabled={year === 2100 && month === 12}
                onClick={() => (month === 12 ? onChange(1, year + 1) : onChange(month + 1, year))}
            >
                <ChevronRight size={16} />
            </Button>
        </div>
    );

    return (
        <>
            <div className="hidden @3xl:flex absolute right-0 top-0 h-11 items-center rounded-full border border-ob-line bg-ob-card px-3">
                {period}
            </div>
            <section className="billing-ticket dark grid grid-cols-1 @3xl:grid-cols-[44%_56%] rounded-3xl ">
                <div className="relative flex min-w-0 items-center gap-4 p-4 @3xl:p-6">
                    <Receipt />
                    <div className="min-w-0 space-y-2 @3xl:space-y-3">
                        <div className="@3xl:hidden @xs:pr-14">{period}</div>
                        <div className={cn('text-sm font-medium opacity-90', !annual && !contracts && 'hidden @3xl:block')}>
                            {contracts ? t('Nilai kontrak per bulan') : annual ? t('Nilai tagihan {{year}}', { year }) : t('Nilai tagihan bulan ini')}
                        </div>
                        <div
                            className={cn(
                                'font-bold tracking-tight leading-tight @xs:pr-14 @3xl:pr-0 break-words',
                                amount >= 1e9 ? 'text-xl @5xl:text-3xl' : 'text-2xl @lg:text-3xl @5xl:text-4xl',
                            )}
                        >
                            {formatCurrency(amount)}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs @lg:text-sm">
                            {contracts ? (
                                <span>{t('{{count}} kontrak aktif', { count: contracts.count })} · {t('Jasa setelah diskon')}</span>
                            ) : annual ? (
                                t('Termasuk jadwal yang belum dibuat')
                            ) : change === null ? (
                                t('Belum ada nilai pembanding')
                            ) : (
                                <>
                                    <span
                                        className={cn(
                                            'flex gap-1 items-center font-semibold',
                                            change < 0 ? 'text-ob-badge' : 'text-ob-pos',
                                        )}
                                    >
                                        <Trend size={16} />
                                        {change > 0 ? '+' : ''}
                                        {percent(change)}
                                    </span>
                                    {t('dari {{month}}', { month: formatTanggal(new Date(year, month - 2, 1), { month: 'long' }) })}
                                </>
                            )}
                        </div>
                    </div>
                </div>
                <div className="billing-plot min-w-0 relative px-4 pb-4 @3xl:px-7 @3xl:py-4">
                    <div className={cn('flex flex-wrap justify-between gap-1 text-xs font-semibold mb-3', !contracts && 'hidden @3xl:flex')}>
                        {contracts ? t('Jasa terjadwal · {{period}}', { period: formatTanggal(new Date(year, month - 1, 1), { month: 'short', year: 'numeric' }) }) : t('Tren tagihan')}
                        <span className="opacity-90">{contracts ? formatCurrency(totals[month]) : year}</span>
                    </div>
                    <div className="relative">
                        <svg
                            viewBox="0 0 600 80"
                            className={cn('w-full h-16', annual ? '@3xl:h-28' : '@3xl:h-20')}
                            preserveAspectRatio="none"
                            aria-hidden
                        >
                            <pattern id={pattern} width="6" height="80" patternUnits="userSpaceOnUse">
                                <path d="M1 0V80" className="stroke-ob-act-fill" strokeWidth="1.4" />
                            </pattern>
                            <path d="M0 7H600M0 41H600M0 75H600" stroke="currentColor" opacity=".1" />
                            <path d={curve + 'V75H25Z'} fill={`url(#${pattern})`} />
                            <path d={curve} stroke="var(--ob-act)" strokeWidth="2.5" fill="none" vectorEffect="non-scaling-stroke" />
                        </svg>
                        <div className="flex h-6">
                            {values.map((value, i) => {
                                const label = formatTanggal(new Date(year, i, 1), { month: 'short' });
                                const title = label + ' · ' + formatCurrency(value);
                                return (
                                    <TooltipProvider key={i}>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    variant={null}
                                                    size={null}
                                                    className="flex-1 min-w-0 group flex flex-col justify-end items-center text-xs font-normal"

                                                    aria-label={title}
                                                    aria-pressed={month === i + 1}
                                                    onClick={() => onChange(i + 1, year)}
                                                >
                                                    <span
                                                        className={cn(
                                                            'absolute -translate-y-1/2 rounded-full bg-ob-act group-hover:scale-125 motion-safe:transition-transform',
                                                            month === i + 1
                                                                ? 'size-2.5 border-2 border-current ring-4 ring-ob-act-fill/40'
                                                                : 'size-1',
                                                        )}
                                                        style={{ top: `calc((100% - 1.5rem) * ${heights[i] / 80})` }}
                                                    />
                                                    <span
                                                        className={cn(
                                                            'group-hover:underline',
                                                            month === i + 1 ? 'font-bold' : 'opacity-70',
                                                        )}
                                                    >
                                                        <span className="hidden @lg:inline">{label}</span>
                                                        <span className="@lg:hidden">{label[0]}</span>
                                                    </span>
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>{title}</TooltipContent>
                                        </Tooltip>
                                    </TooltipProvider>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </section>
        </>
    );
}
