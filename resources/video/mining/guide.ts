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
            can: ['Mengisi draf dan memetakan kategori', 'Mengajukan peninjauan dan membuka kembali draf', 'Mengunduh Excel dan membuat revisi dari laporan final'],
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
        branch: { from: 1, label: 'Draf', tone: 'neutral', title: 'Perlu koreksi', down: 'Pilih **Buka kembali draf** untuk memperbaiki revisi yang sama', up: 'Ajukan kembali setelah perbaikan disimpan' },
        note: '**Buat revisi** dari laporan final untuk menyiapkan draf berikutnya. Revisi final tetap tersedia di **Riwayat revisi**.',
    },
    tasks: [
        {
            title: 'Memilih periode dan mengisi draf',
            role: ROLES.fm,
            steps: [
                'Buka **Laporan › Laporan Pertambangan**. Pilih **Tahun** dan **Triwulan**, lalu klik **Terapkan**.',
                'Buka tab yang ingin diisi dan klik sel yang bisa dipilih. Masukkan Rupiah bulat, volume hingga tiga angka desimal, atau catatan sesuai jenis sel. Klik **Terapkan** untuk memasukkan nilai ke draf.',
                'Gunakan **Gunakan nilai otomatis** untuk menghapus pengganti manual pada sel yang memiliki sumber otomatis. Gunakan **Kosongkan isian** untuk mengosongkan sel manual lainnya.',
                'Klik **Simpan draf** untuk memperbarui hasil rumus dan validasi. Isi nol secara eksplisit bila tidak ada produksi, penjualan, atau biaya yang perlu dilaporkan.',
            ],
        },
        {
            title: 'Memetakan kategori dan menyinkronkan data',
            role: ROLES.fm,
            steps: [
                'Buka **Pemetaan kategori**, cari kategori transaksi, lalu pilih satu pos laporan untuk kategori tersebut. Beberapa kategori boleh dijumlahkan ke pos yang sama.',
                'Klik **Selesai** dan **Simpan draf**. Pemetaan baru akan diterapkan pada realisasi dalam laporan ini.',
                'Saat transaksi sumber berubah, klik **Sinkronkan data** untuk menarik ulang saldo dan jumlah transaksi. Sel yang berisi isian manual tetap memakai nilai manual.',
            ],
        },
        {
            title: 'Mengajukan dan menetapkan final',
            role: ROLES.admin,
            steps: [
                'Buka **Temuan validasi** dan periksa kelengkapan volume, harga jual, HPP, serta kesesuaian neraca dan arus kas. Gunakan **Buka kembali draf** bila laporan sedang ditinjau dan perlu koreksi.',
                'Pilih **Ajukan peninjauan** dari draf. Laporan masuk status **Dalam peninjauan**.',
                'Periksa periode, nomor revisi, dan isi matriks. Setelah temuan selesai, pilih **Tetapkan final** dan konfirmasi.',
            ],
        },
        {
            title: 'Mengunduh dan membuka riwayat',
            role: ROLES.fm,
            steps: [
                'Pilih **Unduh Excel** pada revisi yang sudah disimpan. File berisi enam lembar untuk periode dan revisi yang sedang dibuka.',
                'Jika tautan laporan meminta Anda masuk, gunakan akun yang berizin untuk perusahaan itu. Setelah masuk, Anda bisa langsung mengunduh laporan.',
                'Untuk membuka versi terdahulu, klik **Riwayat revisi** dan **Buka revisi**. Pilih **Buka revisi terbaru** untuk kembali.',
                'Untuk memperbarui laporan yang sudah final, buka revisi final terbaru lalu klik **Buat revisi**. Lanjutkan penyuntingan di draf baru.',
            ],
        },
    ],
    impacts: [
        {
            title: 'Asal saldo dan realisasi',
            tone: 'act',
            items: [
                '**Kas & Bank** mengisi saldo awal tahun dan saldo akhir triwulan di Neraca dari rekening, pembayaran invoice, dan mutasi bank.',
                '**Pemetaan kategori** mengisi realisasi dari transaksi ke pos Laba Rugi, HPP, Investasi, dan Penerimaan Negara yang dipilih. Transfer antar rekening dikecualikan dari realisasi yang dipetakan.',
                '**Volume dan harga jual** menentukan pendapatan usaha. HPP mengambil hasil tab Harga Pokok Penjualan. Laba bersih mengalir ke Neraca dan Arus Kas.',
            ],
        },
        {
            title: 'Saat menyiapkan triwulan berikutnya',
            tone: 'wait',
            items: [
                'Draf triwulan berikutnya membawa isian dan angka yang sudah final dari triwulan sebelumnya dalam tahun yang sama.',
                'Draf tahun berikutnya membawa pemetaan kategori yang masih tersedia. Isi rencana dan realisasi tahun baru sesuai datanya.',
            ],
        },
    ],
    warnings: [
        { title: 'Cocokkan saldo akhir kas', body: 'Saldo akhir di Arus Kas dihitung dari saldo awal dan perubahan kas. Cocokkan dengan saldo Kas dan Bank di Neraca sebelum menetapkan final.' },
        { title: 'Periksa angka setelah menyimpan', body: 'Rumus dan temuan validasi diperbarui saat menyimpan atau menyinkronkan draf. Revisi final dapat diperiksa kembali lewat Riwayat revisi.' },
        { title: 'Aktivasi modul per perusahaan', body: 'Sakelar Laporan Pertambangan di Administrasi › Perusahaan hanya tersedia bagi operator yang ditetapkan dan memiliki izin mengelola perusahaan.' },
    ],
    matrixRoles: [ROLES.fm, ROLES.admin],
    matrix: [
        { action: 'Melihat, mengisi draf, dan mengunduh Excel', cells: [true, true] },
        { action: 'Mengajukan peninjauan, membuka kembali draf, dan membuat revisi baru', cells: [true, true] },
        { action: 'Menetapkan laporan final', cells: [false, true] },
    ],
    insightRoles: ['admin', 'finance manager'],
};
