# Format angka Excel Laporan Pertambangan

Kedua ekspor memakai data sintetis TW IV 2034 yang sama. LibreOffice Calc merender satu halaman per lembar dengan pemisah ribuan koma dan desimal titik sesuai lokal penguji. Klik gambar untuk membaca angka pada ukuran penuh.

## 20a · Neraca

Perhatikan Kas dan Bank di TW III dan IV, baris bernilai nol, angka negatif dalam kurung, serta Jumlah Aset Lancar. Warna sumber dan garis tabel tetap sama.

Angka rata kanan dan berada di tengah secara vertikal mengikuti total TW I di E13. Pada baris Uang jaminan yang lebih tinggi, angka kini sejajar dengan label di semua periode.

| Sebelum | Sesudah |
| --- | --- |
| ![Neraca sebelum perbaikan](screens/20a-sebelum.png) | ![Neraca sesudah perbaikan](screens/20a-sesudah.png) |

## 20b · Laba Rugi

Produksi dan penjualan memakai tiga desimal hingga kolom jumlah. Harga jual tampil dalam Rupiah bulat. Kolom persentase tetap memakai dua desimal. Kolom periode yang sempit diperlebar agar hasil rumus miliaran terbaca.

Angka rencana, triwulan, dan jumlah rata tengah seperti TW I, termasuk G24, E25, dan E27. Persentase tetap rata kanan. Semua angka berada di tengah secara vertikal.

| Sebelum | Sesudah |
| --- | --- |
| ![Laba rugi sebelum perbaikan](screens/20b-sebelum.png) | ![Laba rugi sesudah perbaikan](screens/20b-sesudah.png) |

Perbandingan berkas XLSX sebelum dan sesudah dengan openpyxl pada keenam lembar menemukan nilai, rumus, warna isian, garis, gabungan sel, dan validasi yang sama. Render akhir tidak memuat penanda luapan angka `###`.
