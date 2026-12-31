import { ArrowDownLeft, ArrowUpRight, ChevronRight, Equal } from 'lucide-react';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n';
import { cn, formatCurrency } from '@/lib/utils';

export function signedAmount(value: number) {
    return (value > 0 ? '+' : value < 0 ? '−' : '') + formatCurrency(Math.abs(value));
}

export type FlowPart = 'income' | 'expense' | 'net';

// Ukur area gambar saja. Saat label pindah ke atas dan bawah, aliran juga berputar.
function Bands({ income, expenses }: { income: number; expenses: number }) {
    const ref = React.useRef<SVGSVGElement>(null);
    const [box, setBox] = React.useState({ width: 0, height: 0, vertical: false });

    React.useLayoutEffect(() => {
        const svg = ref.current!;
        const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
            setBox({ width, height, vertical: getComputedStyle(svg).getPropertyValue('--vertical').trim() === '1' });
        });
        observer.observe(svg);
        return () => observer.disconnect();
    }, []);

    const { width, height, vertical } = box;
    const deficit = income < expenses;
    const size = vertical ? width : height;
    const length = vertical ? height : width;
    const total = Math.max(income, expenses);
    const span = Math.min(size * (vertical ? 0.32 : 0.62), 110);
    const ratio = total ? Math.min(income, expenses) / total : 0;
    const reverse = deficit && !vertical;
    const point = (x: number, y: number) => vertical ? `${y},${x}` : `${reverse ? length - x : x},${y}`;

    return (
        <svg ref={ref} aria-hidden="true" className="home-bands">
            {size > 0 && [ratio, 1 - ratio].map((fraction, index) => {
                if (fraction <= 0) return null;
                const thickness = Math.max(1.5, span * fraction);
                const start = (size - span) / 2 + (index ? span * ratio + 2 : -2);
                const end = vertical
                    ? size * (index ? 0.75 : 0.25) - thickness / 2
                    : index ? size - thickness - 5 : 5;
                const path = (y: number, back = false) => {
                    const a = point(3, start + y);
                    const b = point(length - 3, end + y);
                    const c = point(length * 0.45, start + y);
                    const d = point(length * 0.55, end + y);
                    return back ? `${b} C${d} ${c} ${a}` : `${a} C${c} ${d} ${b}`;
                };
                const lines = Math.ceil(thickness / 5);
                const angle = vertical ? (deficit ? -90 : 90) : 0;

                return (
                    <g key={index} className={cn(index ? (deficit ? 'text-ob-neg' : 'text-ob-act') : deficit ? 'text-ob-pos' : 'text-ob-neg')}>
                        <path d={`M${path(0)} L${path(thickness, true)} Z`} fill="currentColor" fillOpacity=".18" />
                        {Array.from({ length: lines + 1 }, (_, i) => (
                            <path key={i} d={`M${path(thickness * i / lines)}`} stroke="currentColor" strokeOpacity={i === lines ? .82 : .38} fill="none" />
                        ))}
                        <path
                            d={`M${point(3, start)} L${point(3, start + thickness)} M${point(length - 3, end)} L${point(length - 3, end + thickness)}`}
                            stroke="currentColor" strokeWidth="5" strokeLinecap="round"
                        />
                        {thickness > 8 && (
                            <g className="home-arrow" style={{ offsetPath: `path("M${path(thickness / 2, deficit)}")` }}>
                                <circle r={Math.min(vertical ? 9 : 11, thickness * .7)} fill="currentColor" />
                                <path d="M-4,0 H4 M0,-4 L4,0 L0,4" transform={`rotate(${angle})`} fill="none" stroke="var(--ob-card)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </g>
                        )}
                    </g>
                );
            })}
        </svg>
    );
}

interface FlowProps {
    income: number;
    expenses: number;
    onOpen: (part: FlowPart) => void;
}

export function FlowRibbon({ income, expenses, onOpen }: FlowProps) {
    const deficit = income < expenses;
    const main = deficit ? 'expense' : 'income';
    const amounts = {
        income: { title: t('Pemasukan'), value: formatCurrency(income), icon: ArrowDownLeft, tone: 'text-ob-pos' },
        expense: { title: t('Pengeluaran'), value: formatCurrency(expenses), icon: ArrowUpRight, tone: 'text-ob-neg' },
        net: { title: t('Arus bersih'), value: signedAmount(income - expenses), icon: Equal, tone: deficit ? 'text-ob-neg' : 'text-ob-act' },
    };
    const label = (part: FlowPart) => {
        const { title, value, icon: Icon, tone } = amounts[part];

        return (
            <Button
                variant="ghost" size={null} onClick={() => onOpen(part)}
                className={cn('home-amount flex-col gap-0.5 rounded-xl whitespace-normal', part === main ? 'home-source' : part === 'net' ? 'home-net' : 'home-other')}
            >
                <span className={cn('flex items-center gap-1 text-[13px]', tone)}>
                    <Icon className="size-4" />{title}<ChevronRight className="size-3.5" />
                </span>
                <span className="font-semibold tracking-tight text-ob-ink tabular-nums">{value}</span>
            </Button>
        );
    };

    return (
        <div className={cn('home-ribbon', deficit && 'home-deficit', Math.max(income, expenses) >= 1e10 && 'home-large')}>
            {label(main)}
            <Bands income={income} expenses={expenses} />
            {label(deficit ? 'income' : 'expense')}
            {label('net')}
        </div>
    );
}
