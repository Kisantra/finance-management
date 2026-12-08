# Desain Obsidian: Invoice, Invoice Berulang, Klien, Layanan, Kategori Transaksi

Bagian dari migrasi desain Obsidian tahap 4 (lima PR paralel; urutan merge yang disarankan: **fondasi (A) dulu**, lalu B–E bebas urutan).

## Ringkasan

- Invoice, Invoice Berulang, Klien, Layanan, dan Kategori Transaksi dimigrasikan ke token Obsidian: tanpa `dark:`, palet mentah, radius di luar skala, gradient, dan bayangan kartu.
- `button`/`label`/`table` mentah diganti `Button`/`Label`/`DataTable`/`SegmentedControl`/`Tooltip`.
- Halaman Buat/Ubah Template Invoice Berulang paling berubah: judul, pilihan frekuensi (kini `SegmentedControl` dua baris), tabel item.
- Tidak ada perubahan database, endpoint, atau izin.

## Regresi diketahui

Tidak ada regresi berat yang terlihat pada layar yang dipotret.

## Sebelum → sesudah

Data contoh (samaran) sama persis di kedua sisi: `main` (sebelum) dan branch ini (sesudah), viewport 1440×900. Jam, ID referensi galat, dan video panduan berubah antar-pemotretan, jadi selisih kecil di sana bukan perubahan desain.

### Form buat Template Invoice Berulang

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Form buat Template Invoice Berulang — sebelum (terang)](screens/04-berulang-form-buat-sebelum-terang.webp) | ![Form buat Template Invoice Berulang — sesudah (terang)](screens/04-berulang-form-buat-sesudah-terang.webp) |
| Gelap | ![Form buat Template Invoice Berulang — sebelum (gelap)](screens/04-berulang-form-buat-sebelum-gelap.webp) | ![Form buat Template Invoice Berulang — sesudah (gelap)](screens/04-berulang-form-buat-sesudah-gelap.webp) |

### Invoice Berulang: Analitik

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Invoice Berulang: Analitik — sebelum (terang)](screens/03-berulang-analitik-sebelum-terang.webp) | ![Invoice Berulang: Analitik — sesudah (terang)](screens/03-berulang-analitik-sesudah-terang.webp) |
| Gelap | ![Invoice Berulang: Analitik — sebelum (gelap)](screens/03-berulang-analitik-sebelum-gelap.webp) | ![Invoice Berulang: Analitik — sesudah (gelap)](screens/03-berulang-analitik-sesudah-gelap.webp) |

### Daftar Invoice

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Daftar Invoice — sebelum (terang)](screens/06-invoice-daftar-semua-sebelum-terang.webp) | ![Daftar Invoice — sesudah (terang)](screens/06-invoice-daftar-semua-sesudah-terang.webp) |
| Gelap | ![Daftar Invoice — sebelum (gelap)](screens/06-invoice-daftar-semua-sebelum-gelap.webp) | ![Daftar Invoice — sesudah (gelap)](screens/06-invoice-daftar-semua-sesudah-gelap.webp) |

### Drawer rincian invoice

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Drawer rincian invoice — sebelum (terang)](screens/07-invoice-drawer-sebelum-terang.webp) | ![Drawer rincian invoice — sesudah (terang)](screens/07-invoice-drawer-sesudah-terang.webp) |
| Gelap | ![Drawer rincian invoice — sebelum (gelap)](screens/07-invoice-drawer-sebelum-gelap.webp) | ![Drawer rincian invoice — sesudah (gelap)](screens/07-invoice-drawer-sesudah-gelap.webp) |

### Editor invoice (dasar halaman)

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Editor invoice (dasar halaman) — sebelum (terang)](screens/09b-invoice-editor-ubah-bawah-sebelum-terang.webp) | ![Editor invoice (dasar halaman) — sesudah (terang)](screens/09b-invoice-editor-ubah-bawah-sesudah-terang.webp) |
| Gelap | ![Editor invoice (dasar halaman) — sebelum (gelap)](screens/09b-invoice-editor-ubah-bawah-sebelum-gelap.webp) | ![Editor invoice (dasar halaman) — sesudah (gelap)](screens/09b-invoice-editor-ubah-bawah-sesudah-gelap.webp) |

### Klien: daftar

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Klien: daftar — sebelum (terang)](screens/10-klien-daftar-sebelum-terang.webp) | ![Klien: daftar — sesudah (terang)](screens/10-klien-daftar-sesudah-terang.webp) |
| Gelap | ![Klien: daftar — sebelum (gelap)](screens/10-klien-daftar-sebelum-gelap.webp) | ![Klien: daftar — sesudah (gelap)](screens/10-klien-daftar-sesudah-gelap.webp) |

### Dialog Tambah Klien

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Dialog Tambah Klien — sebelum (terang)](screens/11-klien-dialog-tambah-sebelum-terang.webp) | ![Dialog Tambah Klien — sesudah (terang)](screens/11-klien-dialog-tambah-sesudah-terang.webp) |
| Gelap | ![Dialog Tambah Klien — sebelum (gelap)](screens/11-klien-dialog-tambah-sebelum-gelap.webp) | ![Dialog Tambah Klien — sesudah (gelap)](screens/11-klien-dialog-tambah-sesudah-gelap.webp) |

### Layanan: daftar

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Layanan: daftar — sebelum (terang)](screens/13-layanan-daftar-sebelum-terang.webp) | ![Layanan: daftar — sesudah (terang)](screens/13-layanan-daftar-sesudah-terang.webp) |
| Gelap | ![Layanan: daftar — sebelum (gelap)](screens/13-layanan-daftar-sebelum-gelap.webp) | ![Layanan: daftar — sesudah (gelap)](screens/13-layanan-daftar-sesudah-gelap.webp) |

### Kategori Transaksi: daftar

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Kategori Transaksi: daftar — sebelum (terang)](screens/15-kategori-daftar-sebelum-terang.webp) | ![Kategori Transaksi: daftar — sesudah (terang)](screens/15-kategori-daftar-sesudah-terang.webp) |
| Gelap | ![Kategori Transaksi: daftar — sebelum (gelap)](screens/15-kategori-daftar-sebelum-gelap.webp) | ![Kategori Transaksi: daftar — sesudah (gelap)](screens/15-kategori-daftar-sesudah-gelap.webp) |

### Dialog Pakai Template

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Dialog Pakai Template — sebelum (terang)](screens/17-kategori-dialog-template-sebelum-terang.webp) | ![Dialog Pakai Template — sesudah (terang)](screens/17-kategori-dialog-template-sesudah-terang.webp) |
| Gelap | ![Dialog Pakai Template — sebelum (gelap)](screens/17-kategori-dialog-template-sebelum-gelap.webp) | ![Dialog Pakai Template — sesudah (gelap)](screens/17-kategori-dialog-template-sesudah-gelap.webp) |

## `desain-abaikan` yang dipakai

- baris bisa dipilih/dikelompokkan, tabel khusus bulanan
- daftar invoice: kepala SortTh, baris bisa dibuka (drawer), kolom sekunder responsif; pola halaman daftar Obsidian khusus
- editor item invoice di dialog: sel masukan + lebar kolom bisa diubah
- editor item invoice: sel masukan, lebar kolom bisa diubah (ResizableTh), tidak cocok DataTable
- miniatur kertas dokumen, permukaan putih fisik di kedua tema
- rincian item invoice read-only di drawer: kolom tetap dengan subtotal, bukan tabel data berpaginasi
- tabel statistik ringkas dengan batang inline, bukan data berpaginasi
- title pada iframe = nama aksesibel bingkai, bukan tooltip

## Catatan

- Screenshot panduan `/panduan` (dan video) diambil ulang di PR terpisah.
- Layar yang tidak dipotret: Koneksi Claude (tenant dev belum dimigrasi, galat 500), rincian Pengajuan Dana/Masukan/Reimbursement (tidak ada data), Isi ulang kas (tidak ada akun kas).
- Perubahan hanya frontend; tidak ada migrasi.
