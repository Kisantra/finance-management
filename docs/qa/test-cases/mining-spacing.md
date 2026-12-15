# Keterbacaan laporan pertambangan

> Arsip pengujian 14 Desember 2026 pada tahap pengembangan Laporan Pertambangan. Hasil ini menggambarkan versi yang diuji saat itu. Lihat [peninjauan antarmuka akhir](mining-ux-review.md) untuk tampilan akhir pada PR #76.

14 Desember 2026 · Chrome, MySQL lokal dan data sintetis. [Bukti pengujian](../report/Laporan-QA-Tata-Letak-Matriks.pdf) · [Panduan](../../module/mining.md)

| ID | Judul | Langkah awal | Harapan | Lapisan | Hasil aktual | Status |
|---|---|---|---|---|---|---|
| N01 | Matriks dan Ringkasan | Buka Laba Rugi TW II dengan panel kanan. | Tepi kedua kartu sejajar dan persentase terlihat utuh. | FE | Lebar tabel sesuai area tersedia pada 1280, 1366 dan 1440 piksel dengan data uji. | Lulus |
| N02 | Isian kosong di HP | Buka Sumber data dan centang Hanya isian kosong. | Judul dan filter sejajar serta berjarak dari garis pemisah. | FE | Pada 320 dan 390 piksel, sisa ruang di kiri dan kanan dialog masing-masing 16 piksel. | Lulus |
| A01 | Navigasi keyboard | Buka bukti transaksi dengan Enter lalu tekan Tab dua kali. | Fokus pada kotak centang pertama terlihat dan dapat digunakan. | FE | Delapan sasaran fokus keyboard terlihat di desktop. Escape mengembalikan fokus ke Isi dengan AI. | Lulus |
| C01 | Gulir usulan pada layar kecil | Gulir usulan hingga akhir lalu tutup dialog. | Judul, tombol tutup dan aksi tetap dapat diakses. | FE | Pada 320 dan 390 piksel, isi dapat digulir tanpa menutupi tombol dan fokus kembali ke pemicu. | Lulus |

Ulangi uji jarak judul, filter, dan tepi dialog melalui `tests/browser/test_mining_ai.py` pada periode QC kosong.
