import { CodeXml, Copy, Eye, RotateCcw } from 'lucide-react';
import { Component, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Tabs, TabsPanel } from '@/components/ui/tabs';
import { TooltipButton } from '@/components/ui/tooltip';
import { t } from '@/i18n';
import type { Entry } from './catalog';

export async function copy(value: string, message: string) {
    try {
        await navigator.clipboard.writeText(value);
        toast.success(message);
    } catch {
        toast.error(t('Browser tidak mengizinkan penyalinan.'));
    }
}

class PreviewBoundary extends Component<{ children: ReactNode }> {
    state = { failed: false };
    static getDerivedStateFromError() {
        return { failed: true };
    }
    render() {
        return this.state.failed
            ? <p role="alert" className="text-sm text-ob-late">{t('Contoh gagal dimuat. Coba atur ulang pratinjau.')}</p>
            : this.props.children;
    }
}

function Properties({ tables }: Pick<Entry, 'tables'>) {
    if (!tables.length) return null;
    return (
        <section className="mt-7">
            <h2 className="mb-3 text-base font-semibold">{t('Properti')}</h2>
            {tables.map(({ title, rows }, index) => (
                <Card key={index} className="mb-4 overflow-hidden">
                    {tables.length > 1 && <h3 className="border-b border-ob-line bg-ob-inner px-4 py-3 text-[13px] font-semibold sm:px-[22px]">{title}</h3>}
                    <dl className="divide-y divide-ob-line-soft text-[13px] leading-5 [overflow-wrap:anywhere]">
                        {rows.map(({ name, type, initial, meaning }, i) => (
                            <div key={i} className="grid gap-2 px-4 py-4 sm:grid-cols-[minmax(120px,1fr)_4fr] sm:gap-5 sm:px-[22px]">
                                <dt className="font-mono font-semibold text-ob-act">{name}</dt>
                                <dd className="min-w-0">
                                    <p>{meaning}</p>
                                    <div className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs text-ob-ink-2">
                                        <code className="leading-5">{type}</code>
                                        {initial?.includes('(wajib)') ? <span>{t('Wajib')}</span> : initial && !['-', '—', '–'].includes(initial) &&
                                            <span>{t('Bawaan')} <code className="rounded-lg bg-ob-inner px-2 py-1">{initial}</code></span>}
                                    </div>
                                </dd>
                            </div>
                        ))}
                    </dl>
                </Card>
            ))}
        </section>
    );
}

export function Viewer({ entry }: { entry: Entry }) {
    const { Demo, tables, simulated, code, path } = entry;
    const [mode, setMode] = useState('preview');
    const [version, setVersion] = useState(0);
    return (
        <>
            <Card className="min-w-0 overflow-hidden">
                <div className="flex items-center justify-between gap-2 border-b border-ob-line px-4 sm:px-[22px]">
                    <Tabs id="viewer" variant="underline" value={mode} onChange={setMode} aria-label={t('Tampilan komponen')}
                        items={[
                            { value: 'preview', label: t('Pratinjau'), icon: <Eye className="size-4" /> },
                            { value: 'code', label: t('Kode'), icon: <CodeXml className="size-4" /> },
                        ]} />
                    {mode === 'preview'
                        ? <TooltipButton tip={t('Atur ulang pratinjau')} size="icon-sm" variant="ghost" onClick={() => setVersion(v => v + 1)}><RotateCcw className="size-4" /></TooltipButton>
                        : <TooltipButton tip={t('Salin kode')} size="icon-sm" variant="ghost" onClick={() => copy(code || path, t('Kode disalin'))}><Copy className="size-4" /></TooltipButton>}
                </div>
                <div hidden={mode !== 'preview'} role="tabpanel" aria-label={t('Pratinjau')} id="viewer-panel-preview">
                    <div className="overflow-x-auto p-4 sm:p-[22px]" data-preview={entry.id}
                        onClickCapture={event => {
                            if (simulated && (event.target as Element).closest('button')) {
                                toast(t('Contoh statis. Fitur ini memerlukan layanan aplikasi atau video asli.'));
                            }
                            const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
                            if (link && !(link.protocol === 'blob:' && link.target === '_blank')) {
                                event.preventDefault();
                                toast(t('Navigasi aplikasi dinonaktifkan dalam contoh ini.'));
                            }
                        }}>
                        <PreviewBoundary key={version}><Demo /></PreviewBoundary>
                    </div>
                </div>
                <TabsPanel tabsId="viewer" value="code" activeValue={mode}>
                    <pre className="overflow-x-auto bg-ob-inner p-4 text-[13px] leading-6 sm:p-[22px]"><code>{code || path}</code></pre>
                </TabsPanel>
            </Card>
            <Properties tables={tables} />
        </>
    );
}
