import * as React from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface CurrencyInputProps {
    value?: number | null;
    onChange?: (value: number) => void;
    /** Jika diberikan, nol tetap tampil sebagai angka dan menghapus semua digit memanggil onClear. */
    onClear?: () => void;
    label?: string;
    hint?: string;
    error?: string;
    placeholder?: string;
    prefix?: string;
    /**
     * Digit desimal yang boleh diketik (bawaan 0 = Rupiah bulat). Untuk nominal valas, mis. USD `decimals={2}`
     * ("44.116,50") atau tarif per unit `decimals={4}` ("0,8250"). Koma = desimal, titik = ribuan.
     */
    decimals?: number;
    disabled?: boolean;
    className?: string;
    id?: string;
}

/** Nilai → teks isian format Indonesia dengan pecahan minimal dua desimal seperti uang. */
function formatValue(value: number | null | undefined, decimals: number, keepZero: boolean): string {
    if (keepZero && value === 0) return '0';
    if (value == null || value <= 0) {
        return '';
    }

    const fractionDigits = decimals > 0 && !Number.isInteger(value) ? Math.min(2, decimals) : 0;

    return value.toLocaleString('id-ID', { minimumFractionDigits: fractionDigits, maximumFractionDigits: decimals });
}

/**
 * Teks yang sedang diketik → {tampilan, angka}. Titik diabaikan (pemisah ribuan); dengan `decimals` > 0 koma
 * pertama = desimal dan dipertahankan selama mengetik ("44.116," tetap tampil) agar sen bisa diketik.
 */
function parseTyped(raw: string, decimals: number, keepZero: boolean): { display: string; numeric: number } {
    if (decimals === 0) {
        const digits = raw.replace(/[^0-9]/g, '');
        const numeric = parseInt(digits, 10) || 0;
        return { display: numeric > 0 || (keepZero && digits !== '') ? numeric.toLocaleString('id-ID') : '', numeric };
    }

    const [whole, ...rest] = raw.replace(/[^0-9,]/g, '').split(',');
    const hasComma = rest.length > 0;
    const fraction = rest.join('').slice(0, decimals);
    const integer = parseInt(whole, 10) || 0;
    const numeric = parseFloat(`${integer}.${fraction || '0'}`) || 0;
    const display = whole === '' && !hasComma ? '' : `${integer.toLocaleString('id-ID')}${hasComma ? `,${fraction}` : ''}`;
    return { display, numeric };
}

export function CurrencyInput({
    value,
    onChange,
    onClear,
    label,
    hint,
    error,
    placeholder = '0',
    prefix = 'Rp',
    decimals = 0,
    disabled,
    className,
    id,
}: CurrencyInputProps) {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    const keepZero = onClear !== undefined;
    const [displayValue, setDisplayValue] = React.useState<string>(() => formatValue(value, decimals, keepZero));

    // Nilai dari luar yang berbeda dengan yang sedang diketik menggantikan tampilan; ketikan setengah jadi
    // ("44.116,") dibiarkan selama angkanya sama.
    React.useEffect(() => {
        setDisplayValue((current) => {
            if (keepZero && (current === '') !== (value == null)) return formatValue(value, decimals, keepZero);
            return parseTyped(current, decimals, keepZero).numeric === (value ?? 0) ? current : formatValue(value, decimals, keepZero);
        });
    }, [value, decimals, keepZero]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { display, numeric } = parseTyped(e.target.value, decimals, keepZero);

        setDisplayValue(display);
        if (onClear && display === '') onClear();
        else onChange?.(numeric);
    };

    const handleBlur = () => {
        if (displayValue !== '') setDisplayValue(formatValue(parseTyped(displayValue, decimals, keepZero).numeric, decimals, keepZero));
    };

    return (
        <div className="w-full min-w-0">
            {label && (
                <Label htmlFor={inputId} className="mb-1.5 block leading-normal">
                    {label}
                </Label>
            )}
            {/* Cincin fokus di pembungkus agar melingkari prefiks + input, bukan menimpa tepi prefiks. */}
            <div className="relative flex rounded-xl focus-within:ring-2 focus-within:ring-ob-act-fill focus-within:ring-offset-2 focus-within:ring-offset-ob-page">
                {/* Kelas rounded-l-xl dipakai FIELD/FIELD_SM (pages/invoices/components/ob.tsx) untuk menyasar prefiks — jangan diganti. */}
                <span
                    className={cn(
                        'inline-flex select-none items-center rounded-l-xl border border-r-0 bg-ob-chip px-3 text-sm text-ob-ink-2',
                        error ? 'border-ob-late' : 'border-ob-line',
                        disabled && 'opacity-50',
                    )}
                >
                    {prefix}
                </span>
                {/* desain-abaikan: ini primitif input Rupiah (prefiks + angka berformat), tidak bisa memakai Input */}
                <input
                    id={inputId}
                    type="text"
                    inputMode={decimals > 0 ? 'decimal' : 'numeric'}
                    value={displayValue}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    placeholder={placeholder}
                    disabled={disabled}
                    className={cn(
                        'h-[42px] min-w-0 flex-1 rounded-r-xl border bg-ob-inner px-3.5 py-1.5 text-sm text-ob-ink placeholder:text-ob-ink-3',
                        'transition-colors duration-150 ease-out motion-reduce:transition-none',
                        error ? 'border-ob-late' : 'border-ob-line',
                        'focus:outline-none focus:ring-0',
                        'disabled:pointer-events-none disabled:opacity-50',
                        className,
                    )}
                />
            </div>
            {error && <p className="mt-1 text-xs text-ob-late">{error}</p>}
            {hint && !error && <p className="mt-1 text-xs text-ob-ink-3">{hint}</p>}
        </div>
    );
}
