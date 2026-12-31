import type { Step } from '../components/walkthrough';
import { screen as s } from './shots';

export const STAFF_STEPS: Step[] = [
    {
        src: s.staffTop.src,
        caption: 'Pilih Ringkasan untuk membuka Beranda perusahaan. Angka dan tindakan yang tersedia mengikuti akses Anda.',
    },
    {
        src: s.staffTop.src,
        focus: s.staffTop.balance,
        zoom: 1.6,
        caption: 'Saldo saat ini menjumlahkan saldo rekening bank dan kas yang boleh Anda lihat.',
    },
    {
        src: s.staffTop.src,
        focus: s.staffTop.flow,
        zoom: 1.5,
        caption: 'Diagram membagi pemasukan menjadi pengeluaran dan sisa kas. Jika pengeluaran lebih besar, lihat nilai kekurangannya di Arus bersih.',
        duration: 160,
    },
    {
        src: s.staffTop.src,
        cursor: s.staffTop.trend,
        click: true,
        caption: 'Pilih Tren untuk membandingkan pemasukan dan pengeluaran dari waktu ke waktu.',
    },
    {
        src: s.staffTrend.src,
        focus: s.staffTrend.chart,
        cursor: s.staffTrend.week,
        click: true,
        zoom: 1.6,
        caption: 'Bulanan menampilkan enam bulan terakhir. Arahkan kursor atau ketuk batang untuk melihat nominal.',
    },
    {
        src: s.staffWeekly.src,
        focus: s.staffWeekly.chart,
        zoom: 1.6,
        caption: 'Mingguan mencakup dua belas minggu terakhir. Gunakan Tahunan untuk melihat lima tahun.',
    },
    {
        src: s.staffAccountOpen.src,
        focus: s.staffAccountOpen.dialog,
        cursor: s.staffAccountOpen.account,
        click: true,
        caption: 'Buka Semua rekening, lalu pilih satu rekening atau kas.',
    },
    {
        src: s.staffAccount.src,
        focus: s.staffAccount.balance,
        cursor: s.staffAccount.filter,
        zoom: 1.5,
        caption: 'Saldo, arus kas, kategori dan transaksi terbaru mengikuti rekening terpilih. Transfer masuk atau keluar juga dihitung.',
        duration: 150,
    },
    {
        src: s.staffRangeFirst.src,
        focus: s.staffRangeFirst.dialog,
        cursor: s.staffRangeFirst.start,
        click: true,
        caption: 'Kembali ke Semua rekening. Buka tombol tanggal, lalu pilih tanggal awal.',
    },
    {
        src: s.staffRange.src,
        focus: s.staffRange.dialog,
        cursor: s.staffRange.apply,
        caption: 'Klik tanggal akhir lalu Terapkan periode. Untuk satu hari, pilih tanggal yang sama dua kali.',
    },
    {
        src: s.staffMid.src,
        focus: s.staffMid.category,
        zoom: 1.6,
        caption: 'Kategori menunjukkan bagian tiap pengeluaran dari totalnya. Buka baris untuk melihat hingga delapan rincian terbaru.',
        duration: 150,
    },
    {
        src: s.staffMidIncome.src,
        focus: s.staffMidIncome.category,
        zoom: 1.6,
        caption: 'Pilih Pemasukan untuk melihat asal dana. Pembayaran invoice juga dihitung di sini.',
    },
    {
        src: s.staffTop.src,
        focus: s.staffTop.queue,
        zoom: 1.35,
        caption: 'Invoice belum dibayar diurutkan menurut jatuh tempo. Pilih satu baris untuk meninjau tagihan.',
    },
    {
        src: s.staffInvoice.src,
        focus: s.staffInvoice.dialog,
        caption: 'Bandingkan tagihan, pembayaran yang sudah masuk dan sisanya. Tutup detail untuk kembali ke Beranda.',
    },
    {
        src: s.staffBottom.src,
        focus: s.staffBottom.recent,
        zoom: 1.45,
        caption: 'Transaksi terbaru memuat mutasi dan pembayaran invoice. Tekan satu baris untuk membaca rinciannya.',
    },
    {
        src: s.staffBottom.src,
        focus: s.staffBottom.performance,
        zoom: 1.4,
        caption: 'Kinerja berlaku sepanjang waktu. Di ponsel, buka Transaksi atau Kinerja dari tombol di bawah antrean.',
    },
];

export const FM_STEPS: Step[] = [
    {
        src: s.fmTop.src, focus: s.fmTop.create, cursor: s.fmTop.create, click: true, zoom: 1.6,
        caption: 'Pilih Catat transaksi di Beranda. Di ponsel, tekan Catat.',
    },
    {
        src: s.fmCreate.src, focus: s.fmCreate.dialog, zoom: 1.3,
        caption: 'Pilih pemasukan, pengeluaran atau transfer. Periksa rekening dan nominal sebelum menyimpan. Buat invoice membuka formulir penagihan.',
        duration: 175,
    },
    {
        src: s.fmTop.src, focus: s.fmTop.formula, cursor: s.fmTop.formula, click: true,
        caption: 'Pilih Cara hitung untuk memeriksa arus bersih periode aktif.',
    },
    {
        src: s.fmMid.src, focus: s.fmMid.dialog, zoom: 1.35,
        caption: 'Gabungan rekening mengabaikan perpindahan dana internal dan memasukkan biaya admin sebagai pengeluaran. Lihat transaksi membuka Arus Kas.',
        duration: 175,
    },
    {
        src: s.fmAccounts.src, focus: s.fmAccounts.dialog, cursor: s.fmAccounts.link,
        caption: 'Dari daftar rekening, lanjutkan ke Kas & Bank untuk mencocokkan mutasi.',
    },
    {
        src: s.fmTop.src, cursor: s.fmTop.queue,
        caption: 'Panah di Invoice belum dibayar membuka semua tagihan yang belum lunas, termasuk dari bulan sebelumnya.',
    },
    {
        src: s.fmBottom.src, cursor: s.fmBottom.recent,
        caption: 'Lihat semua menampilkan delapan transaksi terbaru. Dari sana Anda juga bisa membuka Arus Kas.',
    },
    {
        src: s.fmBottom.src, cursor: s.fmBottom.report,
        caption: 'Buka Laporan laba rugi untuk memeriksa hasil per periode.',
    },
];

export const ADMIN_IMPACT_STEPS: Step[] = [
    {
        src: s.adminTop.src, focus: s.adminTop.balance, zoom: 1.5,
        caption: 'Saldo adalah saldo asli rekening yang diizinkan, termasuk bila pengguna hanya melihat transaksi sendiri.',
    },
    {
        src: s.adminBank.src, focus: s.adminBank.total, zoom: 1.6,
        caption: 'Bandingkan dengan Total Saldo di Kas & Bank untuk rekening yang sama.',
    },
    {
        src: s.adminBottom.src, focus: s.adminBottom.performance, zoom: 1.4,
        caption: 'Kinerja menghitung pembayaran invoice. Jika akses rekening atau pencatat dibatasi, Kinerja dan antrean tagihan perusahaan disembunyikan.',
        duration: 175,
    },
];

export const ADMIN_STEPS: Step[] = [
    {
        src: s.adminPermissions.src, focus: s.adminPermissions.staff, cursor: s.adminPermissions.staff, zoom: 1.6,
        caption: 'Buka Administrasi, pilih Izin & Peran lalu pilih peran yang ingin diperiksa.',
    },
    {
        src: s.adminPermissions.src, focus: s.adminPermissions.search, cursor: s.adminPermissions.search, zoom: 1.5,
        caption: 'Ketik dashboard di kolom Cari izin.',
    },
    {
        src: s.adminPermissions.src, focus: s.adminPermissions.permission, cursor: s.adminPermissions.permission, zoom: 1.6,
        caption: 'Jika Lihat ringkasan dicabut, pengguna masuk ke menu pertama yang diizinkan. Pastikan masih ada menu aktif yang bisa dibuka.',
        duration: 170,
    },
];
