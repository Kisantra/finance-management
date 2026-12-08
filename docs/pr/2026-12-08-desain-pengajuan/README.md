# Desain Obsidian: Pengajuan Dana, Masukan, Reimbursement, Piutang, Utang, dasbor grup, panduan, galat

Bagian dari migrasi desain Obsidian tahap 4 (lima PR paralel; urutan merge yang disarankan: **fondasi (A) dulu**, lalu B–E bebas urutan).

## Ringkasan

- Pengajuan Dana, Masukan, Reimbursement, Piutang, Utang, dasbor grup, Setup, /panduan, dan halaman galat dibersihkan dari `dark:` dan tombol mentah, memakai token Obsidian.
- Wadah mengikuti pola: kartu `3xl`, kartu-dalam `2xl`, tile `lg`, tanpa bayangan.
- Perubahan visual kecil: banyak layar hampir identik; yang paling berubah form Buat Pengajuan Dana.
- Tidak ada perubahan database, endpoint, atau izin.

## Regresi diketahui

Tidak ada regresi berat yang terlihat pada layar yang dipotret.

## Sebelum → sesudah

Data contoh (samaran) sama persis di kedua sisi: `main` (sebelum) dan branch ini (sesudah), viewport 1440×900. Jam, ID referensi galat, dan video panduan berubah antar-pemotretan, jadi selisih kecil di sana bukan perubahan desain.

### Pengajuan Dana: Semua

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Pengajuan Dana: Semua — sebelum (terang)](screens/01-pengajuan-dana-semua-sebelum-terang.webp) | ![Pengajuan Dana: Semua — sesudah (terang)](screens/01-pengajuan-dana-semua-sesudah-terang.webp) |
| Gelap | ![Pengajuan Dana: Semua — sebelum (gelap)](screens/01-pengajuan-dana-semua-sebelum-gelap.webp) | ![Pengajuan Dana: Semua — sesudah (gelap)](screens/01-pengajuan-dana-semua-sesudah-gelap.webp) |

### Form Buat Pengajuan Dana

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Form Buat Pengajuan Dana — sebelum (terang)](screens/03-pengajuan-dana-buat-sebelum-terang.webp) | ![Form Buat Pengajuan Dana — sesudah (terang)](screens/03-pengajuan-dana-buat-sesudah-terang.webp) |
| Gelap | ![Form Buat Pengajuan Dana — sebelum (gelap)](screens/03-pengajuan-dana-buat-sebelum-gelap.webp) | ![Form Buat Pengajuan Dana — sesudah (gelap)](screens/03-pengajuan-dana-buat-sesudah-gelap.webp) |

### Masukan: Kirim Masukan

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Masukan: Kirim Masukan — sebelum (terang)](screens/07-masukan-kirim-sebelum-terang.webp) | ![Masukan: Kirim Masukan — sesudah (terang)](screens/07-masukan-kirim-sesudah-terang.webp) |
| Gelap | ![Masukan: Kirim Masukan — sebelum (gelap)](screens/07-masukan-kirim-sebelum-gelap.webp) | ![Masukan: Kirim Masukan — sesudah (gelap)](screens/07-masukan-kirim-sesudah-gelap.webp) |

### Reimbursement: Buat pengajuan

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Reimbursement: Buat pengajuan — sebelum (terang)](screens/10-reimbursement-buat-sebelum-terang.webp) | ![Reimbursement: Buat pengajuan — sesudah (terang)](screens/10-reimbursement-buat-sesudah-terang.webp) |
| Gelap | ![Reimbursement: Buat pengajuan — sebelum (gelap)](screens/10-reimbursement-buat-sebelum-gelap.webp) | ![Reimbursement: Buat pengajuan — sesudah (gelap)](screens/10-reimbursement-buat-sesudah-gelap.webp) |

### Utang: daftar

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Utang: daftar — sebelum (terang)](screens/11-utang-daftar-sebelum-terang.webp) | ![Utang: daftar — sesudah (terang)](screens/11-utang-daftar-sesudah-terang.webp) |
| Gelap | ![Utang: daftar — sebelum (gelap)](screens/11-utang-daftar-sebelum-gelap.webp) | ![Utang: daftar — sesudah (gelap)](screens/11-utang-daftar-sesudah-gelap.webp) |

### Piutang: daftar

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Piutang: daftar — sebelum (terang)](screens/13-piutang-daftar-sebelum-terang.webp) | ![Piutang: daftar — sesudah (terang)](screens/13-piutang-daftar-sesudah-terang.webp) |
| Gelap | ![Piutang: daftar — sebelum (gelap)](screens/13-piutang-daftar-sebelum-gelap.webp) | ![Piutang: daftar — sesudah (gelap)](screens/13-piutang-daftar-sesudah-gelap.webp) |

### Dasbor grup

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Dasbor grup — sebelum (terang)](screens/16-dasbor-grup-sebelum-terang.webp) | ![Dasbor grup — sesudah (terang)](screens/16-dasbor-grup-sesudah-terang.webp) |
| Gelap | ![Dasbor grup — sebelum (gelap)](screens/16-dasbor-grup-sebelum-gelap.webp) | ![Dasbor grup — sesudah (gelap)](screens/16-dasbor-grup-sesudah-gelap.webp) |

### Halaman galat 404

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Halaman galat 404 — sebelum (terang)](screens/18-error-404-sebelum-terang.webp) | ![Halaman galat 404 — sesudah (terang)](screens/18-error-404-sesudah-terang.webp) |
| Gelap | ![Halaman galat 404 — sebelum (gelap)](screens/18-error-404-sebelum-gelap.webp) | ![Halaman galat 404 — sesudah (gelap)](screens/18-error-404-sesudah-gelap.webp) |

### Halaman masuk (tamu)

| | Sebelum | Sesudah |
|---|---|---|
| Terang | ![Halaman masuk (tamu) — sebelum (terang)](screens/30-masuk-sebelum-terang.webp) | ![Halaman masuk (tamu) — sesudah (terang)](screens/30-masuk-sesudah-terang.webp) |
| Gelap | ![Halaman masuk (tamu) — sebelum (gelap)](screens/30-masuk-sebelum-gelap.webp) | ![Halaman masuk (tamu) — sesudah (gelap)](screens/30-masuk-sesudah-gelap.webp) |

## `desain-abaikan` yang dipakai

- baris/kartu klik berisi tata letak kolom penuh lebar; Button (pil, satu baris) tidak cocok
- kartu klik berisi tata letak kolom penuh lebar; Button (pil, satu baris) tidak cocok
- kartu ringkasan klik dengan isi kolom; Button (pil) tidak cocok */ type="button" onClick={onClick} className={cn(cls, 'rounded-xl hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ob-act-fill')}>
- matriks statis isi panduan dengan caption sr-only; DataTable tidak cocok
- pemicu menu akun = pil header bg-ob-rail yang sama dengan AppLayout; Button tidak cocok sebagai kontrol header
- pratinjau bukti = gambar penuh lebar sebagai tombol; Button (pil) tidak cocok
- tabel baris-klik dengan kotak centang pilih-banyak dan aksi per baris; DataTable belum mendukung
- tabel baris-klik dengan tombol akses papan ketik; DataTable belum mendukung baris kustom ini
- tabel ringkas kartu perusahaan dalam kartu agregat; DataTable (pagination/sorting) berlebihan
- title menjelaskan grup periode yang diredupkan bila rentang kalender aktif; keterangan dinamis, bukan tooltip aksi
- tombol judul di sel tabel baris-klik dengan tombol akses papan ketik; DataTable belum mendukung baris kustom ini
- tombol judul di sel tabel baris-klik; Button (pil) tidak cocok
- tombol tema = pil header bg-ob-rail yang sama dengan AppLayout

## Catatan

- Screenshot panduan `/panduan` (dan video) diambil ulang di PR terpisah.
- Layar yang tidak dipotret: Koneksi Claude (tenant dev belum dimigrasi, galat 500), rincian Pengajuan Dana/Masukan/Reimbursement (tidak ada data), Isi ulang kas (tidak ada akun kas).
- Perubahan hanya frontend; tidak ada migrasi.
