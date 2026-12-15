# Playground Obsidian

Katalog interaktif memakai komponen React aplikasi, token Obsidian, contoh kode, dan tabel properti dari dokumentasi. Jalankan `npm run playground` setelah memasang dependensi npm. [Petunjuk lengkap](../../design-system/README.md#playground-obsidian)

## Sebelum dan sesudah

Indeks repositori sebelumnya menautkan dokumen dan gambar komponen. Gambar Button berikut adalah contoh yang sudah ada di indeks. [Gambar Button pada katalog dokumentasi](../../design-system/gambar/button.png)

Di desktop, contoh Button memperlihatkan varian, ukuran, dan status. Panel yang sama menyediakan cuplikan kode dan properti.

![Playground Button pada desktop 1366 × 900](screens/N01-1-desktop.png)

Di ponsel, buka katalog melalui tombol menu. Tema gelap tetap aktif setelah halaman dimuat ulang.

| Katalog di layar 390 px | Fondasi warna di tema gelap |
| --- | --- |
| <img src="screens/N02-1-ponsel-katalog.png" width="260" alt="Katalog yang dapat dicari pada ponsel"> | <img src="screens/N02-2-ponsel-fondasi.png" width="260" alt="Fondasi warna Obsidian di tema gelap pada ponsel"> |

## Skenario QA

Chrome desktop 1366 × 900 dan emulasi sentuh 390 × 844. Server pengembangan dan pratinjau statis berjalan di loopback. Semua langkah memakai data contoh tanpa akun atau database. Perangkat fisik belum diuji.

| ID | Lapisan | Skenario | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| N01 | FE | Buka Button di desktop. Gunakan keyboard untuk membuka tab Kode, lalu salin kode dan tautan. | Fokus berpindah ke tab Kode. Clipboard berisi cuplikan yang tampil dan tautan dengan `#Button`. | Pass |
| N02 | FE | Di ponsel, aktifkan tema gelap, buka katalog, pilih Warna, lalu muat ulang. | Menu tertutup. Halaman Warna dan tema gelap bertahan setelah muat ulang. | Pass |
| A01 | FE | Cari kata yang tidak ada, lalu cari CurrencyInput. | Muncul [pesan pencarian kosong](screens/A01-1-pencarian-kosong.png). Enter pada pencarian kedua membuka CurrencyInput. | Pass |
| C01 | FE | Periksa semua halaman di server dev dan pratinjau statis. Uji tambah kategori dan atur ulang. | Seluruh 53 halaman dan delapan logo bank tampil pada kedua lebar. Form kosong menunjukkan validasi. Kategori contoh muncul, lalu hilang saat diatur ulang. Browser hanya mengirim GET atau HEAD. | Pass |
