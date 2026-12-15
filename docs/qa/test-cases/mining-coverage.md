# Kelengkapan isian matriks pertambangan

> Arsip pengujian 14 Desember 2026 pada tahap pengembangan Laporan Pertambangan. Hasil ini menggambarkan versi yang diuji saat itu. Lihat [peninjauan antarmuka akhir](mining-ux-review.md) untuk tampilan akhir pada PR #76.

14 Desember 2026 · Chrome, MySQL, lingkungan QC lokal di port 8196 dan data contoh. [Bukti pengujian](../report/Laporan-QA-Kelengkapan-Matriks.pdf) · [Panduan](../../module/mining.md#membaca-matriks)

| ID | Judul | Langkah awal | Harapan | Lapisan | Hasil aktual | Status |
|---|---|---|---|---|---|---|
| N01 | Status enam tab | Buka draf contoh TW I dan unduh revisi | Status setiap tab sesuai dengan warna di Excel. | FE+BE | HPP lengkap, Investasi tanpa data, empat tab lain sebagian. XML setiap tab sesuai dengan status layar. | Lulus |
| N02 | Rincian per pos | Klik jumlah isian Neraca TW II | Rencana dan realisasi dipisahkan dari hasil rumus. | FE+BE | Nomor periode, rencana dan nama pos tampil pada kelompok yang benar. Subtotal tidak masuk hitungan. | Lulus |
| A01 | Nol dan kosong | Ubah Eksplorasi TW II yang kosong menjadi 0 | Nol menambah jumlah isian dan dapat diekspor. | FE+BE | Jumlah naik dari 18 ke 19. Setelah simpan dan muat ulang, G14 bernilai angka nol pada lembar 20b. | Lulus |
| C01 | Layar sempit | Pilih tab terakhir dan buka rincian | Tabel bisa digulir ke samping tanpa memperlebar halaman. | FE+BE | Tab Penerimaan Negara dan rincian isian dapat dibuka pada lebar 390 piksel. | Lulus |

Uji ulang status kosong, nol manual, penghapusan dan fokus keyboard melalui `tests/browser/test_mining_ai.py` dengan periode kosong. Uji warna tab serta integritas templat melalui `tests/Unit/MiningExportCoverageTest.php`.
