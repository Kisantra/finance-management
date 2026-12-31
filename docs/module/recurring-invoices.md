# Modul: Recurring Invoices

> Otomasi penagihan berulang: user membuat **template** per klien (frekuensi monthly/quarterly/semi_annual/annual berisi snapshot item invoice dalam JSON), lalu tiap bulan men-generate **draft recurring invoice** dari template yang jatuh tempo, dan mem-**publish** draft menjadi Invoice sungguhan di tabel `invoices`. Route prefix: `/recurring-invoices`; permission: `view recurring-invoices`, `create recurring-invoices`, `edit recurring-invoices` (lihat `routes/web.php` baris ±218–264). Seeder juga membuat `delete recurring-invoices` dan `publish recurring-invoices`, tetapi **tidak dipakai** route mana pun: hapus template/draft dan publish dijaga `can:edit recurring-invoices`. Default seeder: Admin & Finance manager punya kelimanya, Staff tidak punya akses. Generate bersifat **manual** dari UI — tidak ada scheduled task.

## Nilai kontrak di tab Template

**Nilai kontrak per bulan** mencakup seluruh template berstatus aktif yang masa berlakunya bersinggungan dengan bulan pilihan, termasuk bulan mulai dan berakhir tanpa prorata. Dasarnya `invoice_template.total_amount`, yaitu jasa setelah diskon tanpa titipan pajak. Nilai setiap siklus disetarakan ke satu tahun dengan faktor 12, 4, 2 atau 1, lalu jumlahnya dibagi 12 dan dibulatkan sekali ke rupiah penuh. **Khusus kontrak bulanan** hanya menjumlahkan frekuensi bulanan.

Grafik **Jasa terjadwal** mengikuti bulan tagih dari `getValidMonths()` dan menggunakan nilai template, termasuk bila draft sudah ada. Pencarian dan filter status hanya mengubah daftar. Perubahan nominal draft masuk ke tab Penagihan. Nilai kontrak adalah estimasi berdasarkan template saat ini, bukan bukti pembayaran maupun riwayat status kontrak.

Editor bersama untuk buat dan ubah template memperlihatkan total per tagihan serta ekuivalen jasa bulanan. Rincian laba dan analitik dibuka sesuai kebutuhan. Di layar sempit, setiap item disusun sebagai kelompok kolom berlabel.

## Tabel Database

### `recurring_templates`
| Kolom | Tipe/Catatan |
|---|---|
| `client_id` | FK → `clients.id` |
| `template_name` | string |
| `start_date`, `end_date` | date — batas masa berlaku siklus |
| `frequency` | enum: `monthly`, `quarterly`, `semi_annual`, `annual` |
| `status` | enum: `active`, `inactive`, `archived` |
| `invoice_template` | **JSON** (cast `array`) — snapshot invoice: `items[]` (client_id, service_name, quantity, unit, unit_price, amount, cogs_amount, is_tax_deposit), `subtotal`, `discount_type/value/amount/reason`, `total_amount` — semua nominal integer rupiah penuh |

### `recurring_invoices`
| Kolom | Tipe/Catatan |
|---|---|
| `template_id` | FK → `recurring_templates.id` |
| `client_id` | FK → `clients.id` (disalin dari template) |
| `scheduled_date` | date — tanggal 1 bulan penagihan (kunci unik logis per template+bulan) |
| `issue_date`, `due_date` | date nullable — diisi/di-overwrite saat publish |
| `invoice_data` | **JSON** (cast `array`) — struktur sama dengan `invoice_template`; boleh diedit per-draft tanpa mengubah template |
| `status` | enum: `draft`, `published` |
| `published_invoice_id` | FK nullable → `invoices.id` setelah publish |

## Fitur

### Halaman Utama (Index: tab Penagihan / Template / Analitik)
**Alur:** GET `/recurring-invoices` (`can:view recurring-invoices`) dengan query `tab`, `month`/`year`, `template_id`, `status`, `analytics_year`, `analytics_period` (`monthly`|`quarterly`). `RecurringInvoiceController::index()` mengirim satu payload Inertia (`recurring-invoices/index`) berisi: semua template (dengan progress `generated/published/remaining` dihitung dari `getValidMonths()`), daftar recurring invoice bulan terpilih + statistik bulanan (revenue/HPP/profit dari `invoice_data`), data analytics tahunan, serta opsi form (klien aktif, services, template aktif).

**Penagihan** dibuka pertama kali. Pilih bulan lewat panah atau grafik. Urutan tahapnya **Perlu dibuat**, **Draft**, **Invoice**. Secara default halaman memilih tahap pertama yang berisi data. Parameter `status` memilih tahap tampilan. Daftar yang dikirim tetap mencakup semua tahap untuk menghitung jumlah dan nilai. Tahap Invoice mencakup dokumen yang belum bernomor. Terbitkan melalui menu Invoice.

- Satu template menyumbang nilai dari snapshot draft atau invoice berulang yang sudah ada pada bulan itu. Jika belum ada, hanya siklus valid template aktif yang menambah estimasi. `months` memuat siklus valid, `pending` memuat siklus yang belum dibuat, dan `amounts` memuat nilai per bulan. Indeks 1–12 mengikuti kalender, indeks 0 adalah Desember tahun sebelumnya.
- Nilai penagihan termasuk titipan pajak setelah diskon dan sebelum PPN. **Ringkasan laba bulanan** dan **Analitik lanjutan** masing-masing menampilkan empat `StatsCard`. Keduanya memakai pendapatan tersimpan tanpa titipan pajak, tanpa estimasi jadwal. Persentase cincin Analitik dihitung dari nominal, bukan jumlah baris.
- Buka baris **Template** untuk melihat periode, progres dan aksi sesuai izin. Filter template di Penagihan juga membatasi pembuatan draft. Tanpa filter, semua jadwal yang memenuhi syarat diproses.

**Penjelasan kode** (`app/Http/Controllers/RecurringInvoiceController.php::formatTemplate`):
```php
$totalCount = count($template->getValidMonths());     // total siklus seumur hidup
$generatedCount = $invoices->count();
'progress_pct' => $totalCount > 0 ? round(($generatedCount / $totalCount) * 100) : 0,
```
Progress template = jumlah draft/publish yang sudah digenerate dibagi total siklus valid dari model interval.

### Template — Create / Update
**Alur step-by-step:**
1. GET `/recurring-invoices/templates/create` (`can:create recurring-invoices`) → halaman `create-template` dengan opsi klien aktif & services. Edit: GET `/templates/{template}/edit` (`can:edit`).
2. Submit POST `/recurring-invoices/templates` (atau PUT `/templates/{template}`), validasi `StoreTemplateRequest`/`UpdateTemplateRequest`: `frequency in:monthly,quarterly,semi_annual,annual`, `end_date after:start_date`, `items` min 1 (quantity **integer** min 1 di sini, beda dengan invoice biasa yang decimal).
3. Controller memanggil `buildInvoiceData($data)` untuk menyusun JSON `invoice_template`: hitung `amount = unit_price × quantity` per item, `subtotal` **mengecualikan item `is_tax_deposit`**, diskon fixed/percentage, `total_amount = max(0, subtotal − discount)`.
4. Insert/update `recurring_templates` (create selalu `status='active'`) dalam transaksi; respons redirect Inertia (atau JSON untuk non-Inertia).

**Penjelasan kode** (`buildInvoiceData`):
```php
if (! $isTaxDeposit) {
    $subtotal += $amount;   // titipan pajak tidak masuk subtotal template
}
```
Berbeda dengan `InvoiceController::store` (yang menjumlahkan semua item ke subtotal), builder recurring mengecualikan item titipan pajak dari subtotal/total.

### Template — Destroy (soft-archive) & Restore
**Alur:** DELETE `/recurring-invoices/templates/{template}` (`can:edit recurring-invoices`) → `destroyTemplate()`:
```php
$hasPublished = $template->recurringInvoices()->where('status', 'published')->exists();
if ($hasPublished) {
    $template->update(['status' => 'archived']);   // jejak audit dipertahankan
} else {
    $template->recurringInvoices()->delete();
    $template->delete();
}
```
Template yang sudah punya invoice terpublish **tidak dihapus**, hanya diarsipkan; kalau belum, template beserta seluruh draft-nya dihapus permanen. POST `/templates/{template}/restore` mengembalikan status ke `active` (dipakai untuk template `archived`/`inactive`).

### Kalkulasi Siklus (Model Interval)
**Penjelasan kode** (`app/Models/RecurringTemplate.php::getValidMonths`):
```php
$cycleDate = match ($this->frequency) {
    'monthly'     => $cycleDate->addMonth(),
    'quarterly'   => $cycleDate->addMonths(3),
    'semi_annual' => $cycleDate->addMonths(6),
    'annual'      => $cycleDate->addYear(),
};
if ($cycleDate->gt($endDate)) { break; }
$months[] = ['year' => ..., 'month' => ...];
```
Siklus maju dari `start_date` per interval; bulan penagihan pertama adalah **satu interval setelah start_date** (contoh di komentar kode: start 19 Feb, end 10 Des, monthly → tagihan 19 Mar … 19 Nov; 19 Des > end, berhenti). `isValidPeriodForGeneration($year, $month)` mengecek apakah pasangan tahun-bulan ada di daftar siklus valid; `getTotalInvoicesCount()` = jumlah siklus. Catatan: method bernama `calculateNextGenerationDate()`/`isDueForGeneration()` yang disebut di .agents/README.md sudah digantikan model `getValidMonths()`/`isValidPeriodForGeneration()` di kode saat ini.

### Buat Draft Bulanan (`generateMonthly`, batch dari template aktif)
**Alur step-by-step:**
1. Di Penagihan, pilih bulan lalu **Buat N draft**, periksa daftar dan isi `issue_date` serta `due_date`, lalu **Buat draft** → POST `/recurring-invoices/monthly/generate` (`can:create recurring-invoices`), validasi inline: `month` 1–12, `year`, `due_date after_or_equal:issue_date`.
2. `generateMonthly()` mengambil template `active` (dibatasi oleh `template_id` jika dipilih) dengan `start_date < tanggal-1-bulan-target <= end_date`.
3. Per template dilewati jika: sudah ada `recurring_invoices` untuk template+bulan itu (idempoten, aman diklik ulang), atau bulan target bukan siklus valid (`isValidPeriodForGeneration` — inilah yang membuat template quarterly hanya tergenerate tiap 3 bulan).
4. Insert `recurring_invoices` status `draft` dengan `invoice_data` = **salinan** `invoice_template` dan `scheduled_date` = tanggal 1 bulan target.
5. Respons JSON `{generated, message}`.

### Monthly Draft — Store / Update / Destroy (manual per-draft)
**Alur:** POST `/recurring-invoices/monthly` (`StoreMonthlyRequest`) membuat satu draft manual dari template terpilih — `template_id` **wajib** (padahal Combobox di modal berlabel "Template (opsional)"); ditolak 422 bila sudah ada baris template+bulan yang sama; tidak dicek terhadap siklus valid/masa berlaku template. `invoice_data` disusun ulang via `buildInvoiceData` dari item yang diedit user. PUT `/monthly/{invoice}` (`UpdateMonthlyRequest`) mengubah `scheduled_date`/tanggal/`invoice_data` — **ditolak 422 jika status `published`**; tidak ada cek duplikat bulan saat `scheduled_date` dipindah. Catatan: kedua request tidak punya rule `items.*.unit`, sehingga `validated()` membuang satuan dan `buildInvoiceData` mengisi `'pcs'` untuk semua item draft manual/yang diedit. DELETE `/monthly/{invoice}` juga menolak draft yang sudah published. Semua respons JSON.

### Jadikan Invoice (`publish`: draft → Invoice sungguhan)
**Alur step-by-step:**
1. User klik **Jadikan Invoice** pada draft → dialog minta `issue_date` & `due_date` → POST `/recurring-invoices/monthly/{invoice}/publish` (`can:edit recurring-invoices`).
2. `publishMonthly()` menolak jika sudah `published`; menyimpan issue/due date lalu memanggil `$invoice->publish()`.
3. Respons JSON berisi `invoice_id` invoice draft yang dibuat + pesan "Invoice draft dibuat. Terbitkan invoice untuk mendapat nomor resmi." Tautan di daftar membuka modal `#invoice/{id}` (label nomor bila sudah terbit, "Draft · belum terbit" bila belum).

**Penjelasan kode** (`app/Models/RecurringInvoice.php::publish`):
```php
$invoice = Invoice::create([
    'billed_to_id' => $this->client_id,
    'subtotal' => $this->invoice_data['subtotal'],
    ...
    'status' => 'draft',
]);
foreach ($this->items as $itemData) { $invoice->items()->create([...]); }
$this->update(['status' => 'published', 'published_invoice_id' => $invoice->id]);
```
Publish membuat baris `invoices` + `invoice_items` nyata (idempoten: bila sudah published, mengembalikan `publishedInvoice` yang ada). Invoice dibuat berstatus draft tanpa nomor resmi. Nomor diberikan ketika diterbitkan melalui menu Invoice. `publish()` menghitung ulang subtotal dari semua baris, mempertahankan satuan dan penanda titipan pajak, lalu mengecualikan titipan dari dasar PPN. Sejak 2026-10-13, bila perusahaan PKP saat publish, invoice diberi **PPN** dari tarif Pengaturan: `ppn_amount = Invoice::ppnFor(subtotal − discount_amount, rate)` (subtotal template sudah tanpa titipan pajak), `total_amount` = subtotal seluruh baris dikurangi diskon ditambah PPN, `ppn_rate` dibekukan; bila tidak PKP, `ppn_rate = 0`. Angka di tab Penagihan **tidak** memuat PPN — PPN baru muncul di invoice hasil publish.

### Bulk Publish & Bulk Destroy
**Alur:** POST `/monthly/bulk-publish` (payload `ids[]`, `issue_date`, `due_date`) — loop publish semua draft terpilih; kegagalan per-item dicatat ke log tanpa menghentikan sisanya; respons `{published}`. POST `/monthly/bulk-destroy` (payload `ids[]`) — `whereIn(id)->where('status','draft')->delete()`; yang published otomatis kebal terhapus. Di UI, tombol **Hapus** pada bilah aksi massal langsung memanggil endpoint ini **tanpa dialog konfirmasi** (hapus satuan memakai `ConfirmDialog`).

### Analytics
**Alur:** Bagian dari index (query `analytics_year`, `analytics_period`). `buildAnalytics()` menghitung dari `invoice_data` (bukan tabel invoices!): total revenue tahun berjalan vs tahun lalu + growth rate, revenue per bulan/kuartal untuk chart, performa per template (revenue, success rate = published/total, profit margin dari `amount − cogs_amount` item), dan breakdown status draft vs published.

### Panduan & video tutorial

- Tombol **Tutorial** di header halaman (`<TutorialButton slug="recurring-invoices" />` di `resources/js/pages/recurring-invoices/index.tsx`, di samping **Buat manual** pada desktop) dan halaman `/panduan` membaca `resources/video/recurring-invoices/guide.ts` (peran, alur, tugas, dampak, contoh invoice hasil draft yang dijadikan invoice, peringatan, matriks hak akses) dan `resources/video/recurring-invoices/tutorial.tsx` (komposisi Remotion `RecurringInvoicesFinanceManager`, `RecurringInvoicesAdmin`; Staff tidak punya akses ke modul ini sehingga tidak punya video).
- Isi video: Finance manager membuat template, membuat draft Oktober 2026, menyesuaikan draft, menjadikan invoice satuan/massal, analitik; Admin melihat dampak "Jadikan Invoice" di menu Invoice (invoice Draft tanpa nomor, satuan menjadi pcs, belum masuk **Total ditagih**), peringatan, lalu arsip vs hapus template.
- File: `resources/video/recurring-invoices/{guide.ts, shots.ts, steps.ts, tutorial.tsx, screens/*.webp}`; capture `resources/video/capture/recurring-invoices.js` (login sebagai `fm@qc.test` lalu `admin@gmail.com`).
- Ambil ulang screenshot bila UI/alur berubah: jalankan server QC (`DB_DATABASE=finance_management_qc php artisan serve --host=127.0.0.1 --port=8012`), jalankan `resources/video/capture/services.js` dulu (butuh layanan contoh), lalu `resources/video/capture/recurring-invoices.js` lewat Playwright MCP (`browser_run_code_unsafe`). Skrip ini **menulis** ke DB QC (2 template, draft Oktober 2026, 1 publish = 1 invoice draft), jadi hapus data itu dulu sebelum mengulang. Lalu `python resources/video/capture/to-webp.py recurring-invoices` dan salin koordinat ke `shots.ts`. Pratinjau: `npm run video`.

## Keterkaitan Antar Modul
- **Invoices:** `publish()` menulis ke `invoices` + `invoice_items`; setelah itu invoice mengikuti alur normal (send, payment, PDF). `published_invoice_id` menautkan balik.
- **Clients:** `client_id` di template & draft; alias/inisial klien untuk nomor invoice dipakai saat invoice hasil publish dikirim.
- **Termin bawaan:** draft tanpa `due_date` diberi jatuh tempo `issue_date + CompanyProfile::defaultDueDays()` saat publish (sebelum Nov 2026 selalu +30 hari); dialog Generate, Publish, dan Publish massal mengisi jatuh tempo awal = hari ini + termin bawaan (prop `defaultDueDays`).
- **Services:** master pilihan item saat menyusun template/draft (snapshot, bukan FK).
- **Clients:** menghapus klien (`Client::delete()` + FK `onDelete('cascade')`) ikut menghapus template & semua baris `recurring_invoices` klien itu — termasuk yang published — serta invoice klien itu.
- **Invoices (hapus):** FK `published_invoice_id` `onDelete('set null')` — bila invoice hasil publish dihapus, baris recurring tetap `published` tanpa tautan, tidak bisa dihapus, dan bulan itu tidak bisa di-generate ulang untuk template tersebut.
- **Notifications:** invoice hasil publish berstatus `draft` sehingga ikut `invoices:notify-due-dates` (H-3 & H-0, pukul 08.00) ke Admin & Finance manager selama belum diterbitkan.
- **Dashboard/Sidebar:** tidak ada action count atau widget yang membaca tabel recurring (hanya entri menu **Keuangan › Invoice Berulang**).

## Invarian & Jebakan
- **Satu recurring invoice per template per bulan** — dicek di `generateMonthly` dan `storeMonthly`; generate aman diulang (idempoten).
- Draft `published` **tidak bisa** diedit/dihapus; bulk-destroy diam-diam melewati yang published.
- Semua angka finansial recurring hidup di JSON (`invoice_template`/`invoice_data`) — analytics & stats membacanya langsung; mengubah template **tidak** mengubah draft yang sudah tergenerate (data disalin saat generate).
- Subtotal template mengecualikan item `is_tax_deposit` (beda dengan invoice manual); dan saat publish, flag `is_tax_deposit` + `unit` tidak ikut tersalin ke `invoice_items`.
- Invoice hasil publish berstatus `draft` dan **belum ber-nomor** (`invoice_number` null) — nomor resmi baru diberikan saat "Terbitkan invoice" di modul Invoice (`InvoiceNumberService`).
- Bulan penagihan pertama = start_date + 1 interval (bukan bulan start_date itu sendiri).
- Template dengan invoice terpublish tidak pernah dihapus, hanya `archived` (destroyTemplate).
- Nominal integer rupiah penuh di semua field JSON; `quantity` pada recurring divalidasi **integer** min 1.

## File Kunci
- `routes/web.php` (baris ±218–264) — route templates/monthly/bulk
- `app/Http/Controllers/RecurringInvoiceController.php`
- `app/Http/Requests/StoreTemplateRequest.php`, `UpdateTemplateRequest.php`, `StoreMonthlyRequest.php`, `UpdateMonthlyRequest.php`
- `app/Models/RecurringTemplate.php` (siklus interval), `app/Models/RecurringInvoice.php` (`publish()`)
- `app/Models/Invoice.php`, `app/Models/InvoiceItem.php` (target publish)
- `resources/js/pages/recurring-invoices/index.tsx`, `create-template.tsx`, `edit-template.tsx`
