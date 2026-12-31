import type { ModuleGuide } from '../guide';
import { ROLES } from '../roles';

/** Administrasi › Pengguna + Izin & Peran. Lihat resources/video/guide.ts untuk arti tiap bagian. */
export const guide: ModuleGuide = {
    slug: 'users-permissions',
    title: 'Pengguna & Izin',
    group: 'Administrasi',
    order: 10,
    path: '/admin/users',
    permission: ['manage users', 'view permissions'],
    summary:
        'Tempat Admin membuat akun karyawan, memberi satu peran (Admin, Finance manager, Staff, atau peran buatan sendiri), dan mengatur izin tiap peran. Menu dan tombol yang muncul di seluruh aplikasi mengikuti izin peran ini. Untuk grup dengan beberapa perusahaan, Admin juga membuat perusahaan baru dan menentukan siapa yang boleh membuka tiap perusahaan.',
    roles: [
        {
            role: ROLES.fm,
            who: 'Pengamat izin',
            can: ['Membuka **Izin & Peran** untuk melihat izin tiap peran'],
            cannot: ['Tidak bisa mengubah izin atau peran', 'Tidak melihat menu **Pengguna**'],
        },
        {
            role: ROLES.admin,
            who: 'Pengelola akses',
            can: [
                'Menambah, mengedit, menonaktifkan, dan menghapus pengguna',
                'Memberi atau mengganti peran pengguna',
                'Mencentang izin per peran, per modul, atau sekaligus',
                'Menambah, mengganti nama, dan menghapus peran',
                'Membuat perusahaan baru di grup dan melihat siapa saja anggota tiap perusahaan',
                'Memberi pengguna akses ke beberapa perusahaan sekaligus',
            ],
            cannot: [
                'Tidak bisa menghapus akun sendiri',
                'Tidak bisa menghapus peran **admin** dan **staff**, maupun peran yang sedang ia pakai',
            ],
        },
    ],
    tasks: [
        {
            title: 'Menambah pengguna',
            role: ROLES.admin,
            steps: [
                'Buka **Administrasi › Pengguna**, lalu klik **Tambah Pengguna**.',
                'Isi **Nama Lengkap**, **Email** (harus belum dipakai), dan **Nomor Telepon** bila ada. Biarkan **Status** di **Aktif**.',
                'Pilih **Peran**, lalu isi **Kata Sandi** (minimal 8 karakter) dan **Konfirmasi Kata Sandi**.',
                'Atur **Akses rekening dan transaksi** untuk perusahaan ini. Pilih semua rekening atau centang rekening dan kas tertentu. Tanpa centang, pengguna tidak dapat mengakses rekening mana pun.',
                'Klik **Tambah Pengguna**. Akun langsung bisa dipakai masuk; tidak ada email verifikasi.',
            ],
        },
        {
            title: 'Mengubah peran, status, atau kata sandi pengguna',
            role: ROLES.admin,
            steps: [
                'Di baris pengguna, klik ikon pensil (**Ubah pengguna**).',
                'Pada **Akses rekening dan transaksi**, pilih **Semua transaksi** atau **Buatan sendiri**. Saldo rekening yang diizinkan tetap utuh. Untuk akses berbeda di perusahaan lain, buka perusahaan tersebut dan ubah pengguna di sana.',
                'Ganti **Peran** atau **Status** (**Aktif** / **Tidak Aktif**).',
                'Isi **Kata Sandi** + **Konfirmasi Kata Sandi** hanya bila ingin menggantinya; kosongkan bila tidak.',
                'Klik **Simpan Perubahan**. Peran lama diganti; satu pengguna hanya punya satu peran.',
                'Ikon gembok menandai akun dengan akses platform. Akun tersebut dikelola melalui panel pusat.',
            ],
        },
        {
            title: 'Mencari & menghapus pengguna',
            role: ROLES.admin,
            steps: [
                'Saring dengan **Peran**, **Status**, atau ketik di kotak **Cari nama, email, atau telepon...**.',
                'Klik ikon tempat sampah (**Hapus pengguna**) lalu **Hapus**, atau centang beberapa baris, klik **Hapus** di bilah bawah, lalu **Hapus Semua**.',
                'Akun Anda sendiri tidak bisa dihapus (tidak ada tombol hapus di baris bertanda **Anda**).',
            ],
        },
        {
            title: 'Mengatur izin sebuah peran',
            role: ROLES.admin,
            steps: [
                'Buka **Administrasi › Izin & Peran**, lalu klik peran di **Daftar Peran**.',
                'Centang atau hapus centang satu izin. Perubahan langsung tersimpan.',
                'Klik **Semua** / **None** di judul modul untuk seluruh izin modul itu, atau **Beri Semua** / **Cabut Semua** (dengan konfirmasi) untuk semua izin.',
                'Pakai **Cari izin…** untuk menyaring, mis. ketik "invoices".',
                'Peran **admin** terkunci: selalu memiliki semua izin, termasuk izin fitur baru yang datang di tiap pembaruan.',
            ],
        },
        {
            title: 'Menambah atau menghapus peran',
            role: ROLES.admin,
            steps: [
                'Klik **Tambah Peran**, isi **Nama Peran** (otomatis huruf kecil), pilih **Ikon Peran**, lalu **Tambah Peran**. Peran baru belum punya izin apa pun.',
                'Ikon pensil di kartu peran untuk mengganti nama/ikon (pada peran bawaan **admin** dan **finance manager**, pilih ulang **Ikon Peran** sebelum **Simpan Perubahan**, bila tidak penyimpanan ditolak; nama **admin** tidak bisa diganti); ikon tempat sampah untuk menghapus.',
                'Peran **admin** dan **staff** tidak bisa dihapus, begitu pula peran yang sedang Anda pakai.',
            ],
        },
        {
            title: 'Menambah perusahaan baru',
            role: ROLES.admin,
            steps: [
                'Buka **Administrasi › Perusahaan**, lalu klik **Perusahaan baru**.',
                'Isi **Nama perusahaan**. **Kode URL** dan **Singkatan** terisi otomatis dari nama; ubah bila perlu. Kode URL menjadi alamat perusahaan dan **tidak bisa diubah**.',
                'Periksa **Pratinjau** di sebelah kanan: alamat, nomor invoice pertama, dan kuota grup ikut berubah saat Anda mengetik.',
                'Klik **Buat perusahaan** dan tunggu beberapa detik. Setelah muncul **siap**, klik **Buka perusahaan**, lalu lengkapi Profil Perusahaan.',
            ],
        },
        {
            title: 'Menonaktifkan atau mengaktifkan kembali perusahaan',
            role: ROLES.admin,
            steps: [
                'Buka **Administrasi › Perusahaan**, lalu klik **•••** di kartu perusahaan yang tidak sedang Anda buka.',
                'Pilih **Nonaktifkan**, lalu konfirmasi. Perusahaan tampil **Nonaktif** dan tidak bisa dibuka siapa pun.',
                'Untuk memakainya lagi, klik **•••** lalu **Aktifkan kembali**. Tunggu beberapa detik selagi database-nya diperbarui.',
            ],
        },
        {
            title: 'Menghapus perusahaan secara permanen',
            role: ROLES.admin,
            steps: [
                'Perusahaan harus **Nonaktif** (atau **Gagal dibuat**) dan tidak sedang Anda buka. Klik **•••** lalu **Hapus permanen**.',
                'Periksa empat kartu di **Isi perusahaan ini** untuk mengetahui jumlah invoice, transaksi, klien, dan anggota yang terdampak.',
                'Ketik nama perusahaan persis seperti tertulis, lalu klik **Hapus permanen**.',
                'Server mencadangkan database dan berkas unggahan ke satu folder lebih dulu. Bila cadangan gagal, tidak ada yang dihapus. Catat lokasi folder yang muncul di notifikasi.',
            ],
        },
        {
            title: 'Memberi pengguna akses ke perusahaan lain',
            role: ROLES.admin,
            steps: [
                'Buka **Administrasi › Pengguna**, lalu klik ikon pensil di baris pengguna.',
                'Di **Perusahaan**, centang perusahaan yang boleh ia buka. Pilihan ini baru muncul bila grup punya lebih dari satu perusahaan.',
                'Peran yang dipilih berlaku di **setiap** perusahaan yang dicentang. Klik **Simpan Perubahan**.',
                'Untuk memeriksa hasilnya, buka **Administrasi › Perusahaan** lalu klik **Lihat siapa saja** di kartu perusahaan: nama anggota dan perannya tampil di sana.',
            ],
        },
        {
            title: 'Melihat izin tiap peran',
            role: ROLES.fm,
            steps: [
                'Buka **Administrasi › Izin & Peran**, lalu klik peran di **Daftar Peran**.',
                'Kotak centang tampil redup: Finance manager hanya bisa melihat, tidak mengubah.',
            ],
        },
    ],
    impacts: [
        {
            title: 'Saat pengguna ditambah / diedit',
            tone: 'act',
            items: [
                'Menu dan tombol di seluruh aplikasi langsung mengikuti izin perannya.',
                'Peran **admin** dan **finance manager** ikut menerima notifikasi masukan baru dan invoice jatuh tempo.',
                'Peran bernama **admin** juga membuka aturan khusus: menghapus reimbursement orang lain yang belum dibayar, mengedit pengajuan dana orang lain, dan menghapus pengajuan dana di status apa pun.',
                'Status **Tidak Aktif** menyembunyikannya dari pilihan karyawan di **Piutang**, tetapi **tidak memblokir login**.',
            ],
        },
        {
            title: 'Saat pengguna dihapus',
            tone: 'neg',
            items: [
                'Akun hilang permanen; tidak ada tempat sampah.',
                'Ikut terhapus: **reimbursement**, **pengajuan dana**, **masukan**, dan **notifikasi** miliknya.',
                'Transaksi bank dari pembayaran/pencairannya **tetap ada**, jadi saldo & laporan tidak berubah.',
                'Namanya sebagai peninjau, pencair dana, penyetuju piutang, atau penanggap masukan di data orang lain menjadi kosong.',
            ],
        },
        {
            title: 'Saat perusahaan baru dibuat',
            tone: 'act',
            items: [
                'Perusahaan itu mendapat database sendiri; datanya tidak tercampur dengan perusahaan lain.',
                'Pembuatnya otomatis menjadi **Admin** di sana. Pengguna lain belum bisa membukanya sampai diberi akses.',
                'Formulir **Pengguna** mulai menampilkan pilihan **Perusahaan**, dan anggota lebih dari satu perusahaan mendapat pengalih perusahaan di menu akun.',
                'Kuota perusahaan grup berkurang satu.',
            ],
        },
        {
            title: 'Saat perusahaan dinonaktifkan',
            tone: 'wait',
            items: [
                'Perusahaan tidak bisa dibuka siapa pun dan hilang dari pemilih perusahaan, halaman **Semua perusahaan**, dan pengalih perusahaan.',
                'Data dan akses anggota **tidak berubah**, jadi pulih penuh saat diaktifkan kembali.',
                'Kuota perusahaan grup tetap terpakai sampai perusahaannya dihapus.',
            ],
        },
        {
            title: 'Saat perusahaan dihapus permanen',
            tone: 'neg',
            items: [
                'Database perusahaan (invoice, transaksi, klien, dan seluruh isinya) dibuang dan **tidak bisa dipulihkan dari aplikasi**.',
                'Akses anggota ke perusahaan itu, peran mereka di sana, serta notifikasi dan masukan yang tertaut ke perusahaan itu ikut dibersihkan.',
                'Cadangan database dan berkas unggahan disimpan di folder server; pemulihan hanya lewat pengembang.',
                'Kuota perusahaan grup berkurang satu.',
            ],
        },
        {
            title: 'Saat izin / peran diubah',
            tone: 'wait',
            items: [
                'Berlaku untuk **semua pengguna** berperan itu pada halaman berikutnya yang mereka buka.',
                'Menghapus peran memindahkan penggunanya ke peran dengan **izin paling sedikit**.',
                'Menghapus sebuah izin (tanda **×** merah) mencabutnya dari **semua peran**, termasuk admin.',
                'Angka tugas di menu **Reimbursement** dan **Pengajuan Dana** ikut izin menyetujui, membayar, dan mencairkan peran itu.',
            ],
        },
    ],
    records: [
        {
            title: 'Apa yang terjadi pada data saat pengguna dihapus',
            subtitle: 'Hapus pengguna tidak bisa dibatalkan. Ini yang ikut terhapus dan yang tetap tinggal.',
            rows: [
                { label: 'Reimbursement', value: 'Semua pengajuannya + riwayat pembayarannya', source: 'Ikut terhapus', tone: 'neg' },
                { label: 'Pengajuan dana', value: 'Semua pengajuan + rinciannya', source: 'Ikut terhapus', tone: 'neg' },
                { label: 'Masukan & notifikasi', value: 'Semua miliknya', source: 'Ikut terhapus', tone: 'neg' },
                { label: 'Pembayaran yang ia catat', value: 'Riwayat bayar reimbursement orang lain yang ia bayar', source: 'Ikut terhapus', tone: 'neg' },
                { label: 'Transaksi bank', value: 'Pembayaran & pencairan yang sudah keluar', source: 'Tetap', tone: 'pos' },
                { label: 'Piutang karyawan', value: 'Tetap ada, nama peminjam menjadi kosong', source: 'Tetap', tone: 'wait' },
                { label: 'Peninjau / pencair', value: 'Namanya hilang dari data orang lain', source: 'Dikosongkan', tone: 'neutral' },
            ],
            note: 'Untuk karyawan yang keluar, lebih aman ubah **Status** ke **Tidak Aktif** dan ganti **Kata Sandi**-nya daripada menghapus. Ingat: keduanya tidak menutup sesi yang masih terbuka di perangkatnya.',
        },
    ],
    warnings: [
        {
            title: 'Izin laporan pertambangan mengikuti perusahaan aktif',
            body: 'Jika izin ini belum terlihat, minta Platform Admin meninjau **Administrasi › Perusahaan › Kelola fitur**. Perubahan izin massal hanya berlaku pada izin yang terlihat.',
        },
        {
            title: 'Akses Platform Admin',
            body: 'Buka **Admin Platform › Akses Platform** untuk memberi akses kepada akun aktif atau mencabutnya. Satu Platform Admin aktif harus tetap memegang akses. Gunakan **Fitur perusahaan** untuk mengelola fitur di setiap perusahaan. Jika akun Platform Admin membuka perusahaan di luar keanggotaan aktifnya, pilih **Ke Fitur perusahaan** pada halaman **Akses ditolak** untuk kembali ke panel pusat.',
        },
        {
            title: 'Aktivasi Pemilik Sistem',
            body: 'Buka tautan aktivasi yang dikirim operator server. Masuk dengan akun aktif yang akan menjadi pemilik, periksa nama dan emailnya, lalu pilih **Aktifkan kepemilikan**. Gunakan **Masuk dengan akun lain** bila akun yang ditampilkan berbeda.',
        },
        {
            title: 'Mengalihkan kepemilikan sistem',
            body: 'Sebagai Pemilik Sistem, buka **Platform Admin › Kepemilikan Sistem**, lalu pilih **Alihkan kepemilikan**. Cari akun aktif, periksa nama dan email penerima, lalu masukkan kata sandi Anda untuk mengonfirmasi. Kepemilikan berpindah langsung dan tercatat di **Riwayat kepemilikan**. Akses terpisah dari keanggotaan atau grant Platform Admin mengikuti penetapannya sendiri.',
        },
        {
            title: 'Menghapus pengguna ikut menghapus datanya',
            body: 'Reimbursement, pengajuan dana, masukan, dan notifikasinya hilang permanen. Untuk karyawan yang keluar, nonaktifkan dan ganti kata sandinya.',
        },
        {
            title: 'Tidak Aktif tidak mengunci akun',
            body: 'Pengguna berstatus **Tidak Aktif** masih bisa masuk. Ganti juga **Kata Sandi**-nya agar ia tidak bisa masuk lagi dengan sandi lama. Sesi yang sudah terbuka (termasuk **Ingat saya**) tidak otomatis berakhir, dan **Lupa kata sandi** tetap bisa dipakai bila ia masih memegang email akunnya.',
        },
        {
            title: 'Jangan ganti peran akun Anda sendiri',
            body: 'Izin peran **admin** terkunci (selalu semua izin) dan namanya tidak bisa diganti. Tetapi mengganti peran akun admin terakhir menjadi peran lain tetap bisa mengunci semua orang dari halaman ini.',
        },
        {
            title: 'Hapus izin = semua peran kehilangan akses',
            body: 'Tanda **×** merah menghapus izin dari sistem. Halaman yang memakainya tertutup untuk semua orang, termasuk admin, dan izin itu tidak bisa dibuat ulang dari aplikasi: perlu pengembang (migrasi/seeder).',
        },
        {
            title: 'Jangan ganti nama peran bawaan',
            body: 'Notifikasi mencari peran bernama **finance manager**; perlindungan hapus mencari **staff**. Mengganti namanya mematikan fitur itu. (Nama **admin** sudah dikunci.)',
        },
        {
            title: 'Hapus permanen tidak bisa dibatalkan',
            body: 'Kode URL perusahaan bersifat permanen dan menghapus perusahaan membuang databasenya. Bila ragu, **nonaktifkan** dulu: datanya utuh dan bisa dipulihkan kapan saja. Jangan membuat perusahaan percobaan.',
        },
        {
            title: 'Peran finance manager bisa terhapus',
            body: 'Hanya **admin** dan **staff** yang dilindungi. Bila finance manager dihapus, penggunanya pindah ke peran dengan izin paling sedikit.',
        },
    ],
    matrixRoles: [ROLES.fm, ROLES.admin],
    matrix: [
        { action: 'Melihat daftar pengguna', cells: [false, true] },
        { action: 'Menambah, mengedit & menghapus pengguna', cells: [false, true] },
        { action: 'Melihat izin tiap peran', cells: [true, true] },
        { action: 'Mengubah izin peran', cells: [false, true] },
        { action: 'Menambah, mengubah & menghapus peran', cells: [false, true] },
        { action: 'Menghapus izin dari sistem (tanda ×)', cells: [false, true] },
        { action: 'Membuat perusahaan baru', cells: [false, true] },
        { action: 'Menonaktifkan, mengaktifkan kembali & menghapus perusahaan', cells: [false, true] },
        { action: 'Memberi akses ke perusahaan lain', cells: [false, true] },
    ],
};
