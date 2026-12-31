# Modul: Admin — Users & Permissions/Roles

> Modul administrasi untuk mengelola akun pengguna (CRUD + bulk delete, status aktif/nonaktif, assign role) dan sistem izin berbasis **Spatie Permission 6** (toggle permission per role, sync per modul, sync semua, CRUD role dengan icon). Route prefix `/admin` dengan nama route `admin.*`. Halaman user digate permission `manage users`; halaman permission digate `view permissions` (baca) dan `manage permissions` (mutasi).

## Akses rekening dan transaksi

Di **Administrasi → Pengguna**, buka **Tambah Pengguna** atau **Ubah pengguna**. Pengelola dengan izin `manage users` yang akses rekening dan transaksinya tidak dibatasi dapat mengatur orang lain di perusahaan yang sedang dibuka. Akun platform terlindungi dan akun sendiri tidak dapat diberi batas melalui formulir ini.

| Pilihan | Dampak |
| --- | --- |
| Semua rekening | Semua rekening dan kas di perusahaan ini, termasuk akun yang ditambahkan kemudian. |
| Pilih rekening | Hanya ID yang dipilih. Tanpa centang berarti tidak ada akses. Pengguna ini tidak dapat menambah rekening sendiri. |
| Semua transaksi | Semua pencatat dalam rekening yang boleh diakses. |
| Buatan sendiri | Hanya transaksi bank dan pembayaran invoice dengan `created_by` pengguna tersebut. Transaksi lama tanpa pencatat dan transaksi yang hanya diedit pengguna tidak ikut tampil. |

Pilihan ini membatasi izin peran yang sudah ada. Pengaturan disimpan di kolom JSON pusat `company_user.transaction_access` per keanggotaan. Nilai kosong pada kolom atau formulir lama mempertahankan perilaku sebelumnya. Di dalam JSON, `accounts: null` berarti semua rekening dan `accounts: []` berarti tidak ada rekening. Melepas keanggotaan menghapus pengaturan perusahaan itu. Saat menambahkan pengguna ke beberapa perusahaan, buka setiap perusahaan untuk mengatur aksesnya masing-masing.

Saldo awal dan akhir mencakup seluruh mutasi rekening yang diizinkan. Pengguna tetap bisa mengetahui perubahan saldo meskipun sebagian transaksi tidak ditampilkan. Dokumen bisnis seperti invoice dan pengajuan tetap mengikuti izin modulnya. Cakupan rincian rekening, transaksi, pembayaran, dan ekspor mengikuti aturan ini. Perubahan berlaku pada permintaan berikutnya.

Jalankan migrasi pusat sebelum menggunakan fitur ini. Uji regresi ada di `tests/Feature/Admin/UserControllerTest.php`.

## Izin modul opsional

Tiga izin [Laporan Pertambangan](mining.md) hanya tampil jika modul aktif untuk perusahaan yang sedang dibuka. Jumlah izin per peran dan tindakan massal hanya mencakup izin yang terlihat. Menonaktifkan modul menyembunyikan izinnya dan mempertahankan pengaturan lama. Administrator Platform mengatur aktivasi melalui [Kelola Fitur Perusahaan](company-features.md). Operator lama dapat memakai **Administrasi › Perusahaan** sesuai lingkup organisasinya. Pemberian izin kepada peran tidak mengaktifkan modul.

## Platform Admin

**Platform Admin › Fitur perusahaan** (`/platform/features`) mengelola aktivasi fitur lintas perusahaan. **Akses platform** (`/platform/admins`) memberi atau mencabut akses untuk pengguna aktif dari database pusat. Pengguna yang menjadi Platform Admin tanpa keanggotaan perusahaan langsung diarahkan ke panel pusat setelah login. Untuk membuka halaman bisnis suatu perusahaan, pengguna tetap memerlukan keanggotaan perusahaan dan izin Spatie yang berlaku.

Akses pusat yang didelegasikan disimpan dalam `platform_access_grants`. Middleware `EnsurePlatformAdmin` memeriksa akses dan status akun untuk setiap permintaan panel pusat. Perubahan akses diserialkan lewat baris pengunci pusat dan masuk ke `platform_audit_events` dalam transaksi yang sama. Pencabutan grant Platform Admin aktif terakhir memerlukan Pemilik Sistem yang aktif. Akun yang masih punya akses pusat dilindungi dari perubahan data atau penghapusan melalui **Administrasi › Pengguna**, termasuk hapus massal. Pengguna tetap bisa mengubah profil dan sandinya sendiri, dan harus mencabut akses pusatnya sebelum menghapus akun.

Operator server dapat mengelola grant Platform Admin lewat `central:platform-admin grant <email-atau-id>`. Perintah menampilkan identitas akun untuk dikonfirmasi. Rincian grant dan migrasi operator lama ada di [panduan deploy](../../deploy/README.md#akses-platform-admin).

## Pemilik Sistem

Satu akun aktif dapat memegang kepemilikan untuk seluruh instalasi. Pemilik dapat mengelola Platform Admin, membuka semua perusahaan aktif, dan memakai izin Spatie yang terdaftar pada konteks perusahaan. Peran dan keanggotaan perusahaan tetap mengikuti penetapan yang sudah ada. Isolasi data, status perusahaan, konfigurasi modul, dan aturan status transaksi tetap berlaku. Akses kepemilikan dicabut segera saat dialihkan. Akses yang diberikan secara terpisah, seperti peran anggota atau grant Platform Admin, tetap mengikuti penetapan masing-masing.

### Mengaktifkan dan mengalihkan kepemilikan

1. Pada instalasi baru, akun awal dari walkthrough atau `central:bootstrap` menjadi Pemilik Sistem. Pada instalasi yang sudah memiliki akun, operator server menerbitkan tautan aktivasi sekali pakai melalui proses deploy atau `central:system-owner issue-claim`. Tautan berlaku 24 jam dan dapat diganti oleh operator sebelum digunakan.
2. Buka tautan dari operator. Pilih **Masuk** bila diminta. Periksa nama dan email akun yang akan menerima kepemilikan. Pilih **Masuk dengan akun lain** bila akun yang tampil berbeda. Pilih **Aktifkan kepemilikan** untuk menyelesaikannya dan membuka dasbor.
3. Di panel **Platform Admin**, buka **Kepemilikan Sistem** untuk melihat akun pemilik dan **Riwayat kepemilikan**. Pilih **Alihkan kepemilikan**, cari penerima berdasarkan nama atau email, dan pilih akun aktif yang sesuai.
4. Periksa nama dan email pemilik baru, masukkan kata sandi akun Anda, lalu pilih **Alihkan kepemilikan**. Pemilik baru langsung mendapatkan akses. Mantan pemilik diarahkan menurut akses yang masih dimiliki, atau kembali ke halaman masuk bila akunnya tidak memiliki akses tersisa.
5. Jika pemilik tercatat sudah tidak aktif atau akunnya tidak lagi tersedia, operator server dapat menjalankan `central:system-owner recover <email-atau-id>` dan mengonfirmasi akun pengganti yang aktif. Pemulihan tercatat dalam riwayat.

### Rute dan penyimpanan

| Rute | Fungsi |
|---|---|
| `GET /platform/claim` | Menampilkan status sesi dan identitas akun setelah login. Tautan aktivasi membawa token dalam fragmen browser. |
| `POST /platform/claim/stage` | Memvalidasi token dengan CSRF dan pembatasan permintaan, lalu menyimpan digest di sesi. |
| `GET /platform/claim/continue` dan `POST /platform/claim/switch-account` | Mengarahkan kembali ke konfirmasi setelah login atau ganti akun. |
| `POST /platform/claim` | Mengonsumsi klaim sekali pakai setelah konfirmasi oleh akun aktif. |
| `GET /platform/ownership` | Pemilik saat ini dan riwayat dari terbaru ke terlama. |
| `GET /platform/ownership/candidates?search={teks}` | Maksimal 12 akun pusat aktif yang cocok dengan nama atau email, selain pemilik. |
| `POST /platform/ownership/transfer` | Mengalihkan kepemilikan setelah memverifikasi kata sandi pemilik saat ini. |

Penetapan disimpan di baris tunggal `platform_access_state`. Klaim, pengalihan, dan pemulihan memakai pengunci akses pusat dan mencatat peristiwa di `platform_audit_events` pada transaksi yang sama. Akun pemilik dilindungi dari perubahan melalui Manajemen Pengguna maupun penghapusan profil. Sistem mengecek kepemilikan setiap kali membuka halaman, mencari penerima, atau mengirim pengalihan.

## Tabel Database

| Tabel | Kolom penting | Keterangan |
|-------|---------------|------------|
| `users` | `name`, `email`, `password`, `phone_number`, `status` enum(`active`,`inactive`), `locale`, `email_verified_at` | Akun pengguna. `status` dicek via `User::isActive()`. |
| `roles` | `name`, `icon`, `guard_name` | Tabel Spatie + kolom custom `icon` (nama icon lucide, mis. `shield-check`). |
| `permissions` | `name`, `guard_name` | Format nama: `"{aksi} {modul}"`, mis. `view invoices`, `manage users`. |
| `model_has_roles` | `company_id`, `role_id`, `model_type`, `model_id` | Pivot user ↔ role (Spatie), **scoped per perusahaan** — PK komposit dimulai `company_id`. |
| `model_has_permissions` | `company_id`, `permission_id`, `model_type`, `model_id` | Pivot permission langsung ke user (tidak dipakai aplikasi — semua lewat role). |
| `role_has_permissions` | `permission_id`, `role_id` | Pivot role ↔ permission (tidak ter-scope team). |

## Multi-Tenancy: Spatie Teams (sejak 2026-08-11)

Fitur **teams** Spatie AKTIF dengan `team_foreign_key = company_id` (**string** — mengikuti `companies.id` yang berupa slug, mis. `kisantra`). Konsekuensi yang wajib dipahami:

- **Role bersifat GLOBAL** (`roles.company_id = NULL`) — definisi role & permission sama untuk semua perusahaan. **Assignment role per (user, perusahaan)** — Budi bisa `finance manager` di PT A sekaligus `staff` di PT B.
- **Konteks team WAJIB di-set sebelum permission check / assignRole.** Di HTTP ini otomatis: middleware `app/Http/Middleware/SetPermissionsTeam.php` (terdaftar sebelum `HandleInertiaRequests` di `bootstrap/app.php`) membaca `tenant()` (routing `/c/{company}`, Tahap 2) dengan fallback keanggotaan pertama user (`company_user`). Di seeder/job/command: panggil `setPermissionsTeamId()` manual — tanpa konteks, `assignRole` GAGAL (kolom `company_id` NOT NULL di pivot).
- **Membuat role global** di kode: `setPermissionsTeamId(null)` dulu (pola di `MasterPermissionSeeder`).
- **Keanggotaan perusahaan** hidup di pivot `company_user` (user_id, company_id) — TANPA kolom role; role selalu dari Spatie teams. `UserController@store` otomatis meng-attach user baru ke perusahaan aktif admin pembuatnya.
- Di test, `Tests\TestCase::setUp()` men-set team default `test-company`; test isolasi lihat `tests/Feature/CompanyPermissionIsolationTest.php`.
- Impor user deployment lama: `php artisan central:import-users {connection} --organization= --company=` (`app/Services/CentralUserImportService.php`, idempoten). **ID user lama dipertahankan** karena data bisnis di database perusahaan menyimpan ID user (pemilik/penyetuju reimbursement, fund request, receivable); bentrok ID → impor dibatalkan sebelum menulis apa pun. Dipakai otomatis oleh `composer run deploy`.

### Provisioning Perusahaan (`/admin/companies`, sejak Tahap 4)

Halaman **Perusahaan** (menu **Administrasi › Perusahaan**, permission baru `manage companies`,
admin only — migration `2026_08_11_120000_add_manage_companies_permission_to_roles.php`) untuk
membuat perusahaan baru di organization admin yang login, sekaligus panel "siapa bisa membuka
perusahaan mana" (redesign Obsidian 5 Nov 2026):

- **Kartu per perusahaan**: status, `/c/{slug}`, singkatan, tanggal dibuat, dan anggota beserta
  **peran di perusahaan itu** (tombol *Lihat siapa saja*). Peran dibaca `peranAnggota()` dalam
  satu query ke pivot `model_has_roles` lintas team — relasi `roles` Spatie terikat team AKTIF,
  jadi tidak bisa dipakai untuk perusahaan lain. Anggota tanpa baris peran tampil *Tanpa peran*.
- **Menu aksi (•••) per kartu** untuk perusahaan yang bukan sedang dibuka: *Nonaktifkan* (hanya dari
  `active`), *Aktifkan kembali* (hanya dari `inactive`), *Hapus permanen* (hanya `inactive`/`failed`).
  Jika database tersedia, dialog **Hapus permanen** menampilkan empat `StatsCard` berisi jumlah invoice, transaksi, klien, dan anggota sebelum konfirmasi nama. Lihat bagian "Nonaktifkan, aktifkan kembali, hapus permanen" di bawah.
- Tombol **Buka perusahaan** hanya untuk perusahaan aktif yang penggunanya anggota (`is_member`);
  bukan anggota → `EnsureUserBelongsToCompany` menjawab 403, jadi tombolnya tidak ditawarkan.
- Pemberian akses tetap lewat **Pengguna** (edit user → centang perusahaan, lihat bagian
  Tambah/Edit User); kartu *Mengatur siapa yang bisa masuk* menautkan ke sana. Pilihan
  perusahaan di formulir Pengguna baru muncul bila organization punya > 1 perusahaan.
- **Dialog Perusahaan baru**: kode URL & singkatan disarankan dari nama (`lib/company-name.ts`,
  dipakai juga walkthrough `/setup`) sampai admin mengubahnya sendiri. Panel pratinjau dirakit di
  browser dari prop `preview` (`databasePrefix`/`databaseSuffix` = `config('tenancy.database.*')`,
  `invoiceFormat`/`invoicePadding` = `InvoiceNumberService::DEFAULT_*`): alamat, nomor invoice
  pertama, nama database, akses awal, kuota; plus lima langkah yang terjadi (tiga otomatis: DB,
  data awal `TenantDatabaseSeeder`, pembuat jadi admin; dua oleh admin: profil wajib, beri akses).
  Selama provisioning dialog tidak bisa ditutup (prosesnya sinkron). Sukses → tampilan *siap*
  dengan *Buka perusahaan* (muat ulang penuh ke `/c/{slug}/dashboard`, gerbang profil
  mengambil alih) dan *Buka Pengguna*.

1. Form: nama, **kode URL/slug (permanen — menjadi `/c/{slug}`, nama DB `tenant_{slug}`,
   path storage)**, **singkatan** (kode `{PT}` nomor invoice; awal profil, bisa diubah di
   Profil Perusahaan dan disamakan balik ke `companies.abbreviation`).
   Validasi slug: regex `^[a-z0-9]+(-[a-z0-9]+)*$`, unik. Kuota organization dicek
   (`Organization::hasReachedCompanyQuota()`).
2. `Company::create()` → pipeline SINKRON: CreateDatabase → MigrateDatabase →
   SeedDatabase (`TenantDatabaseSeeder`) → **`App\Jobs\MarkCompanyActive`** (status → `active`).
   Gagal di tengah → status **`failed`** + tombol **Coba Ulang** (drop DB setengah jadi →
   hapus baris tanpa event → create ulang). Pembuat otomatis jadi anggota + role `admin`
   di perusahaan baru (`grantCreatorAccess`). Profil perusahaan baru berisi nama & singkatan
   dari form, sisanya `-`; gerbang `EnsureCompanyProfileComplete` memaksa admin
   melengkapinya saat perusahaan pertama kali dibuka (lihat settings.md).
4. Prasyarat server: user MySQL aplikasi boleh `CREATE` untuk `tenant\_%` (runbook §G.1);
   tanpa itu provisioning gagal dan perusahaan berstatus `failed`.
3. File: `app/Http/Controllers/Admin/CompanyController.php`,
   `app/Http/Requests/Admin/StoreCompanyRequest.php`,
   `app/Services/CompanyLifecycleService.php`, `app/Services/DatabaseDumper.php`,
   `app/Services/TenantMigrator.php`, `app/Http/Requests/Admin/DestroyCompanyRequest.php`,
   `resources/js/pages/admin/companies/index.tsx`;
   test `tests/Feature/Admin/CompanyControllerTest.php` (termasuk
   `test_index_reads_each_members_role_per_company`: peran per perusahaan + `is_member`).

#### Nonaktifkan, aktifkan kembali, hapus permanen

Logika ada di `App\Services\CompanyLifecycleService`; controller `CompanyController`
(`deactivate`, `activate`, `summary`, `destroy`), rute di grup `can:manage companies`
(`POST …/{targetCompany}/deactivate|activate`, `GET …/summary`, `DELETE …/{targetCompany}`).
Tanpa permission baru dan tanpa migrasi: memakai `manage companies` + kolom `companies.status`.

Penjaga untuk ketiga aksi: izin `manage companies`; perusahaan sasaran satu `organization_id`
dengan pengguna (lain → 403, seperti `retry`); sasaran bukan perusahaan yang sedang dibuka
(`{company}` di URL → 403). Kegagalan aturan bisnis (status tidak memenuhi syarat, migrasi gagal,
cadangan gagal) kembali sebagai error `company` di sesi dan tampil sebagai toast.

| Aksi | Dari status | Efek |
|---|---|---|
| **Nonaktifkan** | `active` | Status → `inactive`. Data dan keanggotaan (`company_user`, peran per perusahaan) TIDAK disentuh, jadi akses pulih saat diaktifkan kembali. `EnsureUserBelongsToCompany` menolak (403 "Perusahaan ini sedang tidak aktif."); `ChooseCompanyController`, `GroupOverviewService`, pengalih perusahaan (`HandleInertiaRequests`) dan Koneksi Claude hanya memuat `status = active`. |
| **Aktifkan kembali** | `inactive` | `TenantMigrator` menjalankan `tenants:migrate` untuk perusahaan itu LEBIH DULU, baru status → `active`. Perlu karena `central:deploy-migrate` melewati perusahaan non-aktif (`SKIPPED status: inactive`), sehingga database yang tertidur selama rilis bisa tertinggal skema. Database hilang atau migrasi gagal → status tetap `inactive` + pesan; database yang hilang TIDAK dibuatkan baru. Migrasi berjalan SINKRON di request web (perusahaan berskema jauh tertinggal bisa memakan waktu), dan konteks perusahaan yang sedang dibuka dipulihkan setelahnya. |
| **Hapus permanen** | `inactive`, `failed` | Lihat urutan di bawah. |

`central:backup` tetap mencadangkan perusahaan non-aktif: `collectDatabases()` membaca SEMUA baris
`companies` tanpa menyaring status (dibuktikan `HapusPerusahaanTest::test_cadangan_rutin_tetap_mencakup_database_perusahaan_nonaktif`).

**Hapus permanen** (dialog `Dialog` + `Input`): admin mengetik nama perusahaan persis; divalidasi di
server oleh `DestroyCompanyRequest` (`confirm_name` harus `===` `companies.name`; spasi di ujung dibuang
middleware `TrimStrings`). Dialog memuat ringkasan isi dari `GET …/summary` (jumlah invoice, transaksi bank,
klien, anggota; `database: false` untuk perusahaan `failed` tanpa database). Urutannya dirancang
"bila gagal di tengah, data tersisa":

1. **Cadangan** ke `storage/app/backups/hapus-{slug}-{Y-m-d_His}/`: `{nama-database}.sql.gz`
   (`DatabaseDumper`, mysqldump yang sama dengan `central:backup`; dilewati bila database memang tidak ada)
   + `pusat-{slug}.json` (baris pusat yang akan dibersihkan, termasuk `role_has_permissions` peran khusus).
   Dump DIVERIFIKASI (`DatabaseDumper::verifikasi`): gzip dibaca ulang sampai habis tanpa galat dan harus
   diakhiri penanda `-- Dump completed` mysqldump; gzip kosong/terpotong/tanpa penanda = gagal. Kegagalan
   `gzwrite`/`gzclose` (disk penuh) juga menggagalkan dump (berlaku pula untuk `central:backup`). Gagal →
   folder parsial dibuang, BATAL, tidak ada yang dihapus. Folder `hapus-…` (berisi dump dan unggahan)
   TIDAK ikut dibuang otomatis oleh `central:backup` (pola prune-nya `Y-m-d_His`) — sengaja; admin
   menghapusnya sendiri bila sudah tidak diperlukan.
2. **Satu transaksi pusat**: bersihkan baris pusat (`company_user`, `model_has_roles` &
   `model_has_permissions` (kolom `company_id` = slug), `roles` milik perusahaan itu (+ `role_has_permissions`),
   `app_notifications`, `feedbacks`) DAN hapus baris `companies` (tanpa event). Gagal → rollback, TIDAK ada
   yang berubah (perusahaan, anggota, peran, database utuh), pesan menyatakan itu + lokasi cadangan.
   Notifikasi/umpan balik ikut dibersihkan (isinya ada di JSON) supaya slug yang dipakai ulang kelak
   tidak mewarisinya.
3. **Drop database SETELAH commit** (`Jobs\DeleteDatabase` dipanggil eksplisit; DROP DATABASE adalah DDL
   dengan commit implisit, jadi tidak boleh di dalam transaksi). Nama database SELALU
   `$company->database()->getName()`, diambil sebelum baris dihapus. Perusahaan `failed` tanpa database
   melewati langkah ini. Bila drop gagal, baris perusahaan sudah hilang tetapi database tetap utuh
   (yatim, terdeteksi `central:backup`), pesan menyebut namanya + lokasi cadangan, dan `Log::critical` dicatat.
4. **Folder unggahan** `storage/tenant{slug}` DIPINDAHKAN ke `…/hapus-{slug}-…/unggahan/` (bukan dihapus;
   rename, cadangannya salin+hapus). Gagal hanya dicatat. `storageRoot()` membuang sufiks perusahaan yang
   sedang dibuka karena `storage_path()` di request `/c/{company}` menunjuk `storage/tenant{slug}`.
5. Catatan log (level notice, `Perusahaan dihapus permanen`): slug, pengguna (id & nama), waktu, folder
   cadangan, database yang dibuang. Tanpa rahasia.

**Memulihkan** (manual, oleh pengembang): `gunzip < …sql.gz | mysql <database baru>`, isi ulang baris `companies`
+ baris pusat dari JSON, kembalikan folder `unggahan` ke `storage/tenant{slug}`. Tidak ada tombol pulihkan.
Kuota organization berkurang saat perusahaan dihapus (kuota menghitung baris `companies`, termasuk `inactive`).

Tes: `tests/Feature/Admin/CompanyControllerTest.php` (alur, penjaga, lintas organisasi, nama salah, status,
perusahaan dibuka) dan `tests/Tenancy/HapusPerusahaanTest.php` (database sungguhan di-drop, folder dipindah,
cadangan gagal/kosong membatalkan semuanya, aktifkan kembali menyusul migrasi, `central:backup` mencakup
nonaktif).

**⚠ Invarian validasi lintas-database:** rule `unique:`/`exists:` yang menunjuk tabel
CENTRAL (users, companies) WAJIB diprefix koneksi central — `unique:mysql.users` — karena
di dalam konteks tenant, koneksi default validator menunjuk DB perusahaan. Sudah diterapkan
di StoreUserRequest/UpdateUserRequest/BulkDestroyUserRequest/StoreCompanyRequest.

## Struktur Permission — Sumber Kebenaran: `MasterPermissionSeeder`

File `database/seeders/MasterPermissionSeeder.php` adalah **sumber kebenaran** struktur permission. Seeder berjalan 4 tahap: (1) buat/update 3 role bawaan, (2) buat semua permission (idempoten via `firstOrCreate`) sekaligus **menghapus permission usang** hasil pemecahan cash-flow (`view transactions`, `view cash-flow`, dll.), (3) sync permission ke role, (4) pastikan minimal ada satu user admin (jika kosong, user pertama otomatis di-assign role admin).

Konvensi nama permission = `aksi + spasi + modul`. Modul dan aksinya:

| Modul | Permissions |
|-------|-------------|
| Dashboard | `view dashboard` |
| Clients / Services / Invoices / Payments / Bank Accounts | `view` / `create` / `edit` / `delete` per modul |
| Cash Flow (dipecah per tab) | `view/create/edit/delete income`, `... expense`, `... transfer` |
| Recurring Invoices | CRUD + `publish recurring-invoices` |
| Categories | `view categories`, `manage categories` |
| Reimbursements | CRUD + `approve reimbursements`, `pay reimbursements` |
| Fund Requests | CRUD + `approve fund requests`, `disburse fund requests` |
| Loans | CRUD + `pay loans` |
| Receivables | CRUD + `approve receivables`, `pay receivables` |
| Permission Mgmt | `view permissions`, `manage permissions` |
| User Mgmt | `manage users` (satu-satunya permission modul ini — tidak ada `view users`) |
| Feedbacks | CRUD + `respond feedbacks`, `manage feedbacks` |
| Reports | `view profit-loss` |
| PDF Templates | `manage pdf templates` |
| Invoice Settings | `manage invoice settings` (format penomoran invoice) |
| Koneksi Claude | `use claude` — menghubungkan Claude ke data keuangan (MCP, hanya baca); bawaan admin & finance manager. Lihat [koneksi-claude.md](koneksi-claude.md) |

### 3 Role Bawaan & Filosofinya

| Role | Icon | Filosofi |
|------|------|----------|
| `admin` | `shield-exclamation` | Akses penuh — **selalu semua permission**: `central:sync-admin-permissions` (dipanggil `deploy.sh` tiap rilis dan saat cutover) memberi permission baru apa pun ke admin. Toggle/sync di halaman Izin & Peran **ditolak** untuk admin (`PermissionController::tolakJikaAdmin`), dan nama `admin` tidak bisa diganti (`RoleController::update`) — banyak kode mencari role bernama `admin` (akses pembuat perusahaan, impor user). Mencegah admin mengunci dirinya sendiri keluar dengan mencabut `manage permissions`. Test: `AdminSelaluSemuaIzinTest`. |
| `finance manager` | `banknotes` | 69 dari 75 permission: operasional keuangan (invoice, payment, cash flow, approve/pay/disburse) **tanpa manajemen user & permission** — hanya `view permissions`, tidak dapat `manage users`, `manage permissions`, `manage pdf templates`. Juga tidak bisa `delete clients`/`delete services`/`delete reimbursements`. |
| `staff` | `user` | 21 permission: dashboard, lihat/buat/edit klien (tanpa hapus), lihat layanan, lihat & buat invoice, kelola reimbursement/fund request/feedback miliknya, lihat & ajukan receivable. Tanpa approve/pay, tanpa bank-accounts/cash-flow, tanpa laporan. |

## Fitur

### Daftar & Statistik User (`GET /admin/users`)

**Alur step-by-step:**
1. User membuka menu Administrasi → Pengguna; sidebar (`resources/js/layouts/sidebar.tsx`) hanya menampilkan menu jika user punya `manage users` (menu **Izin & Peran** butuh `view permissions`).
2. Request `GET /admin/users` melewati middleware `can:manage users` (`routes/web.php` ±baris 520).
3. `UserController::index()` membangun query dengan filter `search` (whereAny name/email/phone_number), `role` (whereHas roles), `status`, sorting, dan paginasi (`per_page` default 10).
4. Controller menghitung stats: total, active, inactive, jumlah admin, jumlah finance manager.
5. Respons `Inertia::render('users/index', [...])` → halaman React `resources/js/pages/users/index.tsx` menampilkan tabel (bukan `DataTable`) + 4 StatsCard (Total Pengguna, Pengguna Aktif, Administrator, Finance Manager); filter **Peran**, **Status**, dan kotak **Cari nama, email, atau telepon...**.

**Penjelasan kode** (`app/Http/Controllers/Admin/UserController.php`):

```php
$users = User::query()
    ->with('roles')
    ->when($search, fn (Builder $q) => $q->whereAny(
        ['name', 'email', 'phone_number'], 'like', '%'.trim($search).'%'
    ))
    ->when($role, fn (Builder $q) => $q->whereHas('roles', fn ($qr) => $qr->where('name', $role)))
    ->when($status, fn (Builder $q) => $q->where('status', $status))
    ->orderBy($sort, $direction)
    ->paginate($perPage)
```

Setiap baris di-`through()` menjadi payload ringkas berisi `role` (role pertama), `role_icon`, `initials` (dari `User::initials()`), dan flag `is_current` (`$user->id === auth()->id()`) yang dipakai frontend untuk menonaktifkan tombol hapus akun sendiri.

### Tambah User (`POST /admin/users`)

**Alur step-by-step:**
1. Admin klik "Tambah Pengguna" di halaman index → dialog form terbuka.
2. Request `POST /admin/users` → middleware `can:manage users` + `$this->authorize('manage users')` di controller (dobel proteksi).
3. Validasi via `StoreUserRequest` (`app/Http/Requests/Admin/StoreUserRequest.php`): `name` required, `email` unique, `phone_number` nullable max 20, `status` in `active,inactive`, `password` min 8 + `confirmed`, `role` harus ada di `roles.name`.
4. Mutasi DB: `User::create()` dengan `Hash::make($password)` dan `email_verified_at => now()` (user buatan admin dianggap terverifikasi), lalu `$user->assignRole($validated['role'])` menulis ke `model_has_roles`.
5. Respons `redirect()->back()` dengan flash `success` → halaman index memuat ulang data dan menampilkan toast.

**Penjelasan kode:**

```php
$user = User::create([
    'name' => $validated['name'],
    'email' => $validated['email'],
    'phone_number' => $validated['phone_number'] ?? null,
    'status' => $validated['status'],
    'password' => Hash::make($validated['password']),
    'email_verified_at' => now(),
]);

$user->assignRole($validated['role']);
```

### Edit User (`PUT /admin/users/{user}`)

**Alur step-by-step:**
1. Admin klik edit pada baris user → dialog terisi data lama.
2. `PUT /admin/users/{user}` → `can:manage users` → validasi `UpdateUserRequest` (email unique ignore id sendiri; password opsional).
3. Controller update kolom profil; password hanya di-update **jika diisi** (`! empty($validated['password'])`).
4. `$user->syncRoles([$validated['role']])` mengganti role lama dengan role baru (single-role model — setiap user hanya punya satu role efektif).
5. Redirect back + flash success.

Akun dengan grant platform dilindungi dari seluruh perubahan di endpoint ini, termasuk status dan kata sandi. Tombol edit dan hapus digantikan penanda akun terlindungi.

### Hapus User (`DELETE /admin/users/{user}`)

**Alur step-by-step:**
1. Admin klik hapus → `ConfirmDialog` variant danger.
2. `DELETE /admin/users/{user}` → `can:manage users`.
3. Guard di controller: jika `$user->id === auth()->id()` → redirect back dengan flash `error` "Anda tidak dapat menghapus akun sendiri." — **tidak ada mutasi**.
4. Selain itu `$user->delete()` (hard delete), lalu redirect back + success.

**Efek FK saat user dihapus** (didefinisikan di migrasi, berlaku juga untuk bulk delete):
- `onDelete('cascade')`: `reimbursements.user_id` (→ ikut `reimbursement_payments`), `fund_requests.user_id` (→ ikut `fund_request_items`), `feedbacks.user_id`, `app_notifications.user_id`, dan **`reimbursement_payments.paid_by`** — riwayat pembayaran reimbursement milik orang lain yang dicatat user ini ikut hilang (kolom `amount_paid` di reimbursement tidak berubah).
- `nullOnDelete`: `reimbursements.reviewed_by`, `fund_requests.reviewed_by`/`disbursed_by`, `receivables.approved_by`, `feedbacks.responded_by`.
- Tidak tersentuh: `bank_transactions` (saldo & laporan tetap), dan `receivables` dengan debtor user ini (morph tanpa FK → `debtor_name` menjadi `null`, tampil "—").
- Cascade dilakukan DB, jadi event model (mis. `deleting`) milik reimbursement/fund request **tidak** berjalan.

### Bulk Delete User (`POST /admin/users/bulk-delete`)

**Alur step-by-step:**
1. Admin mencentang beberapa baris di tabel (akun sendiri tidak bisa dicentang) lalu klik **Hapus** di bilah mengambang → konfirmasi **Hapus Semua**.
2. `POST /admin/users/bulk-delete` dengan body `{ ids: number[] }` → validasi `BulkDestroyUserRequest` (`ids.*` integer, exists di `users`).
3. Controller membuang id milik sendiri dari daftar: `array_diff($validated['ids'], [auth()->id()])`. Jika hasilnya kosong → flash error "Tidak ada pengguna yang dapat dihapus."
4. Controller menyaring anggota perusahaan aktif yang tidak punya grant platform, menghapus hasil saringan, lalu menampilkan jumlah pengguna yang terhapus.

### Halaman Permission Matrix (`GET /admin/permissions`)

**Alur step-by-step:**
1. User dengan `view permissions` (admin & finance manager) membuka Administrasi → Izin & Peran.
2. `PermissionController::index()` memuat semua role beserta `permission_ids`, `users_count`, `permissions_count`, dan icon (fallback `shield-check`).
3. Semua permission dikelompokkan per modul dengan memecah nama pada spasi pertama — kata setelah aksi menjadi nama grup (`view invoices` → grup `Invoices`).
4. Query string `?role={id}` menentukan role yang dipilih (default role pertama).
5. Render `permissions/index` (React: `resources/js/pages/permissions/index.tsx`) dengan prop `canManagePermissions` — jika `false` (finance manager), matriks bersifat read-only.
6. Tampilan: tiap kode izin (`view invoices`) ditampilkan lewat peta label berbahasa Indonesia baku (mis. "Lihat invoice") dari `resources/js/pages/permissions/izin-label.ts` (`izinLabel(kode)`; kode mentah tetap tampil kecil di bawahnya, kode yang belum terpetakan tampil apa adanya), nama grup modul lewat `modulIzinLabel()`. Pencarian mencocokkan label, kode, dan nama modul. Izin baru WAJIB ditambahkan ke peta itu bersama migrasinya/seeder.

**Penjelasan kode** (`app/Http/Controllers/Admin/PermissionController.php`):

```php
$groupedPermissions = $permissions
    ->groupBy(function (Permission $p) {
        $parts = explode(' ', $p->name, 2);
        return count($parts) > 1 ? ucwords($parts[1]) : 'Other';
    })
    ->sortKeys()
```

### Toggle Permission per Role (`POST /admin/permissions/toggle`)

**Alur step-by-step:**
1. Admin mengklik checkbox satu permission pada role terpilih.
2. `POST /admin/permissions/toggle` → middleware `can:manage permissions` + `abort_unless(...can('manage permissions'), 403)` di controller.
3. Validasi inline: `role_id` dan `permission_id` wajib dan exists.
4. Jika role sudah punya permission → `revokePermissionTo()`; jika belum → `givePermissionTo()` (mutasi `role_has_permissions`).
5. `app(PermissionRegistrar::class)->forgetCachedPermissions()` membersihkan cache Spatie, lalu `redirect()->back()` — Inertia memuat ulang matriks.

**Penjelasan kode:**

```php
if ($role->permissions->contains('id', $permission->id)) {
    $role->revokePermissionTo($permission);
} else {
    $role->givePermissionTo($permission);
}
app(PermissionRegistrar::class)->forgetCachedPermissions();
```

### Sync per Modul (`POST /admin/permissions/sync-module`)

**Alur step-by-step:**
1. Admin klik **Semua** / **None** pada header grup modul (mis. `Invoices`). Berlaku untuk seluruh permission modul itu, walau kotak **Cari permission...** sedang menyaring.
2. Body: `{ role_id, module, action: 'grant'|'revoke' }` → gate `manage permissions`.
3. Controller mencari permission yang bagian modulnya (setelah aksi) sama persis dengan `module` — query `LIKE` awal lalu difilter ulang dengan `explode` agar tepat (mis. `view invoices` cocok modul `Invoices`, `view recurring-invoices` tidak).
4. Loop `givePermissionTo` / `revokePermissionTo` untuk setiap permission modul tersebut.
5. Reset cache Spatie + redirect back.

### Sync Semua (`POST /admin/permissions/sync-all`)

**Alur step-by-step:**
1. Admin klik **Beri Semua** / **Cabut Semua** pada role terpilih → `ConfirmDialog`.
2. Body `{ role_id, action }` → gate `manage permissions`.
3. `grant` → `$role->syncPermissions(Permission::all())`; `revoke` → `$role->syncPermissions([])` (mengosongkan `role_has_permissions` untuk role itu).
4. Reset cache + redirect back.

### Hapus Permission (`DELETE /admin/permissions/{permission}`)

**Alur step-by-step:**
1. Admin menghapus sebuah permission dari sistem (bukan sekadar mencabut dari role).
2. Gate `manage permissions` → dalam `DB::transaction`: cabut permission dari **semua role** yang memilikinya, lalu `$permission->delete()`.
3. Reset cache; sukses → flash success, exception → flash error dengan pesan.

**Penjelasan kode:**

```php
DB::transaction(function () use ($permission) {
    foreach ($permission->roles as $role) {
        $role->revokePermissionTo($permission);
    }
    $permission->delete();
});
```

### CRUD Role + Icon (`POST /admin/roles`, `PUT /admin/roles/{role}`, `DELETE /admin/roles/{role}`)

**Alur step-by-step (store/update):**
1. Admin membuat/mengedit role lewat dialog di halaman permissions.
2. Gate `manage permissions` → validasi: `name` unique di `roles` (update: ignore id sendiri), `icon` harus salah satu dari konstanta `RoleController::AVAILABLE_ICONS` (37 nama icon lucide).
3. Nama disimpan lowercase (`strtolower`), `guard_name` selalu `web`.
4. Reset cache + flash success.

**Alur step-by-step (destroy):**
1. Guard 1: role `admin` dan `staff` **tidak bisa dihapus** ("Peran default ... tidak dapat dihapus"). Catatan: `finance manager` tidak masuk daftar terlindungi.
2. Guard 2: admin tidak dapat menghapus role yang sedang ia sandang sendiri.
3. Dalam transaksi: user yang masih memakai role tersebut dipindahkan ke **role fallback** = role lain dengan jumlah permission paling sedikit (atau `staff` yang dibuat baru jika tidak ada), lalu `$role->delete()`.
4. Reset cache + flash.

**Penjelasan kode** (`app/Http/Controllers/Admin/RoleController.php`):

```php
$fallbackRole = Role::withCount('permissions')
    ->where('name', '!=', $role->name)
    ->orderBy('permissions_count', 'asc')
    ->first();
...
foreach ($usersWithRole as $user) {
    $user->syncRoles([$fallbackRole->name]);
}
$role->delete();
```

### Permission Cache

Spatie meng-cache seluruh tabel permission. Setiap mutasi di controller diikuti `app(PermissionRegistrar::class)->forgetCachedPermissions()`. Jika cache tersangkut (mis. setelah seeding manual atau edit DB langsung), jalankan:

```bash
php artisan permission:cache-reset
```

### Gating UI di React — hook `useCan`

`HandleInertiaRequests::share()` membagikan `auth.permissions` (hasil `getAllPermissions()->pluck('name')`) dan `auth.roles` ke semua halaman. Hook `resources/js/hooks/use-can.ts` membungkusnya:

```ts
export function useCan() {
    const { auth } = usePage<SharedProps>().props;
    const permissions = auth?.permissions ?? [];
    const can = (permission: string) => permissions.includes(permission);
    const canAny = (perms: string[]) => perms.some((p) => permissions.includes(p));
    return { can, canAny };
}
```

Dipakai di cash-flow, bank-accounts, dll. untuk menyembunyikan menu/tombol; sidebar (`layouts/sidebar.tsx`) dan halaman `users`/`permissions` membaca `auth.permissions` (atau prop `canManagePermissions`) langsung. **Gating frontend hanya UX** — otorisasi sebenarnya tetap di middleware route + `authorize()`/`abort_unless()` backend.

### Panduan & video tutorial

1. Tombol **Tutorial** ada di header **Manajemen Pengguna** (`resources/js/pages/users/index.tsx`, di samping **Tambah Pengguna**) dan **Izin & Peran** (`resources/js/pages/permissions/index.tsx`, di samping **Tambah Peran**; Finance manager hanya melihat tombol Tutorial) — `<TutorialButton slug="users-permissions" />`. Teks panduan lengkap di `/panduan/users-permissions`.
2. Isi panduan: `resources/video/users-permissions/guide.ts` (peran Admin & Finance manager — Staff tidak punya akses; tugas tambah/edit/hapus pengguna, atur izin, tambah/hapus peran; dampak hapus pengguna (cascade FK), status Tidak Aktif yang tidak memblokir login, dan peringatan lockout). Video: `resources/video/users-permissions/tutorial.tsx` (`UsersPermissionsFinanceManager`, `UsersPermissionsAdmin`), langkah di `steps.ts`, koordinat di `shots.ts`, screenshot di `screens/`.
3. Ambil ulang screenshot: jalankan server QC (`DB_DATABASE=finance_management_qc php artisan serve --host=127.0.0.1 --port=8018`), jalankan `resources/video/capture/users-permissions.js` lewat Playwright MCP (`browser_run_code_unsafe`), lalu `python resources/video/capture/to-webp.py users-permissions` dan salin koordinat hasilnya ke `shots.ts`. Skrip itu **menulis data QC**: membuat pengguna `budi.santoso@kisantra.test` (staff) bila belum ada, serta peran sementara `auditor` yang dihapus lagi di akhir; izin peran bawaan tidak diubah. Jangan jalankan di DB utama.
4. Perubahan hak akses, label, cascade hapus, atau aturan berbasis nama role di modul ini harus diikuti pembaruan `guide.ts` (`roles`, `impacts`, `records`, `warnings`, `matrix`), ambil ulang screenshot, dan `shots.ts`/`steps.ts`.

## Keterkaitan Antar Modul

- **Semua modul lain** digate oleh permission dari seeder ini via middleware `can:` di `routes/web.php`.
- **Sidebar & seluruh halaman React** membaca `auth.permissions` dari shared props Inertia (`app/Http/Middleware/HandleInertiaRequests.php`).
- **Feedbacks**: `FeedbackController::notifyAdmins()` mengirim notifikasi ke semua user ber-role `admin`/`finance manager` (`User::role([...])`).
- **Scheduler**: `invoices:notify-due-dates` juga menarget user ber-role admin/finance manager.
- **Settings → PDF Templates** digate `manage pdf templates`; **Users** page menampilkan `role_icon` dari kolom `roles.icon`.
- **Aturan khusus berbasis NAMA role `admin`** (bukan permission): `Reimbursement::canDelete()` (admin boleh menghapus reimbursement siapa pun selama `amount_paid = 0`), `FundRequest::canDelete()` (admin boleh menghapus fund request di status apa pun), `FundRequestController::edit/update` (admin boleh mengedit fund request orang lain yang `draft`/`rejected`), dan `ErrorReportService` (detail teknis error 500 hanya untuk admin). Mengganti nama role `admin` mematikan semuanya.
- **Badge sidebar** (`actionCounts` di `HandleInertiaRequests`) mengikuti permission `approve`/`pay reimbursements` dan `approve`/`disburse fund requests` — mengubah izin role langsung mengubah angka badge penggunanya.
- **Receivables**: pilihan karyawan (debtor `employee_loan`) hanya user `status = active` (`ReceivableController` `employeeOptions`).

## Invarian & Jebakan

- **Single-role efektif**: UI dan controller memakai `roles->first()` dan `syncRoles([...])` — walau Spatie mendukung multi-role, aplikasi ini berasumsi satu role per user.
- **Tidak boleh hapus diri sendiri** — berlaku di destroy tunggal maupun bulk (id sendiri difilter diam-diam).
- **Role `admin` & `staff` terlindungi dari penghapusan; `finance manager` TIDAK** — bisa terhapus, usernya jatuh ke role fallback dengan permission paling sedikit.
- **Setiap mutasi permission wajib reset cache Spatie** — lupa reset menyebabkan perubahan tidak terasa sampai cache kadaluarsa (`php artisan permission:cache-reset` sebagai obat).
- Seeder **menghapus** permission usang cash-flow (`view transactions`, `manage cash-flow`, dll.) — jangan referensikan nama lama itu di kode.
- `UserController::index` **tidak punya authorize() di method** — proteksinya hanya middleware route `can:manage users`; method mutasi punya dobel proteksi.
- `manage users` adalah permission tunggal (tidak ada `view users`) — user tanpa itu tidak bisa melihat daftar user sama sekali.
- Status `inactive` **tidak memblokir login**: `AuthenticatedSessionController::store` hanya `Auth::attempt()` tanpa cek `status`/`isActive()`. Satu-satunya efek `inactive` adalah tersaring dari pilihan karyawan di Piutang. Ganti password juga tidak memutus sesi aktif / cookie "Ingat saya" (tidak ada middleware `AuthenticateSession`).
- `email_verified_at` diisi `now()` saat admin membuat user — tidak ada alur verifikasi email untuk user buatan admin.
- **Tidak ada pengaman lockout**: admin bisa mencabut `manage users`/`manage permissions` dari role `admin`, menekan **Cabut Semua** pada role admin, atau mengganti role akun sendiri — semuanya tanpa guard. Pemulihan hanya lewat DB/seeder.
- Hapus permission (`DELETE /admin/permissions/{id}`) tidak bisa dibatalkan dari UI — tidak ada endpoint untuk membuat permission; harus migrasi/seeder.
- Bulk delete memakai query builder (`User::whereIn()->delete()`), jadi event Eloquent tidak berjalan dan baris `model_has_roles` user tersebut tertinggal (yatim). Hapus tunggal (`$user->delete()`) membersihkannya lewat trait `HasRoles`.
- Ikon bawaan seeder (`shield-exclamation`, `banknotes`) bukan anggota `RoleController::AVAILABLE_ICONS` (hanya alias di `ICON_MAP` frontend), sehingga menyimpan dialog **Ubah Peran** untuk role bawaan tanpa memilih ikon baru gagal validasi `icon`.

## File Kunci

- `routes/web.php` (±baris 487–531 — blok admin)
- `app/Http/Controllers/Admin/UserController.php`
- `app/Http/Controllers/Admin/PermissionController.php`
- `app/Http/Controllers/Admin/RoleController.php`
- `app/Http/Requests/Admin/StoreUserRequest.php`, `UpdateUserRequest.php`, `BulkDestroyUserRequest.php`
- `database/seeders/MasterPermissionSeeder.php` — sumber kebenaran permission
- `app/Models/User.php`
- `app/Http/Middleware/HandleInertiaRequests.php`
- `resources/js/hooks/use-can.ts`
- `resources/js/pages/users/index.tsx`, `resources/js/pages/permissions/index.tsx`
- `tests/Feature/Admin/UserControllerTest.php`
