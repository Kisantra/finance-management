## Deskripsi

Administrasi › Perusahaan selama ini hanya bisa membuat perusahaan dan mencoba ulang yang gagal disiapkan. PR ini menambah dua tingkat pengelolaan lewat menu **•••** di kartu perusahaan:

1. **Nonaktifkan / Aktifkan kembali** (bisa dibatalkan). Status baru `inactive`: perusahaan tidak bisa dibuka siapa pun dan hilang dari pemilih perusahaan, halaman Semua perusahaan, dan pengalih. Data dan keanggotaan tidak dihapus. Aktifkan kembali menjalankan migrasi tenant lebih dulu (karena `central:deploy-migrate` melewati perusahaan non-aktif); bila gagal, perusahaan tetap `inactive`.
2. **Hapus permanen**, hanya untuk perusahaan `inactive` atau `failed`. Admin melihat ringkasan isi (invoice, transaksi, klien, anggota) lalu mengetik nama perusahaan persis; nama divalidasi di server.

Penjaga untuk semua aksi: izin `manage companies`, sasaran harus satu organisasi (lain → 403), dan bukan perusahaan yang sedang dibuka (403). Tanpa migrasi dan tanpa permission baru.

Ringkasan lengkap dan semua screenshot: [`docs/pr/2026-12-03-kelola-perusahaan/README.md`](docs/pr/2026-12-03-kelola-perusahaan/README.md).

## Urutan hapus permanen

| # | Langkah | Bila gagal |
|---|---|---|
| 1 | Cadangkan ke `storage/app/backups/hapus-<slug>-<waktu>/`: dump database (gzip), `pusat-<slug>.json` berisi semua baris pusat yang akan dihapus | Folder parsial dibuang, **tidak ada yang berubah** |
| 2 | Verifikasi dump: gzip dibaca sampai habis tanpa galat dan harus diakhiri penanda `-- Dump completed` | Sama: batal total |
| 3 | Satu transaksi pusat: hapus keanggotaan, peran dan izin per perusahaan, notifikasi, masukan, lalu baris perusahaan | Rollback: **tidak ada yang berubah** |
| 4 | Setelah commit: database perusahaan di-drop | Perusahaan sudah hilang dari daftar, database **masih utuh** di server; pesan menyebut nama database dan lokasi cadangan |
| 5 | Folder unggahan dipindahkan ke folder cadangan (bukan dihapus), lalu dicatat ke log | Hanya dicatat di log |

Folder `hapus-*` tidak dibuang otomatis oleh `central:backup`; admin menghapusnya sendiri bila sudah tidak perlu.

## Sebelum → sesudah

Data contoh dari lingkungan QA terisolasi.

| Sebelum | Sesudah |
|---|---|
| ![Daftar perusahaan sebelum](docs/pr/2026-12-03-kelola-perusahaan/screens/01-sebelum.webp) | ![Daftar perusahaan sesudah: lencana status dan menu aksi](docs/pr/2026-12-03-kelola-perusahaan/screens/05-setelah-nonaktif.webp) |

| Dialog hapus: perusahaan berisi data | Dialog hapus: perusahaan kosong |
|---|---|
| ![Dialog hapus dengan ringkasan isi](docs/pr/2026-12-03-kelola-perusahaan/screens/07-dialog-hapus-berisi.webp) | ![Dialog hapus perusahaan kosong](docs/pr/2026-12-03-kelola-perusahaan/screens/09-dialog-hapus-kosong.webp) |

![Cadangan gagal: penghapusan dibatalkan](docs/pr/2026-12-03-kelola-perusahaan/screens/12-cadangan-gagal-batal.webp)

## Pengujian

- `CompanyControllerTest` (27 tes): ketiga aksi, nama salah, lintas organisasi, perusahaan yang sedang dibuka, status tidak memenuhi syarat, tanpa izin, isi cadangan JSON.
- `tests/Tenancy/HapusPerusahaanTest` (16 tes, suite TenancyReal, database sungguhan): database benar-benar di-drop, unggahan dipindah, empat bentuk cadangan rusak membatalkan penghapusan, transaksi pusat gagal tidak mengubah apa pun, drop gagal menyisakan database utuh, konteks perusahaan pulih setelah aksi, `central:backup` tetap mencakup perusahaan nonaktif.
- Tinjauan keamanan terpisah atas jalur hapus; kelima temuannya sudah diperbaiki di commit terakhir.
- `npm run i18n:check` 0 galat, `npm run types`, `npm run build`, Pint.

## Catatan

- `DatabaseDumper` diekstrak dari `central:backup` agar dipakai bersama. Perilaku backup rutin sama, kecuali satu hal: kegagalan menulis berkas (mis. disk penuh) kini dihitung sebagai backup gagal.
- Pemulihan dari cadangan dilakukan manual; langkahnya ada di `docs/module/admin-users-permissions.md`.
- Screenshot dan video panduan modul ini belum diambil ulang; teks panduannya sudah diperbarui.
- Belum diuji di tema gelap dan lebar ponsel.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
