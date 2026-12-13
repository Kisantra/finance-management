# Editor template PDF dalam tema Obsidian

Pengujian komponen React dengan CSS aplikasi. Layout dan koneksi Inertia disimulasikan tanpa server atau database. Penyimpanan, validasi unggahan dan cetak PDF tidak diuji.

Chromium, 1366 x 900, skala perangkat 2, data contoh.

[Laporan PDF](laporan.pdf)

| Kasus | Langkah | Hasil teramati | Lapisan | Status |
|---|---|---|---|---|
| N28 | Buka kedua tema | Panel mengikuti tema dan lembar A4 tetap terang. | FE | Pass |
| N29 | Arahkan kursor ke Perbesar, ubah zoom, lalu buka menu PDF | Tooltip muncul, zoom berubah dari 100% ke 110% dan menu pilihan jumlah item terbuka. | FE | Pass |
| N30 | Tambah teks, aktifkan Sorot, urungkan dan ulangi | Sorot kembali aktif setelah redo. | FE | Pass |
| N31 | Nonaktifkan dan aktifkan lebar, atur tinggi dan isi | Kontrol tinggi hanya tersedia saat lebar aktif. Isi kotak bisa diaktifkan. | FE | Pass |
| N32 | Buka panel unggah dan pilih contoh .ttf | Pemilih menampilkan nama berkas. Isi berkas dan unggahan ke server tidak diuji. | FE | Pass |
| N33 | Tambahkan dan hapus baris lalu pilih sel | Jumlah baris bertambah satu, kembali seperti semula, lalu sel dapat dipilih. | FE | Pass |
| N34 | Tambahkan tabel, pilih sel dan buka menu field | Panel sel tampil dan menu penyisipan terbuka. | FE | Pass |
| N35 | Pilih berkas gambar yang sama dua kali | Dua elemen gambar muncul di lembar A4. | FE | Pass |
| N36 | Buka kedua tema, tambahkan teks lalu ubah format | Teks Contoh muncul di kanvas dan pemilih warna menerima nilai baru. | FE | Pass |

Pada N31 skrip awal mematikan mode kotak yang sudah aktif lalu mencari kontrol tinggi. Skrip diperbaiki untuk memeriksa kedua keadaan.

Pengujian dilakukan oleh agen yang mengubah kode. Pemeriksaan independen yang disarankan adalah membandingkan hasil cetak PDF dengan pratinjau setelah menyimpan template.

## N28 · Tema editor PDF

Sebelum migrasi, tema terang.

![Sebelum migrasi, tema terang.](screens/before-edit-light.png)

Sesudah migrasi, tema terang.

![Sesudah migrasi, tema terang.](screens/edit-light.png)

Sebelum migrasi, tema gelap.

![Sebelum migrasi, tema gelap.](screens/before-edit-dark.png)

Sesudah migrasi, tema gelap.

![Sesudah migrasi, tema gelap.](screens/edit-dark.png)

## N29 · Toolbar dan pratinjau

Menu jumlah item setelah mengembalikan zoom ke 100%.

![Menu jumlah item setelah mengembalikan zoom ke 100%.](screens/menu.png)

## N30 · Riwayat perubahan teks

Sorot aktif kembali.

![Sorot aktif kembali.](screens/undo.png)

Uji tambahan di Chromium menemukan bahwa tombol panah mengubah posisi X dari 80 menjadi 81 saat fokus ada di **Sorot**. Delete juga menghapus teks. Setelah perbaikan, X tetap 80 dan teks tetap ada saat menguji panah kanan, Delete, dan Backspace pada **Sorot**, **Aktifkan mode kotak teks**, **Tinggi**, dan **Isi kotak**. Spasi mengubah centang dan pintasan kanvas kembali berfungsi setelah fokus keluar.

Pada tema gelap, garis tepi teks dan gambar selebar 3 piksel tanpa pilihan warna khusus tampil hitam sesuai nilai bawaan templat PDF. Pemeriksaan ini membaca warna di browser dan membandingkannya dengan kode templat.

## N31 · Kotak teks

Kontrol ukuran dan isi kotak teks.

![Kontrol ukuran dan isi kotak teks.](screens/box.png)

## N32 · Pemilih font

Pilihan berkas lokal di panel font.

![Pilihan berkas lokal di panel font.](screens/font.png)

## N33 · Grid statis

Grid dan panel properti sel.

![Grid dan panel properti sel.](screens/grid.png)

## N34 · Tabel item

Tabel pada area konten.

![Tabel pada area konten.](screens/table.png)

Pilihan field item.

![Pilihan field item.](screens/field.png)

## N35 · Gambar berulang

Dua gambar berada pada posisi awal yang sama. Jumlah diverifikasi lewat DOM.

![Dua gambar berada pada posisi awal yang sama. Jumlah diverifikasi lewat DOM.](screens/image.png)

## N36 · Halaman uji lama

Halaman uji sebelum migrasi.

![Halaman uji sebelum migrasi.](screens/before-test-light.png)

Tema terang setelah migrasi.

![Tema terang setelah migrasi.](screens/test-light.png)

Tema gelap sebelum migrasi.

![Tema gelap sebelum migrasi.](screens/before-test-dark.png)

Tema gelap setelah migrasi.

![Tema gelap setelah migrasi.](screens/test-dark.png)

Penyuntingan teks di halaman uji.

![Penyuntingan teks di halaman uji.](screens/legacy.png)
