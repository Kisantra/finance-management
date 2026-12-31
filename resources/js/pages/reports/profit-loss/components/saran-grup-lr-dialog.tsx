import { router } from '@inertiajs/react';
import axios from 'axios';
import { CornerLeftUp, Sparkles, TriangleAlert } from 'lucide-react';
import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { t, Trans } from '@/i18n';
import { companyUrl } from '@/lib/company';
import { plGroupLabel } from '@/lib/pl-groups';
import { formatCurrency } from '@/lib/utils';

/*
 * Saran grup Laba Rugi untuk semua kategori pemasukan/pengeluaran tanpa grup yang punya transaksi
 * (semua periode). POST /transaction-categories/saran-grup-lr (SaranGrupLrService): "ikut induk"
 * dulu (gratis), AI untuk sisanya. Pengguna mencentang lalu Terapkan → POST terapkan-grup-lr,
 * semua atau tidak sama sekali. Dialog katalog sudah bergaya Obsidian walau halaman Laba Rugi belum.
 */

interface Baris {
    kategori_id: number;
    nama: string;
    jenis: 'income' | 'expense';
    transaksi: number;
    total: number;
    contoh: string[];
    grup: string | null;
    sumber: 'induk' | 'ai' | null;
    alasan: string | null;
    keyakinan: 'tinggi' | 'sedang' | 'rendah' | null;
}

const bisaDiterapkan = (b: Baris) => b.grup !== null && b.grup !== 'periksa';

export function SaranGrupLrDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    const [memuat, setMemuat] = React.useState(false);
    const [baris, setBaris] = React.useState<Baris[]>([]);
    const [galat, setGalat] = React.useState<string | null>(null);
    const [dipilih, setDipilih] = React.useState<Set<number>>(new Set());
    const [menyimpan, setMenyimpan] = React.useState(false);

    React.useEffect(() => {
        if (!open) return;

        setMemuat(true);
        setGalat(null);
        setBaris([]);

        axios
            .post(companyUrl('/transaction-categories/saran-grup-lr'))
            .then((res) => {
                const data: Baris[] = res.data?.baris ?? [];
                setBaris(data);
                setGalat(res.data?.galat ?? null);
                // Dicentang otomatis hanya saran yang bisa diterapkan dan tidak berkeyakinan rendah.
                setDipilih(new Set(data.filter((b) => bisaDiterapkan(b) && b.keyakinan !== 'rendah').map((b) => b.kategori_id)));
            })
            .catch(() => setGalat(t('Saran tidak dapat dimuat. Coba lagi.')))
            .finally(() => setMemuat(false));
    }, [open]);

    const ubahPilihan = (id: number, centang: boolean) =>
        setDipilih((lama) => {
            const baru = new Set(lama);
            if (centang) baru.add(id);
            else baru.delete(id);
            return baru;
        });

    const terapkan = () => {
        const items = baris.filter((b) => dipilih.has(b.kategori_id) && bisaDiterapkan(b)).map((b) => ({ id: b.kategori_id, pl_group: b.grup }));
        if (items.length === 0) return;

        setMenyimpan(true);
        router.post(companyUrl('/transaction-categories/terapkan-grup-lr'), { items }, {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
            onError: (errors) => setGalat(Object.values(errors)[0] ?? t('Saran tidak dapat dimuat. Coba lagi.')),
            onFinish: () => setMenyimpan(false),
        });
    };

    const tautanKategori = (
        <a href={companyUrl('/transaction-categories?pl_status=unclassified')} className="font-medium text-ob-act underline-offset-4 hover:underline" />
    );

    const jumlahDipilih = baris.filter((b) => dipilih.has(b.kategori_id) && bisaDiterapkan(b)).length;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent size="2xl">
                <DialogHeader>
                    <DialogTitle>{t('Saran grup Laba Rugi')}</DialogTitle>
                    <DialogDescription>
                        {t('Semua kategori pemasukan dan pengeluaran tanpa grup yang punya transaksi. Periksa, hapus centang yang tidak sesuai, lalu terapkan.')}
                    </DialogDescription>
                </DialogHeader>

                <div className="max-h-[60vh] overflow-y-auto px-6 py-2">
                    {memuat && (
                        <div className="flex flex-col gap-3 py-2" aria-busy="true">
                            {[0, 1, 2].map((i) => (
                                <div key={i} className="flex gap-3">
                                    <Skeleton className="h-4 w-4 rounded" />
                                    <div className="flex flex-1 flex-col gap-2">
                                        <Skeleton className="h-4 w-56" />
                                        <Skeleton className="h-3 w-80 max-w-full" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {!memuat && baris.length === 0 && !galat && (
                        <p className="py-6 text-center text-sm text-ob-ink-2">{t('Tidak ada kategori yang perlu diklasifikasi.')}</p>
                    )}

                    {!memuat && galat && <p className="py-2 text-xs text-ob-ink-3">{galat}</p>}

                    {!memuat &&
                        baris.map((b) => {
                            const periksa = b.grup === 'periksa';
                            const bisa = bisaDiterapkan(b);
                            const idLabel = `saran-grup-${b.kategori_id}`;

                            return (
                                <div key={b.kategori_id} className="grid grid-cols-[18px_minmax(0,1fr)_auto] gap-3 border-t border-ob-line-soft py-3 first:border-t-0">
                                    <Checkbox
                                        aria-labelledby={idLabel}
                                        checked={bisa && dipilih.has(b.kategori_id)}
                                        disabled={!bisa}
                                        onCheckedChange={(c) => ubahPilihan(b.kategori_id, c === true)}
                                        className="mt-0.5"
                                    />
                                    <div className="min-w-0">
                                        <p id={idLabel} className="text-[13px] font-semibold text-ob-ink">{b.nama}</p>
                                        <p className="mt-0.5 truncate text-xs text-ob-ink-3">
                                            {b.jenis === 'income'
                                                ? t('Pemasukan · {{count}} transaksi', { count: b.transaksi })
                                                : t('Pengeluaran · {{count}} transaksi', { count: b.transaksi })}
                                            {b.contoh[0] ? ` · "${b.contoh[0]}"` : ''}
                                        </p>
                                        {periksa ? (
                                            <p className="mt-1.5 flex items-start gap-1.5 text-xs text-ob-wait">
                                                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                                <span>
                                                    {/* Alasan AI (bila AI sendiri yang menandai) + arahan; tanpa alasan → kalimat baku lengkap. */}
                                                    {b.alasan ? (
                                                        <>
                                                            {b.alasan}{' '}
                                                            <Trans i18nKey="Ubah jenisnya di <tautan>Kategori Transaksi</tautan>." components={{ tautan: tautanKategori }} />
                                                        </>
                                                    ) : (
                                                        <Trans
                                                            i18nKey="Tampaknya bukan pemasukan/pengeluaran (mis. Pendanaan), jadi tidak diberi grup. Ubah jenisnya di <tautan>Kategori Transaksi</tautan>."
                                                            components={{ tautan: tautanKategori }}
                                                        />
                                                    )}
                                                </span>
                                            </p>
                                        ) : b.grup ? (
                                            <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ob-ink-2">
                                                <span className="inline-flex h-6 items-center rounded-lg border border-ob-line bg-ob-inner px-2 font-semibold text-ob-ink">
                                                    {plGroupLabel(b.grup)}
                                                </span>
                                                <Badge variant="outline" size="sm" className="gap-1">
                                                    {b.sumber === 'induk' ? <CornerLeftUp className="h-3 w-3" aria-hidden="true" /> : <Sparkles className="h-3 w-3" aria-hidden="true" />}
                                                    {b.sumber === 'induk' ? t('Ikuti kategori utama') : t('Saran AI')}
                                                </Badge>
                                                <span>{b.sumber === 'induk' ? t('Kategori utama sudah memakai grup ini.') : b.alasan}</span>
                                                {b.keyakinan === 'rendah' && <span className="text-ob-ink-3">{t('Keyakinan rendah, periksa lagi.')}</span>}
                                            </div>
                                        ) : (
                                            <p className="mt-1.5 text-xs text-ob-ink-3">{t('Belum ada saran. Pilih grupnya di panel Perlu Diklasifikasi.')}</p>
                                        )}
                                    </div>
                                    <span className="whitespace-nowrap text-right text-[13px] font-semibold text-ob-ink">{formatCurrency(b.total)}</span>
                                </div>
                            );
                        })}
                </div>

                <DialogFooter className="sm:items-center">
                    <p className="text-xs text-ob-ink-3 sm:mr-auto">{t('Grup berlaku untuk semua transaksi kategori itu, termasuk periode lalu.')}</p>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        {t('Batal')}
                    </Button>
                    <Button type="button" onClick={terapkan} disabled={jumlahDipilih === 0 || menyimpan} loading={menyimpan}>
                        {t('Terapkan {{count}} kategori', { count: jumlahDipilih })}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
