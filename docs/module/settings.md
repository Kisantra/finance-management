# Modul: Settings (Hub, Profil, Password, Koneksi Claude, Perusahaan, Penomoran Invoice, PDF Template Builder)

> Modul pengaturan pribadi (profil, kata sandi, koneksi Claude), profil perusahaan tunggal (identitas, NPWP/PKP, aset gambar untuk PDF), dan **WYSIWYG PDF Template Builder** beserta pustaka font kustom global. Route prefix `/settings` dengan nama route `settings.*`. Profil/password terbuka untuk semua user login; `claude` juga tanpa gate (hanya menyentuh token OAuth milik user sendiri; baris hub-nya tampil untuk pemegang `use claude`); `company` digate `manage company profile`; `invoice-numbering` digate `manage invoice settings`; sub-grup `pdf-templates` (termasuk custom fonts) digate permission `manage pdf templates`.

## Tabel Database

| Tabel | Kolom penting | Keterangan |
|-------|---------------|------------|
| `users` | `name`, `email`, `password`, `phone_number`, `locale`, `status` | Data akun yang diedit di profile/password. |
| `company_profiles` | `name`, `abbreviation`, `address`, `email`, `phone`, `logo_path`, `letter_head_path`, `signature_path`, `stamp_path`, `is_pkp` (bool), `npwp`, `ppn_rate` (decimal:2), `bank_accounts` (JSON, larik `{bank, account_number, account_name, currency, branch, swift}` maks. 5 — `currency` IDR/USD, rekening lama tanpa mata uang = IDR (`CompanyProfile::printableBankAccounts()`); `null` = belum ada rekening), `foreign_currency_enabled` (bool, bawaan false — tagihan USD, sejak 2026-11-20), `finance_manager_name`, `finance_manager_position`, `signature_city` (string(100) nullable — kota tanda tangan invoice), `invoice_number_format` (default `{NO}/INV/{PT}-{KLIEN}/{BLN_ROMAWI}/{THN}`), `invoice_number_padding` (1–5 digit minimum, default 3), `invoice_number_reset` (`monthly`/`yearly`/`never`, default `monthly`), `default_due_days` (termin jatuh tempo bawaan, default 14; disetel dari form invoice baru lewat `PUT /settings/invoice-numbering/due-days`, dipakai invoice baru & invoice berulang) | Singleton — hanya satu baris, diakses via `CompanyProfile::current()`. |
| `pdf_templates` | `name`, `description`, `layout` (JSON), `is_default` (bool) | Layout builder: banded (`{paper, bands:{header, content, footerFlow, footerFixed}}`) atau legacy flat-array. |
| `custom_fonts` | `name` (unique), `filename` | Font .ttf global untuk semua template; file di `storage/app/public/fonts/custom/`. |
| `oauth_clients`, `oauth_access_tokens`, `oauth_refresh_tokens` (database **pusat**, Passport) | `name`, `revoked`; `user_id`, `client_id`, `revoked`, `created_at`, `expires_at`; `access_token_id`, `revoked`, `expires_at` | Dibaca & dicabut oleh Koneksi Claude. Skema dan alur OAuth: [koneksi-claude.md](koneksi-claude.md). |

## Fitur

### Hub Pengaturan (`GET /settings`)

`Route::inertia('/', 'settings/index')` — halaman `settings/index.tsx` (gaya Obsidian, referensi "General & Security Settings"): kartu baris berkelompok **Akun** (Profil, Kata sandi, Koneksi Claude), **Perusahaan** (Profil perusahaan), **Invoice** (Penomoran invoice, Template PDF). Tiap baris = ikon, nama, keterangan, panah; baris bertanda permission disembunyikan dari user tanpa izin itu (`auth.permissions`, yaitu izin di perusahaan aktif). Koneksi Claude bertanda `use claude`. Halaman detail memakai `SettingsLayout` (tautan "‹ Pengaturan" + judul + satu kartu isi; prop `bare` untuk halaman yang menyusun kartunya sendiri) — tidak ada lagi menu samping antarpengaturan. Menu akun di header menautkan "Pengaturan" ke hub dan "Profil perusahaan" langsung ke `/settings/company` (untuk semua role). Header hub memuat `<TutorialButton slug="settings" />`.

### Penomoran Invoice (`GET/PUT /settings/invoice-numbering`, `can:manage invoice settings`)

**Alur step-by-step:**
1. `InvoiceSettingsController::edit()` merender `settings/invoice-numbering` dengan `settings` aktif, `defaults`, katalog `tokens`, `paddings`, `hasCompany`, bahan pratinjau `sample` (tanggal hari ini, inisial perusahaan, nama + inisial klien terbaru, `next_sequence` untuk tiap pilihan reset — dihitung server) dan `recent` (4 nomor terakhir yang terbit).
2. User menyusun **pola** (teks bebas + chip token yang disisipkan di posisi kursor), memilih **jumlah digit minimum** (tanpa nol / 2 / 3 / 4 / 5 — nomor tetap bertambah melewatinya) dan **kapan nomor kembali ke 1** (tiap bulan/tiap tahun/tidak pernah). Kartu Pratinjau langsung menampilkan nomor contoh dengan bagian asal token ditandai + daftar nilai per token. Validasi instan di frontend mencerminkan `InvoiceNumberService::formatError()` (pesan sama); Simpan nonaktif selama pola tidak valid/tidak berubah.
3. `PUT` divalidasi `UpdateInvoiceSettingsRequest` (`padding` ∈ 1–5, `reset` ∈ RESETS, lalu `after()` → profil perusahaan wajib ada + `formatError()`), lalu `CompanyProfile::current()->update([...])`.
4. Berlaku untuk invoice yang **diterbitkan setelah disimpan**; nomor yang sudah terbit tidak berubah, urutan tetap lanjut dari `invoice_sequence` (lihat `invoices.md`).
5. Token **`{KODE}`** (sejak 2026-11-18) = jenis + kode dokumen: `INV` untuk invoice tanpa kode, `INV-FINAL`, `DN-PNBP` (Debit Note). Pola yang memakainya membuat editor invoice menampilkan isian **Kode jenis**; pratinjau di halaman ini memakai `INV`. Semua jenis tetap berbagi satu urutan `{NO}`. Lihat [invoices.md › Debit Note](invoices.md#debit-note-talangan--perusahaan-bertemplate-debit-note-pt-slu-pt-bas).

**Peninjauan nomor lama (`POST /settings/invoice-numbering/review`).** Bila `needsInvoiceReview()`, `edit()` mengirim `legacyReview` = hasil kering `InvoiceNumberService::backfillSequences(false)` dengan pola yang sedang berlaku (`fillable`, 5 `samples` nomor → urutan, maks. 20 `unmatched` + `unmatchedCount`). Halaman menampilkannya di atas form; admin menyesuaikan pola (Simpan memperbarui pratinjau) lalu klik **Isi urutan & selesai meninjau** (nonaktif selama form belum disimpan) → `review()` mengisi urutan yang cocok, menyetel `invoice_legacy_reviewed_at`, redirect ke dashboard. Nomor yang tidak cocok (ketikan manual) dibiarkan kosong. Pengganti jeda nomor invoice di terminal pada `deploy.sh` lama; `invoice:backfill-sequence` memakai method service yang sama.

Tanpa baris profil perusahaan, simpan ditolak ("Lengkapi Profil Perusahaan terlebih dahulu…") — halaman ini tidak membuat profil kosong (kolom profil lain wajib diisi).

### Profil — Edit & Hapus Akun (`GET/PATCH/DELETE /settings/profile`)

**Alur step-by-step (edit):**
1. User membuka Pengaturan → Profil (`GET /settings/profile`, route `settings.profile`).
2. `ProfileController::edit()` merender `settings/profile` dengan data user + flag `must_verify_email`.
3. User mengubah nama/email lalu submit `PATCH /settings/profile`.
4. Validasi inline: `name` required; `email` required, lowercase, unique ignore diri sendiri.
5. Jika email berubah (`$user->isDirty('email')`), `email_verified_at` di-null-kan. Model `User` tidak mengimplementasikan `MustVerifyEmail`, jadi middleware `verified` tidak memblokir — email baru langsung dipakai untuk login.
6. `$user->save()` → redirect back + flash "Profil berhasil diperbarui."

**Penjelasan kode** (`app/Http/Controllers/Settings/ProfileController.php`):

```php
$user->fill($validated);
if ($user->isDirty('email')) {
    $user->email_verified_at = null;
}
$user->save();
```

Catatan: form update profil di controller saat ini hanya memvalidasi `name` dan `email`. Kolom `phone_number` dan `locale` ada di `$fillable` model `User`, tetapi `phone_number` diedit lewat modul Admin Users, dan `locale` aktif dikelola via session (`POST /language` di `routes/web.php`).

**Alur step-by-step (hapus akun):**
1. User klik "Hapus Akun" → dialog konfirmasi meminta password.
2. `DELETE /settings/profile` memvalidasi `password` dengan rule `current_password`.
3. Controller mengunci status akses platform dan baris akun di database pusat. Pemilik Sistem wajib mengalihkan kepemilikan dulu. Tombol Hapus Akun disembunyikan untuk pemilik. Jika akun juga memiliki akses Platform Admin atau operator modul lama, cabut akses itu sebelum menghapus akun.
4. Akun dihapus secara permanen. Sesi diakhiri dan token CSRF diperbarui, lalu pengguna diarahkan ke `/`.

### Ganti Kata Sandi (`GET/PUT /settings/password`)

**Alur step-by-step:**
1. `GET /settings/password` merender halaman `settings/password` (tanpa props khusus).
2. Submit `PUT /settings/password` dengan `current_password`, `password`, `password_confirmation`.
3. Validasi: `current_password` rule bawaan Laravel (mencocokkan hash password aktif), `password` mengikuti `PasswordRule::defaults()` + `confirmed`.
4. `Auth::user()->update(['password' => Hash::make(...)])` → flash "Kata sandi berhasil diperbarui."

### Koneksi Claude (`GET /settings/claude`, `DELETE /settings/claude/{client}`)

Halaman tempat pengguna menghubungkan Claude ke server MCP hanya-baca (lihat [koneksi-claude.md](koneksi-claude.md)) dan mencabut sambungannya. Halaman persetujuan OAuth (`pages/oauth/authorize.tsx`) menjanjikan "Akses bisa dicabut kapan saja di Pengaturan › Koneksi Claude"; janji itu dipenuhi di sini.

Route `settings.claude` dan `settings.claude.revoke` **sengaja tanpa gate `can:`**: keduanya hanya menyentuh token OAuth milik user yang login, sehingga user yang izin `use claude`-nya sudah dilepas tetap bisa mencabut sambungannya (lewat URL langsung). Yang digate hanya baris hub-nya (`permission: 'use claude'`).

**Alur step-by-step:**
1. Hub › **Akun** › **Koneksi Claude** → `KoneksiClaudeController::index()` merender `settings/claude` dengan:
   - `connectorUrl` = `url('/mcp/keuangan')`, absolut mengikuti skema & host request (sama dengan endpoint discovery OAuth).
   - `readableCompanies` = `AksesClaude::perusahaan($user)` dipetakan ke `{kode, nama}`, sumber yang sama dengan halaman persetujuan dan alat MCP. Pemilik Sistem melihat semua perusahaan aktif selama masih memegang kepemilikan. Prop `companies` tetap dipakai untuk pemilih perusahaan melalui `HandleInertiaRequests`.
   - `canUse` = perusahaan aktif ada di daftar itu, artinya user memegang `use claude` di perusahaan ini.
   - `connections` = sambungan aktif per klien OAuth `{id, name, connectedAt, lastActiveAt, expiresAt}` (definisi di bawah).
   - `oauthKeyStatus` = status kunci OAuth server dari `KunciOAuth` (lihat [koneksi-claude.md](koneksi-claude.md)). Bila `readableCompanies` tidak kosong (user memegang `use claude` di perusahaan mana pun), kunci yang belum lengkap **dibuat saat itu juga** (`baru`), kalau sudah ada `siap`, kalau gagal (mis. `storage/` tidak bisa ditulis) `gagal` + log error dan halaman tetap terbuka. User lain hanya membaca status (`siap`/`belum`), tanpa membuat apa pun.
2. Halaman (Obsidian, `SettingsLayout bare`): kartu **Hubungkan Claude** (alamat konektor read-only + tombol **Salin**, 4 langkah: Settings › Connectors › Add custom connector di Claude, nama "Kisantra Finance", tempel alamat, **Connect**, masuk lalu **Izinkan**, aktifkan konektor di percakapan), **Sambungan aktif** (per klien: Pertama tersambung, Terakhir aktif, "Perlu masuk ulang N hari lagi bila tidak dipakai", tombol **Cabut**; `EmptyState` bila kosong), **Perusahaan yang bisa dibaca**, dan **Perlu diketahui** (hanya baca, ikut izin peran per perusahaan, data diproses Anthropic, berakhir setelah 30 hari tidak dipakai). Di atas alamat konektor tampil kotak status kunci untuk `baru` (hijau, "Server baru saja disiapkan"), `gagal` (oranye, `role="alert"`, berisi perintah `php artisan passport:keys` untuk admin server), dan `belum` (kuning); `siap` tidak menampilkan apa pun. Bila `canUse` false, banner peringatan di atas: "{perusahaan} tidak ikut terbaca" atau, bila tak ada perusahaan sama sekali, "Claude belum bisa membaca perusahaan mana pun".
3. **Cabut** → `ConfirmDialog` (danger) → `DELETE /settings/claude/{client}` → `destroy()`:
   - 404 bila user tidak punya token (dalam status apa pun) untuk klien itu; mencabut ulang klien yang tokennya sudah dicabut tetap sukses.
   - Mass update `revoked = true` pada `oauth_refresh_tokens` yang `access_token_id`-nya milik token user itu untuk klien itu (subquery), lalu pada **semua** `oauth_access_tokens` user itu untuk klien itu. Selalu lewat `$user->tokens()`, jadi token user lain pada klien yang sama tidak tersentuh.
   - Redirect ke `settings.claude` + flash success "Sambungan Claude dicabut. Claude harus masuk dan meminta izin lagi." (halaman menampilkannya sebagai toast di `onSuccess`).
4. Efeknya seketika: guard Passport memeriksa kolom `revoked` di setiap permintaan ke `/mcp/keuangan`, dan refresh token yang dicabut tidak bisa ditukar lagi, jadi Claude harus login dan meminta izin ulang.

**Sambungan aktif** (`sambunganAktif()`, 3 query, tanpa lazy loading):
- Token akses milik user (`$user->tokens()`) dengan `revoked = false` DAN (`expires_at > now` ATAU punya refresh token `revoked = false` dengan `expires_at > now`). Token akses berumur 1 jam, refresh token 30 hari (`AppServiceProvider`), jadi sambungan yang tidak dipakai beberapa jam tetap aktif lewat refresh token-nya.
- Dikelompokkan per `client_id`; klien OAuth yang `revoked` tidak ditampilkan (Passport sudah menolak tokennya).
- `connectedAt` = MIN `created_at` dari **semua** token user untuk klien itu (`withMin` pada `Client::tokens()`), bukan hanya token aktif: setiap refresh mencabut token akses lama, sehingga token aktif selalu yang terbaru.
- `lastActiveAt` = MAX `created_at` token aktif, yaitu login atau refresh terakhir (presisi kira-kira 1 jam, karena Claude baru me-refresh saat token aksesnya habis).
- `expiresAt` = kedaluwarsa refresh token aktif yang paling akhir; tanpa refresh token yang berlaku, kedaluwarsa token aksesnya. Nilai ini bergeser 30 hari ke depan setiap kali Claude me-refresh.
- Urut dari `lastActiveAt` terbaru.

### Profil Perusahaan (`GET/POST /settings/company`)

**Alur step-by-step:**
1. `GET /settings/company` → `CompanyController::edit()` memuat `CompanyProfile::first()` dan merender `settings/company` dengan seluruh field + URL aset ber-cache-buster (`?v=filemtime`), `missingFields` (isian wajib yang masih kosong) dan `lastInvoiceNumber` (rujukan saat mengisi singkatan). Isian sementara `-` dari provisioning dikirim sebagai string kosong.
2. User mengisi identitas (nama, **singkatan** 2-10 huruf, alamat, email, telepon), status pajak (`is_pkp`, `npwp`, `ppn_rate` 0–100), penanggung jawab keuangan (`finance_manager_name/position` + **Kota Tanda Tangan** `signature_city`, opsional), **Tagihan USD** (checkbox "Perusahaan ini bisa menagih dalam USD"), **Debit Note** (checkbox "Perusahaan ini menerbitkan Debit Note"; bagian ini hanya tampil bila perusahaan punya template Debit Note, prop `debitNoteTemplate` = `CompanyInvoiceTemplate::supportsDebitNote()`), **Fitur AI** (checkbox "Nyalakan fitur AI untuk perusahaan ini" + pemakaian bulan ini; kunci OpenAI dapat diatur langsung di sini — lihat [ai.md](ai.md)), **Rekening Pembayaran** (baris bank · nomor rekening · atas nama, tombol Tambah/Hapus, maks. 5; nama bank memakai `Autocomplete` + `BankLogo` dari katalog `@/lib/banks` seperti form Kas & Bank; selama Tagihan USD menyala — atau rekeningnya USD — tiap baris juga punya **Mata uang rekening** Rupiah/USD, **Cabang**, dan **Kode Swift**), serta mengunggah aset (logo, letterhead, signature, stamp — masing-masing image max 2 MB).
3. Submit `POST /settings/company` → validasi `UpdateCompanyRequest` (`app/Http/Requests/Settings/UpdateCompanyRequest.php`): `abbreviation` wajib `alpha:ascii` 2-10 (di-uppercase di `prepareForValidation`); `-` ditolak (`not_in:-`) di nama, alamat, telepon, dan penanggung jawab keuangan. `prepareForValidation()` merapikan `signature_city` (kosong → `null`) dan `bank_accounts` (isian di-`trim`, mata uang kosong → `IDR`, baris yang semua isian teksnya kosong dibuang; cabang & Swift opsional, Swift dikapitalkan saat disimpan); tiap baris rekening wajib lengkap (pesan per baris memakai `:position`), maks. 5 baris.
4. `CompanyProfile::firstOrNew()` — baris pertama dipakai atau dibuat baru (menjaga singleton), lalu `fill()` field teks, kota, dan rekening (urutan di layar = urutan cetak; tanpa baris → `null`). Form mengirim FormData, yang **tidak mengirim larik kosong**: permintaan tanpa `bank_accounts` berarti semua rekening dihapus.
5. Untuk tiap file yang diunggah, `replaceFile()` menghapus file lama di disk `public` lalu `storeAs('images', "{nama}-{timestamp}.{ext}")`.
6. `$company->save()`, lalu `tenant()->update(['name', 'abbreviation'])`: nama & singkatan di database pusat (pemilih/pengalih perusahaan) disamakan dengan profil. Bila profil sebelumnya belum lengkap → redirect ke dashboard; selain itu flash "Profil perusahaan berhasil diperbarui."

Route ini digate `can:manage company profile` (admin & finance manager bawaan; staff 403). Checkbox PKP hanya menyembunyikan field NPWP/Tarif PPN di form; nilainya tetap terkirim & tersimpan. Kolom `bank_accounts` (rekening yang tercetak di invoice) diedit di bagian **Rekening Pembayaran** (sejak 2026-11-12; sebelumnya hanya bisa diisi lewat seeder/tinker). Migration `2026_11_12_224348` mengisi rekening & kota PT SLU dan PT BAS dari nilai yang dulu tertulis di template invoice mereka, hanya bila isian profil masih kosong (lihat `invoices.md` › Template invoice per perusahaan). Dikunci `tests/Feature/Settings/CompanyProfileRekeningTest.php` dan `IsiRekeningTemplatePerusahaanTest.php`.

### Profil Perusahaan Wajib Lengkap (`EnsureCompanyProfileComplete`)

Middleware terakhir di grup `/c/{company}` (`routes/web.php`, `$companyMiddleware`). Dua langkah berurutan:

1. **Profil lengkap.** Selama `CompanyProfile::current()?->missingFields()` tidak kosong (atau baris profil belum ada): pemegang `manage company profile` → redirect ke `settings.company` dengan flash `warning`.
2. **Nomor invoice lama ditinjau.** Selama `CompanyProfile::needsInvoiceReview()` (kolom `invoice_legacy_reviewed_at` kosong DAN ada invoice bernomor tanpa `invoice_sequence`, khas hasil konversi server lama): pemegang `manage invoice settings` → redirect ke `settings.invoice-numbering`, yang menampilkan panel peninjauan (lihat Penomoran Invoice).
3. User tanpa izin yang bersangkutan → halaman `company-not-ready` ("{nama} belum disiapkan", tombol muat ulang / pilih perusahaan lain / keluar).
4. Tetap terbuka: `settings.company*`, `settings.invoice-numbering*`, `tenant.storage` (pratinjau berkas), dan permintaan JSON non-Inertia (`api()` halaman).

Perusahaan baru dari provisioning ditandai sudah ditinjau (`TenantDatabaseSeeder`); migration `2026_11_04_165740` menandai perusahaan yang tidak punya invoice tanpa urutan.

`missingFields()` memeriksa `name`, `abbreviation`, `address`, `email`, `phone`, `finance_manager_name`, `finance_manager_position`; kosong atau `-` dihitung belum diisi. Perusahaan baru (TenantDatabaseSeeder: nama & singkatan dari form Tambah perusahaan, sisanya `-`) dan hasil cutover tanpa singkatan karenanya wajib disetel admin sebelum dipakai. Di test, gerbang dimatikan lewat `TestCase::$wajibProfilPerusahaan = false` (config `app.require_company_profile`); `WajibProfilPerusahaanTest` mengujinya dengan gerbang aktif.

**Siapa membaca isian ini** (diverifikasi dari kode):

| Isian | Dibaca oleh |
|---|---|
| `name` | Semua PDF invoice bawaan (`InvoicePrintService::getCompanyInfo()`), PDF arus kas, pengajuan dana, rekap invoice, laba rugi; token builder `company.name`; cadangan `{PT}` di `InvoiceNumberService::companyInitials()` bila singkatan kosong |
| `abbreviation` (Singkatan) | `{PT}` di nomor invoice (`InvoiceNumberService::companyInitials()`), nomor pengajuan dana (`FundRequest::generateRequestNumber()` via `computed_abbreviation`), label di pemilih/pengalih perusahaan (disamakan ke `companies.abbreviation`) |
| `address` / `email` / `phone` | Template invoice `semesta-invoice` (alamat, email) & `invoice` (Generik: alamat, telepon, email) — **bukan** `kisantra-invoice`; template invoice per perusahaan (SLU: kop + kotak alamat; BAS: kotak alamat, baris baru di alamat ikut tercetak); PDF arus kas & pengajuan dana; alamat juga di rekap invoice & laba rugi; token builder |
| `finance_manager_name/position` | Area tanda tangan PDF invoice (kecuali AGSA; termasuk template per perusahaan), arus kas, pengajuan dana; token builder `company.finance_manager` |
| `signature_city` | "Kota, tanggal" di blok tanda tangan template invoice per perusahaan (`$company['signature']['city']`); kosong = tanggal saja. Template bawaan tidak mencetaknya |
| `bank_accounts` | Rekening tujuan transfer di PDF invoice Kisantra, Semesta, Generik, `single-invoice`, dan template per perusahaan (`getCompanyInfo()['bank_accounts']`). Sejak 2026-11-20 yang tercetak hanya rekening dengan mata uang tagihan (`InvoicePrintService::bankAccountsFor`: rekening USD di tagihan USD, rekening Rupiah di tagihan Rupiah; tidak ada yang cocok = semua rekening) |
| `foreign_currency_enabled` | **Tagihan USD** (sejak 2026-11-20; bawaan mati): selama menyala editor invoice menampilkan Mata uang tagihan, Kurs, dan sakelar Harga USD per baris, dan pembayaran tagihan USD dicatat dalam USD + kurs saat diterima (lihat `invoices.md` › Tagihan USD & kurs manual). Mematikannya tidak mengubah invoice yang sudah memakai kurs (tetap bisa diubah) |
| `debit_note_enabled` | **Debit Note** (sejak 2026-11-21; bawaan mati): hanya untuk perusahaan bertemplate Debit Note. Selama menyala, editor invoice menampilkan **Jenis dokumen** Invoice / Debit Note (`CompanyInvoiceTemplate::offersDebitNote()`); mati = dokumen baru selalu invoice. Debit Note yang sudah ada tetap bisa dibuka, diubah, dan diterbitkan (lihat `invoices.md` › Debit Note). Migration `2026_11_21_233000` menyalakannya untuk perusahaan yang sudah punya Debit Note; `2026_11_23_143838_siapkan_debit_note_nbm` menyalakannya untuk PT NBM (template Debit Note-nya dibuat atas permintaan NBM). Dikunci `tests/Feature/DebitNoteSakelarTest.php` |
| `openai_api_key` | Di **Fitur AI** untuk penyedia OpenAI, pemegang izin `manage company profile` bisa menambah, mengganti, dan menghapus kunci perusahaan melalui `PUT/DELETE /settings/company/openai-key`. Kunci disimpan terenkripsi secara terpisah dari formulir profil. Halaman hanya menerima status `ai.company_key` dan `ai.server_key`. Menghapus kunci juga mematikan AI perusahaan. |
| Model OpenAI | **Cek Model** memuat pilihan yang tersedia untuk kunci perusahaan atau server. Pilih model dan tingkat penalaran bila didukung. **Tes & gunakan** menyimpan pilihan ke profil hanya setelah model berhasil menjawab. Bawaan GPT-6.2 Astra dengan penalaran rendah. |
| Tes Koneksi OpenAI | Setelah menyimpan pengaturan, pengguna dengan izin mengelola profil dan memakai AI dapat mencoba model aktif. Satu permintaan contoh memakai token tanpa data bisnis. Hasil dan langkah perbaikan muncul di bawah tombol. |
| `ai_enabled` | **Fitur AI** (sejak 2026-12-03; bawaan mati): memerlukan kunci OpenAI perusahaan atau kunci server aktif; pengguna tetap butuh izin `use ai`. Bagian ini juga menampilkan pemakaian bulan berjalan dari `ai_requests` (prop `ai`: `provider`, `permintaan`, `biaya_usd`, `batas_usd`). Lihat [ai.md](ai.md). Dikunci `tests/Feature/Ai/PengaturanAiTest.php` |
| `pph_enabled` + `pph_rate` | **Potongan PPh 23 oleh klien** (sejak 2026-11-18; bawaan mati, `pph_rate` bawaan 2): checkbox "Klien memotong PPh 23 dari invoice perusahaan ini" + "Tarif PPh 23 bawaan (%)" (wajib 0,01–100 bila dicentang) di bagian Status PKP & Pajak. Selama menyala, editor invoice menampilkan sakelar "Dipotong PPh 23 oleh klien" — bawaan menyala untuk invoice baru dengan tarif ini, kecuali invoice terakhir klien itu memutuskan lain — dan tarif dibekukan ke `invoices.pph_rate`. Mati: sakelar tidak tampil dan `apply_pph` diabaikan; invoice yang sudah dipotong tidak berubah (lihat `invoices.md` › Potongan PPh 23). Mematikan menyimpan tarif bawaan apa adanya |
| `is_pkp` + `ppn_rate` | **PPN per invoice** (sejak 2026-10-13): selama `is_pkp` dan `ppn_rate > 0`, editor invoice menampilkan sakelar "Tagih PPN x%" (bawaan menyala untuk invoice baru) dan `ppn_rate` dibekukan ke `invoices.ppn_rate`; publish invoice berulang juga memberi PPN. Mematikan PKP / mengubah tarif hanya berlaku untuk invoice **baru** — invoice yang sudah ber-PPN tetap dengan tarifnya (lihat `invoices.md` › PPN). Untuk invoice lama (`invoices.ppn_rate NULL`) perilaku lama tetap: `semesta-invoice` baris PPN dari `ppn_rate` (mengabaikan `is_pkp`), kolom "PPN x%" rekap JSM berupa rumus, cabang non-Semesta `InvoicePrintService` menambah PPN ke `terbilang` bila `is_pkp`. `agsa-invoice` memakai rumus PPN tetapnya sendiri |
| `npwp` | PDF rekap invoice & laba rugi (+ header halaman Laba Rugi), token builder `company.npwp` |
| `letter_head_path` | Gambar kepala PDF invoice Kisantra/Semesta/AGSA (key `logo_base64` di `getCompanyInfo()` = kop surat, bukan logo); tanpa file → kotak "LETTERHEAD PLACEHOLDER" di Kisantra |
| `signature_path` / `stamp_path` | PDF invoice bawaan; tanda tangan juga di PDF arus kas; PDF pengajuan dana lewat accessor base64 (lihat Invarian path) |
| `logo_path` | PDF arus kas (header), PDF pengajuan dana (accessor), `php artisan favicon:generate`. Tidak dipakai kepala invoice maupun navigasi (sidebar memakai `/images/kisantra.png` statis) walau label di form berkata begitu |

**Penjelasan kode** (`app/Http/Controllers/Settings/CompanyController.php`):

```php
private function replaceFile(CompanyProfile $company, string $column, $file, string $baseName): void
{
    if ($company->{$column} && Storage::disk('public')->exists($company->{$column})) {
        Storage::disk('public')->delete($company->{$column});
    }
    $ext = $file->getClientOriginalExtension() ?: 'png';
    $company->{$column} = $file->storeAs('images', "{$baseName}.{$ext}", 'public');
}
```

### Hapus Aset Perusahaan (`DELETE /settings/company/assets/{asset}`)

**Alur step-by-step:**
1. User klik tombol hapus pada preview salah satu aset.
2. Param `{asset}` divalidasi whitelist: `logo`, `letter_head`, `signature`, `stamp` — selain itu 404.
3. File dihapus dari disk `public` (jika ada), kolom `{asset}_path` di-null-kan, save.
4. Flash "File berhasil dihapus."

### Model `CompanyProfile` — Singleton, Base64, Abbreviation

**Penjelasan kode** (`app/Models/CompanyProfile.php`):

- `CompanyProfile::current()` = `static::first()` — pola singleton; seluruh service PDF memanggil ini.
- Accessor `logo_base64`, `signature_base64`, `letter_head_base64`, `stamp_base64` membaca file dari `public_path($path)` (yaitu `public/images/...`, **bukan** `public/storage/...`) dan mengembalikan `data:image/png;base64,...`. Saat ini hanya dipakai `resources/views/pdf/fund-requests.blade.php` dan template invoice per perusahaan (`$tanda_tangan`/`$stempel`); `InvoicePrintService` punya `getImageBase64()` sendiri untuk template bawaan yang membaca disk `public` perusahaan aktif lalu, sebagai cadangan berkas lama, `public_path('storage/'.$path)` (sejak 2026-11-25; sebelumnya hanya cadangan itu, lihat Invarian path):

```php
public function getLogoBase64Attribute(): string
{
    if (! $this->logo_path) { return ''; }
    $fullPath = public_path($this->logo_path);
    return file_exists($fullPath)
        ? 'data:image/png;base64,'.base64_encode(file_get_contents($fullPath))
        : '';
}
```

- `computed_abbreviation` untuk nomor dokumen (mis. `001/KSN/I/2026`): pakai kolom `abbreviation` jika terisi, jika tidak auto-generate dari inisial kata bermakna pada nama (skip `PT`, `CV`, `TBK`, dst.):

```php
// "PT. Semesta Pertambangan Indonesia" → "SPI"
$filtered = array_filter($words, fn ($word) => ! in_array(strtoupper($word), $skipWords));
$initials = array_map(fn ($word) => strtoupper(substr($word, 0, 1)), $filtered);
return implode('', $initials) ?: 'CO';
```

### PDF Template Builder — Daftar Template (`GET /settings/pdf-templates`)

Seluruh grup route ini bermiddleware `can:manage pdf templates` (`routes/web.php` baris 555).

**Alur step-by-step:**
1. `PdfTemplateController::index()` memuat semua template diurutkan default dulu, lalu nama.
2. Render `settings/pdf-templates/index` (React) dengan `id`, `name`, `description`, `is_default`, `updated_at`.

### Buat / Update Metadata / Hapus Template

**Alur step-by-step:**
1. **Store** (`POST /settings/pdf-templates`): validasi `name` + `description`; membuat template dengan `layout => []`, `is_default => false`; redirect langsung ke halaman editor (`settings.pdf-templates.edit`).
2. **Update** (`PUT /settings/pdf-templates/{pdfTemplate}`): ganti nama/deskripsi; jika request `is_default=true` → panggil `setAsDefault()`.
3. **Destroy** (`DELETE .../{pdfTemplate}`): hapus baris lalu redirect ke index.

### Duplicate & Set Default

**Alur step-by-step:**
1. **Duplicate** (`POST .../{pdfTemplate}/duplicate`): membuat salinan dengan nama `"{nama} (Salinan)"`, layout di-copy utuh, `is_default => false`, lalu redirect ke editor salinan.
2. **Set default** (`POST .../{pdfTemplate}/set-default`): `PdfTemplate::setAsDefault()` menegakkan keunikan — semua template lain di-set `is_default = false` dulu:

```php
// app/Models/PdfTemplate.php
public function setAsDefault(): void
{
    static::query()->where('id', '!=', $this->id)->update(['is_default' => false]);
    $this->update(['is_default' => true]);
}
```

### Editor WYSIWYG (`GET /settings/pdf-templates/{pdfTemplate}/edit`)

**Alur step-by-step:**
1. `PdfTemplateController::edit()` memilih invoice preview via `resolvePreviewInvoice()` — invoice terbaru di DB, atau sample in-memory (`TemplateTokens::sampleInvoice()`) bila DB kosong.
2. Controller membangun: `tokenCatalog` (daftar token `{{...}}` yang bisa dipakai), `sampleData` (token → nilai resolved), `itemColumnCatalog` + `sampleItems` (untuk elemen tabel), dan `customFonts` (id, name, browser URL untuk `@font-face` di editor). `sampleData` & `sampleItems` adalah **isi dokumen** sehingga dibangun di dalam `withDocumentLocale()` — selalu Bahasa Indonesia (tanggal, terbilang, label), apa pun bahasa tampilan pengguna; katalog palet/inspector tetap ikut bahasa pengguna. Rute PDF builder (`/pdf`, `/pdf/{invoice}`) bermiddleware `locale.dokumen`.
3. Render halaman React `settings/pdf-templates/edit` — canvas drag-and-drop dengan band header/content/footer. Panel mengikuti tema aplikasi dan lembar A4 tetap terang. Saat sudah ada tabel item, tombol tabel tetap bisa difokus untuk membaca alasannya, tetapi klik dan seret tidak menambahkan tabel kedua.
   Selama fokus berada di kolom isian atau kotak centang, pintasan kanvas tidak memindahkan atau menghapus elemen. Garis tepi teks dan gambar tanpa warna khusus mengikuti warna hitam bawaan PDF.
4. User menyusun elemen (text dengan token, image, grid, table, rect, line) lalu klik Simpan.

### Simpan Layout (`POST /settings/pdf-templates/{pdfTemplate}/save`)

**Alur step-by-step:**
1. Frontend mengirim `{ layout }` — dua bentuk didukung.
2. Jika layout punya key `bands` (model **banded**): validasi ketat `layout.paper.margins.top/right/bottom/left` numeric dan keempat band (`header`, `content`, `footerFlow`, `footerFixed`) wajib array.
3. Jika tidak (layout **legacy** flat-array): cukup `layout` present+array.
4. `$pdfTemplate->update(['layout' => $layout])` → flash "Layout tersimpan."

### Render PDF (`GET /settings/pdf-templates/{pdfTemplate}/pdf[/{invoice}]`)

**Alur step-by-step:**
1. Tanpa param invoice → pakai invoice terbaru / sample; dengan param → invoice tersebut.
2. Custom fonts dimuat sebagai `{name, path}` (path disk untuk DomPDF `@font-face`).
3. Layout banded → `pdfBanded()`: resolve token teks & grid per band via `TemplateTokens::resolveText()`, tabel item via `ItemColumns::resolveItems()` (atau mode TRB row-band bila `rows` array), footerFixed dirender `position:fixed` tiap halaman. Query `?items=N` (1–200) menghasilkan N sample row untuk uji paginasi.
4. Layout legacy → map flat elements (text/table/grid/image) lalu render.
5. Keduanya berakhir `Pdf::loadView('pdf.template-builder', [...])->setPaper('A4', 'portrait')->stream('template.pdf')`.

### Render Invoice Produksi via Builder — `BuilderInvoicePrinter`

Download invoice (`GET /invoice/{invoice}/download?template=builder:{id}`) dan preview di modul Invoice mendeteksi prefix `builder:`:

```php
// routes/web.php
if (str_starts_with((string) $template, 'builder:')) {
    $templateId = (int) substr((string) $template, 8);
    $pdfTemplate = PdfTemplate::findOrFail($templateId);
    $pdf = $printer->render($pdfTemplate, $invoice, $dpAmount, $pelunasanAmount);
}
```

`app/Services/BuilderInvoicePrinter.php::render(PdfTemplate, Invoice, ?int $dpAmount, ?int $pelunasanAmount)` menentukan `paymentContext` mode `full` / `dp` / `pelunasan` (nominal integer rupiah penuh), me-resolve token dengan konteks pembayaran itu, memuat custom fonts, dan mengembalikan instance DomPDF siap stream/download.

### Pustaka Custom Font Global (`/settings/pdf-templates/custom-fonts`)

**Alur step-by-step (upload):**
1. Di editor, user membuka pengelola font → `POST /settings/pdf-templates/custom-fonts` dengan `name` + `file`.
2. Validasi (`CustomFontController::store`): `name` unique di `custom_fonts` max 80; `file` max 5 MB, mimetypes varian TTF/SFNT, plus closure yang menolak ekstensi selain `.ttf`.
3. Filename deterministik `{slug}_{hash8}.ttf` disimpan ke disk public `fonts/custom/`.
4. `CustomFont::create(['name', 'filename'])` → flash sukses. Font muncul di picker editor (browser URL) dan di PDF (disk path — berada dalam chroot DomPDF karena `storage/app/public` di bawah project root).

**Alur step-by-step (list & delete):**
- `GET .../custom-fonts` mengembalikan JSON `{id, name, url}` (fallback; editor utamanya menerima daftar via prop Inertia dari `edit()`).
- `DELETE .../custom-fonts/{customFont}` menghapus file dari disk lalu baris DB.

### Redirect Route Lama (`/template-builder-test`)

`GET /template-builder-test` sekarang **redirect** ke `settings.pdf-templates.index`. `POST /template-builder-test` dan `GET /template-builder-test/pdf` masih menunjuk `TemplateBuilderController` (sandbox lama: satu baris template "Sandbox", token dari konstanta `SAMPLE`, elemen `text|image` saja) — legacy, bukan jalur produksi.

### Panduan & video tutorial

- Tombol **Tutorial** di header hub `/settings` (`<TutorialButton slug="settings" />` di `resources/js/pages/settings/index.tsx`) dan halaman `/panduan` membaca `resources/video/settings/guide.ts` (peran, tugas, dampak, catatan "Ke mana isi profil perusahaan mengalir", peringatan, matriks hak akses) dan `resources/video/settings/tutorial.tsx` (komposisi Remotion `SettingsStaff`, `SettingsFinanceManager`, `SettingsAdmin`).
- Isi video: **Staff** — profil, kata sandi, arti Hapus Akun; **Finance manager** — penomoran invoice (pola, digit, reset, pratinjau, kapan berlaku); **Admin** — peran, profil perusahaan, dampak & aliran data ke PDF, template PDF (buat, editor, simpan, default), jejak di dialog Cetak invoice, hapus template, peringatan.
- **Koneksi Claude** baru ada sebagai teks di `guide.ts` (tugas "Menghubungkan Claude ke data keuangan", dampak, peringatan, baris matriks); belum ada adegan video. Screenshot `fm-hub`/`admin-hub` diambil sebelum baris hub **Koneksi Claude** ada, jadi perlu diambil ulang bersama koordinatnya di `shots.ts` saat video pengaturan diperbarui.
- File: `resources/video/settings/{guide.ts, shots.ts, steps.ts, tutorial.tsx, screens/*.webp}`; capture `resources/video/capture/settings.js`.
- Ambil ulang screenshot bila UI/alur berubah: jalankan server QC (`DB_DATABASE=finance_management_qc php artisan serve --host=127.0.0.1 --port=8018`), jalankan dulu `resources/video/capture/users-permissions.js` (membuat staff "Budi Santoso"), lalu `resources/video/capture/settings.js` lewat Playwright MCP (`browser_run_code_unsafe`), `python resources/video/capture/to-webp.py settings`, dan salin koordinat hasilnya ke `shots.ts`. Skrip tidak menyimpan profil perusahaan maupun penomoran; nama staff diubah lalu dikembalikan, kata sandi disimpan dengan nilai yang sama, dan template contoh "Invoice Kisantra Modern" dibuat lalu dihapus lagi. `INVOICE_ID` di skrip harus invoice bernomor yang ada di DB QC (untuk adegan dialog Cetak). Pratinjau: `npm run video`.
- **Perubahan perilaku/label/hak akses modul ini wajib diikuti pembaruan `guide.ts` (dan screenshot + `steps.ts` bila tampilan berubah).**

## Keterkaitan Antar Modul

- **Invoice/PDF**: `InvoicePrintService::getCompanyInfo()` membaca `CompanyProfile::current()` dan meng-encode kop surat/tanda tangan/stempel sendiri dari disk `public` perusahaan (cadangan `public/storage/...`); dialog cetak invoice boleh tidak menyertakan tanda tangan/stempel (`signature=0`/`stamp=0`, lihat invoices.md › Download / Preview PDF); `ppn_rate`/`is_pkp` dipakai untuk PPN & terbilang (lihat tabel "Siapa membaca isian ini"). PDF arus kas (`CashFlowExportService`), pengajuan dana (`FundRequestExportService`), rekap invoice & laba rugi juga membaca profil ini.
- **Fund Request**: nomor dokumen `001/KSN/I/2026` memakai `computed_abbreviation` (tidak ikut pengaturan penomoran invoice).
- **Invoice**: `InvoiceNumberService` membaca pengaturan penomoran dari `company_profiles`.
- **Invoice download/preview** menerima `template=builder:{id}` → `BuilderInvoicePrinter` (lihat `routes/web.php` baris 164–213).
- **Permissions**: `manage pdf templates` didefinisikan di `MasterPermissionSeeder` (hanya admin); `manage invoice settings` (admin + finance manager) ditambahkan oleh migrasi `2026_10_08_005001_add_manage_invoice_settings_permission` dan seeder.
- **Header React** (`resources/js/layouts/header.tsx`): switcher bahasa memanggil `POST /language` yang menyimpan `locale` ke session — dibaca `HandleInertiaRequests` sebagai prop `locale`.
- **Koneksi Claude** ([koneksi-claude.md](koneksi-claude.md)): `/settings/claude` menampilkan alamat server MCP `/mcp/keuangan` (pusat) dan mencabut token Passport-nya. Daftar perusahaan yang terbaca memakai `AksesClaude`, penentu yang sama dengan alat MCP dan halaman persetujuan OAuth, jadi ketiganya tidak pernah berbeda pendapat.

## Invarian & Jebakan

- **CompanyProfile adalah singleton** — selalu `current()`/`first()`/`firstOrNew()`; jangan pernah membuat baris kedua.
- **Hanya satu template `is_default`** — selalu ubah lewat `setAsDefault()`, jangan update kolom langsung.
- Accessor base64 membaca lewat `Storage::disk('public')` dengan fallback `public_path($path)` untuk berkas lama di `public/images/`. **Multi-tenancy:** aset perusahaan tersimpan di `storage/tenant{slug}/app/public/images/...` dan diakses browser lewat `/c/{company}/storage/{path}` (`TenantStorageController`), bukan symlink `public/storage` — symlink hanya relevan untuk berkas central/legacy. PDF tetap aman karena memakai base64, tidak menembak URL.

- **Path gambar tidak konsisten.** Upload disimpan ke disk `public` (`storage/app/public/images/...`, kolom berisi `images/xxx.png`). PDF arus kas membaca `public_path('storage/'.$path)` — **symlink `php artisan storage:link` wajib ada**. Template invoice bawaan (`InvoicePrintService::getImageBase64()`) dulu sama, sehingga di multi-perusahaan tanda tangan & stempel yang diunggah ke `storage/tenant{slug}/…` tidak pernah tercetak di Kisantra/Semesta/AGSA/Generik; sejak 2026-11-25 ia membaca disk `public` perusahaan dulu (symlink jadi cadangan). Accessor `*_base64` di model (dipakai PDF pengajuan dana) membaca `public_path($path)` = `public/images/xxx.png`, sehingga file hasil upload UI tidak ditemukan dan logo/tanda tangan/stempel kosong di PDF pengajuan dana (hanya file bawaan di `public/images/` yang terbaca). Sebaliknya data seed lama (`images/letter-head.png`) terbaca accessor tetapi tidak oleh `InvoicePrintService`.
- **PKP & terbilang (invoice lama saja).** Untuk invoice sebelum fitur PPN (`invoices.ppn_rate NULL`), cabang non-Semesta `InvoicePrintService` menambah PPN ke `grand_total` bila `is_pkp`, tetapi `kisantra-invoice`/`invoice` mencetak angka `display_amount`/`total_amount` tanpa baris PPN dan `terbilang` dari `grand_total` — keduanya berbeda saat PKP aktif; `semesta-invoice` menghitung PPN dari `ppn_rate` tanpa melihat `is_pkp`. Invoice baru memakai PPN tersimpan dan `terbilang` = TOTAL tercetak.
- **Mematikan PKP tidak menghapus PPN yang sudah ditagih.** Tarif dibekukan per invoice; jangan menghitung ulang PPN invoice dari profil perusahaan.
- Upload aset **menghapus file lama** — tidak ada versi/riwayat; nama file diberi timestamp agar URL berubah (cache-buster tambahan `?v=filemtime`).
- Layout template punya **dua skema** (banded vs legacy flat-array) — semua kode yang membaca `layout` harus cabang pada keberadaan key `bands`.
- Custom font **global** (dipakai semua template) — menghapus font yang masih direferensikan layout membuat teks jatuh ke font default DomPDF.
- Validasi font double-layer: mimetypes longgar (`application/octet-stream` diterima) namun ekstensi wajib `.ttf` — jangan hapus salah satunya.
- `ppn_rate` disimpan `decimal:2` (persen, 0–100), **bukan** nilai uang — jangan ikut aturan integer rupiah.
- Hapus akun di profil = hard delete user (tanpa soft delete; role/permission dilepas trait Spatie). FK `ON DELETE CASCADE` ikut menghapus `reimbursements` (→ `reimbursement_payments`), `fund_requests` (→ items), `feedbacks`, `app_notifications` milik user, **dan** `reimbursement_payments` yang `paid_by` user itu; transaksi bank hasil pembayaran/pencairan tetap ada. Kolom `reviewed_by`/`disbursed_by`/`approved_by`/`responded_by` → `SET NULL`. Penghapusan akun dengan grant platform diblokir sampai grant dicabut. Sistem melindungi Platform Admin aktif terakhir dari pencabutan grant.
- Route `custom-fonts` berada **di dalam** prefix `pdf-templates` — URL penuhnya `/settings/pdf-templates/custom-fonts` dan ikut tergate `manage pdf templates`.
- **Koneksi Claude hanya mencabut token milik user yang login.** Selalu lewat `$user->tokens()`; jangan mencabut klien OAuth-nya (klien hasil pendaftaran dinamis tidak dimiliki satu user) dan jangan menambahkan gate `can:` ke route-nya (user yang izinnya dilepas harus tetap bisa mencabut).
- Tabel `oauth_*` ada di database **pusat** (`passport.connection`); model Passport aman dipakai di dalam `/c/{company}` walau tenancy aktif. Jangan menggantinya dengan query tanpa model yang memakai koneksi default.
- Kode otorisasi yang belum ditukar (`oauth_auth_codes`, umur pendek) tidak ikut dicabut; Claude menukarnya beberapa detik setelah **Izinkan**, jadi celahnya praktis tidak ada.

## File Kunci

- `routes/web.php` (blok `Route::prefix('settings')` di grup `/c/{company}`; 117–119 redirect sandbox; 164–213 download/preview builder)
- `app/Http/Controllers/Settings/ProfileController.php`
- `app/Http/Controllers/Settings/KoneksiClaudeController.php` (Koneksi Claude; penentu akses `app/Mcp/AksesClaude.php`)
- `app/Http/Controllers/Settings/PasswordController.php`
- `app/Http/Controllers/Settings/CompanyController.php`
- `app/Http/Controllers/Settings/PdfTemplateController.php`
- `app/Http/Controllers/Settings/CustomFontController.php`
- `app/Http/Controllers/Settings/InvoiceSettingsController.php`, `app/Http/Requests/Settings/UpdateInvoiceSettingsRequest.php`, `app/Services/InvoiceNumberService.php`
- `app/Http/Controllers/TemplateBuilderController.php` (sandbox legacy)
- `app/Http/Requests/Settings/UpdateCompanyRequest.php`
- `app/Models/CompanyProfile.php`, `PdfTemplate.php`, `CustomFont.php`
- `app/Services/BuilderInvoicePrinter.php`, `TemplateTokens.php`, `ItemColumns.php`
- `resources/views/pdf/template-builder.blade.php`
- `resources/js/pages/settings/index.tsx` (hub), `invoice-numbering.tsx`, `profile.tsx`, `password.tsx`, `claude.tsx`, `company.tsx`, `pdf-templates/`; `resources/js/layouts/settings-layout.tsx`
- Tests: `tests/Feature/Settings/ProfileUpdateTest.php`, `PasswordUpdateTest.php`, `InvoiceNumberingSettingsTest.php`, `tests/Feature/InvoiceNumberServiceTest.php`, `tests/Feature/PdfTemplate*Test.php`, `TemplateBuilderControllerTest.php`, `tests/Feature/Mcp/PengaturanKoneksiClaudeTest.php` (Koneksi Claude: props, definisi sambungan aktif, cabut hanya token sendiri, 404, tanpa gate)

## Asisten kategori

Di **Profil Perusahaan → Fitur AI**, ringkasan bisnis otomatis diperbarui saat saran AI diperlukan setelah 1.000 transaksi baru. Edit untuk menetapkan profil manual bersama atau kosongkan untuk kembali ke mode otomatis. Lihat [mekanisme AI](ai.md#asisten-kategori).
