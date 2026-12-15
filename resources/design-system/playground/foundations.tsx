import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { t } from '@/i18n';
import { Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FONT_STACK, OB_TOKENS, RADIUS, SPACING, TYPE_STYLES } from '../tokens-meta.mjs';

type FoundationPage = 'colors' | 'type' | 'spacing';
type ColorToken = keyof typeof OB_TOKENS;

const colorGroups = [
    ['page', 'rail', 'card', 'inner', 'chip', 'hover'],
    ['ink', 'ink-2', 'ink-3', 'line', 'line-soft', 'line-strong'],
    ['act-fill', 'act', 'pos', 'neg', 'wait', 'late'],
    ['invert', 'invert-ink', 'badge', 'badge-ink', 'bar-past', 'bar-now', 'hatch', 'hatch-edge', 'scroll'],
] as const satisfies readonly (readonly ColorToken[])[];

async function copyToken(value: string) {
    try {
        await navigator.clipboard.writeText(value);
        toast.success(t('Disalin'), { description: value });
    } catch {
        toast.error(t('Gagal menyalin'), { description: value });
    }
}

function CopyToken({ value, className }: { value: string; className?: string }) {
    return (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={t('Salin {{nilai}}', { nilai: value })}
            className={`h-auto min-h-8 max-w-full justify-start gap-1.5 px-2 py-1 text-left font-mono text-xs whitespace-normal ${className ?? ''}`}
            onClick={() => void copyToken(value)}
        >
            <span className="min-w-0 wrap-anywhere">{value}</span>
            <Copy aria-hidden="true" className="size-3.5 shrink-0 text-ob-ink-3" />
        </Button>
    );
}

function Colors({ dark }: { dark: boolean }) {
    const [values, setValues] = useState<Partial<Record<ColorToken, string>>>({});
    const groupLabels = [t('Permukaan'), t('Teks dan tepi'), t('Aksi dan status'), t('Token pendukung')];

    useEffect(() => {
        const frame = requestAnimationFrame(() => {
            const styles = getComputedStyle(document.documentElement);
            setValues(Object.fromEntries(Object.keys(OB_TOKENS).map((name) => [name, styles.getPropertyValue(`--ob-${name}`).trim()])));
        });
        return () => cancelAnimationFrame(frame);
    }, [dark]);

    return (
        <div className="@container flex min-w-0 flex-col gap-5">
            {colorGroups.map((names, index) => (
                <section key={names[0]} className="flex flex-col gap-3">
                    <h2 className="text-base font-semibold text-ob-ink">{groupLabels[index]}</h2>
                    <div className="grid grid-cols-1 gap-5 @min-[520px]:grid-cols-2 @min-[820px]:grid-cols-3">
                        {names.map((name) => {
                            const variable = `--ob-${name}`;
                            const value = values[name];
                            return (
                                <Card key={name} className="flex min-w-0 flex-col gap-3 p-[22px]">
                                    <div
                                        aria-hidden="true"
                                        className="h-16 rounded-2xl border border-ob-line bg-ob-page"
                                        style={{ backgroundColor: `var(${variable})` }}
                                    />
                                    <div className="-mx-2 flex flex-wrap items-center justify-between gap-x-1">
                                        <CopyToken value={variable} className="font-semibold text-ob-ink" />
                                        {value && <CopyToken value={value} />}
                                    </div>
                                    <p className="text-[13px] leading-relaxed text-ob-ink-2">{t(OB_TOKENS[name].usage)}</p>
                                </Card>
                            );
                        })}
                    </div>
                </section>
            ))}
        </div>
    );
}

function Typography() {
    const [fontStack, setFontStack] = useState(FONT_STACK);

    useEffect(() => {
        const styles = getComputedStyle(document.documentElement);
        const font = styles.getPropertyValue('--font-sans').trim();
        if (font) setFontStack(font);
    }, []);

    return (
        <div className="@container flex min-w-0 flex-col gap-5">
            <Card>
                <CardHeader>
                    <h2 className="text-base font-semibold text-ob-ink">{t('Keluarga huruf')}</h2>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
                        <p className="font-heading text-[26px] leading-tight font-semibold tracking-[-0.01em]">{t('Plus Jakarta Sans')}</p>
                        <p className="text-[13px] text-ob-ink-2">{t('Angka tabular')}</p>
                    </div>
                    <CopyToken value={fontStack} className="-mx-2 self-start" />
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <h2 className="text-base font-semibold text-ob-ink">{t('Skala tipografi')}</h2>
                </CardHeader>
                <CardContent>
                    <ul className="divide-y divide-ob-line-soft overflow-hidden rounded-2xl border border-ob-line bg-ob-inner">
                        {TYPE_STYLES.map((style) => (
                            <li
                                key={style.name}
                                className="grid min-w-0 items-center gap-x-5 gap-y-3 px-4 py-4 @min-[620px]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
                            >
                                <p
                                    className="min-w-0 wrap-break-word text-ob-ink tabular-nums"
                                    style={{
                                        fontSize: style.fontSize,
                                        fontWeight: style.fontWeight,
                                        lineHeight: style.lineHeight,
                                        letterSpacing: style.letterSpacing,
                                    }}
                                >
                                    {t(style.sample)}
                                </p>
                                <div className="flex min-w-0 flex-col gap-1">
                                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono text-xs text-ob-ink-2">
                                        <code className="font-semibold text-ob-ink">{style.name}</code>
                                        <span>{style.fontSize} / {style.fontWeight}</span>
                                    </div>
                                    <p className="text-[13px] leading-relaxed text-ob-ink-2">{t(style.usage)}</p>
                                </div>
                            </li>
                        ))}
                    </ul>
                </CardContent>
            </Card>
        </div>
    );
}

function Spacing() {
    return (
        <div className="@container flex min-w-0 flex-col gap-5">
            <Card>
                <CardHeader>
                    <h2 className="text-base font-semibold text-ob-ink">{t('Jarak dan ukuran')}</h2>
                </CardHeader>
                <CardContent>
                    <ul className="divide-y divide-ob-line-soft overflow-hidden rounded-2xl border border-ob-line bg-ob-inner">
                        {SPACING.map(({ name, value, usage }) => (
                            <li
                                key={name}
                                className="grid min-w-0 items-center gap-x-5 gap-y-3 p-4 @min-[720px]:grid-cols-[minmax(0,1fr)_260px]"
                            >
                                <div className="flex min-w-0 flex-col gap-1">
                                    <div className="-mx-2 flex flex-wrap items-center gap-x-1 font-mono text-xs">
                                        <CopyToken value={name} className="font-semibold text-ob-ink" />
                                        <CopyToken value={value} />
                                    </div>
                                    <p className="text-[13px] leading-relaxed text-ob-ink-2">{t(usage)}</p>
                                </div>
                                <div className="overflow-x-auto" aria-hidden="true">
                                    <div className="h-4 border-x border-ob-line-strong bg-ob-act-fill/15" style={{ width: value }} />
                                </div>
                            </li>
                        ))}
                    </ul>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <h2 className="text-base font-semibold text-ob-ink">{t('Radius sudut')}</h2>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-5 @min-[580px]:grid-cols-2 @min-[850px]:grid-cols-3">
                    {RADIUS.map(({ name, value, usage }) => (
                        <div key={name} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-ob-line bg-ob-inner p-4">
                            <div className="flex h-20 items-center justify-center rounded-xl border border-ob-line bg-ob-page" aria-hidden="true">
                                <div className="h-12 w-24 border border-ob-line-strong bg-ob-act-fill/15" style={{ borderRadius: value }} />
                            </div>
                            <div className="-mx-2 flex flex-wrap items-center justify-between gap-x-1">
                                <CopyToken value={name} className="font-semibold text-ob-ink" />
                                <CopyToken value={value} />
                            </div>
                            <p className="text-[13px] leading-relaxed text-ob-ink-2">{t(usage)}</p>
                        </div>
                    ))}
                </CardContent>
            </Card>
        </div>
    );
}

export function Foundations({ page, dark }: { page: FoundationPage; dark: boolean }) {
    switch (page) {
        case 'colors':
            return <Colors dark={dark} />;
        case 'type':
            return <Typography />;
        case 'spacing':
            return <Spacing />;
    }
}
