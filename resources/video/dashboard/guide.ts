import type { ModuleGuide } from '../guide';
import { ROLES } from '../roles';

export const guide: ModuleGuide = {
    slug: 'dashboard',
    title: 'Ringkasan',
    group: 'Ringkasan',
    order: 10,
    path: '/dashboard',
    permission: 'view dashboard',
    summary: 'Buka Ringkasan untuk melihat Beranda perusahaan. Periksa saldo, telusuri arus kas, tinjau tagihan dan catat transaksi sesuai izin Anda.',
    roles: [
        {
            role: ROLES.staff,
            who: 'Pembaca',
            can: [
                'Melihat saldo dan aktivitas sesuai akses rekening dan pencatat',
                'Memilih periode dan menelusuri kategori',
                'Meninjau dan membuat invoice sesuai izin',
            ],
            cannot: ['Membuka Kas & Bank atau Laba Rugi tanpa izin modul terkait'],
        },
        {
            role: ROLES.fm,
            who: 'Pemantau keuangan',
            can: [
                'Mencocokkan mutasi rekening dengan grafik',
                'Mencatat pemasukan, pengeluaran dan transfer',
                'Melanjutkan ke Arus Kas, Kas & Bank dan Laba Rugi',
            ],
        },
        {
            role: ROLES.admin,
            who: 'Pengelola akses',
            can: [
                'Melakukan pekerjaan Finance manager',
                'Menentukan peran yang boleh membuka Ringkasan',
                'Membatasi rekening dan transaksi per pengguna',
            ],
        },
    ],
    tasks: [
        {
            title: 'Memeriksa saldo dan arus kas',
            role: ROLES.staff,
            steps: [
                'Buka **Ringkasan**. Jika Anda anggota beberapa perusahaan, pilih perusahaan di **Semua perusahaan** terlebih dahulu.',
                '**Saldo saat ini** mencakup rekening bank dan kas yang boleh Anda lihat. Jam di bawah judul menunjukkan kapan Beranda dimuat.',
                'Pilih **Semua rekening**, lalu pilih satu akun. Saldo, arus kas, kategori dan transaksi terbaru mengikuti akun itu. Pilih **Semua rekening** lagi untuk melihat gabungannya.',
                'Pada **Aliran**, ikuti cabang menuju pengeluaran dan arus bersih. Jika kas keluar lebih besar, cabang menunjukkan berapa kekurangannya. Buka **Cara hitung** untuk memeriksa selisih.',
            ],
        },
        {
            title: 'Membandingkan periode dan kategori',
            role: ROLES.staff,
            steps: [
                'Pilih **Tren**, lalu **Mingguan** untuk 12 minggu, **Bulanan** untuk 6 bulan atau **Tahunan** untuk 5 tahun. Ketuk batang grafik untuk melihat nominalnya.',
                'Buka tombol tanggal. **Bulan ini** dan **Bulan lalu** langsung berlaku. Untuk rentang sendiri, pilih awal dan akhir lalu tekan **Terapkan periode**. Klik tanggal yang sama dua kali untuk satu hari. Batasnya 731 hari.',
                'Rentang pilihan berlaku di Aliran, Tren dan Kategori. Di luar rentang khusus, Aliran dan Kategori menunjukkan bulan berjalan. Saldo tetap saldo saat ini.',
                'Di **Aliran**, tekan nominal pemasukan atau pengeluaran untuk membuka **Kategori**. Pilih satu kategori untuk melihat hingga delapan rincian terbarunya.',
                'Browser mengingat pilihan rekening dan periode untuk akun Anda di perusahaan ini. Bila koneksi terputus, tekan **Coba lagi**.',
            ],
        },
        {
            title: 'Meninjau tagihan dan transaksi',
            role: ROLES.staff,
            steps: [
                '**Invoice belum dibayar** diurutkan dari tanggal jatuh tempo paling awal. Angka di kanan adalah sisa yang perlu ditagih. Pilih baris atau **Tinjau invoice** untuk membuka detail.',
                'Panah di judul membuka semua tagihan belum lunas dari seluruh periode. Pilih jumlah yang lewat jatuh tempo untuk memeriksa keterlambatan saja.',
                'Pilih satu baris di **Transaksi terbaru** untuk melihat rekening, kategori atau referensi yang tersedia. **Lihat semua** menampilkan hingga delapan transaksi terbaru. Di ponsel, tekan **Transaksi**.',
                'Buka **Sepanjang waktu** pada Kinerja untuk melihat asal perhitungan. Di ponsel, tekan **Kinerja**.',
            ],
        },
        {
            title: 'Mencatat transaksi dan membuat invoice',
            role: ROLES.fm,
            steps: [
                'Pilih rekening yang ingin digunakan. Jika belum ada akun dan Anda punya izin, gunakan **Tambah rekening** untuk membuka Kas & Bank.',
                'Tekan **Catat transaksi** atau **Catat** di ponsel. Pilih **Pemasukan** atau **Pengeluaran**, isi nominal, deskripsi, tanggal, rekening dan kategori, lalu simpan.',
                'Untuk **Transfer**, pilih dua rekening berbeda. Isi jumlah dan biaya admin jika ada. Periksa rekening asal dan tujuan sebelum menyimpan.',
                'Periksa saldo dan transaksi terbaru setelah penyimpanan. Untuk penagihan, gunakan **Buat invoice** dari Beranda atau menu pencatatan.',
            ],
        },
        {
            title: 'Melanjutkan ke laporan',
            role: ROLES.fm,
            steps: [
                'Di **Cara hitung**, tekan **Lihat transaksi** untuk membuka Arus Kas dengan tanggal dan rekening yang dipilih.',
                'Di daftar rekening, pilih **Buka Kas & Bank** untuk mencocokkan mutasi. Di Kinerja, buka **Laporan laba rugi** untuk memeriksa hasil per periode.',
            ],
        },
        {
            title: 'Mengatur akses Beranda',
            role: ROLES.admin,
            steps: [
                'Di **Administrasi › Izin & Peran**, pilih peran lalu cari **dashboard**. Izin **Lihat ringkasan** menentukan akses Beranda.',
                'Jika dicabut, berikan izin ke setidaknya satu menu aktif. Pengguna masuk ke menu pertama yang diizinkan, mulai dari Pengeluaran, Pemasukan, lalu Invoice.',
                'Atur akses rekening dan pencatat melalui pengaturan pengguna. Periksa juga izin tujuan sebelum memberikan akses membuat transaksi.',
            ],
        },
    ],
    impacts: [
        {
            title: 'Saldo dan rekening',
            tone: 'act',
            items: [
                'Saldo = saldo awal + pembayaran invoice + kredit − debit.',
                'Pilihan periode mengubah arus kas. Saldo tetap saldo rekening saat ini.',
                'Perubahan transaksi lama ikut mengubah saldo dan grafik.',
            ],
        },
        {
            title: 'Arus kas dan kategori',
            tone: 'pos',
            items: [
                'Gabungan rekening meniadakan transfer internal. Biaya admin tetap menjadi pengeluaran.',
                'Satu rekening menunjukkan transfer masuk atau keluar.',
                'Rincian memakai kategori masing-masing. Sisanya memakai kategori transaksi utama.',
            ],
        },
        {
            title: 'Invoice dan kinerja',
            tone: 'wait',
            items: [
                'Antrean memuat tagihan terbit dan sebagian. Draft tidak ikut.',
                'Pendapatan sepanjang waktu hanya menghitung pembayaran invoice.',
                'HPP dan estimasi PPh memakai item invoice lunas atau sebagian.',
            ],
        },
    ],
    records: [
        {
            title: 'Asal angka di Beranda',
            subtitle: 'Saldo, arus pada periode terpilih dan kinerja sepanjang waktu punya cakupan berbeda.',
            rows: [
                { label: 'Saldo saat ini', value: 'Saldo awal + pembayaran + kredit − debit', source: 'Kas & Bank', tone: 'act' },
                { label: 'Pemasukan', value: 'Kredit + pembayaran invoice − transfer internal', source: 'Kas & Bank + Invoice', tone: 'pos' },
                { label: 'Pengeluaran', value: 'Debit − transfer internal, termasuk biaya admin', source: 'Kas & Bank', tone: 'neg' },
                { label: 'Belum dibayar', value: 'Sisa tagihan setelah pembayaran', source: 'Invoice', tone: 'wait' },
                { label: 'Pendapatan', value: 'Seluruh pembayaran invoice', source: 'Invoice', tone: 'wait' },
                { label: 'Laba kotor', value: 'Pendapatan − titipan, talangan dan PPN terbayar + PPh dipotong − HPP', source: 'Invoice', tone: 'wait' },
                { label: 'Est. PPh final', value: '0,5% × item selain titipan pada invoice lunas atau sebagian', source: 'Perkiraan', tone: 'neutral' },
            ],
            note: 'Estimasi PPh final membantu perencanaan. Periksa pencatatan pajak secara terpisah.',
        },
    ],
    warnings: [
        {
            title: 'Saldo asli dan transaksi sendiri',
            body: 'Jika akses terbatas pada transaksi Anda, saldo tetap memuat seluruh mutasi rekening yang diizinkan. Selisih transaksi Anda bisa berbeda dari perubahan saldo.',
        },
        {
            title: 'Akses rekening atau pencatat terbatas',
            body: 'Ringkasan invoice dan Kinerja perusahaan disembunyikan. Tindakan yang tersedia mengikuti izin pengguna di perusahaan aktif.',
        },
        {
            title: 'Transfer dan penyesuaian',
            body: 'Biaya admin transfer dan penyesuaian rekening ikut memengaruhi saldo. Periksa juga mutasi di Kas & Bank saat mencocokkan angka dengan Arus Kas.',
        },
        {
            title: 'Izin menu awal',
            body: 'Periksa menu yang aktif sebelum mencabut akses Ringkasan. Pengguna biasa tanpa satu pun menu yang diizinkan akan melihat Akses ditolak.',
        },
    ],
    matrixRoles: [ROLES.staff, ROLES.fm, ROLES.admin],
    matrix: [
        { action: 'Melihat saldo dan arus kas sesuai akses', cells: [true, true, true] },
        { action: 'Memilih rekening, kategori dan periode', cells: [true, true, true] },
        { action: 'Membuka atau membuat invoice', cells: [true, true, true] },
        { action: 'Mencatat pemasukan, pengeluaran dan transfer', cells: [false, true, true] },
        { action: 'Mengatur akses Ringkasan', cells: [false, false, true] },
    ],
    insightRoles: ['admin', 'finance manager'],
};
