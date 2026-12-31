import axios from 'axios';
import { History, Sparkles, X } from 'lucide-react';
import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n';
import { companyUrl } from '@/lib/company';
import { plGroupLabel } from '@/lib/pl-groups';

interface Saran {
    usulan?: { utama: string; subkategori: string; parent_id: number | null; grup: string; token: string };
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
    browse?: boolean;
    tipe: 'credit' | 'debit';
    deskripsi: string;
    jumlah: number;
    kategoriId: number | null;
    /** Opsi pemilih yang sama dengan Combobox: induk (disabled) lalu anak "↳ …". */
    opsi: OpsiKategori[];
    onOpsi: (opsi: OpsiKategori[]) => void;
    onSaran: (id: number | null) => void;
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

export function SaranKategori({ browse, tipe, deskripsi, jumlah, kategoriId, opsi, onOpsi, onSaran, onPakai }: Props) {
    const [attempt, retry] = React.useReducer((n: number) => n + 1, 0);
    const [progress, setProgress] = React.useState(0);
    const [saran, setSaran] = React.useState<Saran | null>(null);
    const [galat, setGalat] = React.useState<string | null>(null);
    const [saving, setSaving] = React.useState(false);
    const [ditutup, setDitutup] = React.useState(false);
    const teks = deskripsi.trim();
    const active = React.useRef<AbortController | null>(null);
    const current = React.useRef({ onSaran, kategoriId });
    current.current = { onSaran, kategoriId };

    React.useEffect(() => {
        const batal = new AbortController();
        active.current = batal;
        current.current.onSaran(null);
        setProgress(0);
        setSaran(null);
        setGalat(null);
        setDitutup(false);
        setSaving(false);
        if (teks.length < 3 || teks.length > 255) return;

        const timer = setTimeout(async () => {
            const request = async (tahap: string) => {
                const { data } = await axios.post(companyUrl('/bank-transactions/saran-kategori'),
                    { transaction_type: tipe, description: teks, amount: jumlah, tahap },
                    { signal: batal.signal });
                batal.signal.throwIfAborted();
                return data;
            };
            try {
                setProgress(25);
                let hasil = await request('riwayat');
                if (hasil.lanjut === 'profil') {
                    setProgress(50);
                    hasil = await request('profil');
                }
                const lewatAi = hasil.lanjut === 'ai';
                if (lewatAi) {
                    setProgress(75);
                    hasil = await request('ai');
                }
                if (batal.signal.aborted) return;
                setProgress(100);
                setSaran(hasil.saran ?? null);
                current.current.onSaran(hasil.saran?.kategori_id ?? null);
                setGalat(hasil.galat ?? (!hasil.saran ? t('Belum ada saran yang cocok. Perjelas deskripsi atau pilih kategori sendiri.') : null));
            } catch {
                if (!batal.signal.aborted) {
                    setProgress(0);
                    setGalat(t('Saran belum tersedia. Pilih kategori secara manual.'));
                }
            }
        }, 1000);

        return () => {
            clearTimeout(timer);
            batal.abort();
        };
    }, [teks, tipe, jumlah, attempt]);

    const usulan = saran?.usulan;
    const apply = async () => {
        if (!saran || saving) return;
        if (!usulan) return onPakai(saran.kategori_id);
        const signal = active.current?.signal;
        setSaving(true);
        setGalat(null);
        try {
            const { data } = await axios.post(companyUrl('/bank-transactions/saran-kategori/terapkan'), { token: usulan.token }, { signal });
            if (signal?.aborted) return;
            onOpsi(data.opsi);
            if (current.current.kategoriId === kategoriId) onPakai(data.id);
            current.current.onSaran(data.id);
            setDitutup(true);
        } catch {
            if (!signal?.aborted) setGalat(t('Gagal menerapkan usulan. Periksa kembali kategori dan izin Anda.'));
        } finally {
            if (!signal?.aborted) setSaving(false);
        }
    };

    if (progress > 0 && progress < 100) {
        const tahap = progress === 25 ? t('Mencocokkan riwayat…') : progress === 50 ? t('Merangkum profil bisnis…') : t('AI sedang memilih kategori…');
        return (
            <div className="space-y-2 rounded-xl bg-ob-act/10 px-3 py-2.5 text-xs text-ob-act">
                <div className="flex items-center gap-2" role="status">
                    <Sparkles className="h-4 w-4 motion-safe:animate-pulse" aria-hidden="true" />
                    <span className="flex-1">{tahap}</span>
                    <strong className="tabular-nums">{progress}%</strong>
                </div>
                <div role="progressbar" aria-label={t('Progres saran kategori')} aria-valuenow={progress} className="h-1 overflow-hidden rounded-full bg-ob-act/15">
                    <div className="h-full rounded-full bg-ob-act motion-safe:transition-all" style={{ width: progress + '%' }} />
                </div>
            </div>
        );
    }

    const label = usulan ? [usulan.utama, usulan.subkategori].join(' › ') : saran ? jalurKategori(opsi, saran.kategori_id) : null;
    if (saran && label && !ditutup && saran.kategori_id !== kategoriId) {
        const history = saran.sumber === 'riwayat';
        return (
            <div role="status" className="space-y-2 rounded-2xl border border-ob-line bg-ob-inner px-3.5 py-3 text-xs text-ob-ink-2">
                <div className="flex items-center gap-2">
                    {history ? <History className="size-4" /> : <Sparkles className="size-4 text-ob-act" />}
                    <Badge variant="outline" size="sm">{history ? t('Dari riwayat') : t('Saran AI')}</Badge>
                    <span className="tabular-nums">{t('Selesai 100%')}</span>
                    <Button className="ml-auto" type="button" disabled={saving} variant="ghost" size="icon-sm" aria-label={t('Tutup saran')} onClick={() => setDitutup(true)}>
                        <X className="size-4" />
                    </Button>
                </div>
                <p className="wrap-anywhere text-sm font-semibold text-ob-ink">{label}</p>
                {usulan && <p>{usulan.parent_id ? t('Subkategori baru') : t('Kategori utama dan subkategori baru')} · {plGroupLabel(usulan.grup)}</p>}
                <p className="break-words">{history
                    ? saran.cocok === 1 ? t('Mengikuti koreksi terakhir untuk deskripsi ini.') : t('Sama dengan {{count}} transaksi sebelumnya, mis. "{{contoh}}".', { count: saran.cocok, contoh: saran.contoh ?? '' })
                    : saran.alasan}</p>
                {saran.keyakinan === 'rendah' && <p>{t('Keyakinan rendah, periksa lagi.')}</p>}
                {galat && <p role="alert" className="text-ob-late">{galat}</p>}
                <Button type="button" size="sm" disabled={saving} onClick={apply}>
                    {saving ? t('Menyimpan…') : browse ? usulan ? t('Buat & buka') : t('Lihat kategori') : usulan ? t('Buat & gunakan') : t('Pakai')}
                </Button>
            </div>
        );
    }

    if (ditutup) return null;
    if (saran && label && saran.kategori_id === kategoriId) {
        return <p role="status" className="text-xs text-ob-pos">{t('Kategori yang disarankan sudah dipilih.')}</p>;
    }

    const pesan = galat || (saran && !label ? t('Kategori yang disarankan tidak tersedia dalam daftar. Muat ulang halaman.') : null);
    return pesan ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-ob-inner px-3 py-2 text-xs text-ob-ink-2">
            <span role="status" className="min-w-0 flex-1 basis-48">{pesan}</span>
            <Button type="button" size="sm" variant="outline" onClick={retry}>{t('Coba lagi')}</Button>
        </div>
    ) : null;
}
