# Laporan Pertambangan

Laporan Pertambangan menyusun Matriks 20a–20f untuk satu perusahaan, tahun, dan triwulan. Angka berasal dari saldo Kas & Bank, transaksi kategori yang dipetakan, isian manual, serta rumus dalam matriks. Laporan tersimpan di database perusahaan dan dapat diunduh sebagai satu workbook Excel.

## Aktivasi dan izin

Saat memasang versi ini, jalankan migrasi pusat dan perusahaan melalui `php artisan central:deploy-migrate` sesuai prosedur rilis. Pastikan ekstensi PHP ZIP dan DOM tersedia pada server ekspor. Jika konfigurasi dicache, bangun ulang cache setelah mengubah daftar operator.

Modul `mining` awalnya mati untuk setiap perusahaan. Status disimpan di `companies.data.enabled_modules` pada database pusat. Menu **Laporan › Laporan Pertambangan** muncul jika modul menyala pada perusahaan aktif dan pengguna memiliki izin `view mining reports`.

| Izin | Kegunaan | Peran bawaan |
|---|---|---|
| `view mining reports` | Membuka periode dan riwayat serta mengunduh revisi tersimpan | Admin, Finance manager |
| `edit mining reports` | Mengisi draf, memetakan kategori, menyinkronkan data, mengajukan peninjauan, membuka kembali draf, dan membuat revisi | Admin, Finance manager |
| `finalize mining reports` | Menetapkan laporan final setelah peninjauan dan pemeriksaan validasi | Admin |

Izin dibuat oleh migrasi pusat dan `MasterPermissionSeeder`. Route perubahan status juga mensyaratkan izin lihat. Saat modul dimatikan, navigasi disembunyikan dan endpoint laporan menolak akses dengan 404 bagi pengguna yang memiliki izin lihat. Data yang sudah tersimpan tetap tersedia saat modul diaktifkan kembali.

Operator antarmuka ditentukan melalui `MODULE_OPERATOR_IDS`, daftar ID pengguna pusat yang dipisahkan koma. Untuk mengubah sakelar **Laporan Pertambangan** di **Administrasi › Perusahaan**, operator juga memerlukan izin `manage companies`. Sakelar hanya berlaku untuk perusahaan aktif dalam organisasinya. Peran Admin perusahaan saja tidak memberikan hak operator.

Operator yang memiliki akses Artisan dapat mengelola status dari koneksi pusat. Ganti `perusahaan-contoh` dengan ID perusahaan atau slug URL perusahaan yang dituju.

```bash
php artisan central:module perusahaan-contoh mining show
php artisan central:module perusahaan-contoh mining on
php artisan central:module perusahaan-contoh mining off
```

Argumen tindakan bawaan adalah `show`. Perintah ini menerima kunci modul yang dikenal dan menolak ID perusahaan atau tindakan yang tidak valid.

## Periode dan revisi

1. Buka **Laporan › Laporan Pertambangan**, pilih **Tahun** (2000–2100) dan **Triwulan**, lalu klik **Terapkan**. Saat pertama dibuka, aplikasi memilih tahun dan triwulan berjalan. Periode yang belum pernah disimpan tampil sebagai draf awal tanpa nomor revisi.
2. Pada **Draf**, klik sel yang dapat diisi, ubah angka atau catatan, lalu klik **Terapkan**. **Gunakan nilai otomatis** menghapus isian manual dan kembali ke angka sumber, jika tersedia. **Kosongkan isian** menghapus input dari sel tanpa sumber otomatis. **Simpan draf** menyimpan isian dan pemetaan sekaligus memperbarui rumus serta temuan validasi. Penyimpanan pertama menetapkan revisi 1.
3. **Sinkronkan data** menarik ulang sumber otomatis sesuai pemetaan yang tersimpan dan menghitung ulang laporan tanpa menghapus isian manual. Simpan perubahan dahulu untuk mengaktifkan tombol ini. Perubahan pemetaan yang disimpan juga menarik ulang angka otomatis.
4. **Ajukan peninjauan** menyimpan perubahan dan memindahkan laporan ke **Dalam peninjauan**. Pengeditan dan sinkronisasi terkunci selama peninjauan. Pengguna berizin edit dapat memakai **Buka kembali draf** untuk memperbaiki revisi yang sama.
5. Admin atau pemegang izin finalisasi memilih **Tetapkan final** setelah semua **Temuan validasi** selesai. **Buat revisi** pada laporan final menyalin isian, pemetaan, dan angka yang tersimpan menjadi draf bernomor berikutnya. Laporan final sebelumnya dapat dibuka dari **Riwayat revisi** sebagai dokumen hanya baca.
6. **Unduh Excel** mengambil revisi tersimpan yang sedang dibuka, termasuk draf atau versi lama. Simpan perubahan yang masih terbuka sebelum mengunduh.

Jika membuka tautan laporan ketika sesi sudah berakhir, masuk dengan akun yang memiliki akses ke perusahaan tersebut. Setelah kembali ke halaman laporan, unduhan langsung mengikuti perusahaan dan periode pada tautan.

Draf triwulan berikutnya dalam tahun yang sama mengikuti laporan final dari triwulan terdahulu yang paling dekat. Isian manual, rencana, pemetaan, dan angka otomatis periode yang sudah final ikut dibawa. Tombol **Sinkronkan data** dapat menarik ulang sumber otomatis sejak awal tahun. Jika draf berasal dari tahun baru, hanya pemetaan dari laporan final terdahulu yang dibawa. Pemetaan untuk kategori yang sudah tidak tersedia dilepas saat draf baru dibentuk.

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

Sel isian menerima Rupiah bulat hingga 15 digit. Biaya penyesuaian atau mutasi kas dapat diberi tanda sesuai arahnya. Harga jual dan volume harus nonnegatif. Volume maksimal 12 digit sebelum koma dan 3 desimal. Catatan investasi menerima hingga 1.000 karakter. Kolom rencana hanya dapat diisi pada sel input. Rumus dan realisasi di luar triwulan pilihan terkunci. Nilai yang belum diisi tampil kosong, termasuk persentase jika pembaginya nol atau belum diisi.

### Pemetaan kategori

Dari draf, buka **Pemetaan kategori**, cari kategori, lalu pilih satu baris tujuan. Simpan draf untuk menerapkan pemetaan. Beberapa kategori boleh menuju baris yang sama. Kategori pemasukan, pengeluaran, dan pendanaan dapat dipetakan ke rincian biaya operasi, pendapatan atau beban lain, dan pajak penghasilan pada 20b, rincian biaya produksi pada 20c, jenis investasi pada 20e, serta rincian penerimaan negara pada 20f. Pos yang dihitung, saldo neraca, volume, harga jual, dan arus kas 20d tidak menjadi tujuan pemetaan.

`MiningSources` membaca `bank_transactions` sesuai tanggal transaksi dan mengecualikan transfer. Nilai dikelompokkan per bulan untuk investasi dan per triwulan untuk matriks lain. Baris pendapatan menggunakan kredit dikurangi debit, sedangkan baris biaya, investasi, dan penerimaan negara menggunakan debit dikurangi kredit. Transaksi balik mengurangi realisasi. Pembayaran invoice masuk dalam saldo Kas & Bank. Nilai pendapatan usaha 20b berasal dari volume dikalikan harga jual.

Pemetaan berlaku untuk laporan pertambangan di revisi tersebut. Kategori transaksi dan `pl_group` Laba Rugi perusahaan tidak ditulis ulang. Saat satu sel mempunyai hasil pemetaan dan isian manual, laporan memakai isian manual sebagai nilai akhir sel, sehingga pengguna memasukkan nilai lengkap untuk baris dan periode tersebut.

### Temuan validasi

Untuk mengganti nilai otomatis dengan Rp0, ketik `0` lalu pilih **Terapkan**, atau klik **Isi nol**. Mengosongkan isian manual mengembalikan nilai otomatis jika tersedia.

Hasil perhitungan yang melampaui 15 digit ditolak agar angka Rupiah tetap bisa disajikan dengan presisi yang sama di Excel.

Draf dapat disimpan dan diajukan untuk ditinjau walau masih memiliki temuan. Finalisasi mensyaratkan saldo awal kas Triwulan I dan saldo kas di neraca untuk setiap triwulan yang dilaporkan. Jumlah aset harus sama dengan jumlah liabilitas dan ekuitas, serta saldo kas akhir dari 20d harus sama dengan saldo kas akhir di neraca. Volume produksi dan penjualan wajib diisi per triwulan. Triwulan dengan penjualan memerlukan harga jual. Triwulan dengan produksi atau penjualan memerlukan data HPP. Masukkan nol apabila memang tidak ada aktivitas atau biaya.

## Implementasi

| Berkas | Peran |
|---|---|
| `routes/web.php` dan `app/Http/Controllers/MiningReportController.php` | Route perusahaan `GET` dan `POST /reports/mining`, `GET /reports/mining/export`, validasi periode, gate akses, dan pemilihan revisi |
| `app/Models/MiningReport.php`, migrasi tenant `2026_12_14_010001_create_mining_reports_table.php` | Baris per tahun, triwulan, dan revisi. Menyimpan status, token, isian, pemetaan, angka otomatis, matriks, serta ID pengguna terakhir yang mengubah |
| `app/Services/Mining/MiningWorkflow.php` | Transisi status, penguncian transaksi, token untuk menolak perubahan dari versi yang sudah kedaluwarsa, dan kesinambungan draf |
| `app/Services/Mining/MiningSources.php` dan `MiningMatrix.php` | Sumber saldo dan transaksi, definisi baris dan sel, perhitungan, rumus Excel, serta validasi |
| `app/Exports/MiningReportExport.php` dan `resources/templates/mining/matriks-20.xlsx` | Menulis angka tersimpan dan rumus ke templat kosong berbahasa Indonesia, termasuk rujukan antarlembar dan catatan investasi sebagai teks |
| `resources/js/pages/reports/mining/` dan `resources/video/mining/guide.ts` | Halaman Inertia dan panduan publik di `/panduan/mining` |

Berkas unduhan bernama `Matriks-Keuangan-{tahun}-TW{triwulan}-R{revisi}.xlsx`. Lembar ekspor memakai nama `Matriks 20a` hingga `Matriks 20f`. Template menyimpan struktur workbook. Rumus dan angka berasal dari revisi tersimpan, sehingga revisi lama dapat diunduh kembali setelah saldo, kategori, atau isian laporan terbaru berubah.

Pada 20c, tujuh gabungan vertikal di D15:J17 dipisahkan agar depresiasi, amortisasi, dan subtotal dapat menyimpan nilai masing-masing. Realisasi setelah batas periode tetap kosong. [Lihat hasil QA dan bukti layar](../qa/test-cases/mining.md).
