# Klasifikasi transaksi Laporan Pertambangan

Sumber teknis [Laporan Pertambangan](../../module/mining.md) dan [aturan QA](../README.md). Bukti setiap langkah tersedia dalam [laporan PDF](../report/Laporan-QA-Klasifikasi-Transaksi-Pertambangan.pdf).

Pengisian laporan memakai perusahaan contoh dan SQLite terisolasi. Panduan publik diuji tanpa login di server loopback 8474 pada Chrome Windows, termasuk emulasi layar 390 × 844 piksel. Pemeriksaan penyimpanan memakai revisi 1 Triwulan II 2026 pada fixture yang sama.

## A. Kondisi normal

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan | Hasil Aktual | Status |
| --- | --- | --- | --- | --- | --- | --- |
| N01 | Simpan pemetaan transaksi dan isian manual | Buka draf Triwulan II 2026. Petakan mutasi produksi ke Biaya Bahan Bakar dan mutasi administrasi ke Beban Umum. Isi F9 lembar 20c dengan Rp825.000 dan simpan. | Dua pemetaan dan satu isian manual tersimpan di revisi 1. Kategori sumber tetap sama. | FE+BE | Browser menerima pengalihan setelah menyimpan. Pembacaan SQLite mengonfirmasi revisi 1 berstatus draf, dua pemetaan per transaksi, isian cF9 Rp825.000, dan tiga mutasi tetap berkategori sama. | Pass |
| N02 | Putar panduan publik untuk dua peran | Buka /panduan/mining tanpa login pada Chrome desktop. Putar bab Periode, pilih bab lanjut, beralih ke Admin, lalu muat ulang. | Enam bab Finance manager, tujuh bab Admin termasuk Peninjauan, pemutaran maju antarbab, dan halaman dapat dibuka ulang. | FE | Pemutaran maju dari Periode ke Analisis transaksi. Bab setiap peran sesuai, dan pemuatan ulang kembali ke Pengantar pada tab Finance manager. | Pass |
| N03 | Jangkau bab terakhir pada layar sempit | Emulasikan Chrome 390 × 844 piksel. Pilih jalur Admin, lalu pilih Periksa sumber, Peninjauan, dan Unduh Excel. | Daftar bab bergulir secara mandiri dan lebar halaman tetap 390 piksel. | FE | Ketiga bab terbuka, halaman terukur 390 piksel, dan pengguliran horizontal terbatas pada daftar bab. | Pass |

## B. Kondisi tidak normal

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan | Hasil Aktual | Status |
| --- | --- | --- | --- | --- | --- | --- |
| A01 | Tolak pemetaan saat izin atau status draf tidak memenuhi syarat | Kirim permintaan langsung ke endpoint analisis dan usulan transaksi dari konteks tanpa izin atau pada laporan terkunci. | Server menolak permintaan sesuai izin dan status. Pengujian mencakup kasus tombol tidak tersedia dari UI. | BE | Pengujian fitur Mining memeriksa pembatasan izin, status draf, serta modul yang dinonaktifkan melalui permintaan langsung. | Pass |
| A02 | Verifikasi penyedia AI langsung dan perangkat fisik | Gunakan perusahaan contoh pada ponsel fisik dan jalankan usulan transaksi melalui penyedia AI yang dikonfigurasi untuk QA. | Usulan dapat ditinjau dan pemetaan bisa disimpan melalui antarmuka ponsel. | FE+BE | Putaran ini memakai respons AI simulasi pada tes backend dan emulasi Chrome untuk layar sempit. | Belum diuji |

## C. Alur berantai

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan | Hasil Aktual | Status |
| --- | --- | --- | --- | --- | --- | --- |
| C01 | Telusuri realisasi dan unduh Excel | Setelah N01, buka Sumber data lembar 20c dan pilih F10. Kembali ke laporan dan unduh Excel. | Bukti F10 menunjukkan satu transaksi contoh. Workbook memuat enam lembar serta nilai dari draf yang sama. | FE+BE | Browser menampilkan kontribusi Rp2.735.000. Workbook berisi enam lembar dengan G16 pada 20b Rp1.460.000, F9 pada 20c Rp825.000, dan F10 pada 20c Rp2.735.000. Tes fitur memeriksa snapshot kontribusi pada beberapa status laporan. | Pass |
| C02 | Buka panduan Laba Rugi dan formulir masuk | Pada emulasi ponsel, buka panduan Laba Rugi dan pilih tautan Masuk. | Panduan Laba Rugi tampil dan formulir login terbuka. | FE | Panduan merespons HTTP 200 dan kolom sandi tersedia setelah mengikuti tautan Masuk. | Pass |

## Sumber bukti

- [Tangkapan menggunakan data contoh](../../../resources/video/mining/screens/) mendokumentasikan tindakan dari pemilihan periode hingga unduhan Excel. Laporan PDF memuat bukti layar alur pengisian dan pemutaran panduan publik.
- [Tes fitur klasifikasi transaksi](../../../tests/Feature/MiningTransactionClassificationTest.php) menguji filter, pemetaan dan usulan AI, serta izin langsung ke endpoint. Respons AI berasal dari simulasi.
