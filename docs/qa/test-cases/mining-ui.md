# QA tampilan laporan pertambangan

> Arsip pengujian 14 Desember 2026 pada tahap pengembangan Laporan Pertambangan. Hasil ini menggambarkan versi yang diuji saat itu. Lihat [peninjauan antarmuka akhir](mining-ux-review.md) untuk tampilan akhir pada PR #76.

14 Desember 2026 · [Panduan](../../module/mining.md#membaca-matriks) · [Bukti visual](../report/Laporan-QA-UI-Pertambangan.pdf)

Chrome dan MySQL lokal. Lingkungan qcmura di port 8196 untuk draf dan qcmurb di port 8197 untuk regresi. Semua perusahaan dan transaksi memakai data contoh. Penyedia AI disimulasikan. Ponsel diuji di viewport Chrome.

| ID | Judul | Langkah awal | Harapan | Lapisan | Hasil aktual | Status |
|---|---|---|---|---|---|---|
| N01 | Laba Rugi pada laptop | Buka draf Triwulan II pada 1366 × 900 | Angka utama dan persentase terlihat bersama. | FE+BE | Kolom rencana, realisasi I–II, total, dan persentase muat dalam lebar 738 piksel. Selisih pendapatan Rp7.500.000 sesuai tabel. | Lulus |
| N02 | Rincian dan subtotal | Lipat Beban Operasi dan tutup panel | Subtotal tetap terlihat. | FE+BE | Beban Umum tersembunyi. Jumlah Beban Operasi tetap tampil dan rincian dapat dibuka kembali. | Lulus |
| N03 | Pergantian periode | Terapkan satu usulan dan ganti periode | Perubahan belum tersimpan memerlukan konfirmasi. | FE+BE | Tahun 1950 ditolak. Memilih Triwulan I meminta konfirmasi. Kolom Triwulan II hilang setelah pindah. | Lulus |
| N04 | Bukti dan pemetaan | Periksa mutasi dan simpan satu pemetaan | Usulan terpilih mengisi biaya bahan bakar. | FE+BE | Setelah disimpan dan dimuat ulang, nilai otomatis Rp2.000.000 dan Rp3.000.000 menghasilkan Rp5.000.000. | Lulus |
| N05 | Revisi final dan Excel | Masuk lewat tautan final lalu unduh | Kontrol penyuntingan tidak muncul dan berkas tetap lengkap. | FE+BE | Enam lembar XLSX tetap memuat judul hingga akhir tahun. Tabel Investasi menampilkan Januari sampai Juni dan kedua kolom catatan. | Lulus |
| A01 | Gagal dan coba lagi | Simulasikan HTTP 422 pada permintaan pertama | Pesan dapat dibaca dan permintaan dapat diulang. | FE+BE | Tombol Coba lagi menghasilkan HTTP 200 dan usulan bisa diterapkan. | Lulus |
| A02 | Izin dan status modul | Coba akses laporan dan ekspor tanpa hak yang diperlukan | Akses ditolak untuk modul nonaktif dan staf tanpa izin. | FE+BE | Halaman dan ekspor mengembalikan 404 saat modul nonaktif serta 403 untuk staf tanpa izin. | Lulus |
| C01 | Tampilan ponsel | Gulir ke kanan dan buka Ringkasan pada 390 × 844 | Uraian tetap tampak dan ringkasan dapat dibuka. | FE+BE | Gulir horizontal terbatas pada tabel. Posisi kolom uraian tetap. Dialog temuan validasi dapat dibuka dan ditutup. | Lulus |
| C02 | Koreksi tujuan di ponsel | Ganti pos setelah mencentang usulan | Koreksi membutuhkan persetujuan baru. | FE+BE | Centang terlepas, tombol penerapan nonaktif dan Batal mengembalikan fokus ke Isi dengan AI. | Lulus |
| C03 | Bahasa dan navigasi | Muat ulang dalam tema gelap, lalu pindah perusahaan | Bahasa dan tema bertahan. Konteks mengikuti pilihan. | FE+BE | Tema gelap dan bahasa Inggris tetap aktif setelah muat ulang. Grup, Kas & Bank dan perusahaan kedua terbuka. | Lulus |

Ulangi regresi periode kosong dengan `tests/browser/test_mining_ai.py` pada perusahaan QC dengan AI aktif. Tetapkan `QC_EMAIL`, `QC_PASSWORD` dan `QC_MINING_EMPTY_URL` untuk URL lokal yang memuat parameter year dan quarter. Uji mencakup sesi pascalogin, tombol Escape, lipat rincian, periode, panel desktop dan tampilan ponsel.
