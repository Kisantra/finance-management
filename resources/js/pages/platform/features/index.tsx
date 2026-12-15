import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { formatTanggal, t, tk } from '@/i18n';
import { CompanyFeatureSettings, type CompanyFeature } from '../components/company-feature-settings';
import { PlatformShell } from '../components/platform-shell';

interface PlatformCompany {
    slug: string;
    name: string;
    organizationName: string | null;
    abbreviation: string;
    status: 'active' | 'inactive' | 'provisioning' | 'failed';
    enabledFeatures: string[];
}

interface FeatureChange {
    companySlug: string;
    featureKey: string;
    enabled: boolean;
    actorName: string | null;
    changedAt: string;
}

interface Props {
    platformCompanies: PlatformCompany[];
    featureCatalog: CompanyFeature[];
    featureActivity: FeatureChange[];
}

const COMPANY_STATUS = {
    active: tk('Aktif'),
    inactive: tk('Nonaktif'),
    provisioning: tk('Sedang dibuat'),
    failed: tk('Gagal dibuat'),
};

export default function PlatformFeatures({ platformCompanies, featureCatalog, featureActivity }: Props) {
    const { url } = usePage();
    const [loadingCompany, setLoadingCompany] = useState(false);
    const [savingFeature, setSavingFeature] = useState(false);
    const selectedSlug = new URLSearchParams(url.split('?')[1]).get('company');
    const company = platformCompanies.find(({ slug }) => slug === selectedSlug)
        ?? (platformCompanies.length === 1 ? platformCompanies[0] : undefined);
    const options = platformCompanies.map(({ slug, name, organizationName, abbreviation, status }) => ({
        value: slug,
        label: name,
        description: [organizationName, abbreviation, t(COMPANY_STATUS[status])].filter(Boolean).join(' · '),
    }));

    function selectCompany(slug: string | number | null) {
        router.get('/platform/features', slug ? { company: String(slug) } : {}, {
            only: ['featureActivity'],
            preserveState: true,
            preserveScroll: true,
            onStart: () => setLoadingCompany(true),
            onFinish: () => setLoadingCompany(false),
        });
    }

    return (
        <PlatformShell tab="features">
            <Head title={t('Fitur perusahaan')} />
            <PageHeader title={t('Fitur perusahaan')} description={t('Atur fitur tiap perusahaan. Akses pengguna mengikuti izin perannya.')} />

            {platformCompanies.length === 0 ? (
                <EmptyState title={t('Belum ada perusahaan.')} />
            ) : (
                <>
                    {platformCompanies.length > 1 && (
                        <Combobox
                            label={t('Perusahaan', { context: 'menu' })}
                            className="w-full sm:max-w-lg"
                            options={options}
                            value={company?.slug ?? null}
                            disabled={loadingCompany || savingFeature}
                            onChange={selectCompany}
                            placeholder={t('Cari perusahaan…')}
                            searchPlaceholder={t('Cari nama, singkatan, atau organisasi...')}
                            emptyText={t('Tidak ada perusahaan yang cocok')}
                        />
                    )}
                    {company ? (
                        <Card>
                            <CardHeader>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="text-lg font-semibold text-ob-ink">{company.name}</h2>
                                    <Badge variant={company.status === 'active' ? 'green' : 'zinc'}>{t(COMPANY_STATUS[company.status])}</Badge>
                                </div>
                                <CardDescription>{[company.organizationName, company.abbreviation].filter(Boolean).join(' · ')}</CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-5">
                                {company.status === 'active' ? (
                                    <CompanyFeatureSettings
                                        key={company.slug}
                                        companyName={company.name}
                                        features={featureCatalog}
                                        enabledFeatures={company.enabledFeatures}
                                        onProcessingChange={setSavingFeature}
                                        updateUrl={(featureKey) => `/platform/companies/${encodeURIComponent(company.slug)}/features/${encodeURIComponent(featureKey)}`}
                                    />
                                ) : (
                                    <p className="text-sm text-ob-ink-2">{t('Pengaturan fitur tersedia setelah perusahaan aktif.')}</p>
                                )}
                                <FeatureActivity companySlug={company.slug} activity={featureActivity} features={featureCatalog} />
                            </CardContent>
                        </Card>
                    ) : (
                        <Card>
                            <CardContent className="pt-5">
                                <ul aria-label={t('Perusahaan', { context: 'menu' })} className="divide-y divide-ob-line-soft">
                                    {platformCompanies.slice(0, 6).map(({ slug, name, organizationName, abbreviation, status, enabledFeatures }) => (
                                        <li key={slug} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                                    <h2 className="text-sm font-semibold text-ob-ink">{name}</h2>
                                                    <Badge variant={status === 'active' ? 'green' : 'zinc'}>{t(COMPANY_STATUS[status])}</Badge>
                                                </div>
                                                <p className="mt-1 text-xs text-ob-ink-2">
                                                    {[organizationName, abbreviation, t('{{count}} fitur aktif', { count: enabledFeatures.length })].filter(Boolean).join(' · ')}
                                                </p>
                                            </div>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                disabled={loadingCompany}
                                                aria-label={t('Atur fitur {{name}}', { name })}
                                                onClick={() => selectCompany(slug)}
                                            >
                                                {t('Atur fitur')}
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>
                    )}
                </>
            )}
        </PlatformShell>
    );
}

function FeatureActivity({ companySlug, activity, features }: { companySlug: string; activity: FeatureChange[]; features: CompanyFeature[] }) {
    const changes = activity.filter((item) => item.companySlug === companySlug);

    if (changes.length === 0) return null;

    return (
        <section aria-label={t('Perubahan terbaru')} className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-ob-ink">{t('Perubahan terbaru')}</h3>
            <ul className="divide-y divide-ob-line-soft">
                {changes.map((change, index) => (
                    <li key={`${change.changedAt}-${index}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-[13px]">
                        <span className="font-medium text-ob-ink">
                            {features.find(({ key }) => key === change.featureKey)?.label ?? change.featureKey}
                            <span className="ml-2 font-normal text-ob-ink-2">{change.enabled ? t('Diaktifkan') : t('Dinonaktifkan')}</span>
                        </span>
                        <span className="text-xs text-ob-ink-2">
                            <time dateTime={change.changedAt}>{formatTanggal(change.changedAt, 'waktu')}</time>
                            {change.actorName && <> · {change.actorName}</>}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
