## Deskripsi

Administrasi › Perusahaan hanya bisa membuat dan mencoba ulang perusahaan. PR ini menambah dua tingkat dari menu **•••** di kartu perusahaan:

1. **Nonaktifkan / Aktifkan kembali** (bisa dibatalkan): status baru `inactive`. Perusahaan tidak bisa dibuka siapa pun dan hilang dari pemilih perusahaan, halaman Semua perusahaan, dan pengalih. Data dan keanggotaan tidak dihapus. **Aktifkan kembali menjalankan migrasi tenant dulu** (karena `central:deploy-migrate` melewati perusahaan non-aktif); gagal → tetap `inactive`.
2. **Hapus permanen**: hanya untuk `inactive`/`failed`; admin mengetik nama persis (divalidasi di server) setelah melihat ringkasan isi (invoice, transaksi, klien, anggota). Urutan aman: **cadangan database + baris pusat dulu** (gagal → batal, tidak ada yang dihapus) → bersihkan baris pusat (`company_user`, peran per perusahaan, notifikasi, umpan balik) → hapus perusahaan (database ikut di-drop lewat pipeline yang ada) → folder unggahan **dipindahkan** ke folder cadangan. Dicatat ke log.

Penjaga: izin `manage companies`, satu organisasi (lain → 403), bukan perusahaan yang sedang dibuka (403). Tanpa migrasi dan tanpa permission baru. `DatabaseDumper` diekstrak dari `central:backup` agar dipakai bersama.

Detail, urutan, dan screenshot: `docs/pr/2026-12-03-kelola-perusahaan/README.md`.

## Pengujian

- `CompanyControllerTest` (26 tes): ketiga aksi, nama salah, lintas organisasi, perusahaan yang dibuka, status tidak memenuhi syarat, tanpa izin.
- `tests/Tenancy/HapusPerusahaanTest` (suite TenancyReal): database benar-benar di-drop, folder unggahan dipindah, cadangan gagal/kosong membatalkan semuanya, aktifkan kembali menyusul migrasi, `central:backup` tetap mencakup perusahaan nonaktif.
- QA terisolasi dengan data contoh (screenshot di folder docs/pr).
- `npm run i18n:check` 0 galat, `npm run types`, `npm run build`, Pint.

## Catatan

- Pemulihan dari cadangan manual (tidak ada tombol pulihkan).
- `DatabaseDumper` menambahkan `SystemRoot` untuk mysqldump di Windows: `artisan serve` membuang variabel itu sehingga mysqldump gagal membuka soket (error 2004).
