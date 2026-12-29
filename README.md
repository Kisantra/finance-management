# Finance Management

Aplikasi manajemen keuangan untuk konteks bisnis Indonesia (NPWP/PKP, Terbilang, Rupiah): invoice, pembayaran, kas & bank, arus kas, laporan laba rugi, sampai reimbursement dan permintaan dana.

- **Stack:** Laravel 12 + Inertia.js 3 + React 18 (TypeScript, shadcn/ui, Tailwind CSS 4). Blade hanya dipakai untuk template PDF.
- **Multi-perusahaan:** satu database per perusahaan (stancl/tenancy). Semua halaman modul ber-prefix `/c/{slug-perusahaan}`; akun, peran, dan daftar perusahaan ada di database pusat.
- **Multi bahasa:** Indonesia, English, 中文 (PDF, Excel, dan terbilang selalu Bahasa Indonesia).
- **Mata uang:** disimpan sebagai integer rupiah; tagihan USD opsional per perusahaan.

## Modul

| Modul | Isi singkat |
|-------|-------------|
| Invoice & Pembayaran | Invoice, Debit Note, item, diskon, pajak, pembayaran, PDF/Excel |
| Recurring Invoice | Template berulang, draft bulanan, analitik |
| Klien & Layanan | Master data klien (individu/perusahaan) dan layanan |
| Kas & Bank | Rekening bank dan kas tunai/kas kecil, saldo terhitung, transaksi |
| Arus Kas | Pemasukan, pengeluaran, pendanaan, transfer & penyesuaian, kotak jurnal |
| Laporan Laba Rugi | Basis kas, pengelompokan kategori |
| Reimbursement & Permintaan Dana | Alur draft → pending → disetujui → dibayar/dicairkan |
| Utang & Piutang | Pinjaman perusahaan dan piutang (debitur user atau klien) |
| Notifikasi & Feedback | Notifikasi dalam aplikasi, laporan bug/masukan |
| Pengaturan & Administrasi | Profil perusahaan, penomoran invoice, template PDF, pengguna, izin & peran, perusahaan |
| Koneksi Claude & Fitur AI | Server MCP hanya baca untuk Claude; fitur AI lewat satu pintu `AiGateway` |

Penjelasan lengkap tiap modul ada di [`docs/module/`](docs/module/README.md).

## Menjalankan secara lokal

**Prasyarat:** PHP 8.3 atau lebih baru (CI memakai 8.4) dengan ekstensi umum Laravel plus `sodium`, Composer 2, Node.js 22 + npm, dan MySQL (tes juga memakai MySQL).

```bash
composer install
npm install
cp .env.example .env
php artisan key:generate
```

Isi `DB_*` di `.env` dengan database MySQL kosong untuk database pusat. User MySQL harus boleh membuat database baru, karena setiap perusahaan mendapat database sendiri (berawalan `TENANCY_DB_PREFIX`). Lalu:

```bash
php artisan migrate                  # database pusat
php artisan db:seed --class=MasterPermissionSeeder
php artisan central:bootstrap        # organization, admin pertama, dan (opsional) perusahaan pertama
php artisan tenants:migrate          # migrasi bisnis ke database tiap perusahaan
composer dev                         # server + antrean + Vite sekaligus
```

`central:bootstrap` menanyakan data organization dan admin yang belum diberikan. Sandi dimasukkan melalui prompt tersembunyi.

Untuk database contoh baru yang hanya dipakai pada server loopback, jalankan `php artisan central:bootstrap --akun-qc` untuk membuat admin `admin@gmail.com` dengan sandi `password`. Opsi ini memerlukan `APP_ENV=local`, `development`, atau `testing` dengan `APP_URL` dan host MySQL/MariaDB loopback. Pengujian juga mendukung SQLite in-memory. Gunakan `--email` untuk alamat contoh lain. Perintah akan meminta sandinya jika `--password` tidak diberikan. Panduan penyiapan dua perusahaan contoh tersedia di [pengarahan QC](docs/qa/PENGARAHAN-QC.md).

Perusahaan lain bisa ditambah dari menu Administrasi › Perusahaan. Setelah masuk, lengkapi Profil Perusahaan agar perusahaan bisa dipakai.

## Tes dan pemeriksaan

```bash
php artisan test                     # tes PHPUnit
./vendor/bin/pint                    # format kode PHP
npm run types                        # pemeriksaan tipe TypeScript
npm run i18n:check                   # pemindai multi bahasa, harus 0 galat
npm run build                        # build produksi
```

## Design system Obsidian

Baca [panduan desain](docs/DESIGN.md) dan [katalog komponen](docs/design-system/README.md). Aplikasi dan playground berbagi [token tema](resources/design-system/tokens.css). Setelah `npm ci`, jalankan `npm run playground` untuk membuka [katalog lokal](http://127.0.0.1:5199/).

## Deploy

Jalankan `composer run deploy` dari folder aplikasi di VPS. Perintah ini menjalankan `deploy/deploy.sh` yang memilih mode instalasi baru, konversi server lama, atau pembaruan rutin. Lihat [panduan deploy](deploy/README.md) untuk persiapan server dan opsi perintah.

## Dokumentasi

| Untuk | Lihat |
|-------|-------|
| Memulai sesi agen dan memilih skill proyek | [`AGENTS.md`](AGENTS.md) |
| Konvensi kode, design system, katalog komponen, aturan multi bahasa | [`.agents/README.md`](.agents/README.md) |
| Cara kerja tiap modul dan peta alur data lintas modul | [`docs/module/README.md`](docs/module/README.md) |
| Indeks seluruh dokumentasi | [`docs/README.md`](docs/README.md) |
| Panduan pengguna (publik, tanpa login) | halaman `/panduan` di aplikasi |
| Sumber panduan dan video tutorial (Remotion) | folder [`resources/video/`](resources/video/), `npm run video` membuka Remotion Studio |
