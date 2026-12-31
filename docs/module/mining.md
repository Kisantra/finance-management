# Laporan Pertambangan

Laporan Pertambangan menyusun Matriks 20a–20f untuk satu perusahaan, tahun, dan triwulan. Angka berasal dari saldo Kas & Bank, transaksi kategori yang dipetakan, isian manual, serta rumus dalam matriks. Laporan tersimpan di database perusahaan dan dapat diunduh sebagai satu workbook Excel.

Panduan publik [`/panduan/mining`](/panduan/mining) menyediakan video berbahasa Indonesia untuk Finance manager dan Admin. Pilih bab untuk melihat pemetaan transaksi, pengisian dan penyimpanan draf, pelacakan sumber sel, atau unduhan Excel. Video Admin juga menjelaskan alur peninjauan hingga status final. Seluruh tangkapan menggunakan data contoh.

## Aktivasi dan izin

Saat memasang versi ini, jalankan migrasi pusat dan perusahaan melalui `php artisan central:deploy-migrate` sesuai prosedur rilis. Pastikan ekstensi PHP ZIP dan DOM tersedia pada server ekspor.

Modul `mining` awalnya mati untuk setiap perusahaan. Administrator Platform mengatur statusnya melalui [Kelola Fitur Perusahaan](company-features.md). Status disimpan di `companies.data.enabled_modules` pada database pusat. Menu **Laporan › Laporan Pertambangan** muncul jika modul menyala pada perusahaan aktif dan pengguna memiliki izin `view mining reports`.

| Izin | Kegunaan | Peran bawaan |
|---|---|---|
| `view mining reports` | Membuka periode dan riwayat serta mengunduh revisi tersimpan | Admin, Finance manager |
| `edit mining reports` | Mengisi draf, memetakan kategori, menyinkronkan data, mengajukan peninjauan, membuka kembali draf, dan membuat revisi. Analisis transaksi juga memerlukan `view bank-accounts`. | Admin, Finance manager |
| `finalize mining reports` | Menetapkan laporan final setelah peninjauan dan pemeriksaan validasi | Admin |

Izin dibuat oleh migrasi pusat dan `MasterPermissionSeeder`. Route perubahan status juga mensyaratkan izin lihat. Saat modul dimatikan, navigasi disembunyikan dan endpoint laporan menolak akses dengan 404 bagi pengguna yang memiliki izin lihat. Data yang sudah tersimpan tetap tersedia saat modul diaktifkan kembali.

Operator lama yang sudah diimpor masih dapat mengelola sakelar di **Administrasi › Perusahaan** dengan izin `manage companies` untuk perusahaan aktif dalam organisasinya. Administrator Platform dapat beralih lintas organisasi dari panel pusat.

Operator yang memiliki akses Artisan dapat mengelola status dari koneksi pusat. Ganti `perusahaan-contoh` dengan ID perusahaan atau slug URL perusahaan yang dituju.

```bash
php artisan central:module perusahaan-contoh mining show
php artisan central:module perusahaan-contoh mining on
php artisan central:module perusahaan-contoh mining off
```

Argumen tindakan bawaan adalah `show`. Perintah ini menerima kunci modul yang dikenal dan menolak ID perusahaan atau tindakan yang tidak valid.

## Periode dan revisi

1. Buka **Laporan › Laporan Pertambangan**. Pilih periode pada kartu laporan, tentukan **Tahun** (2000–2100) dan **Triwulan**, lalu klik **Terapkan**. Kartu menampilkan status, revisi, dan tindakan yang tersedia. Saat pertama dibuka, aplikasi memilih periode berjalan. Draf awal belum memiliki nomor revisi.
2. Pada **Draf**, klik sel yang dapat diisi, ubah angka atau catatan, lalu klik **Terapkan**. **Gunakan nilai otomatis** menghapus isian manual dan kembali ke angka sumber, jika tersedia. **Kosongkan isian** menghapus input dari sel tanpa sumber otomatis. **Simpan draf** menyimpan isian dan pemetaan sekaligus memperbarui rumus serta temuan validasi. Penyimpanan pertama menetapkan revisi 1.
3. Buka **Kelola data › Sinkronkan data** untuk menarik ulang sumber otomatis sesuai pemetaan tersimpan dan menghitung ulang laporan. Isian manual tetap dipakai. Simpan perubahan dahulu. Menyimpan pemetaan baru juga menarik ulang angka otomatis.
4. Setelah draf tersimpan, periksa kelengkapan isian dan pilih **Ajukan peninjauan**. Untuk draf awal atau bila masih ada perubahan, gunakan **Opsi laporan › Ajukan peninjauan** untuk menyimpan dan mengajukan sekaligus. Selama **Dalam peninjauan**, pengeditan dan sinkronisasi terkunci. Pengguna berizin edit dapat memilih **Opsi laporan › Buka kembali draf** untuk memperbaiki revisi yang sama.
5. Periksa **Temuan validasi** di atas matriks. Admin atau pemegang izin finalisasi memilih **Tetapkan final** setelah semua temuan selesai. **Opsi laporan › Buat revisi** menyalin isian, pemetaan, dan angka yang tersimpan menjadi draf bernomor berikutnya. Buka versi terdahulu untuk dibaca dari **Opsi laporan › Riwayat revisi**.
6. **Unduh Excel** mengambil revisi tersimpan yang sedang dibuka, termasuk draf atau versi lama. Pada draf tersimpan atau saat finalisasi, tombol unduh berada di samping **Kelola data**. Simpan perubahan yang masih tertunda sebelum mengunduh.

Pengguna yang berizin mengirim masukan dapat membuka **Opsi laporan › Kirim Masukan** untuk melaporkan kendala pada laporan.

### Membaca matriks

Setiap tab menunjukkan jumlah isian yang terisi dibandingkan dengan jumlah isian pada periode yang dibuka. Pilih **Kelengkapan isian** di atas tabel untuk memeriksa kemajuan setiap pos dan kolom yang masih kosong. Melipat rincian tetap mempertahankan hitungan.

Hitungan memasukkan rencana tahunan, realisasi sampai akhir triwulan pilihan dan catatan. Angka nol dihitung. Rumus, judul kelompok dan periode mendatang dikecualikan. Status ini menunjukkan ketersediaan nilai, termasuk isian opsional, tanpa menentukan apakah laporan sudah memenuhi validasi final. Isian manual langsung memperbarui status. Perubahan pemetaan baru dihitung saat draf disimpan.

Excel memakai warna tab hijau untuk lengkap, kuning tua untuk sebagian, dan abu-abu untuk lembar tanpa data. Ekspor mengikuti nilai revisi tersimpan. Jika metadata isian tidak tersedia pada revisi lama, ekspor mempertahankan warna bawaan templat.

Tabel memuat rencana tahunan dan realisasi sampai triwulan pilihan. Pada Investasi, realisasi ditampilkan sampai bulan terakhir dalam triwulan. Di layar sempit, tabel langsung menampilkan realisasi triwulan aktif atau bulan terakhir untuk Investasi. Gunakan **Pilih kolom** untuk melihat kolom tertentu atau **Semua kolom** untuk menelusuri tabel secara mendatar. Judul kolom dan uraian tetap terlihat saat menggulir. Klik nama kelompok bertanda panah untuk melipat rincian sambil mempertahankan subtotal.

Tiga `StatsCard` di layar lebar menampilkan kas akhir triwulan, pendapatan sejak Januari, dan laba bersih sejak Januari. Di HP, buka **Ringkasan** untuk melihat ketiga angka. Pada lembar yang mendukung perbandingan, **Ringkasan** menampilkan selisih terhadap triwulan sebelumnya dalam tahun yang sama jika kedua nilai tersedia. Angka mengikuti perhitungan terakhir sampai perubahan disimpan.

Jika membuka tautan laporan ketika sesi sudah berakhir, masuk dengan akun yang memiliki akses ke perusahaan tersebut. Setelah kembali ke halaman laporan, unduhan langsung mengikuti perusahaan dan periode pada tautan.

Draf triwulan berikutnya dalam tahun yang sama mengikuti laporan final dari triwulan terdahulu yang paling dekat. Isian manual, rencana, pemetaan kategori dan transaksi, serta angka otomatis periode yang sudah final ikut dibawa. Tombol **Sinkronkan data** dapat menarik ulang sumber otomatis sejak awal tahun. Draf pada tahun baru hanya membawa pemetaan kategori dari laporan final terdahulu. Pemetaan untuk kategori yang sudah tidak tersedia dilepas saat draf baru dibentuk.

### Menelusuri sumber data

Buka **Sumber data** di atas tabel untuk memeriksa jumlah sel menurut sumber per kolom, termasuk rumus. Rincian menampilkan nama pos, periode, alamat Excel, dan tindakan yang disarankan. Aktifkan **Hanya isian kosong** untuk menyiapkan daftar pekerjaan pada tab aktif. Pilih alamat isian kosong untuk membuka selnya di tabel.

Jika memiliki izin melihat Kas & Bank, pilih alamat sel terisi yang bergaris bawah untuk membuka **Transaksi sumber** pada revisi yang sedang dibuka. Pada draf, daftar yang sama dapat dibuka dari **Lihat transaksi sumber** di rincian sel. Daftar menunjukkan ID mutasi, tanggal, arah, jenis pemetaan, dan kontribusi bertanda ke sel. Jika sel memakai isian manual, daftar menjelaskan nilai otomatis yang diganti. Simpan draf untuk memasukkan perubahan tertunda ke daftar. Jika laporan membawa angka dari periode lama tanpa rincian transaksi, antarmuka menampilkan tanggal pertama yang tercakup.

| Penanda | Warna sel Excel | Tindakan |
|---|---|---|
| Otomatis dari FM | Hijau | Cocokkan dengan saldo atau mutasi Kas & Bank pada revisi tersebut. |
| Isian manual | Biru | Isi dari dokumen pendukung. Belum ada pengisian otomatis untuk sel ini. |
| Belum dipetakan | Kuning | Pilih kategori transaksi yang sesuai dan simpan draf. |
| Data FM belum tersedia | Jingga | Periksa saldo atau mutasi untuk periode terkait, kemudian sinkronkan. |
| Pengganti manual | Merah muda | Pos ini bisa terhubung ke FM dan sedang memakai angka manual. Hapus isian untuk memulihkan sumber sebelumnya. |
| Perlu verifikasi | Abu-abu | Khusus draf dengan olahan tambahan. Periksa perhitungan dan bukti sumber. |
| Rumus | Warna templat | Lengkapi sel penyusun perhitungan. |

Pilih sel berwarna di Excel untuk membaca petunjuk. Penanda merekam sumber saat ekspor dan tetap sama jika angka diedit langsung di Excel. Untuk menelusuri keterbatasan sistem, lihat [peta sumber per pos dan peluang integrasi](mining-sources.md).

## Sumber angka dan batas isian

| Matriks | Sumber dan perhitungan |
|---|---|
| 20a · Neraca | Kas dan bank akhir triwulan dari saldo rekening. Laba (rugi) tahun berjalan dari akumulasi laba bersih 20b. Saldo neraca lain diisi manual dan dijumlahkan ke aset, liabilitas, serta ekuitas. Amortisasi dan depresiasi dimasukkan dengan tanda negatif jika mengurangi nilai aset. |
| 20b · Laba Rugi | Isi volume produksi, volume penjualan, dan harga jual per m³. Pendapatan adalah volume penjualan dikalikan harga jual. Harga jual kumulatif ditimbang dengan volume penjualan. HPP mengambil jumlah dari 20c. Beban dan hasil lain berasal dari isian atau pemetaan. |
| 20c · Harga Pokok Penjualan | Biaya produksi termasuk biaya tambang, depresiasi, dan amortisasi. HPP menambah persediaan awal dan mengurangi persediaan akhir. Total realisasi HPP menjumlahkan HPP triwulanan, dengan persediaan awal Triwulan I dan persediaan akhir triwulan pilihan tampil sebagai saldo. |
| 20d · Arus Kas | Metode tidak langsung dimulai dari laba bersih 20b ditambah penyesuaian dan perubahan modal kerja bertanda. Perubahan kas menjumlahkan aktivitas operasi, investasi, dan pendanaan. Saldo awal Triwulan I bersumber dari Kas & Bank, saldo awal berikutnya mengikuti saldo akhir triwulan sebelumnya. Saldo akhir dihitung dari saldo awal dan perubahan kas. |
| 20e · Investasi | Nilai rencana tahunan dan realisasi per bulan sampai akhir triwulan pilihan. Kendala Internal dan Hambatan Eksternal berupa catatan per baris. |
| 20f · Penerimaan Negara | Rincian pajak dan nonpajak berasal dari isian atau transaksi yang dipetakan. Jumlah penerimaan berasal dari subtotal pajak dan nonpajak. |

Saldo otomatis berasal dari `BankAccount::balanceRange()` untuk seluruh rekening dalam perusahaan, termasuk saldo awal rekening, pembayaran invoice, dan mutasi bank sampai tanggal batas. Saldo awal tahun mencakup mutasi sampai sebelum 1 Januari. Kas pada neraca mencerminkan saldo akhir setiap triwulan, sedangkan kas akhir pada 20d berasal dari perhitungan arus kas untuk diperiksa terhadap neraca.

Sel isian menerima Rupiah bulat hingga 15 digit. Biaya penyesuaian atau mutasi kas dapat diberi tanda sesuai arahnya. Harga jual dan volume harus nonnegatif. Volume maksimal 12 digit sebelum koma dan 3 desimal. Catatan investasi menerima hingga 1.000 karakter. Kolom rencana hanya dapat diisi pada sel input. Sel rumus terkunci. Nilai yang belum diisi tampil sebagai tanda pisah di tabel, termasuk persentase jika pembaginya nol atau belum diisi.

### Pemetaan kategori

Dari draf, buka **Kelola data › Pemetaan kategori**, cari kategori, lalu pilih satu baris tujuan. Simpan draf untuk menerapkan pemetaan. Beberapa kategori boleh menuju baris yang sama. Kategori pemasukan, pengeluaran, dan pendanaan dapat dipetakan ke rincian biaya operasi, pendapatan atau beban lain, dan pajak penghasilan pada 20b, rincian biaya produksi pada 20c, jenis investasi pada 20e, serta rincian penerimaan negara pada 20f. Pos yang dihitung, saldo neraca, volume, harga jual, dan arus kas 20d tidak menjadi tujuan pemetaan.

`MiningSources` membaca `bank_transactions` sesuai tanggal transaksi dan mengecualikan transfer antar rekening serta mutasi kategori penyesuaian. Nilai dikelompokkan per bulan untuk investasi dan per triwulan untuk matriks lain. Baris pendapatan menggunakan kredit dikurangi debit, sedangkan baris biaya, investasi, dan penerimaan negara menggunakan debit dikurangi kredit. Transaksi balik mengurangi realisasi. Pembayaran invoice masuk dalam saldo Kas & Bank. Nilai pendapatan usaha 20b berasal dari volume dikalikan harga jual.

Pemetaan berlaku untuk laporan pertambangan di revisi tersebut. Kategori transaksi dan `pl_group` Laba Rugi perusahaan tidak ditulis ulang. Saat satu sel mempunyai hasil pemetaan dan isian manual, laporan memakai isian manual sebagai nilai akhir sel, sehingga pengguna memasukkan nilai lengkap untuk baris dan periode tersebut.

### Analisis transaksi

Buka **Kelola data › Analisis transaksi** pada draf terbaru. Penyusun memerlukan izin melihat dan menyunting laporan serta izin melihat Kas & Bank. Daftar menampilkan mutasi yang memenuhi syarat sejak 1 Januari sampai akhir triwulan terpilih, termasuk transaksi tanpa kategori.

1. Cari berdasarkan keterangan atau kategori. Gunakan filter arah mutasi dan **Status tersimpan** untuk melihat transaksi yang belum dipetakan, telah dipetakan, dikecualikan, atau perlu ditinjau ulang. Periksa tanggal, rekening, kategori, nominal, dan lampiran yang tersedia.
2. Pada **Pos laporan**, pilih rincian yang sesuai. Contohnya, mutasi bahan bakar alat produksi dan alat kantor dalam satu kategori umum dapat masuk ke dua pos berbeda. Pilih **Ikuti pemetaan kategori** untuk memakai pemetaan kategori jika tersedia, atau **Kecualikan dari pemetaan** untuk melepas kontribusi transaksi dari realisasi yang dipetakan. Saldo Kas & Bank tetap memakai mutasi tersebut. Untuk koreksi yang berlawanan arah, pos asal tersedia saat sudah dipetakan pada kategori yang sesuai.
3. Buka **Perubahan draf** untuk meninjau atau membatalkan pilihan. Klik **Selesai** untuk kembali ke laporan, lalu **Simpan draf** untuk menerapkan pilihan dan memperbarui angka. Isian manual tetap diutamakan, termasuk nol. Untuk memeriksa kontribusi tiap mutasi ke nilai otomatis, buka **Transaksi sumber** dari rincian sel atau menu **Sumber data**.
4. Jika bukti transaksi sudah berubah, gunakan status **Perlu ditinjau ulang** dan periksa posnya kembali. Gunakan **Lepas pemetaan tersebut** bila transaksi sumber sudah hilang dari periode. Simpan koreksi sebelum mengajukan peninjauan. Peninjauan dan finalisasi memeriksa bukti kembali.

Pemetaan per transaksi berlaku sebelum pemetaan kategori. Pengguna dapat memilih satu pos per mutasi. Jika satu mutasi memuat beberapa jenis biaya dan bukti pendukung menunjukkan pembagiannya, gunakan isian manual berdasarkan bukti, lalu periksa kembali total setiap pos. Pemetaan laporan tidak mengubah jurnal, kategori, atau mutasi sumber di Kas & Bank.

Jika AI aktif dan pengguna memiliki izin `use ai`, pilih hingga 25 transaksi yang belum memiliki pemetaan per transaksi, lalu klik **Minta usulan AI**. Pada **Tinjau usulan transaksi**, baca alasan dan tingkat keyakinan, periksa bukti, dan centang **Setujui pemetaan** untuk tiap usulan yang diterima. Mengganti pos mengosongkan centang. Lanjutkan secara manual untuk transaksi yang dilewati. Klik **Terapkan pilihan**, ulangi secara bertahap, lalu pilih **Simpan draf**.

Untuk usulan transaksi, AI hanya menerima petunjuk baku yang dikenali secara lokal, arah kas, jenis kategori, dan daftar pos yang diizinkan. Nama rekening, nominal, tanggal, nomor identitas transaksi asli, lampiran, dan keterangan mentah tetap di aplikasi. Layanan melewati transaksi dengan bukti kurang jelas dan memeriksa kembali pilihan sebelum menampilkannya. Lihat [fitur AI](ai.md) untuk pengaturan akses dan kuota.

### Usulan AI untuk kategori

Menu **Kelola data › Usulan AI** tampil pada draf terbaru bagi pengguna dengan izin `view mining reports`, `edit mining reports`, `view bank-accounts`, dan `use ai`. Aktifkan [fitur AI](ai.md) di instalasi dan Profil Perusahaan. Pemetaan manual tetap bisa digunakan saat AI mati atau kuota habis.

1. Pilih periode. Simpan perubahan yang masih tertunda sebelum meminta usulan. Draf baru yang belum diubah bisa langsung diperiksa.
2. Pilih **Kelola data › Usulan AI**. Dialog **Usulan pemetaan kategori** menampilkan proses penyiapan dan hasilnya. Cakupan mutasi dimulai 1 Januari hingga akhir triwulan terpilih. Kategori yang sudah dipetakan dilewati. Buka **Bukti transaksi terbaru** untuk memeriksa sampai tiga mutasi terakhir per kategori. Mutasi bersih pada usulan memakai seluruh transaksi yang memenuhi syarat dengan tanda masuk positif dan keluar negatif.
3. Periksa alasan dan keyakinan setiap usulan. Ganti pos bila perlu lalu centang **Setujui pemetaan**. Mengganti pos menghapus centang. Lewati usulan yang meragukan. Buka angka kategori tanpa usulan untuk melihat nama kategori yang perlu diperiksa. Gunakan **Analisis transaksi** untuk memeriksa mutasi tanpa kategori di draf.
4. Pilih **Terapkan pilihan**, lalu **Simpan draf**. Server menghitung ulang dari transaksi pada saat penyimpanan. Contoh biaya bahan bakar dengan debit Rp3.700.000 dan kredit koreksi Rp200.000 menghasilkan mutasi bersih −Rp3.500.000 dan biaya Rp3.500.000 di 20c. Beberapa kategori di satu pos dijumlahkan. Periksa ulang bila mutasi sumber berubah.

Isian manual, termasuk angka nol, tetap diutamakan. Lengkapi volume, harga jual, saldo neraca lain, dan catatan dengan bukti yang sesuai. AI tidak mengubah pembukuan, menyimpan draf, mengajukan peninjauan atau menetapkan final. Unduhan Excel memakai revisi tersimpan seperti biasa.

### Temuan validasi

Untuk mengganti nilai otomatis dengan Rp0, ketik `0` lalu pilih **Terapkan**, atau klik **Isi nol**. Mengosongkan isian manual mengembalikan nilai otomatis jika tersedia.

Hasil perhitungan yang melampaui 15 digit ditolak agar angka Rupiah tetap bisa disajikan dengan presisi yang sama di Excel.

Draf dapat disimpan dan diajukan untuk ditinjau walau masih memiliki temuan. Finalisasi mensyaratkan saldo awal kas Triwulan I dan saldo kas di neraca untuk setiap triwulan yang dilaporkan. Jumlah aset harus sama dengan jumlah liabilitas dan ekuitas, serta saldo kas akhir dari 20d harus sama dengan saldo kas akhir di neraca. Volume produksi dan penjualan wajib diisi per triwulan. Triwulan dengan penjualan memerlukan harga jual. Triwulan dengan produksi atau penjualan memerlukan data HPP. Masukkan nol apabila memang tidak ada aktivitas atau biaya.

## Implementasi

| Berkas | Peran |
|---|---|
| `routes/web.php`, `MiningReportController.php` dan `MiningTransactionController.php` | Route perusahaan `GET` dan `POST /reports/mining`, `GET /reports/mining/export`, `POST /reports/mining/suggestions`, `GET /reports/mining/transactions`, `POST /reports/mining/transaction-suggestions`, dan `GET /reports/mining/transaction-contributors`. Pengendali memvalidasi periode, akses, dan revisi. Daftar kontributor memakai snapshot sel dari revisi yang diminta. |
| `app/Models/MiningReport.php`, migrasi tenant `2026_12_15_000001_add_transaction_classification_to_mining_reports.php` | Menyimpan pemetaan dan snapshot transaksi per revisi. Tabel `mining_transaction_mapping_changes` mencatat perubahan pemetaan beserta penyusun dan waktunya. |
| `app/Services/Mining/MiningWorkflow.php` | Transisi status, penguncian transaksi, token untuk menolak perubahan dari versi yang sudah kedaluwarsa, dan kesinambungan draf |
| `app/Services/Mining/MiningSources.php` dan `MiningMatrix.php` | Sumber saldo dan transaksi, definisi baris dan sel, perhitungan, rumus Excel, serta validasi |
| `app/Services/Mining/MiningSuggestions.php` dan `MiningAdvisor.php` | Menyiapkan bukti dan kandidat dari mutasi bank, meminta usulan lewat AI Gateway, serta memeriksa respons model. |
| `app/Services/Mining/MiningTransactionAdvisor.php` | Menyiapkan usulan per transaksi dengan daftar pos yang diperbolehkan, memakai alias untuk referensi model, lalu mengikat setiap hasil ke kondisi bukti sumber. |
| `app/Exports/MiningReportExport.php` dan `resources/templates/mining/matriks-20.xlsx` | Menulis angka tersimpan dan rumus ke templat kosong berbahasa Indonesia, termasuk rujukan antarlembar dan catatan investasi sebagai teks |
| `resources/js/pages/reports/mining/` dan `resources/video/mining/guide.ts` | Halaman Inertia dan panduan publik di `/panduan/mining` |

Berkas unduhan bernama `Matriks-Keuangan-{tahun}-TW{triwulan}-R{revisi}.xlsx`. Lembar ekspor memakai nama `Matriks 20a` hingga `Matriks 20f`. Template menyimpan struktur workbook. Rumus dan angka berasal dari revisi tersimpan, sehingga revisi lama dapat diunduh kembali setelah saldo, kategori, atau isian laporan terbaru berubah.

Pada 20c, tujuh gabungan vertikal di D15:J17 dipisahkan agar depresiasi, amortisasi, dan subtotal dapat menyimpan nilai masing-masing. Realisasi setelah batas periode tetap kosong. [Lihat hasil QA dan bukti layar](../qa/test-cases/mining.md).

Di seluruh periode, Rupiah dan harga jual per m³ tampil sebagai bilangan bulat dengan pemisah ribuan. Volume memakai tiga desimal dan persentase dua desimal. Untuk Rupiah dan volume, angka negatif memakai tanda kurung dan nol tampil sebagai tanda hubung. Pemisah ribuan dan desimal mengikuti pengaturan Excel. Baris total dicetak tebal. Lebar kolom angka disesuaikan agar nilai miliaran terbaca.
