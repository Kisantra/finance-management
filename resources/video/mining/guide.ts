import type { ModuleGuide } from '../guide';
import { ROLES } from '../roles';

export const guide: ModuleGuide = {
    slug: 'mining',
    title: 'Laporan Pertambangan',
    group: 'Laporan',
    order: 20,
    path: '/reports/mining',
    permission: 'view mining reports',
    summary:
        'Susun Matriks 20a–20f untuk satu tahun dan triwulan. Enam tab mencakup Neraca, Laba Rugi, Harga Pokok Penjualan, Arus Kas, Investasi, dan Penerimaan Negara. Perusahaan dengan modul aktif dapat menyiapkan draf, meninjaunya, dan mengunduh revisi tersimpan sebagai Excel.',
    roles: [
        {
            role: ROLES.fm,
            who: 'Penyusun laporan',
            can: ['Mengisi draf dan memetakan kategori atau transaksi', 'Mengajukan peninjauan dan membuka kembali draf', 'Mengunduh Excel dan membuat revisi dari laporan final'],
        },
        {
            role: ROLES.admin,
            who: 'Penyusun dan peninjau',
            can: ['Menyiapkan dan meninjau laporan', 'Menetapkan laporan final setelah semua temuan selesai'],
        },
    ],
    flow: {
        steps: [
            { label: 'Draf', tone: 'neutral', role: ROLES.fm, what: 'Isi sel, atur pemetaan, dan simpan draf agar rumus serta validasi diperbarui.' },
            { label: 'Dalam peninjauan', tone: 'wait', role: ROLES.fm, what: 'Ajukan peninjauan untuk menyimpan perubahan dan mengunci pengeditan.' },
            { label: 'Final', tone: 'pos', role: ROLES.admin, what: 'Periksa keenam tab dan tetapkan final setelah semua temuan selesai.' },
        ],
        branch: { from: 1, label: 'Draf', tone: 'neutral', title: 'Perlu koreksi', down: 'Buka **Opsi laporan › Buka kembali draf** untuk memperbaiki revisi yang sama', up: 'Ajukan kembali setelah perbaikan disimpan' },
        note: '**Opsi laporan › Buat revisi** dari laporan final untuk menyiapkan draf berikutnya. Revisi final tetap tersedia di **Riwayat revisi**.',
    },
    tasks: [
        {
            title: 'Memilih periode dan mengisi draf',
            role: ROLES.fm,
            steps: [
                'Buka **Laporan › Laporan Pertambangan**. Pilih periode pada kartu laporan. Pilih **Tahun** dan **Triwulan**, lalu klik **Terapkan**.',
                'Periksa tiga kartu untuk kas akhir triwulan, pendapatan dan laba bersih sejak Januari. Di ponsel, buka **Ringkasan** untuk melihatnya. Tabel memuat realisasi sampai triwulan pilihan. Di layar sempit, pilih periode lain atau **Semua kolom** dari **Pilih kolom**. Klik panah di samping nama kelompok untuk melipat rinciannya sambil tetap melihat subtotal.',
                'Lihat jumlah isian yang terisi pada tiap tab. Buka **Kelengkapan isian** untuk mengetahui kolom yang masih kosong per pos. Rencana, realisasi sampai triwulan pilihan, dan catatan ikut dihitung. Nol dihitung sebagai isian.',
                'Buka **Sumber data** untuk melihat jumlah sel menurut sumber pada setiap kolom. Aktifkan **Hanya isian kosong** untuk memeriksa pos, periode, dan alamat sel Excel. Pilih alamat isian kosong untuk membuka selnya. Lengkapi **Isian manual** dari dokumen pendukung. Untuk **Belum dipetakan**, pilih kategori yang sesuai lalu simpan draf. Jika **Data FM belum tersedia**, periksa mutasi periode tersebut.',
                'Lihat saldo kas, pendapatan, dan laba bersih sejak Januari pada kartu laporan. Di HP, buka **Ringkasan** untuk melihatnya. Periksa **Temuan validasi** dan **Kelengkapan isian** sebelum mengajukan peninjauan.',
                'Buka tab yang ingin diisi dan klik sel yang bisa dipilih. Masukkan Rupiah bulat, volume hingga tiga angka desimal, atau catatan sesuai jenis sel. Klik **Terapkan** untuk memasukkan nilai ke draf.',
                'Gunakan **Gunakan nilai otomatis** untuk menghapus pengganti manual pada sel yang memiliki sumber otomatis. Gunakan **Kosongkan isian** untuk mengosongkan sel manual lainnya.',
                'Klik **Simpan draf** setelah semua pemetaan dan isian manual selesai. Rumus serta validasi akan diperbarui. Isi nol secara eksplisit bila tidak ada produksi, penjualan, atau biaya yang perlu dilaporkan.',
            ],
        },
        {
            title: 'Menganalisis transaksi',
            role: ROLES.fm,
            steps: [
                'Pada draf terbaru, pilih **Kelola data › Analisis transaksi**. Anda memerlukan izin menyunting laporan dan melihat Kas & Bank.',
                'Cari keterangan atau kategori dan gunakan **Status tersimpan** untuk menemukan mutasi yang belum dipetakan atau perlu ditinjau ulang. Periksa arah, nilai, rekening, dan lampiran yang tersedia.',
                'Pilih **Pos laporan** untuk setiap mutasi. Gunakan **Ikuti pemetaan kategori** untuk kembali ke kategori atau **Kecualikan dari pemetaan** untuk melepas kontribusi ke realisasi. Pilihan hanya berlaku pada draf laporan.',
                'Jika AI aktif, pilih hingga 25 transaksi lalu klik **Minta usulan AI**. Periksa bukti, alasan, dan keyakinan, kemudian centang **Setujui pemetaan**. Jika pos diubah, centang kembali setelah memeriksanya. Klik **Terapkan pilihan**.',
                'Tinjau **Perubahan draf** dan batalkan pilihan yang perlu diperbaiki. Klik **Selesai** lalu **Simpan draf** untuk memperbarui angka. Gunakan **Lepas pemetaan tersebut** bila transaksi sumber sudah hilang dari periode.',
                'Buka rincian sel dan pilih **Lihat transaksi sumber** untuk memeriksa kontribusi tiap mutasi ke nilai otomatis. Dari **Sumber data**, pilih alamat sel terisi yang bergaris bawah untuk membuka daftar yang sama, termasuk pada revisi final.',
            ],
        },
        {
            title: 'Meninjau usulan AI untuk kategori',
            role: ROLES.fm,
            steps: [
                'Pada draf terbaru, simpan perubahan yang tertunda lalu pilih **Kelola data › Usulan AI**. Pilihan ini memerlukan akses AI, Kas & Bank dan izin menyunting laporan.',
                'Di dialog **Usulan pemetaan kategori**, buka **Bukti transaksi terbaru** untuk memeriksa tanggal, keterangan dan nominal. Mutasi bersih mencakup transaksi sejak Januari sampai akhir triwulan pilihan.',
                'Periksa alasan dan pilih pos yang sesuai. Centang **Setujui pemetaan** hanya untuk usulan yang ingin dipakai. Bila Anda mengganti pos, centang kembali setelah memeriksanya.',
                'Klik **Terapkan pilihan** lalu **Simpan draf** untuk menghitung ulang angka. Isian manual tetap dipakai. Periksa kategori tanpa usulan dan lengkapi volume serta harga jual dari dokumen pendukung.',
            ],
        },
        {
            title: 'Memetakan kategori dan menyinkronkan data',
            role: ROLES.fm,
            steps: [
                'Buka **Kelola data › Pemetaan kategori**, cari kategori transaksi, lalu pilih satu pos laporan untuk kategori tersebut. Beberapa kategori boleh dijumlahkan ke pos yang sama.',
                'Klik **Selesai** dan **Simpan draf**. Pemetaan baru akan diterapkan pada realisasi dalam laporan ini.',
                'Saat transaksi sumber berubah, pilih **Kelola data › Sinkronkan data** untuk menarik ulang saldo dan jumlah transaksi. Sel yang berisi isian manual tetap memakai nilai manual.',
            ],
        },
        {
            title: 'Mengajukan dan menetapkan final',
            role: ROLES.admin,
            steps: [
                'Periksa **Temuan validasi** di atas matriks, termasuk kelengkapan volume, harga jual, HPP, serta kesesuaian neraca dan arus kas. Jika laporan sedang ditinjau dan perlu koreksi, pilih **Opsi laporan › Buka kembali draf**.',
                'Setelah menyimpan draf, periksa kelengkapan isian dan pilih **Ajukan peninjauan**. Untuk draf awal atau bila perubahan belum disimpan, pilih **Opsi laporan › Ajukan peninjauan** untuk menyimpan dan mengajukan sekaligus. Status berubah menjadi **Dalam peninjauan**.',
                'Periksa periode, nomor revisi, dan isi matriks. Setelah temuan selesai, pilih **Tetapkan final** dan konfirmasi.',
            ],
        },
        {
            title: 'Mengunduh dan membuka riwayat',
            role: ROLES.fm,
            steps: [
                'Pilih **Unduh Excel** pada revisi yang sudah disimpan. Pada draf tersimpan atau saat finalisasi, tombol unduh berada di samping **Kelola data**. Berkas berisi enam lembar untuk periode dan revisi yang sedang dibuka.',
                'Rupiah dan harga jual per m³ tampil tanpa desimal, volume dengan tiga desimal, dan persentase dengan dua desimal. Pada nominal dan volume, tanda hubung berarti nol dan tanda kurung berarti nilai negatif.',
                'Di Excel, tab hijau berarti **Lengkap**, kuning tua berarti **Sebagian**, dan abu-abu berarti **Tidak ada data**. Periksa juga temuan validasi sebelum menetapkan laporan final.',
                'Pilih sel berwarna di Excel untuk membaca petunjuk sumber. Hijau berarti otomatis dari FM, biru untuk isian manual, kuning untuk kategori yang belum dipetakan, jingga jika data belum tersedia, dan merah muda untuk pengganti manual. Penanda mengikuti revisi saat diunduh.',
                'Jika tautan laporan meminta Anda masuk, gunakan akun yang berizin untuk perusahaan itu. Setelah masuk, Anda bisa langsung mengunduh laporan.',
                'Untuk membuka versi terdahulu, klik **Opsi laporan › Riwayat revisi** dan **Buka revisi**. Pilih **Buka revisi terbaru** untuk kembali.',
                'Untuk memperbarui laporan yang sudah final, buka revisi final terbaru lalu pilih **Opsi laporan › Buat revisi**. Lanjutkan penyuntingan di draf baru.',
                'Jika Anda memiliki izin, gunakan **Opsi laporan › Kirim Masukan** untuk melaporkan kendala pada laporan.',
            ],
        },
    ],
    impacts: [
        {
            title: 'Asal saldo dan realisasi',
            tone: 'act',
            items: [
                '**Kas & Bank** mengisi saldo awal tahun dan saldo akhir triwulan di Neraca dari rekening, pembayaran invoice, dan mutasi bank.',
                '**Pemetaan kategori** dan **Analisis transaksi** mengisi realisasi dari mutasi ke pos Laba Rugi, HPP, Investasi, dan Penerimaan Negara yang dipilih. Pilihan per transaksi diutamakan, lalu kategori. Isian manual tetap dipakai. Transfer antar rekening dan penyesuaian dikecualikan dari realisasi yang dipetakan.',
                '**Volume dan harga jual** menentukan pendapatan usaha. HPP mengambil hasil tab Harga Pokok Penjualan. Laba bersih mengalir ke Neraca dan Arus Kas.',
            ],
        },
        {
            title: 'Saat menyiapkan triwulan berikutnya',
            tone: 'wait',
            items: [
                'Draf triwulan berikutnya membawa pemetaan transaksi, isian, dan angka yang sudah final dari triwulan sebelumnya dalam tahun yang sama.',
                'Draf tahun berikutnya membawa pemetaan kategori yang masih tersedia. Isi rencana dan realisasi tahun baru sesuai datanya.',
            ],
        },
    ],
    warnings: [
        { title: 'Cocokkan saldo akhir kas', body: 'Saldo akhir di Arus Kas dihitung dari saldo awal dan perubahan kas. Cocokkan dengan saldo Kas dan Bank di Neraca sebelum menetapkan final.' },
        { title: 'Periksa angka setelah menyimpan', body: 'Rumus dan temuan validasi diperbarui saat menyimpan atau menyinkronkan draf. Revisi final dapat diperiksa kembali lewat Riwayat revisi.' },
        { title: 'Aktivasi modul per perusahaan', body: 'Platform Admin membuka **Administrasi › Perusahaan › Kelola fitur**, atau memilih perusahaan langsung dari panel **Platform Admin › Fitur perusahaan**. Aktifkan **Laporan Pertambangan** untuk perusahaan yang dipilih. Menu laporan tersedia bagi pengguna yang memiliki izin lihat. Penonaktifan menyembunyikan laporan dan mempertahankan data yang sudah tersimpan.' },
    ],
    matrixRoles: [ROLES.fm, ROLES.admin],
    matrix: [
        { action: 'Melihat, mengisi draf, dan mengunduh Excel', cells: [true, true] },
        { action: 'Mengajukan peninjauan, membuka kembali draf, dan membuat revisi baru', cells: [true, true] },
        { action: 'Menetapkan laporan final', cells: [false, true] },
    ],
    insightRoles: ['admin', 'finance manager'],
};
