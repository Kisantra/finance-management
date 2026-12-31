# Modul: Cash Flow (Arus Kas)

> Modul monitoring dan pencatatan arus kas dalam dua menu: **Pemasukan & Pengeluaran** — satu halaman bertab **Semua** (`/cash-flow/all`, pemasukan + pengeluaran) | **Pemasukan** (`/cash-flow/income`) | **Pengeluaran** (`/cash-flow/expenses`) — dan **Transfer & Penyesuaian** (`/cash-flow/transfers`, halaman bertab **Transfer** = pindah dana antar rekening | **Penyesuaian** = koreksi saldo rekening, `?tab=adjustments`). Route prefix `/cash-flow` untuk halaman, sedangkan mutasi memakai endpoint bersama `/bank-transactions/*`. Permission granular per fitur: `view|create|edit|delete income`, `view|create|edit|delete expense`, `view|create|edit|delete transfer` — tab **Semua** butuh `view income` **dan** `view expense`; otorisasi mutasi dilakukan di FormRequest/Gate (bukan middleware route), sehingga endpoint bersama bisa dipakai user cash-flow yang tidak punya akses `bank-accounts`. Ketiga tab punya kolom & filter **Diinput oleh** (`created_by`). Sejak 9 Nov 2026 ketiga tab juga memuat **pendanaan** (kategori `financing`: setoran modal, prive, setor PPN, setor titipan pajak klien, pokok utang/piutang) berpenanda **Pendanaan** dan dirinci di kartu ringkasan karena tidak masuk Laba Rugi — lihat [Pendanaan](#pendanaan--dicatat-ditandai-tidak-masuk-laba-rugi). Setiap transaksi & pembayaran invoice juga menampilkan kotak **Jurnal** (debit/kredit yang diturunkan dari rekening & kategori, tidak disimpan, bukan buku besar) — lihat [Jurnal tampilan](#jurnal-tampilan-cara-a--debitkredit-dari-rekening--kategori). Ekspor PDF digate `can:view bank-accounts`; ekspor Excel tab Semua mengikuti izin tab Semua.

## Cakupan transaksi

[Pengaturan akses pengguna](admin-users-permissions.md#akses-rekening-dan-transaksi) berlaku juga pada semua tab, daftar sumber dana, pencarian dan ekspor. Pada mode Buatan sendiri, PDF tetap menampilkan saldo awal dan akhir rekening yang sebenarnya. Saldo berjalan per baris tidak ditampilkan karena rincian mutasi bisa tidak lengkap.

## Konfirmasi pemasukan

Formulir tambah dan ubah pemasukan memakai [pemeriksaan Kas & Bank](bank-accounts.md#konfirmasi-penerimaan-yang-mirip). Pilih **Periksa kembali** bila uangnya mungkin sudah tercatat, atau **Simpan terpisah** untuk penerimaan berbeda. Nominal berbeda, termasuk kredit penuh yang tumpang tindih dengan alokasi sebagian ke invoice, tidak terdeteksi.

## Tabel Database

### `bank_transactions` (tabel utama)

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| `id` | bigint PK | — |
| `bank_account_id` | FK → `bank_accounts`, cascade | Rekening asal/tujuan |
| `amount` | bigint (cast `integer`) | Rupiah penuh |
| `transaction_date` | date (cast `date`) | — |
| `transaction_type` | enum `credit` \| `debit` | credit = uang masuk, debit = uang keluar |
| `category_id` | FK → `transaction_categories` | Menentukan halaman mana yang menampilkan baris |
| `description` | string | — |
| `reference_number` | string, nullable | Prefix `TRF` menandai leg transfer. **Label untuk dibaca manusia saja** — bukan penanda pasangan |
| `transfer_group_id` | char(26) nullable, index | ULID yang dibagi kedua kaki satu transfer. **Ini penanda pasangan yang sesungguhnya** |
| `attachment_path` / `attachment_name` | string, nullable | Bukti transaksi di disk `public` |
| `created_by` / `updated_by` | bigint nullable (created_by ber-index), **tanpa FK** | Id pengguna di database PUSAT yang mencatat / terakhir mengubah (trait `MencatatPengguna`). Kosong untuk data sebelum Nov 2026 dan untuk proses tanpa login. `updated_by` kosong = belum pernah diubah |

### `payments` (read-only di modul ini)

`invoice_id`, `bank_account_id`, `amount`, `payment_date`, `payment_method`, `reference_number`, `attachment_path/name`, `created_by`/`updated_by` (sama dengan `bank_transactions`) — sumber kedua halaman Income; dibuat oleh modul Invoices.

## Fitur

### Redirect Index — `GET /cash-flow`

**Alur step-by-step:**

1. User membuka `/cash-flow` (menu sidebar **Pemasukan & Pengeluaran**).
2. Closure route (`routes/web.php`) mengecek permission user secara berurutan: `view income` **dan** `view expense` → redirect ke `cash-flow.all` (tab Semua); kalau tidak, `view income` → `cash-flow.income`; kalau tidak, `view expense` → `cash-flow.expenses`; kalau tidak, `view transfer` → `cash-flow.transfers`.
3. Tanpa satu pun permission tersebut → `abort(403)`.

```php
Route::get('/', function () {
    $user = request()->user();
    if ($user?->can('view income') && $user->can('view expense')) return redirect()->route('cash-flow.all');
    if ($user?->can('view income')) return redirect()->route('cash-flow.income');
    if ($user?->can('view expense')) return redirect()->route('cash-flow.expenses');
    if ($user?->can('view transfer')) return redirect()->route('cash-flow.transfers');
    abort(403);
})->name('index');
```

Diverifikasi `tests/Feature/CashFlowPermissionTest.php::test_cash_flow_index_redirects_to_first_allowed_tab` dan `tests/Feature/ArusKasSemuaTest.php::test_tab_semua_butuh_izin_pemasukan_dan_pengeluaran`.

### Navigasi: menu, tab, breadcrumb

1. Grup sidebar **Arus Kas** (`resources/js/layouts/sidebar.tsx`) berisi dua item: **Pemasukan & Pengeluaran** (`href: '/cash-flow'`, `permission: ['view income', 'view expense']` — array berarti cukup salah satu; aktif untuk prefix `/cash-flow/all`, `/cash-flow/income`, `/cash-flow/expenses`) dan **Transfer & Penyesuaian** (tidak berubah). `NavItem.permission` dan `matchPrefix` menerima `string | string[]`.
2. Klik menu → `GET /cash-flow` → redirect ke tab pertama yang diizinkan (di atas).
3. Ketiga tab memakai judul halaman yang sama, "Pemasukan & Pengeluaran", dan tab bar `CashFlowTabs` (`resources/js/pages/cash-flow/components/cash-flow-tabs.tsx`, komponen katalog `Tabs`). Tab disaring `useCan` dengan aturan yang sama dengan middleware route: **Semua** = `view income` && `view expense`, **Pemasukan** = `view income`, **Pengeluaran** = `view expense`. Ganti tab = `router.get()` ke URL tab itu tanpa membawa filter (filter tiap tab berbeda).
4. Breadcrumb header (`resources/js/layouts/header.tsx`): `/cash-flow/all` → Arus Kas › Pemasukan & Pengeluaran; `/cash-flow/income` dan `/cash-flow/expenses` → Arus Kas › Pemasukan & Pengeluaran (tautan ke `/cash-flow`) › Pemasukan / Pengeluaran.

### Tab Semua — `GET /cash-flow/all` (`can:view income` + `can:view expense`)

Pemasukan dan pengeluaran dalam satu daftar. Definisi tiap sisi **sama persis** dengan tab Pemasukan dan Pengeluaran — `UNION ALL` tiga sumber:

- pembayaran invoice (`payments`) → `direction = 'in'`;
- `bank_transactions` `credit` yang kategorinya bertipe `income` **atau `financing`** → `direction = 'in'`;
- `bank_transactions` `debit` yang kategorinya bertipe `expense` **atau `financing`** → `direction = 'out'`.

Transfer (kategori `transfer`) dan penyesuaian saldo (`adjustment`, dicatat di tab Penyesuaian halaman Transfer & Penyesuaian) **tidak** termasuk. Pendanaan termasuk (sejak 9 Nov 2026; sebelumnya dikecualikan), berpenanda dan dirinci di ringkasan; pokok utang/piutang (kategori sistem FIN-*) tampil **hanya-lihat**. Bunga (`EXP-INTEREST` / `REV-INTEREST`, bertipe `expense` / `income`) termasuk sebagai beban/pendapatan biasa. Tidak ada saldo berjalan.

**Alur step-by-step:**

1. Filter dari query string (`filterSemua()`): `date_from` + `date_to` (berlaku bila keduanya ada), `bank_accounts` (CSV id), `categories` (CSV id), `input_by` (id pengguna pusat), `search` (nomor invoice, nama klien, referensi, nama bank, deskripsi), `sort` (`date` | `amount`), `direction`, `per_page` (dibatasi 1–100), `page`.
2. `kasGabungan()` membangun tiga subquery dengan kolom seragam (`uid`, `id`, `source_type`, `direction`, `date`, `amount`, `reference_number`, lampiran, `invoice_number`, `client_name`, `bank_name`, `category_id`/`category_label`, `description`, `created_by`, `category_type`, `category_system_key`) lalu menggabungkannya dengan `unionAll` di dalam `fromSub(..., 'combined')`. Filter **kategori** mengecualikan sisi pembayaran (pembayaran tidak berkategori), sama dengan tab Pemasukan.
3. Ringkasan dalam satu query: `SUM(CASE WHEN direction = 'in' ...)`, `SUM(CASE WHEN direction = 'out' ...)`, porsi pendanaan per arah, `COUNT(*)` → `stats {total_in, total_out, net, total_count, financing_in, financing_out}`. `financing_in`/`financing_out` **sudah termasuk** di `total_in`/`total_out`.
4. Baris: `orderBy(sort, direction)` + `orderBy('uid')` sebagai pemecah seri, `offset/limit`; `barisKas()` memetakan baris, mengisi `input_by` (nama pencatat, satu query `whereIn` ke pusat per halaman) dan penanda jenis `category_type` / `is_financing` / `managed_by` (`jenisBaris()` + `BankTransaction::moduleLinks()`).
5. Respons Inertia `cash-flow/all`: `rows`, `pagination`, `stats`, `filters`, `incomeCategoryOptions` + `expenseCategoryOptions` (dialog ubah: kategori searah + grup Pendanaan, `TransactionCategory::transactionOptions()`), `filterCategoryOptions` (filter: pemasukan + pengeluaran + grup Pendanaan termasuk pokok utang/piutang), `bankAccountOptions`, `inputByOptions`, `accounts`. Opsi dialog sengaja **terpisah per arah**: kategori pengeluaran di transaksi masuk membuatnya hilang dari tab Pemasukan maupun Pengeluaran (validasi ubah kini juga memeriksa kategori yang diganti, lihat Update Transaksi).
6. UI (`resources/js/pages/cash-flow/all.tsx`): 3 `StatsCard` — **Total masuk** ("Termasuk pendanaan Rp …"), **Total keluar** ("Termasuk pendanaan Rp …"), **Selisih** bertanda ("Tanpa pendanaan: ±Rp …" = selisih dari pemasukan & beban saja) —, filter (**Rentang Tanggal**, **Rekening**, **Kategori**, **Diinput oleh**, **Cari** ber-debounce 350 ms), tabel (Tanggal, Jenis Masuk/Keluar, Keterangan — pembayaran: klien + nomor invoice + bank, transaksi: deskripsi + bank —, Kategori, Diinput oleh, Jumlah `+` hijau / `−` `ob-neg`), `Pagination`. Klik baris membuka `TransactionDetailDialog` dengan jenis `payment` / `income` / `expense` sesuai sumber & arah (pemetaan sama dengan tab Pemasukan/Pengeluaran); baris pendanaan berbadge **Pendanaan** (kolom Kategori, atau di bawah keterangan pada layar sempit); baris pokok utang/piutang membuka rincian **hanya-lihat** beserta jurnalnya. Tiap baris membawa `journal` (lihat [Jurnal tampilan](#jurnal-tampilan-cara-a--debitkredit-dari-rekening--kategori)). Tombol **Catat Pemasukan** / **Catat Pengeluaran** (izin `create income` / `create expense`, dan ada rekening) membuka `TransactionFormDialog`. **Tidak ada hapus massal** di tab ini — hapus lewat tab Pemasukan/Pengeluaran.

```php
$sumber = array_filter([
    $f['categories'] ? null : $pembayaran,       // filter kategori → tanpa pembayaran invoice
    $transaksi('credit', 'income', 'in'),
    $transaksi('debit', 'expense', 'out'),
]);
foreach (array_values($sumber) as $i => $q) {
    $bagian = DB::query()->fromSub($q, "s{$i}");
    $gabungan = $gabungan ? $gabungan->unionAll($bagian) : $bagian;
}
return DB::query()->fromSub($gabungan, 'combined');
```

Diverifikasi `tests/Feature/ArusKasSemuaTest.php` (gabungan dengan pendanaan tanpa transfer, urutan, ringkasan, filter, izin) dan `tests/Feature/PendanaanTest.php`.

### Ekspor Excel tab Semua — `GET /cash-flow/all/export/excel` (`can:view income` + `can:view expense`)

1. Tombol **Ekspor Excel** membuka `/cash-flow/all/export/excel?{filter aktif}` (`date_from`, `date_to`, `bank_accounts`, `categories`, `input_by`, `search`) di tab baru lewat `companyUrl()`.
2. `exportAll()` memakai `filterSemua()` + `kasGabungan()` yang sama dengan halaman, **tanpa paginasi**, urut tanggal naik (lalu `uid`).
3. `App\Exports\ArusKasExport` (`FromArray`): kolom Tanggal (`d/m/Y`), Jenis (Masuk/Keluar), Sumber (Pembayaran invoice / Transaksi langsung), Rekening, Keterangan, Kategori, Diinput oleh (`Tidak tercatat` bila kosong), Masuk (Rp), Keluar (Rp), No. Referensi, dan — **ditambahkan di akhir** agar indeks kolom lama tidak bergeser — **Jenis (Laba Rugi/Pendanaan)** berisi `Laba Rugi` atau `Pendanaan`. Judulnya bukan "Jenis" polos karena kolom ke-2 sudah bernama "Jenis". Kolom nominal berformat `#,##0`. Tanpa saldo berjalan.
4. Nama file `arus-kas_{date_from}_{date_to}.xlsx`, atau `arus-kas_semua-waktu.xlsx` tanpa rentang tanggal.

### Kolom & filter "Diinput oleh" (tab Semua, Pemasukan, Pengeluaran)

1. Sumber: `created_by` di `payments` / `bank_transactions` — id pengguna PUSAT tanpa FK, diisi trait `MencatatPengguna` sejak Nov 2026.
2. Filter `?input_by={id}` (`pencatatDipilih()`) diterapkan di setiap sisi query (`payments.created_by` / `bank_transactions.created_by`).
3. Nama dicari `namaPengguna()`: `User::whereIn('id', ...)` di database pusat untuk id di halaman itu saja — **jangan** join/`whereHas` tabel `users` dari query bisnis (database perusahaan). `created_by` kosong → UI menampilkan **Tidak tercatat** (redup); id yang tidak ditemukan di pusat → **Pengguna dihapus**.
4. Pilihan filter `inputByOptions` (`pilihanPencatat()`): pengguna yang pernah mencatat transaksi bank **atau** pembayaran di perusahaan ini (distinct `created_by` kedua tabel), urut nama.
5. Kolom tampil mulai `lg` di tab Semua dan mulai `xl` di tab Pemasukan/Pengeluaran (kolomnya lebih banyak); di layar kecil tabel memprioritaskan keterangan & nominal.

### Halaman Income — `GET /cash-flow/income` (`can:view income`)

Income adalah **UNION dua sumber**: pembayaran invoice (`payments`) + transaksi bank `credit` yang kategorinya bertipe `income` **atau `financing`** (pendanaan masuk: setoran modal, penerimaan pinjaman, cicilan pokok piutang — berpenanda).

**Alur step-by-step:**

1. User membuka halaman / mengubah filter (`date_from`, `date_to`, `clients` (CSV id), `categories` (CSV id), `input_by` (id pencatat), `search`, `sort`, `direction`, `per_page`, `page`).
2. `CashFlowController::income()` membangun dua subquery:
   - **Payment side**: join `payments → invoices → clients → bank_accounts`, kolom diseragamkan (`uid = 'payment-{id}'`, `source_type='payment'`, `category_* = NULL`).
   - **Transaction side**: join `bank_transactions → bank_accounts → transaction_categories` dengan `transaction_type='credit'` **dan** `transaction_categories.type IN ('income','financing')` (`uid = 'transaction-{id}'`). Kedua sisi membawa `category_type` & `category_system_key` (NULL di sisi pembayaran).
3. Kedua subquery digabung `unionAll` dalam `DB::query()->fromSub(...)`. Kekhususan filter: memilih filter **client** mengecualikan sisi transaksi (client hanya ada di payments); memilih filter **kategori** mengecualikan sisi payments.
4. `ringkasanTab()` menghitung dari union dalam satu query `stats {total_amount, pl_amount, financing_amount, total_count}` — `pl_amount` = pembayaran invoice + transaksi berkategori pemasukan (masuk Laba Rugi), `financing_amount` = pendanaan, `total_amount` = keduanya; baris diambil manual dengan `offset/limit` (paginasi manual `paginationMeta()`).
5. Respons `Inertia::render('cash-flow/income', ...)` dengan `rows` (termasuk `input_by` = nama pencatat atau `null`, dan `category_type` / `is_financing` / `managed_by`), `pagination`, `stats`, `filters`, `clientOptions`, `categoryOptions` (dialog ubah: `TransactionCategory::transactionOptions('income')` = pemasukan + grup Pendanaan), `filterCategoryOptions` (filter: ditambah pokok utang/piutang yang masuk), `inputByOptions`, `accounts` (untuk dialog create).
6. UI (`resources/js/pages/cash-flow/income.tsx`): tab bar, 3 `StatsCard` — **Pemasukan (masuk Laba Rugi)**, **Pendanaan (tidak masuk Laba Rugi)**, **Total masuk** ("Pemasukan + Pendanaan") —, filter (termasuk **Diinput oleh**), tabel dengan checkbox bulk (kecuali baris hanya-lihat) dan kolom **Diinput oleh**, badge **Pendanaan**, tombol Ekspor PDF, dialog create income (via `bank-transactions.store`), detail dialog dengan preview attachment.

**Penjelasan kode** (`app/Http/Controllers/CashFlowController.php`):

```php
$includePayments = empty($categoryIds);
$includeTransactions = empty($clientIds);

$unionQuery = DB::query();
if ($includePayments && $includeTransactions) {
    $unionQuery->fromSub(function ($q) use ($paymentsSelect, $transactionsSelect) {
        $q->fromSub($paymentsSelect, 'p')->unionAll(DB::query()->fromSub($transactionsSelect, 't'));
    }, 'combined');
}
```

`uid` (`payment-N` / `transaction-N`) dipakai UI untuk membedakan sumber baris saat bulk delete.

### Halaman Expenses — `GET /cash-flow/expenses` (`can:view expense`)

**Alur step-by-step:**

1. Filter: `date_from/date_to`, `categories`, `bank_accounts`, `input_by`, `search`, sort/paginasi.
2. Query tunggal: `bank_transactions` join `bank_accounts` + `transaction_categories`, dengan `transaction_type='debit'` **dan** `transaction_categories.type IN ('expense','financing')`. (Leg debit transfer tidak muncul karena kategorinya bertipe `transfer`.)
3. `stats {total_amount, pl_amount, financing_amount, total_count}` dari query terklon sebelum select/limit (`ringkasanTab()`): `pl_amount` = beban (masuk Laba Rugi), `financing_amount` = pendanaan keluar.
4. Respons Inertia `cash-flow/expenses` + `categoryOptions` (dialog ubah: pengeluaran + grup Pendanaan), `filterCategoryOptions` (ditambah pokok utang/piutang yang keluar), `bankAccountOptions`, `inputByOptions`, `accounts`; tiap baris membawa `input_by`, `category_type`, `is_financing`, `managed_by`.
5. UI menampilkan tab bar, 3 `StatsCard` — **Beban (masuk Laba Rugi)**, **Pendanaan (tidak masuk Laba Rugi)**, **Total keluar** ("Beban + Pendanaan") —, tabel dengan kolom **Diinput oleh** dan badge **Pendanaan**, filter Combobox kategori/rekening/**Diinput oleh**, dialog create expense, bulk delete (kecuali baris hanya-lihat), Ekspor PDF (menyertakan `bank_accounts` terpilih).

### Pendanaan — dicatat, ditandai, tidak masuk Laba Rugi

Pendanaan = transaksi berkategori `financing`: uang yang menggeser saldo rekening tetapi **bukan** pendapatan/beban — setoran modal, prive (penarikan modal), setor PPN, setor titipan pajak klien (aturan Laba Rugi mewajibkan keduanya bertipe `financing`, [profit-loss.md](profit-loss.md) › Invarian), serta pokok utang/piutang dari modul Utang/Piutang. Sebelum 9 Nov 2026 kategori ini tidak bisa dipilih di formulir dan tidak tampil di tab mana pun; staf terpaksa memakai kategori pendapatan/beban (Laba Rugi salah tanpa tanda) atau tidak mencatat (saldo tidak cocok dengan bank). Keputusan pemilik: **Opsi A** — tetap tiga tab, pendanaan ikut daftar Pemasukan/Pengeluaran dengan penanda dan kartu terpisah (opsi tab Pendanaan terpisah ditolak).

**Mencatat** (dialog bersama `transaction-form-dialog.tsx` di tab Semua/Pemasukan/Pengeluaran dan header rekening Kas & Bank):

1. Pemilih **Kategori** (`GET /api/transaction-categories?type=credit|debit`) menambahkan **grup Pendanaan di urutan terakhir** (`TransactionCategory::financingOptions()`): induk `financing` non-sistem sebagai judul non-aktif, sub non-sistemnya bisa dipilih. Grupnya sama untuk pemasukan dan pengeluaran (pendanaan tidak punya arah tetap: setoran modal masuk, prive keluar, restitusi PPN masuk). Klien (`withFinancingGroup()`, `resources/js/components/shared/financing.tsx`) memberi judul bagian **"Pendanaan · tidak masuk Laba Rugi"** (garis pemisah + ikon `Landmark`, lewat opsi `section` Combobox) — judul ini tetap tampil saat mencari.
2. Setelah sub pendanaan dipilih: pemicu menampilkan penanda **Pendanaan** (opsi `tag` Combobox, gaya Badge `outline`) dan di bawah field muncul petunjuk `FinancingHint`: *"Pendanaan: saldo {nama rekening} bertambah/berkurang Rp X, Laba Rugi tidak berubah."* — bertambah untuk pemasukan, berkurang untuk pengeluaran, nominal mengikuti isian Jumlah (tanpa nominal bila Jumlah kosong). Dialog ubah (`TransactionDetailDialog`) memakai grup & petunjuk yang sama (tanpa nama rekening).
3. "+ Tambah" (kategori cepat) tidak menawarkan induk pendanaan; grup baru masuk sebelum grup Pendanaan.
4. Server (`App\Http\Requests\Concerns\MemeriksaKategoriTransaksi`, dipakai `StoreBankTransactionRequest` dan `UpdateBankTransactionRequest`): `financing` sah untuk `credit` **dan** `debit` bila **bukan kategori sistem** dan **berupa sub** (`parent_id` terisi). Ditolak dengan pesan terbaca: kategori sistem (FIN-LOAN-*, FIN-RCV-*, juga bunga EXP-/REV-INTEREST — "dipakai otomatis oleh modul Utang/Piutang … Catat lewat menu Utang atau Piutang."), kategori induk yang punya anak (aturan lama), dan induk pendanaan tanpa anak (dipakai langsung, ia membuat Pakai Template melewati grupnya). Arah tetap diperiksa untuk `income`/`expense`; `transfer` tetap diterima seperti sebelumnya; `adjustment` tetap ditolak (perilaku lama, di luar lingkup).

**Menampilkan:**

- Tab Pemasukan/Pengeluaran/Semua memuat `financing` searah transaksinya; setiap baris membawa `category_type`, `is_financing`, `managed_by`. Badge **Pendanaan** = `FinancingBadge` (Badge `outline` + `Landmark`; nada netral karena pendanaan adalah jenis, bukan status/arah).
- Kartu ringkasan memisahkan uang non-Laba Rugi (lihat masing-masing tab di atas). Kunci prop: `stats.pl_amount` + `stats.financing_amount` = `stats.total_amount` (Pemasukan/Pengeluaran); `stats.financing_in`/`financing_out` sudah termasuk di `total_in`/`total_out` (Semua).
- Filter **Kategori** di ketiga tab memakai `filterCategoryOptions`: grup Pendanaan + kategori pokok utang/piutang searah di bawah judul "Dari Utang & Piutang".

**Pokok utang/piutang — hanya-lihat.** Transaksi berkategori sistem `FIN-LOAN-IN`, `FIN-LOAN-OUT`, `FIN-RCV-OUT`, `FIN-RCV-IN` (`TransactionCategory::POKOK_MODUL`) dicatat modul Utang/Piutang:

- UI: ikon gembok di kolom centang, tanpa centang/hapus massal, baris membuka **rincian hanya-lihat** (sejak 9 Nov 2026, agar jurnalnya bisa dilihat; dulu tidak bisa diklik) tanpa kontrol ubah/hapus, catatan `ManagedByNote` "Hanya-lihat · **kelola di Utang/Piutang** →" yang menaut ke `/loans` atau `/receivables` (hanya bila pengguna punya `view loans` / `view receivables`; selain itu teks biasa). Tab transaksi Kas & Bank juga menyembunyikan tombol hapusnya.
- Tautan (`BankTransaction::moduleLinks()`, satu query per halaman) membuka data spesifiknya lewat `?search=` bila bisa ditentukan dari kode pencatatnya: `FIN-LOAN-IN` / `FIN-RCV-OUT` → `reference_number` = nomor utang/piutang (diisi LoanController/ReceivableController); `FIN-RCV-IN` → nomor piutang dari deskripsi "Pembayaran piutang pokok: {nomor} - …"; `FIN-LOAN-OUT` → **nama pemberi pinjaman** dari deskripsi "Pembayaran pokok pinjaman - {nama}" (halaman Utang tersaring per pemberi; bisa lebih dari satu utang, karena `reference_number` pembayaran adalah isian bebas). Tidak bisa ditentukan → halaman indeks modul.
- Server menolak ubah/hapus lewat endpoint Arus Kas & Kas & Bank: `PUT /bank-transactions/{id}` (403 dari `UpdateBankTransactionRequest`), `DELETE /bank-transactions/{id}` (403 `abort_if`), `POST /bank-transactions/bulk-delete` dan `POST /cash-flow/bulk-delete` (403 bila satu saja di seleksi). Pesannya: *"Transaksi ini pokok utang yang dicatat otomatis oleh modul Utang, jadi tidak bisa diubah atau dihapus dari sini. Kelola lewat menu Utang."* (`BankTransaction::moduleLockMessage()`). Modul Utang/Piutang tidak terpengaruh: mereka membuat transaksi langsung lewat model, dan `LoanController::destroy` tetap menghapus pencairannya sendiri.
- Pengecualian: pencairan utang **yatim** (`FIN-LOAN-IN` yang nomor utangnya sudah tidak ada — warisan data sebelum `LoanController::destroy` ikut menghapus pencairan) tidak dikunci, supaya saldonya tetap bisa dikoreksi.
- Bunga (`EXP-INTEREST` / `REV-INTEREST`) bukan pendanaan: tetap beban/pendapatan biasa, bisa diubah seperti sebelumnya.

**Laba Rugi tidak berubah**: `ProfitLossService` mengecualikan `financing` dari semua baris dan dari bucket "belum diklasifikasi" lewat tipenya (tanpa perubahan kode). **Konsistensi dengan Ringkasan**: tanpa transfer & penyesuaian, Masuk/Keluar/Selisih tab Semua untuk satu bulan = Pemasukan/Pengeluaran/Arus bersih kartu Arus Kas di Ringkasan (keduanya menghitung pendanaan) — dites `PendanaanTest::test_tanpa_transfer_dan_penyesuaian_selisih_arus_kas_semua_sama_dengan_dashboard`.

Diverifikasi `tests/Feature/PendanaanTest.php` (validasi, opsi pemilih, daftar & kartu per tab, hanya-lihat + penolakan server, yatim, ekspor Excel/PDF, Laba Rugi tetap, invarian Ringkasan, pengguna hanya-lihat).

### Jurnal tampilan (Cara A) — debit/kredit dari rekening & kategori

Sejak 9 Nov 2026 setiap transaksi menampilkan kotak **Jurnal**: akun mana yang didebit dan dikredit, saat **mencatat** (pratinjau langsung), **melihat**, dan **mengubah**. Keputusan pemilik: **Cara A** — jurnal **diturunkan** dari data yang sudah ada (rekening + kategori + arah + jumlah; untuk pembayaran invoice dari titipan pajak & PPN invoicenya). **Tidak ada yang disimpan**: tanpa migrasi, tabel, atau izin baru, dan Laba Rugi tidak berubah. Ini **bukan buku besar** — belum ada bagan akun, saldo per akun, atau jurnal manual (fase terpisah yang ditunda); karena itu kotaknya selalu berketerangan *"Jurnal otomatis dari rekening & kategori · belum buku besar"*.

**Aturan** (satu definisi: `App\Services\JournalService`; nama akun bahasa Indonesia):

| Transaksi | Debit | Kredit |
|---|---|---|
| Pemasukan (`credit`, kategori `income`) | rekening | label kategori |
| Pengeluaran (`debit`, kategori `expense`) | label kategori | rekening |
| Pendanaan masuk / keluar (`financing`) | rekening / akun pendanaan | akun pendanaan / rekening |
| Pokok utang `FIN-LOAN-IN` / `FIN-LOAN-OUT` | rekening / **Utang Pinjaman – {pemberi pinjaman}** | Utang Pinjaman – {…} / rekening |
| Pokok piutang `FIN-RCV-IN` / `FIN-RCV-OUT` | rekening / **Piutang – {debitur}** | Piutang – {…} / rekening |
| Bunga `EXP-INTEREST` / `REV-INTEREST` | beban/pendapatan biasa berlabel kategori | |
| Penyesuaian (`adjustment`) | label kategori (kategori sistem Penyesuaian Saldo → akun **Penyesuaian Saldo**), arah menurut credit/debit | |
| Transfer antar rekening (sepasang kaki) | rekening **tujuan** (jumlah diterima) + **Biaya Admin Transfer** (bila ada) | rekening **asal** (jumlah + biaya admin) |
| Pembayaran invoice | rekening (penuh) + **PPh 23 Dibayar di Muka** (bagian potongan PPh 23 yang ikut lunas, proporsional; hanya invoice yang dipotong klien, sejak 2026-11-18) + **Selisih Kurs** bila rugi kurs (tagihan USD, sejak 2026-11-20) | **Titipan Pajak Klien** → **PPN Keluaran** → **Pendapatan dari Invoice** (lihat bawah) + **Selisih Kurs** bila laba kurs. Tagihan USD dialokasikan atas Rupiah yang tertutup dinilai dengan kurs invoice (`Invoice::settledAtInvoiceRate`); selisihnya dengan uang yang masuk (kurs saat diterima) ke Selisih Kurs, sehingga Σ-nya = `fx_difference` Laba Rugi (`JournalService::paymentLines($settled)`, cermin `paymentJournal(…, settled)` di `lib/journal.ts`) |
| Pembayaran Debit Note talangan | rekening (penuh) | **Talangan Biaya Klien** (semua itemnya talangan, tanpa PPN; `JournalService::depositAccountFor()` dari `Invoice::isPassThrough()`). Debit Note **tagihan jasa** dijurnal seperti pembayaran invoice di atas |

- **Nama rekening** = `BankAccount::journalNameFor()`: rekening bank "BCA Operasional — BCA" (sama dengan label pemilih), kas cukup namanya ("Kas Kecil").
- **Akun pendanaan**: sub pendanaan **template** memakai akun neraca, bukan labelnya — Setoran Modal Pemilik → **Modal Pemilik**, Prive Pemilik → **Prive Pemilik**, Setor PPN → **PPN Keluaran**, Setor Titipan Pajak Klien → **Titipan Pajak Klien**, Bayar Talangan Klien → **Talangan Biaya Klien**. Peta tunggalnya `CategoryTemplateService::JOURNAL_ACCOUNTS` (di samping `TEMPLATE`), dicocokkan dengan nama ternormalisasi yang sama dengan Pakai Template (`normalize()`). "PPN Keluaran" dan "Titipan Pajak Klien" sengaja **sama persis** dengan akun yang dikredit pembayaran invoice, sehingga setor PPN terlihat menutup PPN yang diterima; begitu pula "Talangan Biaya Klien": talangan yang dibayar (Debit) ditutup pembayaran Debit Note (Kredit). Sub pendanaan buatan pengguna memakai labelnya sendiri.
- **Nama pihak pokok utang/piutang** dicari **sekali per halaman** (bukan per baris): `FIN-LOAN-IN` → `loans.lender_name` lewat `reference_number` = nomor utang; `FIN-LOAN-OUT` → nama dari deskripsi "Pembayaran pokok pinjaman - {nama}" (`BankTransaction::lenderFromDescription()`, tanpa query); `FIN-RCV-OUT` → nomor piutang di `reference_number`, `FIN-RCV-IN` → nomor dari deskripsi (`BankTransaction::receivableNumberFromDescription()`, dipakai juga `moduleLinks()`), lalu nama debitur polimorfik (klien atau karyawan pusat) lewat satu query `receivables` + eager load. Tidak ketemu (mis. utang yatim) → "Utang Pinjaman" / "Piutang" tanpa nama.
- **Kaki transfer** di Kas & Bank (satu rekening) menampilkan jurnal transfer lengkap bila pasangannya ketemu (tepat satu kaki keluar + satu kaki masuk per `transfer_group_id`, cadangan `reference_number` TRF; satu query per halaman). Kaki tanpa pasangan (mis. dicatat sendiri lewat Catat Pemasukan berkategori transfer) dijurnal biasa dengan label kategorinya.
- Setiap jurnal: debit dulu lalu kredit, **Σ debit = Σ kredit**, rupiah penuh, baris bernilai nol tidak tampil.

**Pembayaran invoice — "titipan dulu", bukan proporsional.** Bagian satu pembayaran = alokasi kumulatif **sesudah** pembayaran ini − alokasi kumulatif **sebelumnya**, dengan pembayaran invoice itu diurutkan `(payment_date, id)` dan alokasi = `Invoice::allocatePayments()` — rumus yang sama persis dengan Laba Rugi ([profit-loss.md](profit-loss.md)). Contoh: invoice jasa 10.000.000 + titipan 500.000 + PPN 1.100.000; DP 300.000 → Kredit Titipan 300.000; pembayaran 4.000.000 berikutnya → Titipan 200.000 + PPN Keluaran 1.100.000 + Pendapatan dari Invoice 2.700.000; pelunasan 7.300.000 → Pendapatan 7.300.000. **Invarian (dites):** untuk satu periode, Σ kredit "Pendapatan dari Invoice" atas pembayaran di periode itu = pendapatan invoice Laba Rugi, dan Σ kredit "PPN Keluaran" = memo PPN Keluaran Laba Rugi. **HPP tidak dijurnal di pembayaran**: pengakuan HPP (cost recovery) tidak menggerakkan uang, jadi tidak ada baris kas untuknya.

**Satu sumber, dua tempat menghitung:**

1. **Tersimpan** (daftar & rincian): server menghitung `journal` per baris — `CashFlowController` (tab Semua/Pemasukan/Pengeluaran lewat `jurnalBaris()` → `JournalService::forPayments()` + `forTransactions()`; tab Transfer lewat `transferLines()`), `BankTransactionController::indexTransactions()`/`indexPayments()` (tab Kas & Bank). Query tambahan per halaman, tidak per baris: pembayaran + invoice terkait (2), nama pihak (hanya bila ada barisnya), pasangan transfer (hanya di Kas & Bank) — dikunci `JurnalTest::test_nama_pihak_dicari_sekali_per_halaman_bukan_per_baris`. Kolom tambahan UNION ada di `kolomJurnalPembayaran()`/`kolomJurnalTransaksi()` (urutannya wajib sama). Ekspor Excel tidak menghitung jurnal.
2. **Pratinjau** di formulir: `resources/js/lib/journal.ts` (`cashJournal`, `transferJournal`, `paymentJournal`, `allocatePayments`, `paidBefore`) adalah cermin langsung PHP-nya dan hanya merangkai data dari server: tiap opsi kategori yang bisa dipilih membawa `journal_account` (`JournalService::counterAccountFor()`, di `TransactionCategory::selectOptions()`/`financingOptions()` dan `/api/transaction-categories`), tiap rekening membawa `journal_name` (`accountsForForm()`, halaman Kas & Bank, `/api/bank-accounts`), invoice membawa `tax_deposit_total`, `ppn_amount`, dan daftar pembayarannya (`/invoices/{id}/data`). Kategori cepat ("+ Tambah", pemasukan/pengeluaran) memakai labelnya.

**Tampilan** (komponen katalog `JournalBox`, `resources/js/components/shared/journal-box.tsx`):

- **Catat Pemasukan/Pengeluaran** (`transaction-form-dialog.tsx`, Arus Kas & Kas & Bank): kotak **Jurnal · Pratinjau** di bawah Kategori, berubah saat rekening/kategori/jumlah berubah; sebelum kategori dipilih: *"Pilih kategori untuk melihat jurnalnya."*; tanpa jumlah: akun tampil dengan "—".
- **Tata letak satu kolom** (10 Nov 2026, menggantikan dua kolom "Detail Transaksi"/"Keterangan" yang menyisakan ruang kosong di kolom kanan), mengikuti dialog Catat pembayaran invoice: **Jumlah** → **Tanggal | Rekening** (berdampingan mulai `sm`, bertumpuk di ponsel) → **Kategori** (+ Tambah di label, `FinancingHint` di bawahnya) → **Jurnal** → **Deskripsi** (Textarea 2 baris) → **Nomor Referensi** → **Lampiran Bukti**; Dialog ukuran katalog `lg`. Dialog **ubah** memakai urutan & lebar yang sama, dengan **Rekening** tampil nonaktif (tidak bisa diganti). Rincian hanya-lihat, Detail Pembayaran, dan Detail Transfer tetap `2xl`. Isi dialog satu kolom ±1.030 px (Catat dengan jurnal) — di layar setinggi 720–900 px dialog bergulir dan tombol Simpan baru terlihat setelah digulir; di 1080 px terlihat langsung.
- **Transfer** (`transfer-dialog.tsx`, juga Isi ulang kas): pratinjau Debit tujuan + biaya admin / Kredit asal di bawah ringkasan; tanpa rekening sumber/tujuan → placeholder.
- **Rincian/ubah** (`transaction-detail-dialog.tsx`): dialog ubah pemasukan/pengeluaran menampilkan jurnal **tersimpan** dari server selama jumlah & kategori belum diubah, lalu **Pratinjau** begitu salah satunya diubah (rekening tidak bisa diganti di sini); rincian pembayaran invoice dan Detail Transfer menampilkan jurnal tersimpan.
- **Hanya-lihat**: baris pokok utang/piutang kini **membuka** "Rincian Pemasukan/Pengeluaran" hanya-lihat (jumlah, tanggal, kategori + badge Pendanaan, referensi, deskripsi, catatan "Hanya-lihat · kelola di Utang/Piutang", lampiran, jurnal) — tanpa kontrol ubah/hapus. Kunci server **tidak berubah** (PUT/DELETE tetap 403). Pengguna tanpa `edit income`/`edit expense` juga mendapat rincian hanya-lihat (dulu formulir ubah tanpa tombol simpan); tanpa `edit transfer`, Detail Transfer menyembunyikan isian ubahnya.
- **Ponsel**: tabel tiga kolom (Akun · Debit (Rp) · Kredit (Rp)), nominal tanpa "Rp" agar muat di 390 px, akun kredit menjorok; baris **Jumlah** tampil bila semua nominal diketahui.

Diverifikasi `tests/Feature/JurnalTest.php` (setiap aturan di atas, cadangan nama, kueri per halaman, transfer, penyesuaian, air terjun pembayaran: tanpa titipan, titipan saja, PPN saja, keduanya, DP < titipan, beberapa pembayaran bertanggal sama, pembayaran mundur tanggal, invarian Laba Rugi, data pratinjau di opsi/rekening/invoice, JSON Kas & Bank, tidak ada yang disimpan).

### Halaman Transfers — `GET /cash-flow/transfers` (`can:view transfer`)

Satu transfer = **dua baris** `bank_transactions` (debit di rekening asal, credit di rekening tujuan) yang berbagi **`transfer_group_id`** (ULID). Halaman menampilkan pasangan tersebut sebagai satu baris.

> **Invarian:** pasangan kaki transfer ditentukan `transfer_group_id`, **tidak pernah** `reference_number`.
> Sebelum 2026-11-02 pasangan dibentuk konvensi string `'TRF'.time()` yang beresolusi **detik**: dua
> transfer di detik yang sama berbagi `reference_number`, sehingga menghapus salah satunya ikut
> menghapus kedua kaki transfer yang lain dan menggeser saldo tanpa jejak. `reference_number` kini
> berformat `TRF{Ymd}-{6 karakter terakhir ULID}` dan hanya dipakai sebagai label.
> Baris warisan yang `transfer_group_id`-nya masih null tetap dipasangkan lewat `reference_number`
> sebagai cadangan — dan untuk baris itu ambiguitasnya masih ada. Migrasi
> `2026_11_02_143410` memberi ULID hanya pada kelompok yang terurai **bersih** (tepat satu debit +
> satu kredit); kelompok ambigu sengaja dibiarkan null dan dicatat ke log untuk ditinjau manual.

**Alur step-by-step:**

1. Filter: `date_from/date_to`, `bank_accounts`, `search`, paginasi.
2. Query dasar mengambil **sisi credit** saja: `transaction_type='credit'`, kategori bertipe `transfer`, `reference_number` not null.
3. Setelah paginasi, seluruh `reference_number` di halaman itu dicari pasangan **debit**-nya dalam satu query, di-key by reference. (Tampilan daftar masih memakai reference; yang pindah ke `transfer_group_id` adalah jalur **ubah dan hapus**, tempat salah-pasangan merusak data.)
4. Tiap baris digabung: `amount` (nominal diterima), `total_debit` (nominal keluar dari rekening asal), `admin_fee = max(0, total_debit − amount)`, `from_account` (dari leg debit), `to_account` (dari leg credit), attachment.
5. Respons Inertia `cash-flow/transfers`; UI menampilkan arah transfer antar-rekening, biaya admin, dan dialog create transfer. Halaman memakai `Tabs` **Transfer** | **Penyesuaian** (`?tab=adjustments`; props `tab`, `rows`, `adjustments`, `adjustmentStats`): hanya tab aktif yang diisi. Rincian/ubah satu transfer: klik baris → dialog **Detail Transfer** (jumlah, biaya admin, tanggal, deskripsi bisa diubah; rekening tidak). Tab Penyesuaian: lihat [Penyesuaian saldo](#penyesuaian-saldo--koreksi-saldo-rekening).

```php
$rows = $credits->map(function ($c) use ($debits, &$totalTransferAmount) {
    $debit = $debits->get($c->reference_number);
    return [
        'amount' => (int) $c->amount,
        'total_debit' => $debit ? (int) $debit->total_debit : (int) $c->amount,
        'admin_fee' => $debit ? max(0, (int) $debit->total_debit - (int) $c->amount) : 0,
        ...
    ];
});
```

### Penyesuaian saldo — koreksi saldo rekening

Tab **Penyesuaian** di halaman Transfer & Penyesuaian (`GET /cash-flow/transfers?tab=adjustments`, `can:view transfer`; `CashFlowController::halamanPenyesuaian`) memuat koreksi saldo rekening bank/kas ketika saldo di aplikasi berbeda dengan **rekening koran** atau **hitung fisik kas**. **Tidak ada permission baru**: memakai `view|create|edit|delete transfer` (`BankTransaction::permissionFeature()` mengembalikan `transfer` untuk kategori bertipe `adjustment`; cermin klien `featureOf` di `bank-accounts/components/transactions-tab.tsx`).

**Cara mengisi:** pengguna mengetik **saldo seharusnya** per **tanggal**; dialog menampilkan **saldo tercatat per tanggal itu** (semua mutasi sampai akhir tanggal: saldo awal + pembayaran invoice + kredit − debit) dan **selisihnya** (tambah/kurang). Server **menghitung ulang** selisih sendiri dari saldo seharusnya — selisih/jumlah/arah/kategori kiriman klien tidak dipakai. Selisih 0 → 422 (tidak bisa disimpan). Hasilnya **satu baris** `bank_transactions` berkategori sistem **Penyesuaian Saldo**: `credit` bila selisih positif, `debit` bila negatif, `amount` = |selisih|.

**Alur step-by-step:**

1. Dialog **Catat Penyesuaian** (`adjustment-dialog.tsx`): Rekening (Combobox), Tanggal (DatePicker, bawaan hari ini), Saldo seharusnya (CurrencyInput), kotak saldo tercatat + selisih, Keterangan/alasan (wajib), Lampiran (opsional), pratinjau **Jurnal**.
2. Kartu **Saldo tercatat** dan **Selisih** memakai `StatsCard`. Setelah memilih rekening, periksa tanggal dan arah perubahan saldo sebelum menyimpan. Saldo tercatat diambil dari `GET /cash-flow/adjustment-balance?account=&date=&exclude=` (`can:view transfer`) → `BankAccount::balanceAsOf()`. Rumus saldo per tanggal **satu-satunya** ada di `BankAccount::balanceRange()` (dipakai juga alat Claude `MutasiRekening` → `saldo_rekening`); jangan menulis rumus saldo kedua.
3. Simpan: `POST /bank-transactions/adjustment` (`StoreAdjustmentRequest`, izin `create transfer`; `bank_account_id`, `adjustment_date`, `expected_balance` bulat, `description` wajib, `attachment`) → `BankTransactionController::storeAdjustment()`.
4. Klik baris → rincian + **Ubah** (`PUT /bank-transactions/{id}/adjustment`, `UpdateAdjustmentRequest`, izin `edit transfer`, hanya baris berkategori `adjustment`): tanggal, saldo seharusnya, keterangan, lampiran. Selisih dihitung ulang dengan **mengecualikan baris itu sendiri** (`exclude`). Rekening & kategori tetap, jadi **penyesuaian lama berkategori buatan pengguna tetap memakai kategorinya**. **Hapus** lewat `DELETE /bank-transactions/{id}` (`delete transfer`, `ConfirmDialog`).
5. Daftar tab: semua transaksi berkategori bertipe `adjustment` (kategori sistem maupun kategori buatan pengguna dari data lama) — tanggal, rekening, keterangan, arah (menambah/mengurangi saldo), jumlah, diinput oleh; kartu Total Menambah/Mengurangi Saldo + jumlah; filter rentang tanggal, rekening, cari keterangan.

**Kategori sistem `ADJ-BALANCE`** (`TransactionCategory::ADJUSTMENT_KEY`; `type=adjustment`, label "Penyesuaian Saldo", tanpa `pl_group`, tanpa induk): dibuat migrasi tenant `2026_12_07_090000_add_penyesuaian_saldo_category` untuk perusahaan yang sudah berjalan (expand-only, idempoten; database tanpa satu kategori pun dilewati) dan `TransactionCategorySeeder` untuk instalasi baru; `TransactionCategory::penyesuaianSaldo()` membuatnya bila belum ada. "Pakai Template" tidak menyentuhnya (hanya menambah). Karena `system_key`-nya terisi, halaman Kategori Transaksi menolak mengubah/menghapusnya. Ia **tidak bisa dipilih** di formulir Pemasukan/Pengeluaran: `MemeriksaKategoriTransaksi` menolak tipe `adjustment` (422) dan `opsiPemilih('credit'|'debit')` tidak menawarkannya.

**Tidak masuk Laba Rugi:** hanya mengoreksi saldo, seperti transfer & pendanaan. `ProfitLossService` memakai tipe kategori (`income`/`expense` + `pl_group`) dan bucket "belum diklasifikasi" hanya memuat tipe `income`/`expense`, jadi penyesuaian tidak pernah terhitung (`UbahTransferPenyesuaianTest`). Selisih yang **sebabnya diketahui** (biaya bank, bunga, setoran yang belum dicatat) dicatat sebagai transaksi biasa berkategori yang sesuai, bukan penyesuaian. Ringkasan/Dashboard tidak berubah: penyesuaian tetap terhitung di angka Pemasukan/Pengeluaran-nya seperti sebelumnya (invarian Pemasukan − Pengeluaran = perubahan total saldo).

**Jurnal:** kategori sistem → akun **Penyesuaian Saldo** (`JournalService::ADJUSTMENT`); arah menurut credit/debit (naik: Debit rekening / Kredit Penyesuaian Saldo; turun: sebaliknya). Pratinjau formulir memakai `cashJournal()` di `@/lib/journal` (`JOURNAL_ACCOUNTS.adjustment`).

Diverifikasi `tests/Feature/UbahTransferPenyesuaianTest.php`.

### Create Income/Expense — `POST /bank-transactions`

Endpoint bersama tanpa middleware permission di route (komentar di `routes/web.php`: harus tetap bisa diakses user cash-flow yang tidak punya akses bank-accounts). Otorisasi ada di FormRequest.

**Alur step-by-step:**

1. User klik "Catat Pemasukan"/"Catat Pengeluaran" → dialog form satu kolom: Jumlah (CurrencyInput), **Deskripsi** (sejak 2026-12-03 di atas Kategori, karena saran kategori dibaca darinya), Tanggal | Rekening (DatePicker, Combobox), Kategori (Combobox dengan grup Pendanaan terakhir) + **saran kategori**, Jurnal, Nomor Referensi, Lampiran (FileUpload).
   - **Saran kategori**. Jika riwayat tidak cocok dan AI tidak tersedia, formulir menampilkan alasan dan tombol **Coba lagi**. Kategori tetap bisa dipilih manual. Setelah berhenti mengetik **Deskripsi** selama satu detik, tinjau saran di bawahnya. **Pakai** memilih kategori yang ada. Pengelola kategori dapat memilih **Buat & gunakan** untuk langsung menyimpan kategori utama dan subkategori yang belum ada. Transaksi tetap harus disimpan terpisah. Lihat [mekanisme AI](ai.md#asisten-kategori).
   - **Baca struk** (sejak 2026-12-03, `components/shared/baca-struk.tsx`): **hanya bila AI aktif** untuk pengguna (prop bersama `aiAktif` = sakelar instalasi + perusahaan + izin `use ai`), **Lampiran Bukti** pindah ke **paling atas** dialog dengan penanda "Isi otomatis dengan AI" dan petunjuk di bawahnya; tanpa AI urutan dialog tetap seperti di atas (Lampiran terakhir, tanpa penanda, tanpa panggilan). Memilih foto/PDF bukti saat Jumlah & Deskripsi masih kosong langsung membaca struknya (`POST /ai/baca-struk` dengan `untuk=pemasukan|pengeluaran`, `BacaStrukService`); bila sudah terisi muncul tombol **Baca struk**. Server lalu mencari **kategori** lewat `SaranKategoriService` atas keterangan struk (riwayat dulu, AI bila riwayat tidak cukup — logika yang sama dengan saran kategori). **Isi ke formulir** mengisi Jumlah (hanya Rupiah), Tanggal, Deskripsi (≤ 255 karakter), dan Kategori; bila kategori tidak ditemukan, saran kategori berjalan dari deskripsi baru seperti biasa. Biaya terukur ±USD 0,015 per struk bila kategori butuh AI (baca struk ±0,008 + saran ±0,006), ±0,008 bila riwayat cukup. Berlaku di dialog Catat dari Kas & Bank maupun Pemasukan & Pengeluaran (komponen dialog yang sama). Detail: [ai.md](ai.md) › Baca struk/nota.
2. `POST /bank-transactions` multipart payload `{bank_account_id, category_id, amount, transaction_date, transaction_type: 'credit'|'debit', description, reference_number?, attachment?}`.
3. **Otorisasi di `StoreBankTransactionRequest::authorize()`**: tipe `credit` menuntut permission `create income`, `debit` menuntut `create expense` — dipetakan `BankTransaction::featureForType()`. Tipe invalid/kosong diloloskan ke validasi agar respons 422, bukan 403.
4. Validasi: `amount integer|min:1`, `attachment mimes:pdf,jpg,jpeg,png|max:5120`, dll. Kategori diperiksa `MemeriksaKategoriTransaksi` (lihat Pendanaan): bukan kategori sistem, bukan induk yang punya anak, pendanaan harus sub, pemasukan/pengeluaran searah.
5. Attachment (jika ada) disimpan ke `transaction-attachments/` disk `public`; `BankTransaction::create($data)`.
6. Redirect back + flash (`pages.income_recorded_successfully` / `pages.expense_recorded_successfully`); halaman Inertia refresh otomatis. Dialog menampilkan toast sukses lalu **tertutup** (sejak 2026-12-03; sebelumnya tetap terbuka & dikosongkan untuk catatan berikutnya), dan halaman pemakai memuat ulang daftarnya saat dialog ditutup.

**Penjelasan kode** (`app/Http/Requests/StoreBankTransactionRequest.php`):

```php
public function authorize(): bool
{
    $type = $this->input('transaction_type');
    if (! in_array($type, ['credit', 'debit'], true)) {
        return true; // defer ke validasi (422), bukan 403
    }
    return $this->user()?->can('create '.BankTransaction::featureForType($type)) ?? false;
}
```

Dan resolusi fitur di model (`app/Models/BankTransaction.php`):

```php
public function permissionFeature(): string
{
    if ($this->reference_number && str_starts_with($this->reference_number, 'TRF')) {
        return 'transfer';
    }
    return $this->transaction_type === 'credit' ? 'income' : 'expense';
}

public function abilityFor(string $action): string
{
    return $action.' '.$this->permissionFeature(); // mis. "edit income", "delete transfer"
}
```

### Update Transaksi — `PUT /bank-transactions/{bankTransaction}`

**Alur step-by-step:**

1. User edit dari detail dialog → `PUT /bank-transactions/{id}` payload `{transaction_date, description, amount?, category_id?, reference_number?, attachment?, remove_attachment?}`.
2. **Otorisasi di `UpdateBankTransactionRequest::authorize()`**: pokok utang/piutang ditolak 403 dengan pesan `moduleLockMessage()`; selain itu `user->can($transaction->abilityFor('edit'))` — jadi leg transfer butuh `edit transfer`, transaksi credit butuh `edit income`, dst. Bila `category_id` **diganti** (bukan kaki transfer), kategori baru diperiksa dengan aturan yang sama dengan pencatatan; kategori yang tidak berganti tidak diperiksa ulang (bunga utang berkategori sistem tetap bisa diubah tanggal/deskripsinya).
3. `BankTransactionController::update()` mendeteksi leg transfer lewat helper `kakiTransfer()` (`transfer_group_id` bila ada, cadangan `reference_number` berprefix `TRF` untuk baris warisan):
   - **Bukan transfer**: amount, category, reference, dan attachment (ganti/hapus, file lama dihapus dari disk) ikut diupdate. Baris berkategori **penyesuaian** (`adjustment`) ditolak di endpoint ini (422) — ubah lewat [Penyesuaian saldo](#penyesuaian-saldo--koreksi-saldo-rekening).
   - **Transfer** (`perbaruiTransfer()`): dalam `DB::transaction`, **kedua kaki** diperbarui sekaligus: `transaction_date`, `description` (pola sama dengan `transfer()`: kaki keluar `Transfer + Admin Fee - {desc}`, kaki masuk `Transfer masuk - {desc}`; awalan yang ikut terkirim dari isian dibuang dulu, jadi tidak berganda), dan — bila `amount`/`admin_fee` dikirim dan berbeda — **nominal**: kaki masuk (tujuan) = `amount`, kaki keluar (asal) = `amount + admin_fee`. Validasi sama dengan membuat transfer (`amount` bulat ≥ 1, `admin_fee` bulat ≥ 0). **Rekening asal/tujuan tetap** (salah rekening = hapus lalu catat ulang). Nominal hanya bisa diubah bila pasangan **lengkap** (tepat satu kaki masuk + satu kaki keluar dalam `transfer_group_id`); kaki tanpa pasangan → 422 pada `amount` dengan pesan terbaca, sementara tanggal & deskripsi tetap boleh. Kaki disimpan lewat model (satu per satu), jadi `updated_by` terisi (`MencatatPengguna`) di kedua kaki.
4. Redirect back + flash `pages.transaction_updated_successfully`.

```php
foreach ($kaki as $leg) { // kedua kaki, dalam DB::transaction
    $leg->transaction_date = $validated['transaction_date'];
    $leg->description = ($leg->transaction_type === 'credit' ? 'Transfer masuk - ' : 'Transfer + Admin Fee - ').$inti;
    if ($nominalBerubah) {
        $leg->amount = $leg->transaction_type === 'credit' ? $jumlah : $jumlah + $biayaAdmin;
    }
    $leg->save();
}
```

Di UI (`transaction-detail-dialog.tsx` › `TransferEditContent`, izin `edit transfer`) bagian **Ubah Transfer** berisi Jumlah Transfer, Biaya Admin, Tanggal, Deskripsi, ditambah petunjuk bahwa rekening asal/tujuan tidak bisa diubah; pratinjau **Jurnal** ikut jumlah & biaya admin baru (`transferJournal` di `@/lib/journal`, nama rekening dari jurnal tersimpan). Transfer tanpa pasangan menonaktifkan isian jumlah & biaya admin.

### Delete Transaksi — `DELETE /bank-transactions/{bankTransaction}`

**Alur step-by-step:**

1. Konfirmasi via `ConfirmDialog` → `DELETE /bank-transactions/{id}` (dipanggil axios dari tab/halaman).
2. Otorisasi di controller: pokok utang/piutang ditolak 403 (`moduleLockMessage()`), lalu `Gate::authorize($bankTransaction->abilityFor('delete'))` (`delete income`/`delete expense`/`delete transfer`).
3. Jika leg transfer: **kedua leg** dengan `reference_number` sama dihapus. Selain itu, hapus satu baris.
4. Event model `deleting` (boot di `BankTransaction`) menghapus file attachment dari storage.
5. Redirect back + flash success.

### Bulk Delete Transaksi — `POST /bank-transactions/bulk-delete`

**Alur step-by-step:**

1. User mencentang beberapa baris (tab transaksi bank-accounts) → `POST /bank-transactions/bulk-delete` payload `{ids: number[]}`.
2. `BulkDestroyBankTransactionRequest::authorize()` memuat semua transaksi, menolak seleksi yang memuat pokok utang/piutang (403 dengan pesan), memetakan `permissionFeature()` unik, dan menuntut `delete {feature}` untuk **setiap** fitur dalam seleksi — satu saja gagal, seluruh request 403.
3. Controller memisahkan transfer refs (hapus kedua leg per reference) dari id non-transfer, lalu delete.
4. Redirect back + flash `pages.bulk_delete_success`.

### Bulk Delete Cash Flow — `POST /cash-flow/bulk-delete`

Versi halaman cash-flow yang bisa mencampur payments dan transaksi.

**Alur step-by-step:**

1. Tab Pemasukan/Pengeluaran mengirim `POST /cash-flow/bulk-delete` payload `{uids: ['payment-3', 'transaction-9', ...]}`. (Tab Semua sengaja tanpa hapus massal.)
2. `CashFlowController::bulkDestroy()` memecah uid per sumber dan menolak 403 bila seleksi memuat pokok utang/piutang. Otorisasi via `Gate::authorize()` per fitur: adanya `paymentIds` menuntut `delete income` (payment = uang masuk), tiap fitur transaksi (`income`/`expense`/`transfer`) menuntut `delete {feature}`.
3. Payments dihapus by id; transaksi transfer dihapus per pasangan reference; sisanya by id.
4. Redirect back + flash `pages.bulk_delete_done` dengan jumlah baris terhapus.

### Transfer Antar Rekening — `POST /bank-transactions/transfer`

Formulir dan detail transfer menampilkan jumlah, biaya admin, dan total keluar lewat `TransferSummary`. Ketiga kartu memakai `StatsCard` dan dapat turun baris pada layar sempit.

**Alur step-by-step:**

1. User buka dialog Transfer (`transfer-dialog.tsx`): pilih rekening asal & tujuan, kategori (tipe `transfer`), nominal, biaya admin, tanggal, deskripsi, bukti.
2. `POST /bank-transactions/transfer` payload `{from_account_id, to_account_id, category_id, amount, admin_fee, description, transfer_date, attachment?}`.
3. Otorisasi `TransferBankTransactionRequest::authorize()` = `can('create transfer')`. Validasi: `from_account_id different:to_account_id`, `admin_fee integer|min:0`.
4. Controller membuat `reference_number = 'TRF'.time()` dan `totalDebit = amount + admin_fee`; attachment (jika ada) disimpan **sekali** ke `bank-transactions/` lalu path yang sama dipakai kedua leg (satu bukti dibagi 2 transaksi).
5. Dalam `DB::transaction()` dibuat dua baris: **debit** `totalDebit` di rekening asal (deskripsi `"Transfer + Admin Fee - {desc}"`) dan **credit** `amount` di rekening tujuan (deskripsi `"Transfer masuk - {desc}"`), keduanya berbagi kategori, tanggal, reference, dan attachment.
6. Redirect back + flash `pages.transfer_completed_successfully`; biaya admin otomatis "hilang" dari total kas (selisih debit−credit).

```php
$refNumber = 'TRF'.time();
$totalDebit = $validated['amount'] + $validated['admin_fee'];

DB::transaction(function () use (...) {
    BankTransaction::create([...,'transaction_type' => 'debit', 'amount' => $totalDebit,
        'description' => 'Transfer + Admin Fee - '.$validated['description'], ...]);
    BankTransaction::create([...,'transaction_type' => 'credit', 'amount' => $validated['amount'],
        'description' => 'Transfer masuk - '.$validated['description'], ...]);
});
```

### Attachment Transaksi (upload + paste clipboard)

**Alur step-by-step:**

1. Semua form transaksi memakai komponen `FileUpload` (`resources/js/components/shared/file-upload.tsx`) berbasis react-dropzone — drag-and-drop, klik pilih file, **atau paste gambar dari clipboard** (listener global `document paste` mengubah `clipboardData.items` bertipe image menjadi `File` bernama `clipboard-{timestamp}.png`).
2. File dikirim multipart, divalidasi `mimes:pdf,jpg,jpeg,png|max:5120` (5 MB).
3. Disimpan ke disk `public` (`transaction-attachments/` untuk income/expense, `bank-transactions/` untuk transfer). **Multi-tenancy:** root disk `public` ada di `storage/tenant{slug}/app/public`, dan `Storage::url()` menghasilkan `/c/{company}/storage/{path}` — dilayani `TenantStorageController` di dalam grup auth + cek keanggotaan, **bukan** symlink `public/storage`. Symlink lama tidak bisa melayani berkas tenant (dulu menyebabkan semua lampiran 403).
4. Edit non-transfer bisa mengganti (`attachment`) atau menghapus (`remove_attachment: true`) — file lama dihapus dari disk.
5. Saat model dihapus, hook `static::deleting` di `BankTransaction` menghapus file fisiknya.

### Ekspor PDF — `GET /cash-flow/export/pdf` & `GET /bank-account/export/pdf` (+ `/preview`)

Keduanya menunjuk `CashFlowExportController` yang sama dan digate `can:view bank-accounts` (laporan level rekening).

**Alur step-by-step:**

1. Tombol Export di halaman income/expenses membuka tab baru `GET /cash-flow/export/pdf?section=...&date_from=&date_to=&bank_accounts=1,2`; halaman bank-accounts memakai `/bank-account/export/pdf?bank_account_id=&month=&year=`.
2. `parseFilters()` menormalkan parameter: `start_date|date_from`, `end_date|date_to` (alias legacy vs param halaman cash-flow), `bank_account_id` tunggal digabung `bank_accounts` comma-separated → array id unik (atau `null` = semua rekening).
3. `CashFlowExportService::buildReportData()` menentukan periode:
   - `start+end` → rentang tanggal (`d/m/Y - d/m/Y`);
   - `month`/`year` → satu bulan (nama bulan Indonesia, mis. `AGUSTUS 2026`);
   - **tanpa filter apa pun → mode "SEMUA WAKTU"**: start = tanggal paling awal dari `min(bank_transactions.transaction_date, payments.payment_date)`, end = hari ini.
4. Data laporan: `openingBalance` = saldo sebelum tanggal mulai memakai rumus yang sama dengan `BankAccount::getBalanceAttribute` (`initial_balance + payments + credit − debit` yang terjadi sebelum `start`); `transactions` = gabungan bank_transactions + payments (payments tampil sebagai baris credit "Pembayaran Invoice - {client}") diurutkan tanggal; `closingBalance` dihitung berjalan. Laporan ini **buku mutasi rekening**: semua transaksi ikut (termasuk transfer & pendanaan) demi saldo berjalan, jadi isinya memang lebih luas dari daftar tab. Agar konsisten dengan daftar, kategori baris pendanaan diberi awalan **"Pendanaan · "** (mis. "Pendanaan · Pajak Titipan & PPN → Setor PPN").
5. `generatePdf()` menaikkan limit: `ini_set('memory_limit', '1024M')` + `set_time_limit(300)` agar export besar tidak mati, lalu `Pdf::loadView('pdf.cash-flow-report', $data)` A4 portrait.
6. Template Blade **memecah tabel per 250 baris** (`$transactions->chunk(250)` — `resources/views/pdf/cash-flow-report.blade.php` baris ~246): DomPDF sangat lambat merender satu `<table>` raksasa, jadi tiap chunk jadi `<table>` sendiri dengan saldo berjalan (`$runningBalance`) menyambung antar chunk.
7. Respons: `download($filename)` (nama file mencerminkan periode + akun, mis. `cash-flow-semua-waktu-account-2.pdf`) atau `stream()` untuk endpoint `/preview`.

**Penjelasan kode** (`app/Services/CashFlowExportService.php`):

```php
} else {
    $earliest = collect([
        BankTransaction::min('transaction_date'),
        Payment::min('payment_date'),
    ])->filter()->min();
    $start = $earliest ? Carbon::parse($earliest)->startOfDay() : now()->startOfDay();
    $end = now()->endOfDay();
    $periodText = 'SEMUA WAKTU';
}
```

Perilaku ini ditest di `tests/Feature/CashFlowExportControllerTest.php`.

### Panduan & video tutorial (tombol **Tutorial** di header tab Semua / Pemasukan / Pengeluaran dan Transfer)

1. `<TutorialButton slug="cash-flow" />` di keempat halaman membuka dialog video per role: **Finance manager** (`CashFlowFinanceManager`: input pemasukan, pengeluaran, **pendanaan** (setor PPN, badge & kartu, baris pokok utang hanya-lihat), transfer, koreksi) dan **Admin** (`CashFlowAdmin`: peran, dampak ke saldo & Laba Rugi, isi dua transaksi transfer, jejak di Rekening Bank & Laba Rugi, peringatan, hapus massal). Staff tidak punya izin modul ini sehingga tidak ada video Staff.
2. Teks panduan (halaman `/panduan` dan adegan video) bersumber dari `resources/video/cash-flow/guide.ts`; langkah walkthrough di `resources/video/cash-flow/steps.ts`, koordinat di `resources/video/cash-flow/shots.ts`, komposisi di `resources/video/cash-flow/tutorial.tsx`, screenshot di `resources/video/cash-flow/screens/`.
3. Ambil ulang screenshot: siapkan lingkungan QC terisolasi (bukan data perusahaan asli; prasyarat data di header skrip: perusahaan contoh hasil provisioning + seeder demo, sub "Sewa Ruang Rapat" tanpa grup L/R, satu utang "Bank BRI" beserta pembayaran pokok & bunganya), jalankan `resources/video/capture/cash-flow.js` **headless** (Playwright MCP `browser_run_code_unsafe`, atau runner Node kecil yang memanggil fungsinya dengan `page` dari `chromium.launch({ headless: true })`), lalu `python resources/video/capture/to-webp.py cash-flow` dan salin koordinat hasilnya ke `shots.ts`. Skrip menambah 1 pemasukan, 2 pengeluaran (biaya + Setor PPN), 1 transfer di DB QC dan butuh subkategori transfer (kategori transfer tanpa subkategori tidak bisa dipilih di form). Jalankan sebelum `resources/video/capture/profit-loss.js`. Seluruh 29 layar diambil ulang 9 Nov 2026 (fitur Pendanaan; layar lama masih tampilan sebelum Obsidian dan label kategori lama). Fitur Jurnal (9 Nov 2026 malam): 16 layar dialog (formulir pemasukan/pengeluaran/pendanaan/transfer, rincian pembayaran, ubah, Detail Transfer) diambil ulang karena berisi kotak Jurnal, plus 4 layar baru — `fm-income-journal`, `fm-expense-journal`, `fm-financing-journal` (dialog digulir ke bawah: Jurnal + tombol simpan, karena dialog kini lebih tinggi dari layar 720) dan `fm-financing-locked-detail` (rincian hanya-lihat pokok utang). Layar daftar & admin tidak berubah dan tidak diambil ulang; kotak `sums` Detail Transfer diukur manual (pemilih otomatis kini ikut melingkupi Jurnal). Panduan memuat tugas **Membaca kotak Jurnal**, dampak **Jurnal**, contoh "titipan dulu", dan peringatan "Jurnal bukan buku besar". Tata letak satu kolom (10 Nov 2026): 13 layar dialog Catat/Ubah diambil ulang lagi (`fm-income-form-*`, `fm-income-journal`, `fm-income-saved`, `fm-expense-form-*`, `fm-expense-journal`, `fm-expense-edit`, `fm-financing-picker/filled/journal`); skrip capture kini mengisi **Jumlah dulu** lalu Kategori, dan langkah video Pemasukan diurutkan ulang (Jumlah → Kategori). Jam browser runner dipatok 9 Nov 2026 agar tanggal bawaan dialog sama dengan layar lain.
4. **Perubahan UI/alur modul ini harus diikuti ambil ulang screenshot + perbarui `guide.ts`/`steps.ts`.**

## Keterkaitan Antar Modul

- **Bank Accounts** — setiap mutasi di sini langsung menggeser saldo dinamis rekening; endpoint mutasi juga dipakai tab transaksi halaman bank-accounts.
- **Dashboard (Ringkasan) & Ringkasan Total Kas & Bank** — tidak memakai tab di modul ini, tetapi menetralkan transfer dengan cara sendiri: di angka semua akun transfer (kategori `transfer`) bukan pemasukan/pengeluaran, sedangkan biaya admin transfer **tetap** pengeluaran di sana — padahal tidak tampil di tab Pengeluaran maupun Laba Rugi karena kategorinya `transfer`. Selisih Rp biaya admin antara Pengeluaran Ringkasan dan Total Keluar tab Semua itu disengaja; lihat `docs/module/dashboard.md` › Transfer antar akun sendiri.
- **Invoices/Payments** — sisi payment pada halaman Income bersumber dari pembayaran invoice; menghapusnya lewat bulk delete cash-flow benar-benar menghapus record pembayaran (status invoice dihitung ulang oleh modul Invoices).
- **Transaction Categories** — tipe kategori (`income`/`expense`/`financing`/`transfer`) menentukan halaman mana yang menampilkan transaksi; opsi picker dari `TransactionCategory::selectOptions()` / `transactionOptions()` / `financingOptions()` dan `GET /api/transaction-categories?type=credit|debit`. Sub pendanaan datang dari bagian Pendanaan template kategori (Pakai Template).
- **Loans & Receivables** — membuat `BankTransaction` otomatis (kategori sistem). Pokoknya (kategori `financing`) tampil **hanya-lihat** di tab Semua/Pemasukan/Pengeluaran dengan tautan "kelola di Utang/Piutang"; bunganya (`EXP-INTEREST` / `REV-INTEREST`, bertipe `expense` / `income`) tampil sebagai beban/pendapatan biasa.
- **Profit & Loss** — pendanaan tidak pernah masuk Laba Rugi (dikecualikan lewat tipe). Kartu "masuk Laba Rugi" di tab Pemasukan/Pengeluaran = semua yang bukan pendanaan (pemasukan berkategori tanpa `pl_group` tetap terhitung di sana walau di Laba Rugi jatuh ke bucket "belum diklasifikasi").
- **Permissions (Spatie)** — 12 permission granular (`view|create|edit|delete` × `income|expense|transfer`), diseed `database/seeders/MasterPermissionSeeder.php`.

## Invarian & Jebakan

- **Tab Semua = gabungan persis sisi Pemasukan + sisi Pengeluaran.** Mengubah definisi salah satu sisi (sumber, tipe transaksi, tipe kategori) wajib diterapkan di `income()`/`expenses()` **dan** `kasGabungan()` sekaligus. Transfer & penyesuaian tetap di luar; pendanaan (termasuk pokok utang/piutang) di dalam, berpenanda.
- **Pendanaan selalu berlabel.** Uang yang tidak masuk Laba Rugi tidak boleh tercampur tanpa label: badge di baris, kartu terpisah, kolom terakhir ekspor Excel, awalan di PDF. Menambah tampilan baru yang menjumlah transaksi berkategori wajib ikut memisahkannya.
- **Jurnal tampilan tidak pernah disimpan dan hanya punya satu definisi.** Aturan baru (kategori, arah, akun) diubah di `JournalService` (+ `CategoryTemplateService::JOURNAL_ACCOUNTS` untuk pendanaan template, `BankAccount::journalNameFor()` untuk nama rekening), lalu cermin pratinjaunya di `resources/js/lib/journal.ts`. Pembagian pembayaran invoice wajib lewat `Invoice::allocatePayments()` — rumus yang sama dengan Laba Rugi; jangan menghitung porsi titipan/PPN secara proporsional di tempat lain. Menambah daftar baru yang menampilkan jurnal: hitung per halaman (`forTransactions()`/`forPayments()`), jangan per baris.
- **Pokok utang/piutang hanya-lihat dijaga server**, bukan hanya UI: endpoint baru yang mengubah/menghapus `bank_transactions` wajib memanggil `moduleLockMessage()`.
- **Izin tab Semua hidup di tiga tempat**: middleware route (`can:view income` + `can:view expense`, termasuk ekspor Excel), redirect `GET /cash-flow`, dan `CashFlowTabs`. Ubah ketiganya bersamaan.
- **Nama pencatat dicari di database pusat** (`User::whereIn`), tidak pernah join/`whereHas` tabel `users` dari query bisnis — tabel itu tidak ada di database perusahaan.
- **Otorisasi mutasi TIDAK di route.** Route `bank-transactions.*` sengaja tanpa `can:` middleware; keamanan sepenuhnya di `authorize()` FormRequest + `Gate::authorize()` di `destroy()`/`bulkDestroy()`. Menambah endpoint baru di grup ini tanpa authorize = lubang keamanan.
- **Transfer selalu sepasang.** Invariannya: dua baris berbagi `reference_number` `TRF...`; hapus/edit satu leg harus menjaga pasangannya (controller sudah menangani — jangan hapus leg via query manual). Deteksi transfer memakai `str_starts_with($reference_number, 'TRF')` — jangan beri reference berprefix `TRF` pada transaksi biasa.
- **Nominal transfer diubah pada KEDUA kaki sekaligus** lewat `PUT /bank-transactions/{id}` (`perbaruiTransfer()`): kaki masuk = jumlah, kaki keluar = jumlah + biaya admin, dalam satu transaksi database; tidak pernah satu kaki saja. Hanya untuk pasangan lengkap (selain itu 422), dan rekening asal/tujuan tidak bisa diubah (hapus lalu catat ulang). Mengubah satu kaki lewat query manual merusak saldo kedua rekening.
- **Penyesuaian = satu baris, selisih dihitung server.** Saldo tercatat per tanggal hanya lewat `BankAccount::balanceRange()/balanceAsOf()`; saat mengubah, baris itu dikecualikan. Kategorinya bertipe `adjustment` (sistem `ADJ-BALANCE`), tidak masuk Laba Rugi, izin = menu Transfer (`permissionFeature()`), dan tidak bisa dipilih/diubah lewat formulir Pemasukan/Pengeluaran. Jangan mencatat selisih yang sebabnya diketahui sebagai penyesuaian.
- **Admin fee melekat di leg debit** (`total_debit = amount + admin_fee`); tidak ada baris terpisah untuk biaya admin. `admin_fee` direkonstruksi di halaman transfers sebagai selisih debit−credit.
- **Klasifikasi halaman bergantung tipe kategori**, bukan hanya arah transaksi: credit dengan kategori selain `income`/`financing` tidak muncul di halaman Income (mis. leg credit transfer); debit dengan kategori selain `expense`/`financing` (transfer, penyesuaian) tidak muncul di Expenses — tapi semuanya tetap memengaruhi saldo & laporan PDF.
- **Filter income saling eksklusif**: filter client menyembunyikan baris transaksi; filter kategori menyembunyikan baris payment (kolomnya memang tidak ada di sumber lain).
- **Export tanpa filter = SEMUA WAKTU**, bukan bulan berjalan. Jangan "memperbaiki" dengan default month — itu perilaku yang disengaja (commit `3456b38`).
- **Jangan hilangkan chunk 250** di template PDF — satu tabel besar membuat DomPDF kehabisan memori/waktu meski limit sudah 1G/300s (commit `b91b899`).
- `attachment` transfer dishare kedua leg (path sama). Hook `deleting` menghapus file — menghapus satu leg lewat model bisa menghapus file yang masih dirujuk leg pasangan; controller menghindarinya dengan menghapus keduanya sekaligus.
- Semua nominal **integer rupiah penuh**; `amount min:1`, `admin_fee min:0`.

## File Kunci

| File | Peran |
|------|-------|
| `app/Http/Controllers/CashFlowController.php` | Tab Semua (`all`, UNION 3 sumber) + ekspor Excel (`exportAll`), halaman income (UNION), expenses, transfers (+ tab Penyesuaian `halamanPenyesuaian()`, saldo tercatat `adjustmentBalance()`), bulk delete uid, helper "Diinput oleh" (`namaPengguna`, `pilihanPencatat`) |
| `app/Exports/ArusKasExport.php` | Lembar Excel tab Semua (Masuk/Keluar terpisah, kolom terakhir Jenis (Laba Rugi/Pendanaan), tanpa saldo berjalan) |
| `app/Http/Requests/Concerns/MemeriksaKategoriTransaksi.php` | Aturan kategori pencatatan & pengubahan (sistem/induk ditolak, pendanaan wajib sub, arah) |
| `resources/js/components/shared/financing.tsx` | `withFinancingGroup()`, `FinancingBadge`, `FinancingHint`, `ManagedByNote`, `quickAddParents()` |
| `app/Services/JournalService.php` | Jurnal tampilan: `counterAccount()`, `cashLines()`, `transferLines()`, `paymentLines()`, `forTransactions()`/`forPayments()` (per halaman), `forTransaction()`/`forPayment()` |
| `resources/js/components/shared/journal-box.tsx`, `resources/js/lib/journal.ts` | Kotak Jurnal (katalog) + cermin pratinjau di formulir |
| `app/Http/Controllers/BankTransactionController.php` | store/update (kaki transfer: `perbaruiTransfer()`)/destroy/bulkDestroy/transfer + `storeAdjustment()`/`updateAdjustment()` + endpoint tab JSON |
| `app/Http/Requests/StoreAdjustmentRequest.php`, `UpdateAdjustmentRequest.php` | Otorisasi `create`/`edit transfer` + validasi penyesuaian saldo |
| `app/Models/BankAccount.php` | `balanceRange()`/`balanceAsOf()` — satu rumus saldo per tanggal |
| `resources/js/pages/cash-flow/components/adjustment-dialog.tsx` | Dialog catat/rincian/ubah/hapus penyesuaian saldo |
| `database/migrations/tenant/2026_12_07_090000_add_penyesuaian_saldo_category.php` | Kategori sistem `ADJ-BALANCE` untuk perusahaan yang sudah berjalan |
| `app/Http/Requests/StoreBankTransactionRequest.php` | Otorisasi `create income`/`create expense` berdasar `transaction_type` |
| `app/Http/Requests/UpdateBankTransactionRequest.php` | Otorisasi `abilityFor('edit')` per fitur |
| `app/Http/Requests/BulkDestroyBankTransactionRequest.php` | Otorisasi delete per fitur untuk seluruh seleksi |
| `app/Http/Requests/TransferBankTransactionRequest.php` | Otorisasi `create transfer` + validasi rekening berbeda |
| `app/Models/BankTransaction.php` | `permissionFeature()`, `abilityFor()`, `featureForType()`, `managingModule()` / `moduleLockMessage()` / `moduleLinks()` (pokok utang/piutang hanya-lihat), hook hapus attachment |
| `app/Http/Controllers/CashFlowExportController.php` | Normalisasi filter export (alias tanggal, `bank_accounts` CSV), nama file |
| `app/Services/CashFlowExportService.php` | Data laporan, saldo awal/akhir, mode SEMUA WAKTU, limit 1G/300s |
| `resources/views/pdf/cash-flow-report.blade.php` | Template PDF, tabel di-chunk 250 baris |
| `resources/js/pages/cash-flow/` | `all.tsx` (tab Semua), `income.tsx`, `expenses.tsx`, `transfers.tsx` + `components/` (`cash-flow-tabs.tsx` tab bar, `table-parts.tsx` bahan tabel bersama + sel "Diinput oleh", stats transfer, detail dialog) |
| `resources/js/layouts/sidebar.tsx`, `resources/js/layouts/header.tsx` | Menu Arus Kas (izin & prefix berbentuk array) dan breadcrumb tab |
| `resources/js/components/shared/file-upload.tsx` | Upload + paste clipboard bukti transaksi |
| `routes/web.php` | Redirect index per permission (Semua bila boleh keduanya), route `cash-flow.all` + `cash-flow.all.export`, route `bank-transactions.*` tanpa middleware can |
| `tests/Feature/UbahTransferPenyesuaianTest.php` | Ubah nominal transfer (kedua kaki, pasangan tak lengkap, izin) + penyesuaian saldo (dua arah, saldo per tanggal, selisih 0, selisih klien diabaikan, ubah/hapus, izin, tidak masuk Laba Rugi, jurnal, kategori sistem/migrasi) |
| `tests/Feature/CashFlowPermissionTest.php`, `BankTransactionControllerTest.php`, `CashFlowExportControllerTest.php`, `ArusKasSemuaTest.php`, `PendanaanTest.php`, `JurnalTest.php` | Test perilaku permission, CRUD, export PDF, tab Semua + ekspor Excel + "Diinput oleh", pendanaan, jurnal tampilan |

## Merinci satu mutasi

Pada tab Semua, Pemasukan, atau Pengeluaran, pilih **Rincian** di bawah deskripsi transaksi manual. Saat mencatat transaksi baru, isi jumlah dan kategori awal lalu pilih **Rinci transaksi ini**. Isi deskripsi, nominal dan subkategori tiap bagian. Periksa saran AI bila tersedia. Catatan dan bukti bersifat opsional. Rincian dalam formulir baru tersimpan bersama transaksi utama.

Contoh Ops kantor Rp5.000.000 dengan konsumsi Rp1.250.000, ATK Rp1.250.000 dan transportasi Rp1.000.000 sudah terinci 70%. Sisa Rp1.500.000 masih memakai kategori awal. Pilih **Gunakan sisa** untuk melengkapi. Jika rincian dihapus, nominalnya kembali ke sisa. Filter **Belum selesai dirincikan** menampilkan transaksi yang sudah mulai dirinci dan masih memiliki sisa.

Satu mutasi tetap mengubah saldo sekali. Filter kategori di Arus Kas mencari mutasi utuh yang memiliki alokasi tersebut. Ekspor Excel memisahkan bagian dan sisa. PDF menunjukkan komposisi pada mutasi. Jurnal dan Laba Rugi membagi nominal sesuai kategori. Kategori awal tetap tersimpan untuk sisa di kemudian hari.

Izin lihat dan ubah serta batas rekening dan pencatat mengikuti transaksi utama. Bukti disimpan privat. Riwayat menampilkan penambah, pengubah dan penghapus rincian. Transfer, pendanaan, pembayaran invoice, penyesuaian dan transaksi yang dikelola modul lain tidak bisa dirinci.
