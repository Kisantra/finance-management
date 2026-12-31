# Kartu statistik lintas modul

Uji pada perusahaan contoh dengan data aktif dan kosong. [Perbandingan tampilan](../../pr/2026-12-31-stats-card/). Konfigurasi uji ukuran ada di `docs/qc/tata-letak/stats-card.mjs`.

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan |
|---|---|---|---|---|
| N01 | Invoice | Aktifkan Perlu ditagih lewat papan ketik. Buka satu invoice. | Label dan nominal mengikuti data invoice. Kartu dengan panah membuka daftar yang sesuai. | FE |
| N02 | Utang dan piutang | Buka daftar lalu pilih satu baris pada setiap modul. | Nilai daftar dan panel rincian memakai desain yang sama. | FE |
| N03 | Reimbursement dan pengajuan dana | Periksa daftar dengan transaksi tertunda dan buka satu rincian. | Keterangan dan nominal ditampilkan sesuai status. | FE |
| N04 | Kas dan bank | Pilih rekening dengan mutasi masuk dan keluar. | Angka tetap mendampingi grafik. | FE |
| N05 | Invoice berulang | Buka Ringkasan laba bulanan dan Analitik lanjutan. | Ringkasan laba dan analitik lanjutan mengikuti komponen bersama. | FE |
| N06 | Laporan pertambangan | Ganti periode dengan data. | Kartu periode dan hasil tampil dalam halaman laporan. | FE |
| N07 | Lintas perusahaan | Pilih Invoice belum dibayar di perusahaan dengan tagihan terlambat. | Pintasan membuka invoice lewat tempo pada perusahaan yang dipilih. | FE+BE |
| N08 | Pakai template kategori | Buka Pakai Template dengan kategori yang telah diimpor. | Ringkasan membedakan kategori baru dan kategori yang telah tersedia. | FE |
| N09 | Penyesuaian saldo | Pilih BCA lalu masukkan Rp 700.000.000 dan Rp 100 tanpa menyimpan. | Saldo BCA di data contoh Rp 99.537.000. Input yang lebih tinggi dan lebih rendah mengubah arah selisih. | FE+BE |
| N10 | Transfer dan rekening | Buka Kas & Bank di ponsel, lalu periksa formulir dan rincian transfer. | Lima kartu total mengikuti lebar panel. Jumlah ditambah biaya admin sama dengan total keluar. | FE+BE |
| A01 | Nominal panjang | Gunakan total tagihan dengan sedikitnya 14 digit pada layar 390 piksel. | Nominal panjang dapat dibaca di ponsel. | FE |
| C01 | Administrasi perusahaan | Buka dialog hapus pada perusahaan nonaktif lalu batalkan. | Jumlah data yang terdampak tampil sebelum konfirmasi. Penghapusan tidak dijalankan. | FE |
| C02 | Playground | Buka StatsCard pada playground. Tekan Enter pada Belum dibayar lalu Esc. | Kartu berketerangan dan tanpa keterangan dapat berdampingan. Kartu interaktif dapat dibuka dengan papan ketik. | FE |

Periksa label, angka, keterangan opsional, dan ikon tanpa tumpang tindih pada lebar 320, 390, 820, 1024, 1280, 1440, 1600 dan 1920 piksel. Ulangi dengan tema terang dan gelap pada ukuran teks 100% dan 125%.
