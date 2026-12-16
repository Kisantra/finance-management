# QA Laporan Pertambangan

14 Desember 2026 · Chrome melalui Playwright, MySQL lokal terisolasi, dua perusahaan contoh. Desktop 1366 × 900 dan simulasi ponsel 390 × 844.

Matriks 20a hingga 20f, periode TW I hingga III tahun 2026, alur persetujuan, isolasi data, serta unduhan Excel. [Laporan PDF](../report/Laporan-QA-Pertambangan.pdf) · [Panduan modul](../../module/mining.md)

| ID | Judul | Langkah awal | Harapan | Lapisan | Hasil aktual | Status |
|---|---|---|---|---|---|---|
| N01 | Buka periode pertama | Pilih TW I 2026 sebagai Admin perusahaan pertama. Layar awal memperlihatkan neraca dan lima tab lain. | Draf baru memuat enam matriks. | FE+BE | Keenam tab tersedia pada draf TW I sebelum penyimpanan pertama. | Lulus |
| N02 | Petakan biaya dan isi volume | Petakan Solar Produksi ke biaya bahan bakar di 20c. | Biaya masuk HPP dan memengaruhi laba serta arus kas. | FE+BE | Bahan bakar Rp2 juta menghasilkan rugi Rp2 juta dan kas akhir Rp10 juta. | Lulus |
| N03 | Tinjau dan tetapkan final | Buka penerimaan negara pada draf tersimpan setelah menambahkan catatan investasi. | Pengeditan terkunci saat peninjauan dan setelah final. | FE+BE | Admin dapat menetapkan final dan mengunduh TW I revisi 1. | Lulus |
| N04 | Buka riwayat revisi | Buat revisi baru dan buka riwayat untuk melihat kedua revisi. | Revisi lama dapat dibaca tanpa mengubahnya. | FE+BE | Revisi 2 berbentuk draf, revisi 1 tetap final. | Lulus |
| N05 | Pisahkan dua perusahaan | Buka pengaturan perusahaan sebagai operator. Hanya perusahaan pertama yang aktif untuk modul ini. | Aktivasi dan riwayat independen. | FE+BE | Perusahaan kedua memiliki riwayat kosong. Menonaktifkannya mempertahankan sakelar perusahaan pertama. | Lulus |
| N06 | Baca panduan | Buka panduan Laporan Pertambangan dan periksa penjelasan menurut peran. | Panduan menjelaskan akses dan langkah pelaporan. | FE | Panduan modul dapat dibuka dari browser. | Lulus |
| N07 | Sinkronkan dan ekspor TW II | Sinkronkan data setelah memasukkan transaksi contoh. Kas naik menjadi Rp27 juta. | Rumus enam lembar sesuai revisi final dan periode berikutnya kosong. | FE+BE | Excel dan LibreOffice menghitung ulang 276 sel tanpa selisih. Sebanyak 286 sel periode mendatang kosong. | Lulus |
| N08 | Periksa format Excel TW IV | Ekspor data contoh untuk semua periode dan baca gaya sel angka dan rumus. | Font seragam per lembar, total tebal, format sesuai satuan, warna sumber dan garis tetap. | BE | Tes memeriksa keenam lembar. [Render 20a dan 20b](../../pr/2026-12-16-format-angka-excel-mining/) memperlihatkan nominal miliaran, nol, nilai negatif, volume, dan persentase. | Lulus |
| A01 | Periksa draf belum lengkap | Buka temuan validasi dari draf TW I yang belum diisi. | Selisih dan data yang kurang teridentifikasi. | FE+BE | Dialog memuat tiga temuan sebelum pengisian. | Lulus |
| A02 | Akses langsung saat nonaktif | Buka URL laporan perusahaan kedua ketika modulnya nonaktif. Aplikasi menampilkan halaman tidak ditemukan. | Halaman dan ekspor tidak tersedia. | FE+BE | Permintaan halaman dan unduhan langsung sama-sama mengembalikan HTTP 404. | Lulus |
| A03 | Uji batas kewenangan | Masuk sebagai staf dan buka laporan langsung. Akses ditolak. | Staf ditolak, manajer dapat mengajukan tanpa hak finalisasi. | FE+BE | Staf mendapat HTTP 403. Manajer dapat mengembalikan laporan ke draf dan tidak melihat aksi finalisasi. | Lulus |
| A04 | Tolak penimpaan draf lama | Simpan uang jaminan Rp20.000 dari sesi kedua. Coba simpan Rp30.000 dari sesi lama. Peringatan perubahan muncul. | Dua kali simpan dari sesi lama tetap ditolak. | FE+BE | Setelah perangkat uji diperbaiki, kedua percobaan menimpa Rp20.000 dengan Rp30.000 ditolak. | Lulus |
| C01 | Uji layar sempit dan desimal | Buka TW II dalam simulasi layar ponsel selebar 390 piksel. Kontrol periode dan penyimpanan tersusun vertikal. | Halaman tidak melebar dan desimal berlebih ditolak. | FE | Lebar halaman 390 piksel. Input empat desimal ditolak. | Lulus |
| C02 | Ganti bahasa laporan | Pilih bahasa Inggris dan periksa tab serta ringkasan TW II. | Label mengikuti bahasa dan nilai tetap. | FE+BE | Ketiga bahasa menampilkan angka dan revisi yang sama. | Lulus |
| C03 | Bedakan nol dan kosong | Ketik 0 sebagai pengganti saldo otomatis, simpan, muat ulang, lalu hapus isian tersebut. | Nol tersimpan. Penghapusan mengembalikan saldo otomatis. | FE+BE | BUG-01 diperbaiki. Rp0 tersimpan lalu saldo otomatis Rp27 juta kembali setelah penghapusan. | Lulus setelah perbaikan |

## Pemeriksaan tambahan

Saat menyiapkan pratinjau PR, tautan unduhan pada tampilan pertama sesudah login kehilangan kode perusahaan dan mengunduh halaman grup. Setelah konteks perusahaan disinkronkan sebelum render, pengujian ulang dari sesi tamu berhasil melalui alamat lokal dan jaringan privat. Keenam lembar TW II cocok dengan hasil QA. Untuk mengulang [uji unduhan setelah login](../../../tests/browser/test_mining_download.py), isi QC_MINING_REPORT_URL dengan URL lokal laporan tersimpan serta QC_EMAIL dan QC_PASSWORD dengan akun uji yang berizin.

C03 sempat gagal karena angka nol dianggap kosong. Setelah perbaikan, komponen dapat membedakan kedua kondisi. Sebelas pemeriksaan tambahan untuk Rupiah, desimal, dan pengosongan lulus. Pengujian ulang sempat tertunda saat Vite membangun aset. Uji regresi dialog tersedia di [test_mining_zero.py](../../../tests/browser/test_mining_zero.py) dengan variabel lingkungan QC_MINING_DRAFT_URL, QC_EMAIL, dan QC_PASSWORD. Gunakan draf TW III lokal dengan saldo otomatis bukan nol. Skrip ini tidak menyimpan perubahan.

Pengujian memakai data contoh. Aktivasi, izin, pengisian, revisi, dan ekspor diuji melalui aplikasi. Revisi final TW II dibandingkan dengan unduhan yang dihitung ulang secara terpisah di Microsoft Excel 16 dan LibreOffice Calc. Pemeriksaan sel menggunakan data revisi yang disimpan server. Hitung ulang juga mencakup rumus antarlembar. Nilai kosong dibedakan dari angka nol.

A04 sempat berhenti karena skrip pengujian gagal membuka halaman kedua. Pengujian diulang dengan dua sesi browser terpisah. Tim agen yang mengimplementasikan fitur juga mengujinya. Periksa pemetaan akun dan tanda penyesuaian dengan penanggung jawab keuangan sebelum pemakaian riil. Pengujian ponsel menggunakan emulasi Chrome.

<!-- qa-evidence:start -->

# Bukti visual langkah per langkah

Setiap tautan mengarah ke halaman PDF yang memuat bukti untuk langkah terkait. Berkas PNG asli disimpan lokal sesuai aturan repositori.

## N01 · Buka periode pertama — Lulus

**1.** Pilih TW I 2026 sebagai Admin perusahaan pertama. Layar awal memperlihatkan neraca dan lima tab lain.

[Lihat N01-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=2)

## N02 · Petakan biaya dan isi volume — Lulus

**1.** Petakan Solar Produksi ke biaya bahan bakar di 20c.

[Lihat N02-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=3)

**2.** Masukkan produksi 125,125 m³ dan penjualan nol setelah mengisi modal disetor Rp12 juta. Perubahan masih menunggu penyimpanan.

[Lihat N02-2 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=3)

**3.** Simpan draf. Biaya bahan bakar Rp2 juta terlihat pada revisi 1.

[Lihat N02-3 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=4)

**4.** Arus kas menampilkan rugi bersih dengan tanda negatif.

[Lihat N02-4 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=4)

## N03 · Tinjau dan tetapkan final — Lulus

**1.** Buka penerimaan negara pada draf tersimpan setelah menambahkan catatan investasi.

[Lihat N03-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=5)

**2.** Ajukan peninjauan. Admin bisa membuka kembali draf atau menetapkan final.

[Lihat N03-2 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=5)

**3.** Tetapkan final. Tombol pembuatan revisi menggantikan aksi penyuntingan.

[Lihat N03-3 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=6)

## N04 · Buka riwayat revisi — Lulus

**1.** Buat revisi baru dan buka riwayat untuk melihat kedua revisi.

[Lihat N04-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=6)

**2.** Buka revisi 1. Tersedia pilihan kembali ke revisi terbaru.

[Lihat N04-2 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=7)

## N05 · Pisahkan dua perusahaan — Lulus

**1.** Buka pengaturan perusahaan sebagai operator. Hanya perusahaan pertama yang aktif untuk modul ini.

[Lihat N05-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=7)

**2.** Aktifkan laporan untuk perusahaan kedua.

[Lihat N05-2 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=8)

**3.** Periksa riwayat untuk periode yang sudah disimpan di perusahaan pertama. Riwayat perusahaan kedua kosong.

[Lihat N05-3 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=8)

**4.** Matikan kembali modul di perusahaan kedua.

[Lihat N05-4 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=9)

## N06 · Baca panduan — Lulus

**1.** Buka panduan Laporan Pertambangan dan periksa penjelasan menurut peran.

[Lihat N06-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=9)

## N07 · Sinkronkan dan ekspor TW II — Lulus

**1.** Sinkronkan data setelah memasukkan transaksi contoh. Kas naik menjadi Rp27 juta.

[Lihat N07-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=10)

**2.** Isi penjualan 250 m³ dengan harga Rp100.000 per m³, investasi, pajak, dan perubahan aset tetap. Simpan draf dan periksa laba kumulatif.

[Lihat N07-2 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=10)

**3.** Tetapkan final lalu unduh TW II revisi 1. Kas Rp27 juta, pendapatan Rp25 juta, dan laba kumulatif Rp19 juta.

[Lihat N07-3 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=11)

## A01 · Periksa draf belum lengkap — Lulus

**1.** Buka temuan validasi dari draf TW I yang belum diisi.

[Lihat A01-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=11)

## A02 · Akses langsung saat nonaktif — Lulus

**1.** Buka URL laporan perusahaan kedua ketika modulnya nonaktif. Aplikasi menampilkan halaman tidak ditemukan.

[Lihat A02-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=12)

## A03 · Uji batas kewenangan — Lulus

**1.** Masuk sebagai staf dan buka laporan langsung. Akses ditolak.

[Lihat A03-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=13)

**2.** Sebagai Finance manager, ajukan TW II untuk peninjauan. Hanya aksi buka kembali yang tersedia untuk mengubah status.

[Lihat A03-2 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=13)

**3.** Kembalikan ke draf agar data dapat disunting lagi.

[Lihat A03-3 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=14)

## A04 · Tolak penimpaan draf lama — Lulus

**1.** Simpan uang jaminan Rp20.000 dari sesi kedua. Coba simpan Rp30.000 dari sesi lama. Peringatan perubahan muncul.

[Lihat A04-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=14)

**2.** Muat ulang setelah dua kali mencoba menyimpan. Uang jaminan tetap Rp20.000.

[Lihat A04-3 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=15)

## C01 · Uji layar sempit dan desimal — Lulus

**1.** Buka TW II dalam simulasi layar ponsel selebar 390 piksel. Kontrol periode dan penyimpanan tersusun vertikal.

[Lihat C01-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=16)

**2.** Isi produksi dengan 2,5754. Pesan validasi meminta maksimal tiga angka desimal.

[Lihat C01-2 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=17)

## C02 · Ganti bahasa laporan — Lulus

**1.** Pilih bahasa Inggris dan periksa tab serta ringkasan TW II.

[Lihat C02-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=18)

**2.** Ganti bahasa ke Mandarin. Judul, tab, dan baris neraca mengikuti bahasa.

[Lihat C02-2 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=18)

**3.** Kembali ke bahasa Indonesia. Laporan tetap final dengan angka yang sama.

[Lihat C02-3 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=19)

## C03 · Bedakan nol dan kosong — Lulus setelah perbaikan

**1.** Pada draf TW III, ketik 0 untuk mengganti kas otomatis Rp27 juta. Nol tetap terlihat setelah fokus berpindah.

[Lihat C03-1 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=19)

**2.** Terapkan, simpan dan muat ulang. Sel kas TW III tetap bernilai nol.

[Lihat C03-2 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=20)

**3.** Hapus isian manual, simpan, dan muat ulang. Kas kembali ke Rp27 juta.

[Lihat C03-3 di PDF](../report/Laporan-QA-Pertambangan.pdf#page=20)


<!-- qa-evidence:end -->
