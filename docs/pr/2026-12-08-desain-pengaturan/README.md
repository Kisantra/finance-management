# Desain Obsidian: Pengaturan, Pengguna, Izin & Peran, Laba Rugi

Bagian dari migrasi desain Obsidian tahap 4 (lima PR paralel; urutan merge yang disarankan: **fondasi (A) dulu**, lalu B–E bebas urutan).

## Ringkasan

- Pengaturan (Profil, Kata sandi, Perusahaan, Penomoran invoice, Template PDF), Pengguna, Izin & Peran, dan Laba Rugi dimigrasikan ke token Obsidian: tanpa `dark:`, palet mentah, dan elemen mentah.
- Tabel pengguna memakai `DataTable`; kontrol status memakai `SegmentedControl`.
- Tidak ada perubahan database, endpoint, atau izin.

## Regresi diketahui

Tidak ada regresi berat yang terlihat pada layar yang dipotret.

## Sebelum → sesudah

Data contoh (samaran) sama persis di kedua sisi: `main` (sebelum) dan branch ini (sesudah), viewport 1440×900. Jam, ID referensi galat, dan video panduan berubah antar-pemotretan, jadi selisih kecil di sana bukan perubahan desain.

### Pengaturan › Profil

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Pengaturan › Profil — sebelum (terang)](screens/02-profil-sebelum-terang.webp) | ![Pengaturan › Profil — sesudah (terang)](screens/02-profil-sesudah-terang.webp) |
| Gelap | ![Pengaturan › Profil — sebelum (gelap)](screens/02-profil-sebelum-gelap.webp) | ![Pengaturan › Profil — sesudah (gelap)](screens/02-profil-sesudah-gelap.webp) |

### Pengaturan › Perusahaan (gulir 700 px)

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Pengaturan › Perusahaan (gulir 700 px) — sebelum (terang)](screens/04b-perusahaan-bagian2-sebelum-terang.webp) | ![Pengaturan › Perusahaan (gulir 700 px) — sesudah (terang)](screens/04b-perusahaan-bagian2-sesudah-terang.webp) |
| Gelap | ![Pengaturan › Perusahaan (gulir 700 px) — sebelum (gelap)](screens/04b-perusahaan-bagian2-sebelum-gelap.webp) | ![Pengaturan › Perusahaan (gulir 700 px) — sesudah (gelap)](screens/04b-perusahaan-bagian2-sesudah-gelap.webp) |

### Pengguna: daftar

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Pengguna: daftar — sebelum (terang)](screens/09-pengguna-daftar-sebelum-terang.webp) | ![Pengguna: daftar — sesudah (terang)](screens/09-pengguna-daftar-sesudah-terang.webp) |
| Gelap | ![Pengguna: daftar — sebelum (gelap)](screens/09-pengguna-daftar-sebelum-gelap.webp) | ![Pengguna: daftar — sesudah (gelap)](screens/09-pengguna-daftar-sesudah-gelap.webp) |

### Dialog Tambah Pengguna

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Dialog Tambah Pengguna — sebelum (terang)](screens/10-pengguna-dialog-buat-sebelum-terang.webp) | ![Dialog Tambah Pengguna — sesudah (terang)](screens/10-pengguna-dialog-buat-sesudah-terang.webp) |
| Gelap | ![Dialog Tambah Pengguna — sebelum (gelap)](screens/10-pengguna-dialog-buat-sebelum-gelap.webp) | ![Dialog Tambah Pengguna — sesudah (gelap)](screens/10-pengguna-dialog-buat-sesudah-gelap.webp) |

### Dialog Ubah pengguna

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Dialog Ubah pengguna — sebelum (terang)](screens/11-pengguna-dialog-ubah-sebelum-terang.webp) | ![Dialog Ubah pengguna — sesudah (terang)](screens/11-pengguna-dialog-ubah-sesudah-terang.webp) |
| Gelap | ![Dialog Ubah pengguna — sebelum (gelap)](screens/11-pengguna-dialog-ubah-sebelum-gelap.webp) | ![Dialog Ubah pengguna — sesudah (gelap)](screens/11-pengguna-dialog-ubah-sesudah-gelap.webp) |

### Izin & Peran

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Izin & Peran — sebelum (terang)](screens/12-izin-peran-daftar-sebelum-terang.webp) | ![Izin & Peran — sesudah (terang)](screens/12-izin-peran-daftar-sesudah-terang.webp) |
| Gelap | ![Izin & Peran — sebelum (gelap)](screens/12-izin-peran-daftar-sebelum-gelap.webp) | ![Izin & Peran — sesudah (gelap)](screens/12-izin-peran-daftar-sesudah-gelap.webp) |

### Dialog Tambah Peran

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Dialog Tambah Peran — sebelum (terang)](screens/13-izin-peran-dialog-buat-sebelum-terang.webp) | ![Dialog Tambah Peran — sesudah (terang)](screens/13-izin-peran-dialog-buat-sesudah-terang.webp) |
| Gelap | ![Dialog Tambah Peran — sebelum (gelap)](screens/13-izin-peran-dialog-buat-sebelum-gelap.webp) | ![Dialog Tambah Peran — sesudah (gelap)](screens/13-izin-peran-dialog-buat-sesudah-gelap.webp) |

### Dialog Hapus Akun

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Dialog Hapus Akun — sebelum (terang)](screens/19-profil-dialog-hapus-akun-sebelum-terang.webp) | ![Dialog Hapus Akun — sesudah (terang)](screens/19-profil-dialog-hapus-akun-sesudah-terang.webp) |
| Gelap | ![Dialog Hapus Akun — sebelum (gelap)](screens/19-profil-dialog-hapus-akun-sebelum-gelap.webp) | ![Dialog Hapus Akun — sesudah (gelap)](screens/19-profil-dialog-hapus-akun-sesudah-gelap.webp) |

## `desain-abaikan` yang dipakai

Tidak ada pengecualian baru.

## Catatan

- Screenshot panduan `/panduan` (dan video) diambil ulang di PR terpisah.
- Layar yang tidak dipotret: Koneksi Claude (tenant dev belum dimigrasi, galat 500), rincian Pengajuan Dana/Masukan/Reimbursement (tidak ada data), Isi ulang kas (tidak ada akun kas).
- Perubahan hanya frontend; tidak ada migrasi.
