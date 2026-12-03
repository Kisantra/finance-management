import { usePage } from '@inertiajs/react';
import axios from 'axios';
import { Check, ScanText, Sparkles, X } from 'lucide-react';
import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatTanggal, t } from '@/i18n';
import { companyUrl } from '@/lib/company';
import { formatCurrency } from '@/lib/utils';
import type { SharedProps } from '@/types';

/*
 * Baca foto/PDF struk yang baru dipilih di FileUpload → usulan isian formulir
 * (POST /ai/baca-struk, BacaStrukService). Hanya tampil bila AI aktif untuk pengguna ini
 * (prop bersama `aiAktif`). Formulir masih kosong → dibaca otomatis; sudah terisi → tombol
 * "Baca struk" (supaya biaya tidak terpakai tanpa sengaja). Isian baru masuk lewat "Isi ke
 * formulir"; berkasnya tetap disimpan formulir saat Simpan seperti biasa.
 */

export interface HasilStruk {
    terbaca: boolean;
    jenis: string;
    tanggal: string | null;
    /** Rupiah bulat; null bila tidak terbaca atau bukan Rupiah. */
    total: number | null;
    /** Nominal bukan Rupiah (mis. 45.5 USD) — hanya ditampilkan, tidak diisikan. */
    total_valas: number | null;
    mata_uang: string | null;
    penjual: string | null;
    keterangan: string | null;
    /** Kategori formulir pemakai (hanya bila `untuk` dikirim): kode reimbursement atau id kategori transaksi. */
    kategori: string | number | null;
    keyakinan: 'tinggi' | 'sedang' | 'rendah';
    catatan: string | null;
}

interface Props {
    berkas: File | null;
    /** Formulir belum diisi → baca otomatis begitu berkas dipilih. */
    kosong: boolean;
    onIsi: (hasil: HasilStruk) => void;
    /** Formulir pemakai → server ikut memilih kategorinya (BacaStrukController). */
    untuk?: 'reimbursement' | 'pemasukan' | 'pengeluaran';
    /** Label kategori untuk kartu hasil, dari opsi pemilih Kategori formulir; tanpa ini baris Kategori disembunyikan. */
    labelKategori?: (kategori: string | number) => string | null;
}

const BISA_DIBACA = ['image/jpeg', 'image/png', 'application/pdf'];

export function BacaStruk({ berkas, kosong, onIsi, untuk, labelKategori }: Props) {
    const { aiAktif } = usePage<SharedProps>().props;
    const [memuat, setMemuat] = React.useState(false);
    const [hasil, setHasil] = React.useState<HasilStruk | null>(null);
    const [galat, setGalat] = React.useState<string | null>(null);
    const [selesai, setSelesai] = React.useState<'diisi' | 'ditutup' | null>(null);
    const dibaca = React.useRef<File | null>(null);

    const bisa = aiAktif && berkas !== null && BISA_DIBACA.includes(berkas.type);

    const baca = React.useCallback(() => {
        if (!berkas) return;

        dibaca.current = berkas;
        setMemuat(true);
        setHasil(null);
        setGalat(null);
        setSelesai(null);

        const data = new FormData();
        data.append('berkas', berkas);
        if (untuk) data.append('untuk', untuk);

        axios
            .post(companyUrl('/ai/baca-struk'), data)
            .then((res) => {
                if (dibaca.current !== berkas) return;
                setHasil(res.data?.hasil ?? null);
                setGalat(res.data?.galat ?? null);
            })
            .catch(() => {
                if (dibaca.current !== berkas) return;
                setGalat(t('Struk tidak dapat dibaca saat ini. Isi formulir secara manual.'));
            })
            .finally(() => {
                if (dibaca.current === berkas) setMemuat(false);
            });
    }, [berkas, untuk]);

    // Berkas baru: reset, lalu baca otomatis bila formulir masih kosong.
    React.useEffect(() => {
        setHasil(null);
        setGalat(null);
        setSelesai(null);
        dibaca.current = null;
        if (bisa && kosong) baca();
        // Hanya saat berkasnya berganti; `kosong` dibaca pada saat itu.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [berkas, bisa]);

    if (!bisa || selesai === 'ditutup') return null;

    if (memuat) {
        return (
            <p className="mt-2 flex items-center gap-2 text-xs text-ob-ink-3" role="status">
                <ScanText className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                {t('Membaca struk…')}
            </p>
        );
    }

    if (!hasil) {
        return (
            <div className="mt-2 flex flex-wrap items-center gap-2">
                {galat && <p className="text-xs text-ob-ink-3">{galat}</p>}
                {!galat && (
                    <Button type="button" variant="outline" size="sm" onClick={baca} className="gap-1.5">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('Baca struk')}
                    </Button>
                )}
            </div>
        );
    }

    if (!hasil.terbaca) {
        return <p className="mt-2 text-xs text-ob-ink-3">{t('Dokumen ini tidak terbaca sebagai struk atau nota. Isi formulir secara manual.')}</p>;
    }

    const valas = hasil.mata_uang !== null && hasil.mata_uang !== 'IDR';
    const jumlahValas =
        hasil.total_valas !== null
            ? `${hasil.mata_uang} ${hasil.total_valas.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            : null;
    const baris: [string, string | null][] = [
        [t('Tanggal'), hasil.tanggal ? formatTanggal(hasil.tanggal, 'panjang') : null],
        [
            t('Jumlah'),
            hasil.total !== null
                ? formatCurrency(hasil.total)
                : jumlahValas
                  ? t('{{amount}} · bukan Rupiah, tidak diisikan', { amount: jumlahValas })
                  : valas
                    ? t('Dalam {{currency}}, tidak diisikan', { currency: hasil.mata_uang })
                    : null,
        ],
        [t('Penjual'), hasil.penjual],
        [t('Keterangan'), hasil.keterangan],
    ];
    if (labelKategori) {
        baris.push([t('Kategori'), hasil.kategori !== null ? labelKategori(hasil.kategori) : null]);
    }

    return (
        <div role="status" aria-live="polite" className="mt-2 flex flex-col gap-2.5 rounded-2xl border border-ob-line bg-ob-inner px-3.5 py-3">
            <div className="flex items-center gap-2">
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ob-chip text-ob-ink-2">
                    <ScanText className="h-4 w-4" />
                </span>
                <span className="text-[13px] font-semibold text-ob-ink">{t('Terbaca dari struk')}</span>
                <Badge variant="outline" size="sm" className="gap-1">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    {t('Saran AI')}
                </Badge>
                {selesai !== 'diisi' && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="ml-auto"
                        aria-label={t('Tutup hasil baca struk')}
                        onClick={() => setSelesai('ditutup')}
                    >
                        <X className="h-4 w-4" />
                    </Button>
                )}
            </div>

            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs">
                {baris.map(([label, nilai]) => (
                    <React.Fragment key={label}>
                        <dt className="text-ob-ink-3">{label}</dt>
                        <dd className="m-0 min-w-0 break-words text-ob-ink">{nilai ?? <span className="text-ob-ink-3">{t('tidak terbaca')}</span>}</dd>
                    </React.Fragment>
                ))}
            </dl>

            {(hasil.catatan || hasil.keyakinan === 'rendah') && (
                <p className="text-xs text-ob-ink-2">
                    {hasil.catatan}
                    {hasil.catatan && hasil.keyakinan === 'rendah' ? ' ' : ''}
                    {hasil.keyakinan === 'rendah' && t('Keyakinan rendah, periksa lagi.')}
                </p>
            )}

            {selesai === 'diisi' ? (
                <p className="flex items-center gap-1.5 text-xs text-ob-ink-2">
                    <Check className="h-3.5 w-3.5 text-ob-pos" aria-hidden="true" />
                    {t('Formulir diisi dari struk. Periksa lagi sebelum menyimpan.')}
                </p>
            ) : (
                <Button
                    type="button"
                    size="sm"
                    className="self-start"
                    onClick={() => {
                        onIsi(hasil);
                        setSelesai('diisi');
                    }}
                >
                    {t('Isi ke formulir')}
                </Button>
            )}
        </div>
    );
}
