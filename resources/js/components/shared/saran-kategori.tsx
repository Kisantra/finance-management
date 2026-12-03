import axios from 'axios';
import { History, Sparkles, X } from 'lucide-react';
import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n';
import { companyUrl } from '@/lib/company';

/*
 * Saran kategori di bawah pemilih Kategori dialog Catat Pemasukan/Pengeluaran
 * (POST /bank-transactions/saran-kategori, SaranKategoriService). Diminta saat kolom Deskripsi
 * ditinggalkan (`pemicu` bertambah). Riwayat transaksi lama dulu, AI bila riwayat tidak cukup;
 * pengguna menekan "Pakai" — pilihan yang sudah ada tidak pernah ditimpa sendiri.
 */

interface Saran {
    kategori_id: number;
    sumber: 'riwayat' | 'ai';
    cocok: number;
    contoh: string | null;
    alasan: string | null;
    keyakinan: 'tinggi' | 'sedang' | 'rendah' | null;
}

interface OpsiKategori {
    value: number;
    label: string;
    disabled?: boolean;
}

interface Props {
    tipe: 'credit' | 'debit';
    deskripsi: string;
    jumlah: number;
    kategoriId: number | null;
    /** Opsi pemilih yang sama dengan Combobox: induk (disabled) lalu anak "↳ …". */
    opsi: OpsiKategori[];
    /** Bertambah setiap kolom Deskripsi ditinggalkan. */
    pemicu: number;
    onPakai: (kategoriId: number) => void;
}

/** Label "Induk › Anak" dari opsi pemilih (juga dipakai kartu Baca struk). */
export function jalurKategori(opsi: OpsiKategori[], id: number): string | null {
    let induk: string | null = null;

    for (const o of opsi) {
        if (o.disabled) {
            induk = o.label;
            continue;
        }
        if (o.value === id) {
            const nama = o.label.replace(/^↳\s*/, '');
            return induk ? `${induk} › ${nama}` : nama;
        }
    }

    return null;
}

export function SaranKategori({ tipe, deskripsi, jumlah, kategoriId, opsi, pemicu, onPakai }: Props) {
    const [memuat, setMemuat] = React.useState(false);
    const [saran, setSaran] = React.useState<Saran | null>(null);
    const [galat, setGalat] = React.useState<string | null>(null);
    const [ditutup, setDitutup] = React.useState(false);
    const terakhir = React.useRef<string | null>(null);

    React.useEffect(() => {
        const teks = deskripsi.trim();
        const kunci = `${tipe}|${teks.toLowerCase()}`;

        if (pemicu === 0 || teks.length < 3 || kunci === terakhir.current) return;

        terakhir.current = kunci;
        const batal = new AbortController();
        setMemuat(true);
        setDitutup(false);

        axios
            .post(
                companyUrl('/bank-transactions/saran-kategori'),
                { transaction_type: tipe, description: teks, amount: jumlah },
                { signal: batal.signal },
            )
            .then((res) => {
                setSaran(res.data?.saran ?? null);
                setGalat(res.data?.galat ?? null);
            })
            .catch((e) => {
                if (axios.isCancel(e)) return;
                // Saran bersifat bantuan: kegagalan (izin, batas laju, jaringan) cukup tidak menampilkan apa pun.
                setSaran(null);
                setGalat(null);
            })
            .finally(() => setMemuat(false));

        return () => batal.abort();
        // Hanya saat Deskripsi ditinggalkan; jumlah ikut terkirim apa adanya saat itu.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pemicu]);

    // Deskripsi dikosongkan: saran lama tidak relevan lagi.
    React.useEffect(() => {
        if (deskripsi.trim().length < 3) {
            setSaran(null);
            setGalat(null);
            terakhir.current = null;
        }
    }, [deskripsi]);

    if (memuat) {
        return (
            <p className="mt-2 flex items-center gap-2 text-xs text-ob-ink-3" role="status">
                <Sparkles className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                {t('Mencari saran kategori…')}
            </p>
        );
    }

    const label = saran ? jalurKategori(opsi, saran.kategori_id) : null;

    if (saran && label && !ditutup && saran.kategori_id !== kategoriId) {
        const dariRiwayat = saran.sumber === 'riwayat';

        return (
            <div role="status" aria-live="polite" className="mt-2 flex items-start gap-3 rounded-2xl border border-ob-line bg-ob-inner px-3.5 py-3">
                <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ob-chip text-ob-ink-2">
                    {dariRiwayat ? <History className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-ob-ink">{label}</p>
                    {/* div, bukan p: Badge dirender sebagai <div>. */}
                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ob-ink-2">
                        <Badge variant="outline" size="sm">
                            {dariRiwayat ? t('Dari riwayat') : t('Saran AI')}
                        </Badge>
                        <span>
                            {dariRiwayat
                                ? t('Sama dengan {{count}} transaksi sebelumnya, mis. "{{contoh}}".', {
                                      count: saran.cocok,
                                      contoh: saran.contoh ?? '',
                                  })
                                : saran.alasan}
                        </span>
                        {saran.keyakinan === 'rendah' && <span className="text-ob-ink-3">{t('Keyakinan rendah, periksa lagi.')}</span>}
                    </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                    <Button type="button" size="sm" onClick={() => onPakai(saran.kategori_id)}>
                        {t('Pakai')}
                    </Button>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={t('Tutup saran')} onClick={() => setDitutup(true)}>
                        <X className="h-4 w-4" />
                    </Button>
                </div>
            </div>
        );
    }

    if (galat && !saran) {
        return <p className="mt-2 text-xs text-ob-ink-3">{galat}</p>;
    }

    return null;
}
