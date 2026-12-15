# QA Fitur perusahaan dan Akses platform

Eksekusi 15 Desember 2026 memakai database contoh qcfeat2_central, tenant_qcfeat2satu, dan tenant_qcfeat2dua pada aplikasi lokal 8198. Pratinjau 8197 memakai qcfeat_central. Chrome 158 melalui Playwright menjalankan pengujian desktop 1366×900 pada skala 2× dan emulasi sentuh 390×844 serta 360×844.

[Dokumentasi modul](../../module/company-features.md) · [Laporan PDF](../report/Laporan-QA-company-features.pdf) · [Perbandingan visual](../../pr/2026-12-15-manajemen-fitur/README.md)

| ID | Skenario | Langkah | Hasil yang diharapkan | Lapisan | Hasil aktual | Status |
|---|---|---|---|---|---|---|
| N01 | Aktifkan satu fitur pada satu perusahaan | Masuk sebagai Administrator Platform. Cari PT Satu dengan singkatan SFEAT2. Aktifkan Pertambangan, muat ulang, dan pilih PT Dua. | Status dan riwayat PT Satu tersimpan. Fitur PT Dua tetap nonaktif. | FE+BE | Sakelar dan audit tersimpan setelah muat ulang. DB menyimpan mining=true khusus PT Satu. PT Dua memakai nilai bawaan nonaktif. | Pass |
| N02 | Batalkan penonaktifan dan pertahankan draf | Dari tenant, buka Pertambangan, simpan draf dan unduh Excel. Batalkan dialog penonaktifan, konfirmasi ulang, periksa tenant, lalu aktifkan lagi. | Batal tidak melakukan perubahan. Saat nonaktif, server memblokir laporan dan draf tetap tersimpan. | FE+BE | Batal tanpa PUT. Status nonaktif bertahan setelah muat ulang. GET halaman, POST draf dan saran, serta GET Excel memberi 404. Draf 2026 triwulan 4 revisi 1 pulih dan tersimpan di DB tenant. | Pass |
| A01 | Tolak akses pusat untuk admin perusahaan | Buka panel pusat dan kirim perubahan lewat rute pusat serta rute lama sebagai admin tenant tanpa grant. | Server menolak halaman dan mutasi pusat maupun jalur lama. | FE+BE | GET pusat, PUT pusat, POST grant, PUT fitur tenant lama, dan POST pertambangan lama memberi 403. Akun platform tanpa keanggotaan juga menerima 403 saat membuka dashboard tenant. | Pass |
| A02 | Tolak status tidak valid, fitur tak dikenal, dan perusahaan nonaktif | Kirim nilai status invalid dan fitur tak dikenal. Nonaktifkan sementara PT Dua, lalu pilih perusahaan dan coba mutasi. | 422 untuk nilai tidak valid, 404 untuk fitur tak dikenal, 403 untuk perusahaan nonaktif. | FE+BE | Seluruh status sesuai. Sakelar perusahaan nonaktif tidak tersedia. PT Dua dipulihkan aktif dan DB tidak menghadirkan konfigurasi Pertambangan untuk perusahaan ini. | Pass |
| A03 | Cari perusahaan dan kosongkan hasil dengan keyboard | Cari lewat nama, singkatan, organisasi, dan istilah yang tidak cocok. Tekan Escape untuk menutup pemilih. | Hasil mengikuti kueri. Pesan kosong tampil, fokus kembali ke pemilih. | FE | Nama dan singkatan menemukan satu perusahaan; pencarian organisasi menemukan keduanya. Escape mengembalikan fokus dan Enter memilih hasil. | Pass |
| A04 | Coba ulang perubahan setelah koneksi terputus | Putuskan koneksi untuk permintaan simpan dengan Playwright. Pulihkan koneksi dan ulangi tindakan. | Galat tampil, data dipertahankan, kontrol kembali tersedia, dan percobaan ulang berhasil. | FE+BE | Saat koneksi putus, status tersimpan tetap, tetapi UI tidak menampilkan pesan dan Inertia melempar galat global. Setelah perbaikan, PUT sakelar, POST grant, dan DELETE revoke menunjukkan pesan koneksi, memulihkan kontrol, dan berhasil pada percobaan ulang. | Pass (setelah perbaikan) |
| C01 | Berikan lalu cabut akses Platform Admin | Beri QC Staff akses. Dengan sesi staf yang sama, buka pusat, kembali ke tenant, lalu cabut akses dan muat ulang. | Grant dan pencabutan segera berlaku. Administrator aktif terakhir terlindungi. | FE+BE | Sesi staf semula 403, mendapat akses dan dapat kembali ke tenant, lalu 403 setelah dicabut. DELETE admin terakhir memberi 422. DB menyisakan satu admin aktif dan mencatat grant serta revoke dengan aktor dan waktu. | Pass |
| C02 | Regresi navigasi tenant, laporan lama, dan matriks izin | Buka dasbor dan Laba Rugi, periksa matriks izin sebelum dan sesudah aktivasi, pindah tenant, lalu ulangi navigasi pada HP. | Dasbor dan Laba Rugi terbuka. Matriks serta navigasi mengikuti fitur perusahaan. | FE+BE | Hanya tiga izin Pertambangan yang berubah (79 menjadi 82). Desktop dan HP membuka dasbor dan Laba Rugi; muat ulang berhasil. PT Dua tidak menampilkan Pertambangan. Penguji lingkungan dev terisolasi (PHP 8200 dan Vite 5184) memverifikasi login, reload HTTP 200, dua pembaruan WebSocket saat edit dan pemulihan atribut React, serta tindakan pilih perusahaan. Konsol dan jaringan bersih. | Pass |
| C03 | Tata letak platform pada desktop dan HP | Uji pada 1366, 390, dan 360 px. Pilih perusahaan, ubah tema, buka tab Akses platform dan dialog grant. | Halaman terbaca tanpa geser samping. Dialog dapat ditutup dengan keyboard. | FE | Lebar dokumen sama dengan viewport. Navigasi, status, dan dialog terbaca. Konsol dan jaringan pratinjau bersih. | Pass |

## Verifikasi dan batas

- Query baca-saja memeriksa pusat dan kedua tenant. PT Satu memiliki draf triwulan 4 tahun 2026 revisi 1. PT Dua tidak memiliki laporan dan kembali aktif. Satu administrator aktif tersisa. Audit merekam perubahan status fitur serta pemberian dan pencabutan akses dengan aktor dan waktu.
- Konsol menunjukkan 403 dan 404 yang sengaja dipicu dalam pemeriksaan akses. Alur normal tidak menunjukkan permintaan gagal terkait aplikasi.
- Pengujian browser dikerjakan terpisah dari implementasi. HP menggunakan emulasi sentuh Chrome. Perbandingan visual memakai iterasi awal halaman baru sebagai pembanding. Alamat login generik pada daftar akses disamarkan.

<!-- qa-evidence:start -->

# Bukti visual langkah per langkah

Screenshot diambil per langkah, bukan hanya hasil akhirnya, supaya alurnya
bisa ditelusuri ulang oleh orang lain. Test case yang kondisinya tidak bisa
dicapai dari layar dijalankan lewat API/DB dan ditandai eksplisit — tidak
dibuatkan screenshot seolah-olah ada alur UI-nya.


## N01 · Aktifkan satu fitur pada satu perusahaan — Pass

**1.** Daftar versi akhir menampilkan status perusahaan dan tombol Atur fitur setelah uji aktivasi.

[Lihat N01-6 di PDF](../report/Laporan-QA-company-features.pdf#page=3)

**2.** Pilih PT Satu memakai keyboard. Pertambangan masih nonaktif.

[Lihat N01-2 di PDF](../report/Laporan-QA-company-features.pdf#page=4)

**3.** Aktivasi memunculkan notifikasi dan riwayat dengan pelaku.

[Lihat N01-3 di PDF](../report/Laporan-QA-company-features.pdf#page=4)

**4.** Muat ulang mempertahankan status dan riwayat.

[Lihat N01-4 di PDF](../report/Laporan-QA-company-features.pdf#page=5)

**5.** PT Dua tetap nonaktif dan belum memiliki riwayat.

[Lihat N01-5 di PDF](../report/Laporan-QA-company-features.pdf#page=5)


## N02 · Batalkan penonaktifan dan pertahankan draf — Pass

**1.** Administrator perusahaan membuka laporan dan melihat tombol Simpan draf.

[Lihat N02-1 di PDF](../report/Laporan-QA-company-features.pdf#page=6)

**2.** Draf revisi 1 tersimpan dan tautan unduh menghasilkan berkas .xlsx.

[Lihat N02-2 di PDF](../report/Laporan-QA-company-features.pdf#page=6)

**3.** Dialog menjelaskan dampak bagi PT Satu dan nasib data tersimpan.

[Lihat N02-3 di PDF](../report/Laporan-QA-company-features.pdf#page=7)

**4.** Batal menutup dialog dengan status aktif tetap.

[Lihat N02-4 di PDF](../report/Laporan-QA-company-features.pdf#page=7)

**5.** Konfirmasi mengubah status dan merekam perubahan.

[Lihat N02-5 di PDF](../report/Laporan-QA-company-features.pdf#page=8)

**6.** URL langsung laporan memberi 404 setelah fitur mati.

[Lihat N02-6 di PDF](../report/Laporan-QA-company-features.pdf#page=8)

**7.** Menu Laporan masih menampilkan Laba Rugi.

[Lihat N02-7 di PDF](../report/Laporan-QA-company-features.pdf#page=9)

**8.** Reaktivasi membuka kembali draf revisi 1.

[Lihat N02-8 di PDF](../report/Laporan-QA-company-features.pdf#page=9)


## A01 · Tolak akses pusat untuk admin perusahaan — Pass

**1.** URL fitur pusat menolak kunjungan dari admin perusahaan tanpa grant.

[Lihat A01-1 di PDF](../report/Laporan-QA-company-features.pdf#page=10)


## A02 · Tolak status tidak valid, fitur tak dikenal, dan perusahaan nonaktif — Pass

**1.** Detail PT Dua nonaktif menjelaskan kapan pengaturan tersedia.

[Lihat A02-1 di PDF](../report/Laporan-QA-company-features.pdf#page=11)


## A03 · Cari perusahaan dan kosongkan hasil dengan keyboard — Pass

**1.** Pencarian tanpa hasil menampilkan pesan di pemilih.

[Lihat A03-1 di PDF](../report/Laporan-QA-company-features.pdf#page=11)


## A04 · Coba ulang perubahan setelah koneksi terputus — Pass (setelah perbaikan)

**1.** Percobaan awal. Koneksi terputus tanpa umpan balik pada baris fitur.

[Lihat A04-1 di PDF](../report/Laporan-QA-company-features.pdf#page=12)

**2.** Sakelar mempertahankan status aktif dan menampilkan pesan saat koneksi terputus ketika menonaktifkan.

[Lihat A04-2 di PDF](../report/Laporan-QA-company-features.pdf#page=12)

**3.** Percobaan ulang menonaktifkan fitur dan menampilkan notifikasi.

[Lihat A04-3 di PDF](../report/Laporan-QA-company-features.pdf#page=13)

**4.** Dialog grant menampilkan pesan koneksi dengan akun pilihan tetap ada.

[Lihat A04-4 di PDF](../report/Laporan-QA-company-features.pdf#page=13)

**5.** Dialog revoke tetap terbuka dan menampilkan pesan kegagalan.

[Lihat A04-5 di PDF](../report/Laporan-QA-company-features.pdf#page=14)


## C01 · Berikan lalu cabut akses Platform Admin — Pass

**1.** Daftar menandai administrator aktif terakhir.

[Lihat C01-1 di PDF](../report/Laporan-QA-company-features.pdf#page=14)

**2.** Pilih akun aktif untuk diberikan akses.

[Lihat C01-2 di PDF](../report/Laporan-QA-company-features.pdf#page=15)

**3.** Akun penerima muncul pada daftar setelah perubahan.

[Lihat C01-3 di PDF](../report/Laporan-QA-company-features.pdf#page=15)

**4.** Sesi penerima membuka panel dan dapat kembali ke perusahaan.

[Lihat C01-4 di PDF](../report/Laporan-QA-company-features.pdf#page=16)

**5.** Konfirmasi mencantumkan akun dan dampak pencabutan.

[Lihat C01-5 di PDF](../report/Laporan-QA-company-features.pdf#page=16)

**6.** Notifikasi dan daftar setelah pencabutan.

[Lihat C01-6 di PDF](../report/Laporan-QA-company-features.pdf#page=17)

**7.** Muat ulang sesi penerima. Server menolak akses pusat.

[Lihat C01-7 di PDF](../report/Laporan-QA-company-features.pdf#page=17)


## C02 · Regresi navigasi tenant, laporan lama, dan matriks izin — Pass

**1.** Dasbor contoh PT Satu terbuka di desktop.

[Lihat C02-1 di PDF](../report/Laporan-QA-company-features.pdf#page=18)

**2.** Laba Rugi terbuka saat Pertambangan nonaktif.

[Lihat C02-2 di PDF](../report/Laporan-QA-company-features.pdf#page=18)

**3.** Matriks izin PT Satu sebelum aktivasi ulang.

[Lihat C02-3 di PDF](../report/Laporan-QA-company-features.pdf#page=19)

**4.** Matriks izin PT Satu setelah aktivasi ulang.

[Lihat C02-4 di PDF](../report/Laporan-QA-company-features.pdf#page=19)

**5.** Pengalih perusahaan membuka PT Dua dengan menu sesuai fitur.

[Lihat C02-5 di PDF](../report/Laporan-QA-company-features.pdf#page=20)

**6.** Ringkasan perusahaan pada layar 390 px.

[Lihat C02-6 di PDF](../report/Laporan-QA-company-features.pdf#page=21)

**7.** Menu HP memuat Pertambangan saat fitur aktif.

[Lihat C02-7 di PDF](../report/Laporan-QA-company-features.pdf#page=22)

**8.** Laporan Laba Rugi tetap terbuka pada HP.

[Lihat C02-8 di PDF](../report/Laporan-QA-company-features.pdf#page=23)

**9.** Daftar perusahaan tampil kembali pada lingkungan dev setelah reload dan pembaruan HMR.

[Lihat C02-9 di PDF](../report/Laporan-QA-company-features.pdf#page=24)


## C03 · Tata letak platform pada desktop dan HP — Pass

**1.** Daftar dan tombol Atur fitur pada HP 390 px.

[Lihat C03-1 di PDF](../report/Laporan-QA-company-features.pdf#page=25)

**2.** Detail dan sakelar perusahaan pada HP.

[Lihat C03-2 di PDF](../report/Laporan-QA-company-features.pdf#page=26)

**3.** Status dan sakelar di tema gelap.

[Lihat C03-3 di PDF](../report/Laporan-QA-company-features.pdf#page=27)

**4.** Akses platform dan perlindungan administrator aktif terakhir.

[Lihat C03-4 di PDF](../report/Laporan-QA-company-features.pdf#page=28)

**5.** Dialog pemberian akses di HP.

[Lihat C03-5 di PDF](../report/Laporan-QA-company-features.pdf#page=29)

**6.** Daftar perusahaan pada HP 360 px.

[Lihat C03-6 di PDF](../report/Laporan-QA-company-features.pdf#page=30)


<!-- qa-evidence:end -->
