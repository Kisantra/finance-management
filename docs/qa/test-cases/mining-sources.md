# Sumber data matriks pertambangan

> Arsip pengujian 14 Desember 2026 pada tahap pengembangan Laporan Pertambangan. Hasil ini menggambarkan versi yang diuji saat itu. Lihat [peninjauan antarmuka akhir](mining-ux-review.md) untuk tampilan akhir pada PR #76.

14 Desember 2026 · Chrome, MySQL, lingkungan QC lokal dan data contoh. [Bukti pengujian](../report/Laporan-QA-Sumber-Matriks.pdf) · [Peta sumber](../../module/mining-sources.md)

| ID | Judul | Langkah awal | Harapan | Lapisan | Hasil aktual | Status |
|---|---|---|---|---|---|---|
| N01 | Asal angka dalam satu kolom | Buka Neraca Triwulan II | Pisahkan saldo, isian manual, dan rumus. | FE+BE | Di kolom Triwulan II ada 1 saldo, 25 isian manual dan 9 rumus. | Lulus |
| N02 | Pemetaan kategori | Terapkan usulan kategori bahan bakar, simpan, muat ulang, lalu unduh Excel | Nilai mutasi muncul pada HPP sesuai periode. | FE+BE | E10 dan F10 yang semula belum dipetakan menjadi otomatis. Petunjuk F10 di workbook sesuai dengan layar. | Lulus |
| A01 | Nol sebagai pengganti manual | Isi nol pada Eksplorasi Triwulan II dan simpan | Nol tetap tercatat setelah muat ulang dan ekspor. | FE+BE | Sel G14 berisi nol dan petunjuk Pengganti manual. Menghapus isian mengembalikan status Belum dipetakan. | Lulus |
| N03 | Daftar pekerjaan | Hapus pengganti di G14 dan centang Hanya isian kosong | Sembunyikan sel yang sudah terisi. | FE+BE | G14 muncul di kelompok Belum dipetakan. Produksi G7 yang sudah terisi tidak tercantum. | Lulus |
| C01 | Layar ponsel | Buka Sumber data di tab terakhir pada lebar 390 piksel | Filter dan alamat sel tetap dapat dibaca. | FE+BE | Daftar kosong dapat dibuka pada tab Penerimaan Negara tanpa memperlebar halaman. | Lulus |

Uji ulang periode kosong melalui `tests/browser/test_mining_ai.py`. Periksa klasifikasi dan isi workbook melalui `MiningCellSourcesTest`, `MiningReportTest` dan `MiningExportSourcesTest`.
