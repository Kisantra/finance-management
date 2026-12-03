import { Deferred, Head, router, usePage } from '@inertiajs/react';
import { PageHeader } from '@/components/shared/page-header';
import { t, tk } from '@/i18n';
import type { SharedProps } from '@/types';
import { AggregateCard, type AggregateEntry, type Excluded } from './components/aggregate-card';
import { CompanyCard } from './components/company-card';
import { GroupShell } from './components/shell';
import type { GroupPeriod, Membership, Snapshot } from './types';

/*
 * Semua perusahaan (`/grup`, GroupOverviewController): halaman pertama setelah masuk bagi
 * anggota ≥ 2 perusahaan. Kepala kartu (nama, peran) datang bersama halaman; angka tiap
 * perusahaan menyusul lewat prop deferred `snapshot_{slug}`, satu permintaan per perusahaan,
 * sehingga perusahaan yang lambat atau gagal hanya memengaruhi kartunya sendiri.
 */

type Salam = 'pagi' | 'siang' | 'sore' | 'malam';

type GroupPageProps = SharedProps & {
    memberships: Membership[];
    /** Jam pembuatan halaman di zona waktu aplikasi, "14.20". */
    generatedAt: string;
    greeting: Salam;
    period: GroupPeriod;
};

const SALAM: Record<Salam, string> = {
    pagi: tk('Selamat pagi, {{name}}.'),
    siang: tk('Selamat siang, {{name}}.'),
    sore: tk('Selamat sore, {{name}}.'),
    malam: tk('Selamat malam, {{name}}.'),
};

const snapshotKey = (slug: string) => `snapshot_${slug}`;

/** Pembagian perusahaan untuk kartu Gabungan: hanya snapshot `ok` berangka keuangan yang dijumlah. */
function gabungan(memberships: Membership[], props: GroupPageProps) {
    const entries: AggregateEntry[] = [];
    const excluded: Excluded = { access: [], notReady: [], error: [] };
    let loading = false;

    for (const m of memberships) {
        const snap = props[snapshotKey(m.slug)] as Snapshot | undefined;

        if (snap?.status === 'error') {
            excluded.error.push(m.name);
        } else if (snap?.status === 'not_ready') {
            excluded.notReady.push(m.name);
        } else if (!m.can.dashboard) {
            excluded.access.push(m.name);
        } else if (snap === undefined) {
            loading = true;
        } else if (snap.finance) {
            entries.push({ name: m.name, finance: snap.finance, invoices: snap.invoices });
        }
    }

    return { entries, excluded, loading };
}

export default function GroupOverview() {
    const props = usePage<GroupPageProps>().props;
    const { memberships, generatedAt, greeting, period, auth } = props;
    const firstName = auth.user?.name?.split(' ')[0] ?? '';
    const { entries, excluded, loading } = gabungan(memberships, props);
    // Tanpa satu pun perusahaan yang bisa dijumlah, "Rp 0" besar menyesatkan; alasannya sudah ada di tiap kartu.
    const showAggregate = memberships.some((m) => m.can.dashboard) && (loading || entries.length > 0);

    return (
        <GroupShell companyCount={memberships.length}>
            <Head title={t('Semua perusahaan', { context: 'menu' })} />

            <PageHeader
                title={t('Semua perusahaan', { context: 'menu' })}
                description={`${t(SALAM[greeting], { name: firstName })} ${t('Ringkasan {{count}} perusahaan Anda, diperbarui pukul {{time}}.', {
                    count: memberships.length,
                    time: generatedAt,
                })}`}
            />

            {showAggregate && <AggregateCard entries={entries} total={memberships.length} loading={loading} excluded={excluded} period={period} />}

            <section aria-labelledby="judul-perusahaan" className="flex flex-col gap-4">
                <div className="flex items-baseline gap-2 px-0.5 pt-3">
                    <h2 id="judul-perusahaan" className="text-base font-semibold text-ob-ink">
                        {t('Perusahaan', { context: 'menu' })}
                    </h2>
                    <span className="text-[13px] font-medium text-ob-ink-2">{memberships.length}</span>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    {memberships.map((m) => {
                        const key = snapshotKey(m.slug);
                        const card = (snapshot: Snapshot | undefined, busy: boolean) => (
                            <CompanyCard
                                membership={m}
                                snapshot={snapshot}
                                loading={busy}
                                period={period}
                                onRetry={() => router.reload({ only: [key] })}
                            />
                        );

                        return (
                            <Deferred key={m.slug} data={key} fallback={() => card(undefined, true)}>
                                {({ reloading }) => card(props[key] as Snapshot, reloading)}
                            </Deferred>
                        );
                    })}
                </div>
            </section>
        </GroupShell>
    );
}
