import type { ModuleGuide } from '../guide';
import { ROLES } from '../roles';

export const guide: ModuleGuide = {
    slug: 'transaction-categories',
    title: 'Kategori Transaksi',
    group: 'Operasional',
    order: 30,
    path: '/transaction-categories',
    permission: 'view categories',
    summary:
        'Usulan AI di formulir transaksi mendahulukan kategori yang tersedia. **Buat & gunakan** menyimpan kategori utama bila perlu dan subkategorinya sekaligus. Periksa Grup Laba Rugi sebelum menyetujui. Daftar kategori untuk mengelompokkan setiap uang masuk dan keluar: kategori utama sebagai kelompok, subkategori sebagai pilihan saat mencatat transaksi. Tipe kategori menentukan halaman Arus Kas tempat transaksi tampil, dan Grup Laba Rugi menentukan barisnya di laporan Laba Rugi. Perusahaan baru langsung berisi template kategori yang sudah bergrup Laba Rugi, termasuk bagian **Pendanaan** (setoran modal, prive, setor PPN, setor titipan pajak klien) yang tidak masuk Laba Rugi; perusahaan lama bisa melengkapinya lewat Pakai Template. Staff tidak punya akses ke modul ini.',
    roles: [
        {
            role: ROLES.fm,
            who: 'Pengelola kategori',
            can: [
                'Mengisi kategori dari template (Pakai Template)',
                'Menambah kategori utama & subkategori',
                'Mengatur Grup Laba Rugi tiap kategori',
                'Mengubah nama, tipe, dan kategori utama',
                'Menghapus kategori, sambil memindahkan datanya ke kategori lain',
            ],
        },
        {
            role: ROLES.admin,
            who: 'Akses penuh',
            can: ['Semua yang bisa dilakukan Finance manager', 'Menjaga klasifikasi agar Laba Rugi benar'],
        },
    ],
    tasks: [
        {
            title: 'Mengisi kategori dari template',
            role: ROLES.fm,
            steps: [
                'Buka **Operasional › Kategori Transaksi**, lalu klik **Pakai Template**.',
                'Baca kartu pratinjau. Hanya status yang memiliki kategori yang tampil. Kategori disusun mengikuti urutan bagan akun: Pemasukan dulu, lalu Pengeluaran, terakhir **Pendanaan**. Tiap baris menunjukkan **Baris Laba Rugi** tujuannya (bagian Pendanaan: **Tidak masuk Laba Rugi**) dan statusnya: **Baru**, **Sudah ada**, atau **Dilewati** beserta alasannya.',
                'Klik **Buat N kategori**. Hanya yang berstatus Baru yang dibuat; nama, tipe, grup Laba Rugi, dan kategori utama lama tidak diubah.',
                'Notifikasi menyebut jumlah yang dibuat dan yang dilewati. Bila tombolnya **Tidak ada kategori baru**, semua kategori template sudah ada (perusahaan baru sudah berisi template sejak dibuat).',
            ],
        },
        {
            title: 'Menerapkan template di perusahaan yang sudah berjalan',
            role: ROLES.admin,
            steps: [
                'Di pratinjau **Pakai Template**, periksa grup berstatus **Dilewati**: kategori utamanya kategori sistem, atau sudah dipakai langsung oleh transaksi, item pengajuan dana, atau reimbursement. Seluruh grup itu tidak dibuat.',
                'Periksa sub berstatus **Sudah ada** yang bercatatan **Sudah ada di grup …**: kategori lama itu tetap di grupnya dan Grup Laba Ruginya tidak diubah. Bila barisnya tertulis **Belum diklasifikasi**, atur grupnya lewat ikon pensil setelah template diterapkan.',
                'Cari nama yang mirip tetapi tidak sama, mis. "Biaya Listrik" dan "Listrik": template tetap membuat kategori barunya. Setelah diterapkan, gabungkan kembaran lewat **Pindahkan & Hapus**.',
                'Di bagian **Pendanaan**, kategori utama lama **Setoran Modal** dan **Penarikan Modal** (dulu dibuat tanpa sub) berstatus **Sudah ada**; sub barunya (Setoran Modal Pemilik, Prive Pemilik) ditempel ke sana, bersama grup baru **Pajak Titipan & PPN** (Setor PPN, Setor Titipan Pajak Klien). Setelah diterapkan, sub itu bisa dipilih di Catat Pemasukan/Pengeluaran di grup **Pendanaan · tidak masuk Laba Rugi**.',
                'Klik **Buat N kategori**, lalu buka **Laporan › Laba Rugi**: transaksi baru yang memakai kategori template langsung masuk barisnya, tidak ke panel **Perlu Diklasifikasi**.',
            ],
        },
        {
            title: 'Menambah kategori',
            role: ROLES.fm,
            steps: [
                'Buka **Operasional › Kategori Transaksi**. Cari nama kategori atau subkategori terlebih dahulu.',
                'Klik **Tambah kategori utama**, isi nama dan jenis transaksi, lalu pilih Grup Laba Rugi jika sesuai.',
                'Untuk menambahkan rincian, pilih kategori utama di daftar sebelah kiri. Di ponsel, ketuk pemilih di sebelah nama kategori.',
                'Klik **Tambah subkategori**, isi nama, lalu pilih **Simpan subkategori**. Grup Laba Rugi mengikuti kategori utama kecuali Anda memilih grup lain.',
            ],
        },
        {
            title: 'Mencari kategori dengan AI',
            role: ROLES.fm,
            steps: [
                'Buka **Asisten AI**. Jika ada beberapa pilihan, pilih **Cari dari deskripsi**. Pilih jenis transaksi dan ketik deskripsinya.',
                'Pilih **Lihat kategori** untuk membuka hasil yang sudah tersedia. Periksa nama dan Grup Laba Rugi sebelum memilih **Buat & buka** untuk menyimpan kategori baru. Tidak ada transaksi yang dicatat.',
                'Untuk kategori yang punya transaksi tetapi belum dikelompokkan, pilih **Saran grup Laba Rugi**. Periksa usulan sebelum menerapkannya.',
            ],
        },
        {
            title: 'Mengklasifikasikan kategori untuk Laba Rugi',
            role: ROLES.fm,
            steps: [
                'Klik jumlah kategori yang belum punya grup untuk menampilkan kategori pemasukan dan pengeluaran yang perlu ditinjau.',
                'Klik **Pilih grup**, tentukan Grup Laba Rugi lalu klik **Simpan Perubahan**.',
                'Batang pemakaian membandingkan jumlah transaksi yang terlihat, item pengajuan dana dan reimbursement dengan jumlah tertinggi dalam daftar.',
            ],
        },
        {
            title: 'Mengubah kategori',
            role: ROLES.fm,
            steps: [
                'Buka menu tiga titik di samping nama kategori dan pilih **Ubah**.',
                'Sesuaikan nama dan grup. Untuk memindahkan subkategori, pilih kategori utama lain dengan jenis yang sama.',
                'Klik **Simpan Perubahan**. Jenis kategori utama terkunci selama masih mempunyai subkategori.',
            ],
        },
        {
            title: 'Menghapus kategori',
            role: ROLES.fm,
            steps: [
                'Anda tidak bisa menghapus kategori yang masih terkait dengan transaksi di luar akses Anda.',
                'Buka menu tiga titik dan pilih **Hapus**. Pindahkan atau hapus subkategori terlebih dahulu.',
                'Belum pernah dipakai: klik **Hapus** pada konfirmasi.',
                'Sudah dipakai: pilih **Pindahkan ke Kategori** (tipenya harus sama), lalu klik **Pindahkan & Hapus**.',
            ],
        },
        {
            title: 'Membuat kategori dari form transaksi',
            role: ROLES.fm,
            steps: [
                'Kategori pengganti juga berlaku untuk semua rincian yang menggunakan kategori lama.',
                'Di dialog **Catat Pemasukan** / **Catat Pengeluaran** (dari Rekening Bank atau Arus Kas), klik **+ Tambah** di sebelah **Kategori**.',
                'Pilih **Subkategori** dan kategori utamanya atau pilih **Kategori utama**. Isi nama lalu klik **Tambah**.',
                'Bila saran muncul setelah mengetik deskripsi, klik **Pakai** atau tinjau usulan dan klik **Buat & gunakan**.',
            ],
        },
    ],
    impacts: [
        {
            title: 'Saat Pakai Template',
            tone: 'pos',
            items: [
                'Hanya kategori baru yang dibuat; kategori lama, transaksi, dan saldo tidak berubah.',
                'Setiap kategori pemasukan & pengeluaran template sudah bergrup Laba Rugi: transaksi yang memakainya langsung masuk barisnya, mis. **Gaji Karyawan → Beban Operasional**, bukan panel **Perlu Diklasifikasi**.',
                'Sub **Pendanaan** (mis. Setor PPN) tidak punya grup Laba Rugi dan memang tidak pernah dihitung di sana; di Arus Kas transaksinya berbadge **Pendanaan**.',
                'Sub baru langsung muncul di pilihan kategori form transaksi, pengajuan dana, dan reimbursement.',
                'Kategori lama yang belum diklasifikasi tetap di panel **Perlu Diklasifikasi**; template tidak mengisi grupnya.',
            ],
        },
        {
            title: 'Saat membuat kategori',
            tone: 'act',
            items: [
                'Belum ada uang yang bergerak: saldo dan laporan tidak berubah.',
                'Subkategori langsung muncul di pilihan kategori form transaksi; kategori utama hanya sebagai judul kelompok.',
                'Kategori Pemasukan/Pengeluaran tanpa Grup Laba Rugi: transaksinya masuk panel **Perlu Diklasifikasi** dan tidak dihitung di Laba Rugi.',
            ],
        },
        {
            title: 'Saat mengubah kategori',
            tone: 'wait',
            items: [
                '**Grup Laba Rugi**: Laba Rugi dihitung ulang, termasuk bulan-bulan yang sudah lewat.',
                '**Nama**: semua transaksi lama ikut tampil dengan nama baru.',
                '**Tipe**: Grup Laba Rugi dikosongkan; transaksi lama pindah halaman Arus Kas, atau tidak tampil lagi di Pemasukan/Pengeluaran bila tipenya Transfer atau Penyesuaian (saldo rekening tidak berubah). Tipe **Pendanaan** tetap tampil di Pemasukan/Pengeluaran, berbadge Pendanaan. Ketiga tipe itu keluar dari Laba Rugi.',
                '**Kategori utama**: subkategori pindah kelompok di pilihan kategori. Tanpa kategori utama, ia menjadi kategori utama dan tidak bisa dipilih lagi di form transaksi.',
            ],
        },
        {
            title: 'Saat Pindahkan & Hapus',
            tone: 'neg',
            items: [
                'Transaksi bank, item pengajuan dana, dan reimbursement dipindah ke kategori pengganti dalam satu langkah.',
                'Arus Kas, Rincian per Kategori rekening, dan Laba Rugi mengikuti kategori pengganti.',
                'Kategori lama terhapus permanen; tidak ada cara mengembalikannya.',
            ],
        },
    ],
    records: [
        {
            title: 'Yang dipindahkan saat Pindahkan & Hapus',
            subtitle: 'Contoh: kategori "Biaya Langganan (lama)" dihapus, datanya dipindah ke "Langganan Software".',
            rows: [
                { label: 'Transaksi bank', value: 'Kategori → Langganan Software', source: 'Rekening & Arus Kas', tone: 'pos' },
                { label: 'Item pengajuan dana', value: 'Kategori → Langganan Software', source: 'Pengajuan Dana', tone: 'act' },
                { label: 'Reimbursement', value: 'Kategori akuntansi → Langganan Software', source: 'Reimbursement', tone: 'act' },
                { label: 'Laba Rugi', value: 'Ikut Grup L/R kategori pengganti', source: 'Otomatis', tone: 'neutral' },
                { label: 'Kategori lama', value: 'Dihapus', source: 'Otomatis', tone: 'neutral' },
            ],
            note: 'Semua dipindah dalam **satu transaksi database**: berhasil semua atau tidak sama sekali.',
        },
        {
            title: 'Yang dibuat saat Pakai Template',
            subtitle: 'Template: 16 kategori utama dan 60 subkategori, urut bagan akun (pendapatan, lalu harga pokok dan beban, terakhir pendanaan).',
            rows: [
                { label: 'Kategori utama baru', value: 'Nama template + Grup Laba Rugi, mis. Beban Karyawan → Beban Operasional', source: 'Pakai Template', tone: 'pos' },
                { label: 'Subkategori baru', value: 'Di bawah kategori utamanya, Grup Laba Rugi sama dengan induk', source: 'Pakai Template', tone: 'pos' },
                { label: 'Induk lama bernama sama', value: 'Dipakai ulang tanpa diubah; sub baru ditempel ke sana', source: 'Otomatis', tone: 'act' },
                { label: 'Sub yang sudah ada', value: 'Dilewati, di grup mana pun ia berada', source: 'Otomatis', tone: 'neutral' },
                { label: 'Kategori utama sistem / dipakai langsung', value: 'Seluruh grupnya dilewati, alasan tercantum', source: 'Otomatis', tone: 'wait' },
                { label: 'Bagian Pendanaan', value: 'Setoran Modal, Penarikan Modal, Pajak Titipan & PPN, Talangan Klien — tanpa Grup Laba Rugi', source: 'Pakai Template', tone: 'act' },
            ],
            note: 'Nama dibandingkan tanpa membedakan huruf besar/kecil dan spasi berlebih. Perusahaan baru sudah berisi template; menerapkan ulang tidak membuat apa pun.',
        },
    ],
    warnings: [
        {
            title: 'Nama mirip tidak dianggap sama',
            body: 'Pakai Template hanya mengabaikan huruf besar/kecil dan spasi berlebih. "Biaya Listrik" dan "Listrik", atau "Beban Karyawan Proyek" dan "Beban Karyawan", dianggap berbeda sehingga kategori template tetap dibuat. Periksa pratinjau, lalu gabungkan kembaran lewat Pindahkan & Hapus.',
        },
        {
            title: '"(Tanpa Invoice)" bukan untuk penjualan ber-invoice',
            body: 'Pendapatan dan HPP penjualan lewat invoice sudah dihitung otomatis di Laba Rugi dari pembayaran dan modal item invoice. Kategori **Pendapatan Usaha (Tanpa Invoice)** dan **Harga Pokok Penjualan (Tanpa Invoice)** hanya untuk yang tidak memakai invoice; mencatat ulang penjualan ber-invoice di sana membuatnya terhitung dua kali.',
        },
        {
            title: 'Grup Laba Rugi dibaca dari subkategori',
            body: 'Subkategori baru mengikuti grup kategori utama. Perubahan berikutnya pada grup kategori utama tidak mengubah grup subkategori yang sudah ada.',
        },
        {
            title: 'Perubahan berlaku mundur',
            body: 'Mengubah Grup Laba Rugi atau Tipe mengubah laporan bulan-bulan lalu yang sudah dilihat atau dicetak. Lakukan dengan sadar, sebaiknya di awal periode.',
        },
        {
            title: 'Jenis kategori utama terkunci bila ada subkategori',
            body: 'Pindahkan subkategori sebelum mengubah jenis kategori utama. Kategori utama dan subkategori harus sejenis.',
        },
        {
            title: 'Pilih subkategori sebagai pengganti',
            body: 'Pilih kategori pengganti sejenis yang tidak memiliki subkategori. Semua data yang terhubung akan dipindahkan ke sana.',
        },
        {
            title: 'Pendanaan, Transfer & Penyesuaian di luar Laba Rugi',
            body: 'Pinjaman, setoran modal, prive, setor PPN, setor titipan pajak klien, dan pindah dana antar rekening memang tidak dihitung sebagai pendapatan atau beban. Jangan memakai tipe ini untuk biaya operasional. Kategori Pendanaan buatan sendiri harus berupa **subkategori** agar bisa dipilih di form transaksi.',
        },
    ],
    matrixRoles: [ROLES.staff, ROLES.fm, ROLES.admin],
    matrix: [
        { action: 'Melihat daftar kategori', cells: [false, true, true] },
        { action: 'Mengisi kategori dari template', cells: [false, true, true] },
        { action: 'Menambah & mengubah kategori', cells: [false, true, true] },
        { action: 'Mengatur Grup Laba Rugi', cells: [false, true, true] },
        { action: 'Menghapus + memindahkan data', cells: [false, true, true] },
        { action: 'Memilih kategori saat mencatat transaksi', cells: ['Di pengajuan dana', true, true] },
    ],
    insightRoles: ['admin', 'finance manager'],
};
