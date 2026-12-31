import * as React from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { t } from '@/i18n';
import { cn, formatCurrency } from '@/lib/utils';

/*
 * Jarak label mengikuti lebar bidang grafik. Semua nilai tetap tersedia
 * melalui fokus, sorotan dan tabel untuk pembaca layar.
 * Spesifikasi: artboard "Grafik arus kas" di kanvas desain.
 */

export interface CashFlowSeries {
    labels: string[];
    income: number[];
    expenses: number[];
}

interface CashFlowChartProps extends CashFlowSeries {
    /** Tinggi area batang dalam px. */
    height?: number;
    className?: string;
}

const Y_TICKS = 3;

/**
 * Angka ringkas untuk sumbu: 1,2 jt · 800 rb · 2 M. Angkanya tetap format id-ID (D6); hanya satuan
 * ringkasnya yang diterjemahkan (en: 1,2M · 800K · 2B).
 */
export function compactRupiah(value: number): string {
    const abs = Math.abs(value);
    const f = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 1 });
    if (abs >= 1_000_000_000) return t('{{value}} M', { value: f(value / 1_000_000_000) });
    if (abs >= 1_000_000) return t('{{value}} jt', { value: f(value / 1_000_000) });
    if (abs >= 1_000) return t('{{value}} rb', { value: f(value / 1_000) });
    return f(value);
}

/** Langkah sumbu yang "bulat" (1, 2, 2.5, 5 × 10^n); batas atas = 3 langkah, dengan ruang tooltip. */
function niceMax(max: number): number {
    if (max <= 0) return 3_000_000;
    const raw = (max * 1.15) / Y_TICKS;
    const exp = Math.pow(10, Math.floor(Math.log10(raw)));
    const unit = raw / exp;
    const step = (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10) * exp;
    return step * Y_TICKS;
}

export function CashFlowChart({ labels, income, expenses, height = 200, className }: CashFlowChartProps) {
    const n = labels.length;
    const [active, setActive] = React.useState<number | null>(null);
    const axis = React.useRef<HTMLDivElement>(null);
    const [visible, setVisible] = React.useState<boolean[]>([]);

    React.useLayoutEffect(() => {
        // Tanggal lintas bulan lebih lebar. Sisakan ruang untuk label terakhir.
        const ticks = Array.from(axis.current!.children);
        const measure = () => {
            const boxes = ticks.map(tick => tick.getBoundingClientRect());
            let right = -Infinity;
            setVisible(boxes.map((box, i) => {
                if (i === boxes.length - 1) return true;
                if (box.left < right + 12 || box.right + 12 > boxes[boxes.length - 1].left) return false;
                right = box.right;
                return true;
            }));
        };
        const observer = new ResizeObserver(measure);
        observer.observe(axis.current!);
        ticks.forEach(tick => observer.observe(tick));
        measure();
        return () => observer.disconnect();
    }, [labels]);

    const max = niceMax(Math.max(0, ...income, ...expenses));
    const ticks = Array.from({ length: Y_TICKS + 1 }, (_, i) => (max * (Y_TICKS - i)) / Y_TICKS);

    const columns = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` };

    const h = (v: number) => (max === 0 ? 0 : Math.max(v > 0 ? 2 : 0, Math.round((v / max) * height)));

    return (
        <div className={cn('grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3', className)}>
            <div
                aria-hidden="true"
                className="flex flex-col justify-between text-right text-xs leading-none text-ob-ink-3"
                style={{ height }}
            >
                {ticks.map((tick, i) => (
                    <span key={i}>{i === ticks.length - 1 ? '0' : compactRupiah(tick)}</span>
                ))}
            </div>

            <div className="relative" style={{ height }}>
                <div className="absolute inset-0 flex flex-col justify-between">
                    {ticks.map((_, i) => (
                        <span
                            key={i}
                            className={cn(
                                'border-t',
                                i === ticks.length - 1 ? 'border-solid border-ob-line-strong' : 'border-dashed border-ob-line',
                            )}
                        />
                    ))}
                </div>
                <TooltipProvider delayDuration={150}>
                    <div className="absolute inset-0 grid items-end" style={columns}>
                        {labels.map((label, i) => (
                            <Tooltip key={i} open={active === i} onOpenChange={open => setActive(current => open ? i : current === i ? null : current)}>
                                <TooltipTrigger asChild onClick={event => {
                                    // Tap pada layar sentuh tidak memicu hover Radix.
                                    event.preventDefault();
                                    setActive(i);
                                }}>
                                    <span
                                        tabIndex={0} role="img"
                                        aria-label={t('{{period}}: pemasukan {{income}}, pengeluaran {{expense}}', {
                                            period: label, income: formatCurrency(income[i]), expense: formatCurrency(expenses[i]),
                                        })}
                                        className="flex h-full items-end justify-center gap-[6%] rounded-lg focus-visible:outline-2 focus-visible:outline-ob-act"
                                    >
                                        <span className={cn('w-[34%] max-w-5 rounded-t-lg bg-ob-act', i !== n - 1 && 'opacity-60')} style={{ height: h(income[i]) }} />
                                        <span className={cn('w-[34%] max-w-5 rounded-t-lg bg-ob-neg', i !== n - 1 && 'opacity-60')} style={{ height: h(expenses[i]) }} />
                                    </span>
                                </TooltipTrigger>
                                <TooltipContent collisionPadding={8} className="grid gap-1 tabular-nums">
                                    <strong>{label}</strong>
                                    <span>{t('Pemasukan')} · {formatCurrency(income[i])}</span>
                                    <span>{t('Pengeluaran')} · {formatCurrency(expenses[i])}</span>
                                </TooltipContent>
                            </Tooltip>
                        ))}
                    </div>
                </TooltipProvider>
            </div>

            <span aria-hidden="true" />
            <div ref={axis} aria-hidden="true" className="grid overflow-hidden pt-2 text-xs text-ob-ink-3" style={columns}>
                {labels.map((label, i) => (
                    <span key={i} className={cn(
                        'w-max justify-self-center whitespace-nowrap',
                        n > 1 && i === 0 && 'justify-self-start',
                        n > 1 && i === n - 1 && 'justify-self-end font-semibold text-ob-ink',
                        !visible[i] && 'invisible',
                    )}>
                        {label}
                    </span>
                ))}
            </div>

            {/* Tabel tidak bisa dipaksa selebar 1 px oleh .sr-only (melebar sesuai isi dan menggeser
                halaman di ponsel), jadi dibungkus div.sr-only. */}
            <div className="sr-only">
            {/* desain-abaikan: tabel data khusus pembaca layar (sr-only) sebagai pengganti grafik, bukan tabel tampilan */}
            <table>
                <caption>{t('Pemasukan dan pengeluaran per periode, dalam rupiah')}</caption>
                <thead>
                    <tr>
                        <th>{t('Periode')}</th>
                        <th>{t('Pemasukan')}</th>
                        <th>{t('Pengeluaran')}</th>
                    </tr>
                </thead>
                <tbody>
                    {labels.map((label, i) => (
                        <tr key={i}>
                            <td>{label}</td>
                            <td>{income[i].toLocaleString('id-ID')}</td>
                            <td>{expenses[i].toLocaleString('id-ID')}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            </div>
        </div>
    );
}
