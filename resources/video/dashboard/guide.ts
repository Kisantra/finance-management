import type { ModuleGuide } from '../guide';
import { ROLES } from '../roles';

/** Ringkasan (dashboard): halaman baca-saja; semua angka dihitung dari modul lain (DashboardController). */
export const guide: ModuleGuide = {
    slug: 'dashboard',
    title: 'Ringkasan',
    group: 'Ringkasan',
    order: 10,
    path: '/dashboard',
    permission: 'view dashboard',
    summary:
        'Halaman pertama setelah masuk: total saldo kas, pemasukan dan pengeluaran bulan berjalan, grafik arus kas, rincian per kategori, invoice yang belum dibayar, saldo tiap rekening, dan transaksi terbaru. Tidak ada yang diinput di sini; semua angka dihitung ulang dari modul lain setiap kali halaman dibuka.',
    roles: [
        {
            role: ROLES.staff,
            who: 'Pembaca',
            can: [
                'Melihat ringkasan kas dan invoice **seluruh perusahaan**',
                'Mengganti periode grafik, filter rekening, dan rentang tanggal',
                'Di **Semua perusahaan**, pilih kartu invoice atau tindakan untuk membuka daftar pada perusahaan tersebut sesuai hak akses.',
                'Membuka detail invoice yang belum dibayar, atau daftar lengkapnya lewat **Lihat semua**',
                'Membuat invoice lewat **Buat Invoice**',
            ],
            cannot: [
                'Tautan ke Arus Kas, Rekening, dan Laba Rugi tidak tampil (tanpa izin modul itu)',
                'Baris di kartu **Rekening** tetap bisa diklik, tetapi Staff bawaan akan melihat **Akses ditolak**',
            ],
        },
        {
            role: ROLES.fm,
            who: 'Pemantau keuangan',
            can: [
                'Semua yang bisa dilihat Staff',
                'Lanjut ke **Lihat pengeluaran / pemasukan**, **Semua rekening**, dan **Laporan Laba Rugi**',
                'Melihat arus satu rekening lewat filter rekening, lalu mencocokkan mutasinya di **Kas & Bank**',
            ],
        },
        {
            role: ROLES.admin,
            who: 'Akses penuh',
            can: [
                'Semua yang bisa dilakukan Finance manager',
                'Menentukan siapa yang boleh membuka Ringkasan lewat izin **view dashboard**',
            ],
        },
    ],
    tasks: [
        {
            title: 'Membaca Ringkasan',
            role: ROLES.staff,
            steps: [
                'Saldo mencakup seluruh mutasi rekening yang diizinkan. Aktivitas dan statistik transaksi mengikuti akses pencatat.',
                'Klik **Ringkasan** di menu. Halaman ini juga yang terbuka pertama kali setelah masuk.',
                'Kartu **Arus Kas**: angka besar adalah **Total saldo** semua rekening dan kas saat ini; tepat di bawahnya rinciannya, **Bank** (rekening bank) dan **Kas** (kas tunai). Lalu **Pemasukan**, **Pengeluaran**, dan **Arus bersih** bulan berjalan.',
                'Strip **Sepanjang waktu** di paling bawah merangkum **Pendapatan**, **HPP**, **Laba kotor**, dan **Est. PPh final 0,5%** sejak awal pencatatan.',
                'Baris atas halaman menampilkan jam data diambil (**data per …**). Muat ulang halaman untuk angka terbaru.',
            ],
        },
        {
            title: 'Mengganti periode grafik',
            role: ROLES.staff,
            steps: [
                'Di kartu **Arus Kas**, pilih **Mingguan** (12 minggu), **Bulanan** (6 bulan), atau **Tahunan** (5 tahun).',
                'Pilih rekening di kotak **Semua rekening** untuk melihat grafik satu rekening saja. Total saldo dan angka bulan ini tetap seluruh perusahaan. Di grafik satu rekening, transfer ke/dari rekening itu ikut terhitung sebagai uang masuk/keluar.',
                'Pilihan terakhir diingat di browser Anda dan dipakai lagi saat membuka Ringkasan.',
            ],
        },
        {
            title: 'Memilih rentang tanggal sendiri',
            role: ROLES.staff,
            steps: [
                'Di kartu **Periode Arus Kas**, klik tanggal awal, lalu klik tanggal akhir. Grafik langsung memakai rentang itu dan kartunya berlabel **Dipakai grafik**.',
                'Rentang maksimal sekitar 2 tahun (731 hari). Klik **Batal** atau tekan Escape untuk membatalkan pilihan setengah jadi.',
                'Klik **Kembali ke Bulanan** untuk kembali ke grafik 6 bulan.',
            ],
        },
        {
            title: 'Melihat rincian kategori dan invoice belum dibayar',
            role: ROLES.staff,
            steps: [
                'Kartu donat menampilkan **Pengeluaran** atau **Pemasukan** bulan ini per kategori; klik pilnya untuk berganti. Paling banyak 5 irisan, sisanya digabung jadi **Lainnya**; transaksi tanpa kategori masuk **Lainnya** atau **Tanpa kategori**. Transfer antar rekening sendiri tidak muncul; biaya admin transfernya tampil sebagai **Biaya admin transfer**.',
                'Kartu **Invoice Belum Dibayar** menampilkan 5 invoice terbit yang belum lunas, yang jatuh temponya paling awal di atas. **Lihat semua** membuka daftar lengkapnya.',
                'Klik salah satu baris: detail invoice terbuka di atas Ringkasan tanpa berpindah halaman. Tombol di dalamnya (mis. **Catat pembayaran**) mengikuti hak akses modul Invoice.',
            ],
        },
        {
            title: 'Melanjutkan ke modul terkait',
            role: ROLES.fm,
            steps: [
                'Klik **Lihat pengeluaran →** atau **Lihat pemasukan →** di bawah donat untuk membuka Arus Kas.',
                'Klik **Semua rekening →** di kartu **Rekening**, atau **Lihat arus kas →** di **Transaksi Terbaru** (membuka **Arus Kas › Pemasukan**).',
                'Klik **Laporan Laba Rugi** di strip **Sepanjang waktu** untuk laporan laba rugi per periode.',
            ],
        },
        {
            title: 'Mengatur siapa yang boleh membuka Ringkasan',
            role: ROLES.admin,
            steps: [
                'Buka **Administrasi › Izin & Peran**, pilih peran, lalu cari **view dashboard**.',
                'Centang untuk mengizinkan. Jika izin Ringkasan dicabut, berikan akses ke setidaknya satu menu aktif. Sistem membuka menu pertama yang diizinkan sesuai urutan prioritas, dimulai dari **Pengeluaran**, **Pemasukan**, lalu **Invoice**.',
            ],
        },
    ],
    impacts: [
        {
            title: 'Saldo & rekening',
            tone: 'act',
            items: [
                '**Total saldo** = saldo awal rekening + pembayaran invoice + transaksi masuk − transaksi keluar, dirinci **Bank** dan **Kas** sesuai jenis akun di Kas & Bank.',
                'Saldo **tidak disimpan**; dihitung ulang setiap kali halaman dibuka.',
                'Menghapus atau mengubah transaksi lama langsung mengubah saldo dan grafik bulan lalu.',
            ],
        },
        {
            title: 'Arus bulan ini & grafik',
            tone: 'pos',
            items: [
                '**Pemasukan** = semua transaksi bank masuk (termasuk pinjaman yang diterima dan cicilan piutang) + pembayaran invoice.',
                '**Pengeluaran** = semua transaksi bank keluar, termasuk pembayaran reimbursement, pencairan dana, cicilan utang, dan piutang yang diberikan.',
                '**Transfer antar rekening sendiri** (termasuk **Isi ulang** kas kecil) tidak dihitung di Pemasukan maupun Pengeluaran; hanya **biaya admin**-nya yang masuk Pengeluaran. Saldo tetap bergerak sesuai transfernya.',
                'Donat memecah per kategori; transaksi tanpa kategori masuk **Lainnya** atau **Tanpa kategori**.',
            ],
        },
        {
            title: 'Invoice & Sepanjang waktu',
            tone: 'wait',
            items: [
                '**Invoice Belum Dibayar** = berstatus terbit atau sebagian; draft tidak ikut.',
                '**Lewat jatuh tempo** dihitung dari tanggal jatuh tempo; status invoice tidak diubah.',
                '**Pendapatan** sepanjang waktu hanya pembayaran invoice.',
                '**HPP** dan **Est. PPh final 0,5%** dari item invoice yang sudah dibayar sebagian/lunas.',
            ],
        },
    ],
    records: [
        {
            title: 'Asal setiap angka di Ringkasan',
            subtitle: 'Tidak ada angka yang diketik di halaman ini. Semuanya dihitung dari modul berikut.',
            rows: [
                { label: 'Total saldo', value: 'Saldo awal + pembayaran invoice + masuk − keluar, dirinci Bank / Kas', source: 'Kas & Bank', tone: 'act' },
                { label: 'Pemasukan', value: 'Transaksi masuk + pembayaran invoice (bulan ini), tanpa transfer antar rekening sendiri', source: 'Kas & Bank + Invoice', tone: 'pos' },
                { label: 'Pengeluaran', value: 'Semua transaksi keluar (bulan ini), tanpa transfer antar rekening sendiri; biaya admin transfer tetap dihitung', source: 'Kas & Bank', tone: 'pos' },
                { label: 'Invoice Belum Dibayar', value: 'Sisa tagihan invoice terbit / sebagian', source: 'Invoice', tone: 'wait' },
                { label: 'Pendapatan', value: 'Semua pembayaran invoice, sejak awal', source: 'Invoice', tone: 'wait' },
                { label: 'Laba kotor', value: 'Pendapatan − PPN yang sudah dibayar − HPP item invoice lunas / sebagian', source: 'Invoice', tone: 'wait' },
                { label: 'Est. PPh final 0,5%', value: '0,5% × item invoice lunas / sebagian, selain titipan pajak', source: 'Perkiraan', tone: 'neutral' },
            ],
            note: '**Est. PPh final 0,5%** hanya **perkiraan** untuk PPh final UMKM, bukan pajak yang tercatat.',
        },
    ],
    warnings: [
        {
            title: 'Staff ikut melihat seluruh angka perusahaan',
            body: 'Bawaannya peran Staff punya izin **view dashboard**: total saldo, saldo tiap rekening, pendapatan, dan laba kotor. Cabut izin itu bila tidak diinginkan.',
        },
        {
            title: 'Mencabut Ringkasan tanpa memberi akses ke menu lain',
            body: 'Peran yang hanya punya izin **view transfer** langsung membuka **Transfer & Penyesuaian**. Jika pengguna biasa tidak memiliki akses ke menu aktif mana pun, ia melihat **Akses ditolak**. Periksa izin peran dan fitur yang aktif di perusahaan.',
        },
        {
            title: 'Transfer antar rekening bukan pemasukan',
            body: 'Memindahkan uang antar rekening atau kas sendiri, termasuk **Isi ulang** kas kecil, tidak menambah Pemasukan maupun Pengeluaran Ringkasan; hanya biaya admin transfernya yang dihitung sebagai pengeluaran. Biaya admin ini tidak tampil di **Arus Kas › Pengeluaran** maupun Laba Rugi (kategorinya Transfer), jadi Pengeluaran Ringkasan bisa lebih besar sebesar biaya admin. Bila grafik difilter satu rekening, transfer tetap terlihat sebagai uang masuk/keluar rekening itu.',
        },
        {
            title: 'Angka lama bisa berubah',
            body: 'Karena semua dihitung ulang, menghapus atau mengubah transaksi, pembayaran, atau rekening lama ikut mengubah saldo, grafik periode lalu, dan angka **Sepanjang waktu**.',
        },
    ],
    matrixRoles: [ROLES.staff, ROLES.fm, ROLES.admin],
    matrix: [
        { action: 'Melihat saldo, arus kas, dan invoice', cells: [true, true, true] },
        { action: 'Mengganti periode, rekening, dan rentang', cells: [true, true, true] },
        { action: 'Membuka detail invoice dari daftar', cells: [true, true, true] },
        { action: 'Tautan ke Arus Kas, Rekening, Laba Rugi', cells: [false, true, true] },
        { action: 'Mengatur izin view dashboard', cells: [false, false, true] },
    ],
    insightRoles: ['admin', 'finance manager'],
};
