# Desain Obsidian: Kas & Bank dan Pemasukan & Pengeluaran

Bagian dari migrasi desain Obsidian tahap 4 (lima PR paralel; urutan merge yang disarankan: **fondasi (A) dulu**, lalu B–E bebas urutan).

## Ringkasan

- Halaman Kas & Bank dan Pemasukan & Pengeluaran memakai token Obsidian murni: tanpa `dark:`, palet mentah, hex, radius di luar skala, atau `button` mentah.
- Kartu `rounded-3xl`, kartu-dalam `ob-inner rounded-2xl`, tile ikon `rounded-lg`, bilah mengambang `rounded-2xl`.
- Tidak ada perubahan database, endpoint, atau izin.

## Perubahan nada yang disengaja

- **Pengeluaran kini oranye (`ob-neg`), bukan merah** di Kas & Bank: tile Pengeluaran, titik "Keluar" pada grafik, ringkasan total, dan tombol/dialog Pengeluaran (lihat `01-kas-bank-daftar`, `06-dialog-catat-pengeluaran`, `20-kas-bank-mobile`). Ini aturan "satu hue satu makna" di `DESIGN.md`: `ob-neg` (oranye) = uang keluar, `ob-late` (merah) = lewat tempo/gagal/destruktif. Halaman yang sudah Obsidian (Pengeluaran, Laba Rugi, grafik arus kas dasbor) memakai oranye yang sama; aksi hapus tetap merah.

## Sebelum → sesudah

Data contoh (samaran) sama persis di kedua sisi: `main` (sebelum) dan branch ini (sesudah), viewport 1440×900. Jam, ID referensi galat, dan video panduan berubah antar-pemotretan, jadi selisih kecil di sana bukan perubahan desain.

### Kas & Bank: daftar + rincian rekening

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Kas & Bank: daftar + rincian rekening — sebelum (terang)](screens/01-kas-bank-daftar-sebelum-terang.webp) | ![Kas & Bank: daftar + rincian rekening — sesudah (terang)](screens/01-kas-bank-daftar-sesudah-terang.webp) |
| Gelap | ![Kas & Bank: daftar + rincian rekening — sebelum (gelap)](screens/01-kas-bank-daftar-sebelum-gelap.webp) | ![Kas & Bank: daftar + rincian rekening — sesudah (gelap)](screens/01-kas-bank-daftar-sesudah-gelap.webp) |

### Tab Pembayaran

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Tab Pembayaran — sebelum (terang)](screens/03-kas-bank-tab-pembayaran-sebelum-terang.webp) | ![Tab Pembayaran — sesudah (terang)](screens/03-kas-bank-tab-pembayaran-sesudah-terang.webp) |
| Gelap | ![Tab Pembayaran — sebelum (gelap)](screens/03-kas-bank-tab-pembayaran-sebelum-gelap.webp) | ![Tab Pembayaran — sesudah (gelap)](screens/03-kas-bank-tab-pembayaran-sesudah-gelap.webp) |

### Grafik

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Grafik — sebelum (terang)](screens/04-kas-bank-grafik-sebelum-terang.webp) | ![Grafik — sesudah (terang)](screens/04-kas-bank-grafik-sesudah-terang.webp) |
| Gelap | ![Grafik — sebelum (gelap)](screens/04-kas-bank-grafik-sebelum-gelap.webp) | ![Grafik — sesudah (gelap)](screens/04-kas-bank-grafik-sesudah-gelap.webp) |

### Dialog Catat Pengeluaran

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Dialog Catat Pengeluaran — sebelum (terang)](screens/06-dialog-catat-pengeluaran-sebelum-terang.webp) | ![Dialog Catat Pengeluaran — sesudah (terang)](screens/06-dialog-catat-pengeluaran-sesudah-terang.webp) |
| Gelap | ![Dialog Catat Pengeluaran — sebelum (gelap)](screens/06-dialog-catat-pengeluaran-sebelum-gelap.webp) | ![Dialog Catat Pengeluaran — sesudah (gelap)](screens/06-dialog-catat-pengeluaran-sesudah-gelap.webp) |

### Dialog Transfer

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Dialog Transfer — sebelum (terang)](screens/08-dialog-transfer-kas-bank-sebelum-terang.webp) | ![Dialog Transfer — sesudah (terang)](screens/08-dialog-transfer-kas-bank-sesudah-terang.webp) |
| Gelap | ![Dialog Transfer — sebelum (gelap)](screens/08-dialog-transfer-kas-bank-sebelum-gelap.webp) | ![Dialog Transfer — sesudah (gelap)](screens/08-dialog-transfer-kas-bank-sesudah-gelap.webp) |

### Dialog rincian transaksi

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Dialog rincian transaksi — sebelum (terang)](screens/13-dialog-rincian-transaksi-sebelum-terang.webp) | ![Dialog rincian transaksi — sesudah (terang)](screens/13-dialog-rincian-transaksi-sesudah-terang.webp) |
| Gelap | ![Dialog rincian transaksi — sebelum (gelap)](screens/13-dialog-rincian-transaksi-sebelum-gelap.webp) | ![Dialog rincian transaksi — sesudah (gelap)](screens/13-dialog-rincian-transaksi-sesudah-gelap.webp) |

### Transfer & Penyesuaian

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Transfer & Penyesuaian — sebelum (terang)](screens/17-transfer-penyesuaian-sebelum-terang.webp) | ![Transfer & Penyesuaian — sesudah (terang)](screens/17-transfer-penyesuaian-sesudah-terang.webp) |
| Gelap | ![Transfer & Penyesuaian — sebelum (gelap)](screens/17-transfer-penyesuaian-sebelum-gelap.webp) | ![Transfer & Penyesuaian — sesudah (gelap)](screens/17-transfer-penyesuaian-sesudah-gelap.webp) |

### Kas & Bank di ponsel (390 px)

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Kas & Bank di ponsel (390 px) — sebelum (terang)](screens/20-kas-bank-mobile-sebelum-terang.webp) | ![Kas & Bank di ponsel (390 px) — sesudah (terang)](screens/20-kas-bank-mobile-sesudah-terang.webp) |
| Gelap | ![Kas & Bank di ponsel (390 px) — sebelum (gelap)](screens/20-kas-bank-mobile-sebelum-gelap.webp) | ![Kas & Bank di ponsel (390 px) — sesudah (gelap)](screens/20-kas-bank-mobile-sesudah-gelap.webp) |

## `desain-abaikan` yang dipakai

- tabel kustom (kepala terurut berfokus papan ketik, baris dapat dibuka); DataTable belum mendukung

## Catatan

- Screenshot panduan `/panduan` (dan video) diambil ulang di PR terpisah.
- Layar yang tidak dipotret: Koneksi Claude (tenant dev belum dimigrasi, galat 500), rincian Pengajuan Dana/Masukan/Reimbursement (tidak ada data), Isi ulang kas (tidak ada akun kas).
- Perubahan hanya frontend; tidak ada migrasi.
