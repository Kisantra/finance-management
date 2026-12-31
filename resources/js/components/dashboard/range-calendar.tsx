import { format } from 'date-fns';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import * as React from 'react';
import { DayPicker } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { bahasaAktif, dateLocale, polaTanggal, t } from '@/i18n';
import { cn, toLocalIso } from '@/lib/utils';

const MAX_DAYS = 731; // sama dengan DashboardChartRequest::MAX_RANGE_DAYS

/* Hari ini: tepi biru + titik kecil di bawah angka, seperti referensi. */
const TODAY =
    "[&>button]:border-ob-act-fill/60 [&>button]:after:absolute [&>button]:after:bottom-[4px] [&>button]:after:h-1 [&>button]:after:w-1 [&>button]:after:rounded-full [&>button]:after:bg-ob-act [&>button]:after:content-['']";
const RANGE_END =
    '[&>button]:border-transparent [&>button]:bg-ob-act-fill [&>button]:font-semibold [&>button]:text-white [&>button]:hover:bg-ob-act-fill [&>button]:after:bg-current';
/*
 * react-day-picker baru menandai range_start bila from DAN to terisi, jadi tanggal yang baru diklik
 * sekali tidak punya tanda apa pun. Penanda klik pertama + pratinjau rentang dipasang sendiri lewat
 * modifiers: tanggal awal solid dengan cincin, tanggal yang disorot/difokus bergaris putus-putus.
 */
const DRAFT = RANGE_END + ' [&>button]:ring-4 [&>button]:ring-ob-act-fill/25';
const PREVIEW = '[&>button]:border-dashed [&>button]:border-ob-act-fill/50 [&>button]:bg-ob-act-fill/10';
const PREVIEW_END =
    '[&>button]:border-ob-act-fill [&>button]:bg-ob-act-fill/25 [&>button]:font-semibold [&>button]:text-ob-act [&>button]:hover:border-ob-act-fill [&>button]:hover:bg-ob-act-fill/25';

interface RangeCalendarProps {
    from: string;
    to: string;
    onApply: (from: string, to: string) => void;
}

const parse = (iso: string) => new Date(iso + 'T00:00:00');
const dayCount = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
/**
 * "5–12 Okt 2026", "28 Sep – 3 Okt 2026", atau "20 Des 2025 – 3 Jan 2026" — ringkas agar muat di kartu.
 * ZH berurutan tahun-bulan-hari: "2026年10月5日–12日", "2026年9月28日 – 10月3日".
 */
export const rangeLabel = (a: Date, b: Date) => {
    const f = (d: Date, pattern: string) => format(d, pattern, { locale: dateLocale() });
    const full = polaTanggal('tanggalRingkas');
    if (a.getTime() === b.getTime()) return f(a, full);
    if (a.getFullYear() !== b.getFullYear()) {
        return `${f(a, full)} – ${f(b, full)}`;
    }
    if (bahasaAktif() === 'zh') {
        return a.getMonth() === b.getMonth() ? `${f(a, full)}–${f(b, 'd日')}` : `${f(a, full)} – ${f(b, 'M月d日')}`;
    }
    return a.getMonth() === b.getMonth() ? `${f(a, 'd')}–${f(b, full)}` : `${f(a, polaTanggal('hariBulanRingkas'))} – ${f(b, full)}`;
};

export function RangeCalendar({ from, to, onApply }: RangeCalendarProps) {
    const [range, setRange] = React.useState({ from: parse(from), to: parse(to) });
    const [draftFrom, setDraftFrom] = React.useState<Date | null>(null);
    const [month, setMonth] = React.useState<Date>(() => parse(to));
    const [error, setError] = React.useState<string | null>(null);
    /** Tanggal yang sedang disorot/difokus setelah klik pertama, untuk pratinjau rentang. */
    const [hovered, setHovered] = React.useState<Date | null>(null);

    const selected = draftFrom ? { from: draftFrom, to: undefined } : range;

    const onDayClick = (day: Date) => {
        setError(null);
        if (!draftFrom) {
            setDraftFrom(day);
            return;
        }
        const [a, b] = day < draftFrom ? [day, draftFrom] : [draftFrom, day];
        if (dayCount(a, b) > MAX_DAYS) {
            setError(t('Rentang maksimal 2 tahun.'));
            setDraftFrom(null);
            return;
        }
        cancelDraft();
        setRange({ from: a, to: b });
    };

    const cancelDraft = () => {
        setDraftFrom(null);
        setHovered(null);
        setError(null);
    };

    const sameDay = (a: Date, b: Date) => a.getTime() === b.getTime();
    const target = draftFrom && hovered && !sameDay(draftFrom, hovered) ? hovered : null;
    const [lo, hi] = draftFrom && target ? (target < draftFrom ? [target, draftFrom] : [draftFrom, target]) : [null, null];
    const modifiers = {
        draft: draftFrom ?? undefined,
        previewEnd: target ?? undefined,
        preview: lo && hi ? (d: Date) => d > lo && d < hi : undefined,
    };

    const status = draftFrom
        ? lo && hi
            ? t('{{range}} · {{count}} hari', { range: rangeLabel(lo, hi), count: dayCount(lo, hi) })
            : t('Mulai {{date}} · pilih tanggal akhir', { date: format(draftFrom, polaTanggal('tanggalRingkas'), { locale: dateLocale() }) })
        : t('{{range}} · {{count}} hari', { range: rangeLabel(range.from, range.to), count: dayCount(range.from, range.to) });

    const navBtn =
        'flex h-8 w-8 items-center justify-center rounded-full border border-ob-line bg-ob-inner text-ob-ink-2 transition-colors hover:bg-ob-hover hover:text-ob-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ob-act-fill';

    return (
        <div className="flex flex-1 flex-col gap-3">
            <p role={error ? 'alert' : 'status'} className={cn('text-sm', error ? 'text-ob-late' : 'text-ob-ink-2')}>
                {error ?? status}
            </p>
            <div
                onMouseLeave={() => setHovered(null)}
                onKeyDown={(e) => {
                    if (e.key === 'Escape' && draftFrom) {
                        e.stopPropagation();
                        cancelDraft();
                    }
                }}
                className="flex flex-col gap-3"
            >
                <div className="flex items-center justify-between">
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))} aria-label={t('Bulan sebelumnya')} className={navBtn}>
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span aria-live="polite" className="text-[15px] font-semibold capitalize text-ob-ink">
                        {format(month, polaTanggal('judulKalender'), { locale: dateLocale() })}
                    </span>
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))} aria-label={t('Bulan berikutnya')} className={navBtn}>
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                </div>

                <DayPicker
                    mode="range"
                    selected={selected}
                    onSelect={() => {}}
                    onDayClick={onDayClick}
                    onDayMouseEnter={(d) => draftFrom && setHovered(d)}
                    onDayFocus={(d) => draftFrom && setHovered(d)}
                    modifiers={modifiers}
                    modifiersClassNames={{ draft: DRAFT, preview: PREVIEW, previewEnd: PREVIEW_END }}
                    month={month}
                    onMonthChange={setMonth}
                    locale={dateLocale()}
                    weekStartsOn={1}
                    hideNavigation
                    formatters={{ formatWeekdayName: (d) => format(d, 'EEEEE', { locale: dateLocale() }) }}
                    classNames={{
                        root: 'w-full',
                        months: 'w-full',
                        month: 'w-full',
                        month_caption: 'hidden',
                        month_grid: 'w-full border-collapse',
                        weekdays: 'grid grid-cols-7 gap-1.5',
                        weekday: 'pb-1 text-center text-xs font-medium text-ob-ink-3',
                        weeks: 'flex flex-col gap-1.5',
                        week: 'grid grid-cols-7 gap-1.5',
                        day: 'relative p-0 text-[13px]',
                        day_button:
                            'relative flex h-[34px] w-full items-center justify-center rounded-lg border border-ob-line-soft bg-ob-inner font-medium text-ob-ink transition-colors hover:border-ob-line-strong hover:bg-ob-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ob-act-fill',
                        today: TODAY,
                        range_middle: '[&>button]:border-ob-act-fill/35 [&>button]:bg-ob-act-fill/20 [&>button]:text-ob-ink',
                        range_start: RANGE_END,
                        range_end: RANGE_END,
                        selected: '',
                    }}
                />
            </div>

            <Button
                disabled={!!draftFrom || !!error}
                icon={<Check className="size-4" />}
                onClick={() => onApply(toLocalIso(range.from), toLocalIso(range.to))}
            >
                {t('Terapkan periode')}
            </Button>
        </div>
    );
}
