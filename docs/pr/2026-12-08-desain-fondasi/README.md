# Desain Obsidian: fondasi komponen bersama, kontras, dan aksesibilitas

Bagian dari migrasi desain Obsidian tahap 4 (lima PR paralel; urutan merge yang disarankan: **fondasi (A) dulu**, lalu B–E bebas urutan).

## Ringkasan

- Komponen bersama (`Tabs`, `DataTable`, `Combobox`, `Pagination`, `FileUpload`, `CurrencyInput`, `QuickAddCategoryDialog`, sidebar, header, tutorial) dibersihkan sampai `design:check` bersih.
- Kontras teks `ob-ink-3` dinaikkan ke AA; `Tabs`, kepala tabel terurut `DataTable`, dan `Combobox` mendapat perilaku papan ketik/ARIA.
- Tidak ada perubahan database, endpoint, atau izin. Hampir semua layar terlihat identik: perubahan utamanya ada di kontras, fokus papan ketik, dan penanda aksesibilitas.

## Regresi diketahui

Tidak ada regresi berat yang terlihat pada layar yang dipotret.

## Sebelum → sesudah

Data contoh (samaran) sama persis di kedua sisi: `main` (sebelum) dan branch ini (sesudah), viewport 1440×900. Jam, ID referensi galat, dan video panduan berubah antar-pemotretan, jadi selisih kecil di sana bukan perubahan desain.

### Dashboard

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Dashboard — sebelum (terang)](screens/01-dashboard-sebelum-terang.webp) | ![Dashboard — sesudah (terang)](screens/01-dashboard-sesudah-terang.webp) |
| Gelap | ![Dashboard — sebelum (gelap)](screens/01-dashboard-sebelum-gelap.webp) | ![Dashboard — sesudah (gelap)](screens/01-dashboard-sesudah-gelap.webp) |

### DataTable, kolom diurutkan (Klien)

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![DataTable, kolom diurutkan (Klien) — sebelum (terang)](screens/05-datatable-urut-sebelum-terang.webp) | ![DataTable, kolom diurutkan (Klien) — sesudah (terang)](screens/05-datatable-urut-sesudah-terang.webp) |
| Gelap | ![DataTable, kolom diurutkan (Klien) — sebelum (gelap)](screens/05-datatable-urut-sebelum-gelap.webp) | ![DataTable, kolom diurutkan (Klien) — sesudah (gelap)](screens/05-datatable-urut-sesudah-gelap.webp) |

### Combobox terbuka

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Combobox terbuka — sebelum (terang)](screens/06-combobox-terbuka-sebelum-terang.webp) | ![Combobox terbuka — sesudah (terang)](screens/06-combobox-terbuka-sesudah-terang.webp) |
| Gelap | ![Combobox terbuka — sebelum (gelap)](screens/06-combobox-terbuka-sebelum-gelap.webp) | ![Combobox terbuka — sesudah (gelap)](screens/06-combobox-terbuka-sesudah-gelap.webp) |

### Panel notifikasi

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Panel notifikasi — sebelum (terang)](screens/07-panel-notifikasi-sebelum-terang.webp) | ![Panel notifikasi — sesudah (terang)](screens/07-panel-notifikasi-sesudah-terang.webp) |
| Gelap | ![Panel notifikasi — sebelum (gelap)](screens/07-panel-notifikasi-sebelum-gelap.webp) | ![Panel notifikasi — sesudah (gelap)](screens/07-panel-notifikasi-sesudah-gelap.webp) |

### Dialog Tutorial

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Dialog Tutorial — sebelum (terang)](screens/11-tutorial-sebelum-terang.webp) | ![Dialog Tutorial — sesudah (terang)](screens/11-tutorial-sesudah-terang.webp) |
| Gelap | ![Dialog Tutorial — sebelum (gelap)](screens/11-tutorial-sebelum-gelap.webp) | ![Dialog Tutorial — sesudah (gelap)](screens/11-tutorial-sesudah-gelap.webp) |

### Sidebar diciutkan

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Sidebar diciutkan — sebelum (terang)](screens/09-sidebar-ciut-sebelum-terang.webp) | ![Sidebar diciutkan — sesudah (terang)](screens/09-sidebar-ciut-sesudah-terang.webp) |
| Gelap | ![Sidebar diciutkan — sebelum (gelap)](screens/09-sidebar-ciut-sebelum-gelap.webp) | ![Sidebar diciutkan — sesudah (gelap)](screens/09-sidebar-ciut-sesudah-gelap.webp) |

### Halaman ber-Tabs (Invoice Berulang)

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Halaman ber-Tabs (Invoice Berulang) — sebelum (terang)](screens/04-halaman-tabs-sebelum-terang.webp) | ![Halaman ber-Tabs (Invoice Berulang) — sesudah (terang)](screens/04-halaman-tabs-sesudah-terang.webp) |
| Gelap | ![Halaman ber-Tabs (Invoice Berulang) — sebelum (gelap)](screens/04-halaman-tabs-sebelum-gelap.webp) | ![Halaman ber-Tabs (Invoice Berulang) — sesudah (gelap)](screens/04-halaman-tabs-sesudah-gelap.webp) |

## `desain-abaikan` yang dipakai

- baris navigasi rel (ikon + label + lencana, gaya rowBase) bukan tombol aksi; Button memaksa tinggi/rata tengah
- ini primitif input Rupiah (prefiks + angka berformat), tidak bisa memakai Input
- rounded-[inherit] mewarisi radius pembungkus, bukan radius baru
- tabel data khusus pembaca layar (sr-only) sebagai pengganti grafik, bukan tabel tampilan
- tabel jadwal punya baris total (tfoot) dan sorotan termin berikutnya, tidak didukung DataTable
- tile putih sengaja agar logo bank (warna merek) terbaca di kedua tema
- title pada iframe = nama aksesibel (bukan tooltip)

## Catatan

- Screenshot panduan `/panduan` (dan video) diambil ulang di PR terpisah.
- Layar yang tidak dipotret: Koneksi Claude (tenant dev belum dimigrasi, galat 500), rincian Pengajuan Dana/Masukan/Reimbursement (tidak ada data), Isi ulang kas (tidak ada akun kas).
- Perubahan hanya frontend; tidak ada migrasi.
