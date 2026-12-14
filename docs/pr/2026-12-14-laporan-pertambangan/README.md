# [Laporan] Create - Laporan Pertambangan per triwulan & ekspor Excel Matriks 20a–20f

## Ringkasan

Perusahaan yang menyusun laporan pertambangan kini bisa menyiapkan enam matriks triwulanan di **Laporan › Laporan Pertambangan**. Perusahaan lain tetap menggunakan menu yang sama seperti sebelumnya. Modul ini nonaktif secara bawaan.

[Unduh contoh Excel TW II 2026](Matriks-Keuangan-2026-TW2-R1.xlsx) · [Panduan modul](../../module/mining.md) · [Laporan QA](../../qa/report/Laporan-QA-Pertambangan.pdf)

## Sebelum → sesudah

Kedua tampilan diambil pada versi yang sama dengan dua perusahaan contoh dan akun yang sama. Perbedaannya ada pada aktivasi modul.

| Sebelum aktivasi | Sesudah aktivasi |
| --- | --- |
| Menu Laporan hanya memuat Laba Rugi. | Laporan Pertambangan muncul di bawah Laba Rugi bagi pengguna berizin. |
| ![Menu laporan dengan modul nonaktif](screens/01-menu-nonaktif.png) | ![Menu laporan dengan modul aktif](screens/02-menu-aktif.png) |

## Hasil

### 1. Aktivasi per perusahaan

Di **Administrasi › Perusahaan**, sakelar laporan menyala untuk perusahaan pertama dan mati untuk perusahaan kedua. Menonaktifkan modul menutup akses ke halaman dan ekspor tanpa menghapus revisi.

![Sakelar berbeda pada dua perusahaan contoh](screens/03-aktivasi.png)

### 2. Pemetaan transaksi

Penyusun memetakan kategori **Solar Produksi** ke **20c · Biaya Bahan Bakar**. Sinkronisasi memperbarui angka otomatis. Isian manual tetap berlaku, termasuk Rp0. Hapus isian manual untuk kembali ke sumber otomatis.

![Pemetaan Solar Produksi ke biaya bahan bakar](screens/04-pemetaan.png)

### 3. Pemeriksaan laporan

Pada TW II, penjualan 250 m³ dengan harga Rp100.000 per m³ menghasilkan pendapatan Rp25 juta. Laba bersih TW II Rp21 juta dikurangi rugi TW I Rp2 juta menghasilkan laba kumulatif Rp19 juta.

![Volume, harga jual, dan pendapatan pada matriks laba rugi](screens/05-laba-rugi.png)

### 4. Finalisasi dan ekspor Excel

Saat peninjauan, periksa keseimbangan neraca serta kesesuaian kas akhir di neraca dan arus kas. Setelah temuan validasi selesai, pengguna berizin dapat menetapkan laporan final. **Unduh Excel** mengambil revisi tersimpan yang sedang dibuka.

![TW II revisi 1 berstatus final dengan kas Rp27 juta](screens/06-final-tw-ii.png)

| Lembar | Yang diperiksa di [file contoh](Matriks-Keuangan-2026-TW2-R1.xlsx) |
| --- | --- |
| 20a · Neraca | Kas Rp27 juta. Aset dan total liabilitas serta ekuitas masing-masing Rp31 juta. |
| 20b · Laba Rugi | Pendapatan kumulatif Rp25 juta dan laba bersih kumulatif Rp19 juta. |
| 20c · Harga Pokok Penjualan | Biaya bahan bakar Rp2 juta pada TW I dan Rp3 juta pada TW II. |
| 20d · Arus Kas | Saldo awal TW II Rp10 juta dan saldo akhir Rp27 juta. |
| 20e · Investasi | Realisasi mesin pada Mei Rp4 juta dari rencana tahunan Rp8 juta. |
| 20f · Penerimaan Negara | PPh Pasal 25 pada TW II Rp1 juta. |

Pada 20c, kolom D sampai J di baris 15–17 dipisahkan agar depresiasi, amortisasi, dan subtotal memiliki sel masing-masing. Kolom realisasi setelah TW II dibiarkan kosong.

### 5. Riwayat revisi

Di TW I, revisi 2 masih berupa draf. Revisi 1 tetap final dan dapat dibuka serta diunduh kembali. Aplikasi menolak penyimpanan jika sesi lain sudah mengubah draf yang sama.

![Riwayat TW I dengan revisi 1 final dan revisi 2 draf](screens/07-riwayat.png)

## Pengujian

[Daftar kasus dan hasil aktual](../../qa/test-cases/mining.md) memuat tautan ke bukti layar serta catatan pengujian unduhan setelah login. Semua tangkapan layar dan angka di sini berasal dari data contoh.
