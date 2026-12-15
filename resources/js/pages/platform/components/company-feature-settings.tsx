import { router } from '@inertiajs/react';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { Combobox } from '@/components/ui/combobox';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { t } from '@/i18n';
import type { Flash } from '@/types';

export interface CompanyFeature {
    key: string;
    label: string;
    description: string;
    category: string;
    dependencies: string[];
    permissions: string[];
    defaultEnabled: boolean;
}

interface Props {
    companyName: string;
    features: CompanyFeature[];
    enabledFeatures: string[];
    updateUrl: (featureKey: string) => string;
    onProcessingChange?: (processing: boolean) => void;
}

type FeatureStatus = 'all' | 'active' | 'inactive';

export function CompanyFeatureSettings({ companyName, features, enabledFeatures, updateUrl, onProcessingChange }: Props) {
    const id = useId();
    const [filter, setFilter] = useState<FeatureStatus>('all');
    const [processing, setProcessing] = useState<string | null>(null);
    const [confirm, setConfirm] = useState<CompanyFeature | null>(null);
    const [error, setError] = useState<{ key: string; message: string } | null>(null);
    const enabled = new Set(enabledFeatures);
    const visibleFeatures = features.filter(({ key }) => filter === 'all' || enabled.has(key) === (filter === 'active'));

    function update(feature: CompanyFeature, next: boolean) {
        setError(null);
        setProcessing(feature.key);
        onProcessingChange?.(true);
        router.put(updateUrl(feature.key), { enabled: next }, {
            preserveScroll: true,
            onSuccess: ({ props }) => {
                const flash = props.flash as Flash | undefined;

                if (flash?.error) {
                    setError({ key: feature.key, message: flash.error });
                    return;
                }

                toast.success(next
                    ? t('Fitur {{feature}} diaktifkan.', { feature: feature.label })
                    : t('Fitur {{feature}} dinonaktifkan.', { feature: feature.label }));
            },
            onError: (errors) => {
                setError({ key: feature.key, message: Object.values(errors)[0] ?? t('Perubahan fitur belum tersimpan.') });
            },
            onNetworkError: () => {
                setError({ key: feature.key, message: t('Koneksi terganggu. Muat ulang untuk memeriksa hasil perubahan sebelum mencoba lagi.') });
                return false;
            },
            onFinish: () => {
                setConfirm(null);
                setProcessing(null);
                onProcessingChange?.(false);
            },
        });
    }

    return (
        <div className="flex flex-col gap-4">
            {features.length > 1 && (
                <Combobox
                    label={t('Status fitur')}
                    className="w-full sm:max-w-64"
                    options={[
                        { value: 'all', label: t('Semua status') },
                        { value: 'active', label: t('Aktif') },
                        { value: 'inactive', label: t('Nonaktif') },
                    ]}
                    value={filter}
                    clearable={false}
                    onChange={(value) => setFilter((value as FeatureStatus | null) ?? 'all')}
                />
            )}

            {visibleFeatures.length > 0 ? (
                <ul aria-label={t('Fitur perusahaan')} className="flex flex-col divide-y divide-ob-line overflow-hidden rounded-2xl bg-ob-inner">
                    {visibleFeatures.map((feature) => {
                        const isEnabled = enabled.has(feature.key);
                        const fieldId = `${id}-${feature.key}`;
                        const descriptionId = `${fieldId}-description`;
                        const required = feature.dependencies.map((key) => features.find((item) => item.key === key)?.label).filter(Boolean);
                        const status = isEnabled ? t('Aktif') : t('Nonaktif');

                        return (
                            <li key={feature.key} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4 sm:flex-nowrap">
                                <div className="min-w-0 basis-full sm:basis-auto">
                                    <Label htmlFor={fieldId} className="cursor-pointer text-sm font-semibold text-ob-ink">{feature.label}</Label>
                                    <p id={descriptionId} className="mt-1 text-[13px] text-ob-ink-2">{feature.description}</p>
                                    {required.length > 0 && (
                                        <p className="mt-1 text-xs text-ob-ink-2">{t('Memerlukan {{features}}', { features: required.join(', ') })}</p>
                                    )}
                                    {error?.key === feature.key && <p role="alert" className="mt-2 text-xs font-medium text-ob-late">{error.message}</p>}
                                </div>
                                <div className="ml-auto flex shrink-0 items-center gap-3">
                                    <span role="status" className="text-xs text-ob-ink-2">
                                        {processing === feature.key ? t('Menyimpan...') : status}
                                    </span>
                                    <Switch
                                        id={fieldId}
                                        checked={isEnabled}
                                        aria-describedby={descriptionId}
                                        disabled={processing !== null}
                                        onCheckedChange={(next) => {
                                            if (next) {
                                                update(feature, true);
                                            } else {
                                                setConfirm(feature);
                                            }
                                        }}
                                    />
                                </div>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <EmptyState title={t('Tidak ada fitur yang cocok')} />
            )}

            <ConfirmDialog
                open={confirm !== null}
                onOpenChange={(open) => !open && !processing && setConfirm(null)}
                variant="warning"
                title={t('Nonaktifkan {{feature}}?', { feature: confirm?.label ?? '' })}
                description={t('Pengguna di {{company}} tidak bisa membuka fitur ini sampai diaktifkan kembali. Data yang sudah tersimpan tetap tersedia.', { company: companyName })}
                confirmLabel={t('Nonaktifkan')}
                loading={processing !== null}
                onConfirm={() => confirm && update(confirm, false)}
            />
        </div>
    );
}
