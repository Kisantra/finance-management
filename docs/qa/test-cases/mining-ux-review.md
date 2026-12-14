# Test Case — Penyempurnaan Laporan Pertambangan

Sumber teknis ada di [modul Laporan Pertambangan](../../module/mining.md). Lihat [panduan QA](../README.md) untuk menjalankan lingkungan terisolasi. Bukti lengkap tersedia di [laporan PDF](../report/Laporan-QA-Penyempurnaan-Pertambangan.pdf).

Verifikasi independen lewat Chrome atas tampilan dan navigasi laporan. Contoh Neraca Triwulan II 2026, draf revisi 2. Uji baca saja melalui loopback dan Tailscale.

Windows, Chrome 158.0.8127.108 melalui Playwright, data sintetis QC, build qcmt14v7. Ponsel memakai emulasi Chrome pada 390 × 844 dan 320 × 740. Masuk dengan akun admin QC yang dapat mengakses modul. Fixture memuat Neraca 5/79 dan kas akhir triwulan Rp27.000.000.

Penguji terpisah dari pelaksana. Pemeriksaan ini mencakup pembukaan laporan, fokus, layout dan jaringan browser. Pengiriman Masukan, mutasi laporan, HMR, dan perangkat fisik di luar cakupan.

## A. Kondisi Normal

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan | Hasil Aktual | Status |
|---|---|---|---|---|---|---|
| N01 | Aksi utama dan status draf | Buka Triwulan II 2026 pada 1366 × 900 dan 390 × 844. Bandingkan status draf, tindakan primer, dan hitungan Neraca. | Satu tombol alur utama. Status validasi, kelengkapan, serta tindakan berikutnya dapat dibedakan. | FE | Awalnya teks menyatakan siap diajukan ketika Neraca menunjukkan 5/79. Setelah perbaikan, teks menjadi “Periksa kelengkapan isian sebelum mengajukan.” Tombol utama tetap Ajukan peninjauan. Sel menampilkan angka atau tanda kosong. | Pass |
| N02 | Navigasi tab dan kepala tabel tetap | Dari Neraca tekan panah kanan, End, lalu Home. Gulir tabel Neraca 185 piksel. | Tab aktif sekaligus terfokus. Enam tab ada. Judul Triwulan II tetap di atas wilayah tabel. | FE | Laba Rugi, Penerimaan Negara, lalu Neraca aktif dan terfokus secara berurutan. Setelah gulir 185 piksel, posisi judul berbeda kurang dari 2 piksel dari ujung atas tabel. | Pass |
| N03 | Pemilih kolom dan Ringkasan di ponsel | Pada 390 × 844, gulir Neraca lalu pilih Rencana Tahunan, kemudian Semua kolom. Geser tabel. Buka dan tutup Ringkasan. | Triwulan II langsung terlihat dan judul tetap di atas. Pemilih mengganti kolom. Uraian tetap diam saat menggeser. Ringkasan dapat ditutup. | FE | Gulir horizontal hanya terjadi di tabel dan tab. Uraian tetap di x=17. Ringkasan menampilkan kas Rp 27.000.000 dan Escape mengembalikan fokus ke Ringkasan. | Pass |
| N04 | Login dan muat ulang melalui Tailscale | Buka tautan QC Triwulan II 2026 dari sesi terpisah 1366 × 900 dan 390 × 844. Masuk lalu muat ulang. | Laporan pada tautan terbuka setelah masuk. Setelah muat ulang, periode dan data tampil. Tidak terjadi galat jaringan atau konsol. | FE | Kedua sesi kembali dari login ke laporan yang dituju. Muat ulang membalas HTTP 200. Enam tab dan nilai 27.000.000 ditemukan. Konsol dan jaringan bersih pada langkah yang diuji. | Pass |

## B. Kondisi Tidak Normal / Batas

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan | Hasil Aktual | Status |
|---|---|---|---|---|---|---|
| A01 | Batas dan peralihan lebar halaman | Ulangi tampilan awal untuk lebar 320, 390, 768, 1024, 1280, dan 1366 piksel. Ukur lebar halaman, area tab, dan tabel. | Halaman muat secara horizontal. Gulir tabel atau tab terbatas pada komponennya. Tindakan utama dapat dijangkau. | FE | Lebar gulir dokumen sama dengan viewport pada semua ukuran. Pada 320 × 740, kepala tabel mulai sekitar y=628 piksel dan rincian memerlukan gulir. | Pass |
| A02 | Tema gelap setelah muat ulang | Buka dengan preferensi gelap pada 1366 × 900 lalu muat ulang. | Laporan tetap bertema gelap dan angka terbaca setelah muat ulang. | FE | Kelas tema gelap aktif sebelum dan sesudah muat ulang. Nilai 27.000.000 dan status tetap tampil. | Pass |
| A03 | Angka tetap dapat diakses dan formulir Masukan | Uji Neraca dan Laba Rugi pada 1366 × 900, 1366 × 768, 390 × 844, dan 320 × 740. Gulir halaman dan tabel hingga akhir. Buka Masukan dari Opsi laporan, lalu tutup. Cek dasbor. | Angka dapat dibaca pada akhir gulir. Akses Masukan tersedia dengan fokus yang kembali ke pemicu. Dasbor tetap memiliki tombol melayang. | FE | Awalnya tombol melayang menutup 31.000.000 dan 19,49% di desktop, serta nilai awal Laba Rugi di ponsel. Setelah perbaikan keduanya terbaca pada posisi yang sama. Dialog dapat ditutup dan fokus kembali ke Opsi laporan. Masukan tetap melayang di dasbor. | Pass |

## C. Alur Berantai

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan | Hasil Aktual | Status |
|---|---|---|---|---|---|---|
| C01 | Dari daftar isian kosong ke sel tersembunyi | Pada 390 × 844, lipat Aset Lancar saat Triwulan II tampil. Pilih Sumber data, Hanya isian kosong, lalu alamat D9. | Filter menyisakan isian kosong yang bisa dibuka. Tabel membuka Aset Lancar dan Rencana Tahunan, lalu memfokuskan D9. | FE | Piutang Usaha tersembunyi pada awal uji. Dialog ditutup, bagian Aset Lancar terbuka dan Rencana Tahunan tampil. Fokus keyboard berada pada sel D9. | Pass |
