import type { Box, Step } from '../components/walkthrough';
import { SCREENS, SHOTS } from './shots';

function around(first: Box, second: Box): Box {
    const x = Math.min(first.x, second.x);
    const y = Math.min(first.y, second.y);
    const right = Math.max(first.x + first.w, second.x + second.w);
    const bottom = Math.max(first.y + first.h, second.y + second.h);

    return { x, y, w: right - x, h: bottom - y };
}

export const PERIOD_STEPS: Step[] = [
    {
        src: SCREENS['report-start'],
        focus: SHOTS['report-start'].period,
        cursor: SHOTS['report-start'].period,
        zoom: 1.35,
        caption: 'Buka Laporan Pertambangan. Pastikan tahun dan triwulan sesuai sebelum membuka draf.',
        duration: 135,
    },
];

export const CLASSIFY_STEPS: Step[] = [
    {
        src: SCREENS['report-start'],
        focus: SHOTS['report-start'].manage,
        cursor: SHOTS['report-start'].manage,
        click: true,
        zoom: 1.45,
        caption: 'Di draf terbaru, buka Kelola data.',
        duration: 100,
    },
    {
        src: SCREENS['analysis-menu'],
        focus: SHOTS['analysis-menu'].analysis,
        cursor: SHOTS['analysis-menu'].analysis,
        click: true,
        zoom: 1.55,
        caption: 'Pilih Analisis transaksi untuk memeriksa mutasi satu per satu.',
        duration: 120,
    },
    {
        src: SCREENS['analysis-list'],
        focus: around(SHOTS['analysis-list'].solar, SHOTS['analysis-list'].picker),
        cursor: SHOTS['analysis-list'].picker,
        zoom: 1.25,
        caption: 'Periksa keterangan, nilai, dan bukti. Solar alat produksi ini masuk Biaya Bahan Bakar pada Matriks 20c.',
        duration: 175,
    },
    {
        src: SCREENS['analysis-pick'],
        focus: SHOTS['analysis-pick'].option,
        cursor: SHOTS['analysis-pick'].option,
        click: true,
        zoom: 1.6,
        caption: 'Di Pos laporan, pilih Biaya Bahan Bakar. Pilihan ini berlaku untuk transaksi tersebut pada draf ini.',
        duration: 165,
    },
    {
        src: SCREENS['analysis-list'],
        focus: SHOTS['analysis-list'].rental,
        cursor: SHOTS['analysis-list'].rental,
        zoom: 1.4,
        caption: 'Sewa kendaraan administrasi masuk Beban Umum pada Matriks 20b, meski kategori kasnya sama dengan solar.',
        duration: 165,
    },
    {
        src: SCREENS['analysis-changes'],
        focus: around(SHOTS['analysis-changes'].changes, SHOTS['analysis-changes'].done),
        cursor: SHOTS['analysis-changes'].done,
        click: true,
        zoom: 1.25,
        caption: 'Cocokkan pos kedua mutasi di Perubahan draf. Klik Selesai untuk kembali ke matriks.',
        duration: 150,
    },
];

export const SAVE_STEPS: Step[] = [
    {
        src: SCREENS['manual-cell'],
        focus: SHOTS['manual-cell'].tab,
        cursor: SHOTS['manual-cell'].tab,
        click: true,
        zoom: 1.45,
        caption: 'Buka tab Harga Pokok Penjualan untuk melengkapi biaya dari dokumen pendukung.',
        duration: 135,
    },
    {
        src: SCREENS['manual-cell'],
        focus: SHOTS['manual-cell'].cell,
        cursor: SHOTS['manual-cell'].cell,
        click: true,
        zoom: 1.5,
        caption: 'Pada baris Biaya Bahan dan Material, klik sel di kolom Triwulan 2.',
        duration: 170,
    },
    {
        src: SCREENS['manual-entry'],
        focus: around(SHOTS['manual-entry'].value, SHOTS['manual-entry'].apply),
        cursor: SHOTS['manual-entry'].apply,
        click: true,
        zoom: 1.45,
        caption: 'Di Biaya Bahan dan Material, masukkan Rp825.000 dari dokumen contoh, lalu klik Terapkan.',
        duration: 155,
    },
    {
        src: SCREENS['draft-save'],
        focus: SHOTS['draft-save'].save,
        cursor: SHOTS['draft-save'].save,
        click: true,
        zoom: 1.45,
        caption: 'Klik Simpan draf untuk menyimpan pemetaan dan isian manual sekaligus serta memperbarui angka.',
        duration: 160,
    },
];

export const TRACE_STEPS: Step[] = [
    {
        src: SCREENS['data-sources'],
        focus: SHOTS['data-sources'].address,
        cursor: SHOTS['data-sources'].address,
        click: true,
        zoom: 1.45,
        caption: 'Di Sumber data, klik alamat sel bergaris bawah untuk melihat transaksi yang turut membentuk nilainya.',
        duration: 165,
    },
    {
        src: SCREENS['transaction-sources'],
        focus: SHOTS['transaction-sources'].dialog,
        zoom: 1.15,
        caption: 'Periksa transaksi sumber dan kontribusinya sebelum menggunakan angka dari matriks.',
        duration: 155,
    },
];

export const EXPORT_STEPS: Step[] = [
    {
        src: SCREENS['excel-download'],
        focus: SHOTS['excel-download'].download,
        cursor: SHOTS['excel-download'].download,
        click: true,
        zoom: 1.45,
        caption: 'Klik Unduh Excel untuk menyimpan keenam matriks dari revisi ini dalam satu berkas.',
        duration: 165,
    },
];
