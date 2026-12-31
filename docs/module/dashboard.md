# Modul: Dashboard

**Beranda** terbuka dari menu **Ringkasan** di `GET /c/{company}/dashboard` (nama rute `dashboard`). Pengguna berizin dapat memeriksa saldo, menelusuri perubahan kas dan menindaklanjuti invoice. Tombol **Catat transaksi** membuka formulir yang sama dengan Kas & Bank. **Buat invoice** membuka formulir Invoice.

Diagram dan transaksi ada di kiri. Antrean invoice dan Kinerja mengisi kolom kanan sesuai banyaknya data. Di ponsel, tombol **Transaksi** dan **Kinerja** membuka rincian. Tombol **Catat** juga memuat pintasan pembuatan invoice jika diizinkan. Tutorial tetap di header. Masukan tersedia dari menu tanpa tombol mengambang yang menutupi angka.

**Akses per pengguna** berlaku sebelum agregasi, termasuk permintaan parsial dan kartu di Semua perusahaan. Saldo mencakup semua mutasi rekening yang diizinkan. Jika hanya transaksi sendiri yang boleh dilihat, arus kas, kategori dan aktivitas hanya mencakup pencatatan pengguna. Bila rekening atau pencatat dibatasi, server tidak mengirim daftar tagihan atau angka Kinerja perusahaan. Pembayaran yang terlihat sebagian tidak cukup untuk menghitung sisa tagihan global. Lihat [pengaturan akses](admin-users-permissions.md#akses-rekening-dan-transaksi).

## Tabel Database

Beranda membaca tabel modul terkait. Pencatatan memakai validasi dan penyimpanan dari modul asal.

| Tabel | Dipakai untuk |
|-------|---------------|
| `bank_accounts` (+ `payments`, `bank_transactions`) | Total saldo (computed accessor `balance` — TIDAK tersimpan) beserta rincian Bank / Kas per kolom `type`, daftar rekening |
| `bank_transactions` (+ `transaction_categories.type`) | Pemasukan/pengeluaran bulan ini, tren arus kas, alokasi per kategori, transaksi terbaru. Kategori bertipe `transfer` menandai kaki transfer antar akun sendiri, yang dinetralkan (lihat [Transfer antar akun sendiri](#transfer-antar-akun-sendiri-bukan-pemasukan-maupun-pengeluaran)) |
| `bank_transaction_splits` | Rincian alokasi transaksi untuk tampilan Kategori |
| `payments` | Total pendapatan sepanjang waktu, pembayaran invoice tertunda, feed transaksi |
| `invoices` + `invoice_items` | Invoice tertunda (`sent`, `partially_paid`, `overdue`), HPP (`cogs_amount`), basis PP (item non `is_tax_deposit`) |

## Fitur

### Akses & Redirect Fallback (`GET /dashboard`)

**Alur step-by-step:**
1. User terautentikasi (grup middleware `auth`, `verified`) membuka `/dashboard` → `DashboardController::__invoke()`.
2. Route **tidak** memakai middleware `can:` — cek permission dilakukan di dalam controller karena butuh fallback redirect, bukan 403.
3. Pengguna dengan izin `view dashboard` membuka Ringkasan. Tanpa izin itu, `DashboardController::redirectToFirstAllowedModule()` memilih tujuan pertama yang diizinkan dalam `MODUL_PENDARATAN`. Pengguna dengan satu perusahaan mengikuti alur ini setelah login biasa. Pengguna dengan beberapa perusahaan tetap masuk ke **Semua perusahaan** terlebih dahulu.
4. Urutan prioritas dari awal hingga akhir adalah Pengeluaran, Pemasukan, Invoice, Klien, Layanan, Kas & Bank, Reimbursement, Pengajuan Dana, Piutang, Utang, Laba Rugi, Masukan, Invoice Berulang, Transfer & Penyesuaian, Kategori Transaksi, Laporan Pertambangan, Pengguna, Perusahaan, Izin & Peran, Profil perusahaan, Penomoran invoice, Template PDF, dan Koneksi Claude.
5. Sistem melewati fitur yang dinonaktifkan perusahaan dan menu Perusahaan jika pengguna tidak memiliki organisasi untuk dikelola. Jika tidak ada tujuan perusahaan, admin platform masuk ke pengelolaan fitur pusat. Pengguna lain mendapat 403. Izin tindakan seperti membuat atau menghapus data tidak memberikan izin membuka menu.
6. Saat menambah menu berbasis izin di sidebar atau pengaturan, tambahkan pasangan izin dan nama rute di akhir daftar serta kasus uji untuk peran yang hanya punya izin tersebut.

Pengujian ada di `tests/Feature/DashboardAccessTest.php` dan `tests/Feature/DashboardFallbackTest.php`.

### Kinerja sepanjang waktu

Empat `StatsCard` menampilkan angka sejak awal pencatatan, terlepas dari filter arus kas. Tombol **Sepanjang waktu** menjelaskan perhitungan. Di layar sempit, buka **Kinerja**. Tautan ke laporan per periode membutuhkan `view profit-loss`.

| Nilai | Sumber di `getFinancialOverview()` |
| --- | --- |
| Pendapatan | Seluruh pembayaran invoice dalam Rupiah |
| HPP | Jumlah `cogs_amount` item invoice yang lunas atau dibayar sebagian |
| Laba kotor | Pendapatan dikurangi titipan pajak, talangan Debit Note, PPN yang telah dibayar dan HPP, ditambah potongan PPh yang ikut lunas. Pembagian mengikuti `Invoice::allocatePayments()`. |
| Est. PPh final | 0,5% dari jumlah nilai item selain titipan pada invoice lunas atau sebagian, dibulatkan ke Rupiah. Angka ini perkiraan. |

### Saldo dan aliran kas

1. Saldo saat ini memakai `BankAccount::withBalance()` dari `DashboardStatsService::rekening()`. Kas = saldo seluruh akun `cash`. Bank = total dikurangi kas. Tombol rekening membuka daftar berdasarkan saldo, termasuk nomor rekening atau kode kas. Pemilihan satu rekening memperbarui saldo, aliran, tren, kategori dan transaksi terbaru. **Semua rekening** memulihkan gabungan akun yang diizinkan.
2. **Aliran** dimulai pada bulan berjalan. Pemasukan = kredit bank + pembayaran invoice − transfer internal. Pengeluaran = debit bank − transfer internal. Arus bersih = pemasukan − pengeluaran. Saldo tetap saldo saat ini meski periode aliran diubah. Jika akses hanya transaksi sendiri, arus bersih tidak mewakili perubahan saldo seluruh pencatat.
3. Lebar cabang mengikuti proporsi nominal. Saat pengeluaran lebih tinggi, pemasukan dan kekurangan dana mengarah ke pengeluaran. Data seimbang hanya punya satu cabang. Bila tidak ada aktivitas muncul petunjuk memilih periode lain. Gerakan mengikuti preferensi pengurangan animasi perangkat.
4. Pilih **Pemasukan** atau **Pengeluaran** untuk membuka Kategori. **Arus bersih** dan **Cara hitung** menjelaskan selisih. **Lihat transaksi** membuka Arus Kas › Semua sesuai rekening dan rentang jika pengguna punya akses ke pemasukan dan pengeluaran. Perbedaan cakupan mutasi dijelaskan di bawah.
5. Tanpa rekening, pengguna dengan izin melihat dan menambah rekening serta akses rekening penuh dapat membuka formulir Kas & Bank melalui `?create=1`. Pengguna lain melihat informasi akses. Jika tidak ada aktivitas, tagihan atau rekening, tampilan tidak memaksakan deretan kartu bernilai nol.

### Pencatatan langsung

- Menu **Catat transaksi** memerlukan rekening yang tersedia, `view categories` untuk pilihan kategori, serta izin `create income`, `create expense` atau `create transfer` sesuai tindakan. Transfer memerlukan dua rekening. Rekening terpilih menjadi pilihan awal.
- `TransactionFormDialog` dan `TransferDialog` menggunakan aturan modul asal. Pencatatan berhasil menyegarkan Beranda. Membuka dan menutup dialog tanpa menyimpan tidak mengubah saldo.
- **Buat invoice** memerlukan `create invoices`. Izin melihat rincian dan membuka daftar invoice diperiksa terpisah.

### Transfer antar akun sendiri (bukan pemasukan maupun pengeluaran)

Keputusan pengguna 9 Nov 2026 (temuan QA K-02, sejak kas kecil membuat **Isi ulang** jadi rutin): dulu satu transfer (mis. isi ulang kas Rp 2.500.000) terhitung di Pemasukan **dan** Pengeluaran, dan donat Pengeluaran menulis "Antar Rekening Sendiri 98%". Aturannya sekarang:

1. **Di tingkat perusahaan** (semua akun) uang yang hanya berpindah antar akun sendiri bukan pemasukan maupun pengeluaran. **Biaya admin transfer adalah beban nyata** dan tetap di Pengeluaran.
2. **Angka satu rekening** tetap menghitung transfer sebagai uang masuk/keluar rekening itu: grafik Ringkasan dengan filter rekening (`chart_account`) dan statistik/grafik/donat per akun di Kas & Bank (`BankAccountController::buildAccountDetail()`).
3. **Satu definisi** di `app/Models/BankTransaction.php`: `internalTransferGroups($dari, $sampai)` (baris per kelompok) dan `internalTransferTotal($dari, $sampai)` (jumlahnya, dihitung di database). Kaki transfer = baris berkategori bertipe `transfer`, dikelompokkan per **tanggal** + **tautan**: `transfer_group_id`, atau `reference_number` berawalan `TRF` untuk pasangan warisan yang `transfer_group_id`-nya null. Kaki tanpa tautan (dicatat lewat dialog Pemasukan/Pengeluaran, yang juga menawarkan kategori transfer) berkumpul satu kelompok per tanggal. Per kelompok `internal = min(Σ kredit, Σ debit)`.
4. **Rumus**: Pemasukan = kredit + pembayaran invoice − Σ `internal`; Pengeluaran = debit − Σ `internal`. Karena dikurangkan dari kedua sisi, **Pemasukan − Pengeluaran = perubahan total saldo** periode itu (rumus saldo tidak berubah). Untuk transfer berpasangan hasilnya sama dengan "kredit transfer dibuang, debit transfer tinggal biaya admin"; bedanya hanya pada kaki tanpa lawan, yang tetap uang masuk/keluar di kategorinya — bukan pengeluaran negatif atau "biaya admin".
5. **Kategori**: kaki transfer tidak dijumlah per baris. Sisa debit kelompok bertautan (= biaya admin) menjadi baris **"Biaya admin transfer"**; sisa kelompok tanpa lawan tetap di label kategorinya. Jumlah alokasi tetap sama dengan angka di kartu Arus Kas.
6. **Pemakai**: kartu Arus Kas bulan ini (`DashboardStatsService::stats`), grafik semua rekening (`cashFlowChart`, per bucket), kedua daftar kategori (`getByCategory`), Ringkasan Total di Kas & Bank (`BankAccountController::index`, semua waktu), dan alat Claude `ringkasan-keuangan` bagian `kas` (`uang_masuk`/`uang_keluar`). Tidak terpengaruh: tab Arus Kas (sejak awal menyaring tipe kategori `income`/`expense`), Laba Rugi (`pl_group`), Kinerja sepanjang waktu (hanya `payments` + saldo), Transaksi Terbaru (daftar baris), alat Claude `mutasi-rekening` (mutasi per baris; deskripsinya menyebut transfer muncul di masuk dan keluar).
7. **Penyesuaian & pendanaan tidak dinetralkan**: kategori `adjustment` (menu "Transfer & Penyesuaian" hanya menampilkan pasangan transfer) dan `financing` (pokok utang/piutang, setoran modal, prive, setor PPN/titipan pajak) adalah perubahan saldo satu kaki yang nyata, jadi tetap dihitung. **Konsistensi dengan Arus Kas (sejak 9 Nov 2026):** tab Arus Kas › Semua kini juga memuat pendanaan (berpenanda, porsinya disebut di kartu), sehingga tanpa transfer & penyesuaian, Pemasukan/Pengeluaran/Arus bersih bulan ini di sini = Total masuk/Total keluar/Selisih tab Semua untuk bulan yang sama (`PendanaanTest::test_tanpa_transfer_dan_penyesuaian_selisih_arus_kas_semua_sama_dengan_dashboard`). Selisih yang tersisa hanya biaya admin transfer (poin 8) dan penyesuaian.
8. **Biaya admin di tiga tempat**: dihitung sebagai Pengeluaran di Ringkasan dan Ringkasan Total Kas & Bank, tetapi tidak muncul di tab Pengeluaran Arus Kas maupun Laba Rugi (kategorinya bertipe `transfer`). Selisih sebesar biaya admin antara Pengeluaran Ringkasan dan Total Keluar Arus Kas › Semua itu disengaja.

Tes: `tests/Feature/TransferAntarAkunTest.php` (isi ulang dengan biaya admin + pengeluaran + pembayaran, pasangan warisan tanpa `transfer_group_id`, filter satu rekening, penyesuaian & pendanaan, kaki tanpa pasangan, invarian Pemasukan − Pengeluaran = perubahan total saldo di kartu, grafik, Ringkasan Total, dan alat Claude).

### Grafik Arus Kas (periode & filter rekening)

Parameter dibaca oleh `DashboardChartRequest`. Penggantian periode atau rekening memuat `cashFlowChart`, `incomeByCategory`, `expensesByCategory` dan `recentTransactions` lewat permintaan Inertia parsial. Controller menunda perhitungan lain dengan closure. Jika pemuatan gagal, tombol **Coba lagi** mengulang permintaan yang sama.

| Param | Nilai | Default | Keterangan |
|-------|-------|---------|------------|
| `chart_period` | `weekly`, `monthly`, `yearly`, `range` | `monthly` | Granularitas dan jangkauan bucket |
| `chart_from`, `chart_to` | `Y-m-d` | – | Wajib bila `range`; maksimal 731 hari; `from ≤ to` |
| `chart_account` | id `bank_accounts` | – (semua) | Filter satu rekening; id yang tidak ada diabaikan |

**Nilai tidak valid → jatuh ke default, bukan 422** (`DashboardChartRequest::failedValidation()` sengaja no-op; `chart()` menyaring sendiri) supaya halaman ringkasan selalu terbuka.

| `chart_period` | Bucket | Label |
|---------------|--------|-------|
| `weekly` | 12 minggu terakhir, Senin–Minggu | `21–27 Sep`, lintas bulan `27 Jul–2 Agt` |
| `monthly` | 6 bulan terakhir | `Sep`; lintas tahun `Des 25` |
| `yearly` | 5 tahun terakhir | `2026` |
| `range` | ≤ 31 hari → harian (`23 Agt`), ≤ 26 minggu → mingguan, selebihnya bulanan | mengikuti granularitas |

**Bentuk prop:**

```php
[
    'period' => 'monthly', 'granularity' => 'monthly',
    'range' => ['from' => '2026-04-01', 'to' => '2026-09-30'],
    'account' => null, // atau ['id' => 2, 'label' => 'BCA · Operasional']
    'labels' => ['Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep'],
    'income' => [...], 'expenses' => [...], // integer rupiah per bucket
]
```

**Tren** memakai satu query per sumber (kredit, debit dan pembayaran). Untuk semua rekening, `internalTransferGroups()` mengurangi kedua seri sesuai tanggal transfer. Tombol periode membuka kalender. **Bulan ini** dan **Bulan lalu** langsung berlaku. Untuk rentang bebas, klik tanggal awal dan akhir, lalu **Terapkan periode**. Dua klik pada tanggal yang sama memilih satu hari. Urutan terbalik di kalender diperbaiki otomatis. Permintaan tanggal mustahil atau di luar batas memakai periode bawaan. Minggu dan bulan di tepi rentang hanya menghitung hari yang dipilih.

- Saat memakai preset tren, Aliran dan Kategori menampilkan bulan berjalan. Rentang khusus berlaku pada ketiganya. Kinerja, tagihan dan aktivitas terbaru tidak disaring berdasarkan periode grafik.
- Filter periode dan rekening disimpan di `localStorage` per perusahaan dan pengguna (`dashboard.chart.{slug}.{userId}`). Parameter `chart_*` di URL mendapat prioritas. Rekening yang tidak tersedia kembali ke semua rekening yang diizinkan.
- `cash-flow-chart.tsx` menampilkan batang per periode. Ketuk, arahkan penunjuk atau fokuskan batang untuk melihat nominal. Tabel tersembunyi menyajikan angka yang sama bagi pembaca layar.
- Uji rentang, rekening, izin, kategori dan transfer ada di `DashboardChartTest` dan `TransferAntarAkunTest`.

### Kategori

1. `getByCategory()` membaca `BankTransactionSplit::allocations()`. Rincian masuk ke kategorinya dan hanya sisa yang belum dialokasikan memakai kategori transaksi utama. Jumlahnya sama dengan nilai transaksi.
2. Tab **Pemasukan** juga menjumlahkan pembayaran invoice. Pada semua rekening, transfer berpasangan hanya menyisakan biaya admin. Pada satu rekening, mutasi transfer tetap terlihat.
3. Empat kelompok terbesar ditampilkan tersendiri. Sisanya digabung dalam **Lainnya**. Jika hanya ada sisa tanpa kategori, labelnya **Tanpa kategori**. Persentase dihitung terhadap total pemasukan atau pengeluaran dalam cakupan yang sama.
4. Klik baris untuk meminta prop opsional `categoryRows` dengan `direction` dan `category_index`. Hasil menampilkan hingga delapan alokasi terbaru. Server menghitung ulang kelompok yang boleh dilihat. Memuat atau gagal ditangani di dialog tanpa menutup halaman.

### Invoice belum dibayar

- `Invoice::UNPAID_STATUSES` mencakup `sent`, `partially_paid` dan data lama `overdue`. `Invoice::outstandingTotal()` menghitung sisa per tagihan, termasuk penanganan mata uang asing. Hitungan terlambat memakai jatuh tempo sebelum hari ini dan tidak mengubah status tersimpan.
- Server mengurutkan tanggal terdekat lebih dulu, tanpa tanggal di akhir. Empat baris tampil di desktop, tiga di ponsel. Saat hanya ada satu invoice, sisa tagihan tampil sekali dengan **Tinjau invoice**. Pada layar lebar dengan nol atau satu tagihan, dua rekening bersaldo terbesar muncul di bawah Kinerja jika pengguna bisa membuka Kas & Bank.
- Dengan `view invoices`, klik baris untuk membuka `#invoice/{id}` di atas Beranda. Panah di judul membuka daftar seluruh periode (`status=unpaid&month=&sort=due_date&direction=asc`). Pintasan merah membuka `status=overdue`. Tanpa izin modul, informasi tetap mengikuti izin Ringkasan dan tautan tidak ditampilkan.

### Transaksi terbaru

`getRecentTransactions()` menyatukan transaksi bank dan pembayaran invoice, mengurutkannya mulai tanggal terbaru, lalu mengambil delapan. Daftar utama memuat empat. **Lihat semua** atau **Transaksi** di ponsel membuka daftar terbaru lengkap. Pilih baris untuk melihat rincian. Tautan menuju Arus Kas atau invoice terkait mengikuti izin modul. Pilihan rekening juga berlaku pada daftar ini. Kedua kaki transfer dapat muncul sebagai mutasi terpisah.

Antrean reimbursement dan pengajuan dana tetap di navigasi.

### Sidebar Action Counts (shared prop, bukan bagian controller Dashboard)

Bukan dihitung di `DashboardController`, melainkan shared Inertia prop `actionCounts` di `HandleInertiaRequests::share()` — tampil sebagai badge kuning di grup Operasional (rel ciut) dan di sub-item Reimbursement / Permintaan Dana (rel lebar) di **semua** halaman.

**Alur step-by-step:**
1. Setiap request Inertia, middleware mengevaluasi lazy prop `actionCounts` untuk user login.
2. `reimbursements` = count status `pending` (bila user `can('approve reimbursements')`) + count status `approved` (bila `can('pay reimbursements')`).
3. `fund_requests` = count status `pending` (bila `can('approve fund requests')`) + count status `approved` (bila `can('disburse fund requests')`).
4. User tanpa permission review/pay/disburse mendapat 0 — badge tidak tampil.

```php
// app/Http/Middleware/HandleInertiaRequests.php — getActionCounts()
$fundRequests = 0;
if ($user->can('approve fund requests')) {
    $fundRequests += FundRequest::where('status', 'pending')->count();
}
if ($user->can('disburse fund requests')) {
    $fundRequests += FundRequest::where('status', 'approved')->count();
}
```

### Semua perusahaan (`GET /grup`, anggota ≥ 2 perusahaan)

Halaman central (di luar `/c/{company}`) berisi ringkasan singkat setiap perusahaan tempat pengguna menjadi anggota. Menggantikan halaman "Pilih Perusahaan" lama (berkasnya dihapus 3 Des 2026).

**Alur step-by-step:**
1. Semua jalur masuk (login, verifikasi email, konfirmasi sandi, tamu yang sudah login, `/`) berakhir di `/choose-company` (`ChooseCompanyController`), yang kini **hanya pengarah**: 0 perusahaan aktif → 403; 1 → Ringkasan perusahaan itu; ≥ 2 → `/grup`. Rute `/choose-company` dipertahankan karena dirujuk login, halaman error, halaman "perusahaan belum disiapkan", dan tes.
2. `GroupOverviewController` merender `group/index` dengan `memberships` (nama, singkatan, peran, izin per perusahaan; dari database pusat + tim Spatie perusahaan itu), `greeting`, `generatedAt`, `period`. Anggota < 2 perusahaan dikembalikan ke pengarah.
3. Angka tiap perusahaan = prop deferred `snapshot_{slug}`, **satu grup per perusahaan** sehingga dimuat paralel lewat permintaan terpisah. `GroupOverviewService::snapshot()` memasang database & tim perusahaan itu lalu memulihkannya di `finally`. Status: `ok` (angka sesuai izin), `not_ready` (gerbang profil/peninjauan nomor invoice lama belum lulus), `error` (exception dilaporkan, hanya kartu itu yang menampilkan "Coba lagi" = `router.reload({ only: ['snapshot_{slug}'] })`).
4. Angka memakai `DashboardStatsService` yang sama dengan Ringkasan per perusahaan (bulan berjalan, transfer antar akun sendiri dinetralkan), jadi selalu cocok dengan Ringkasan masing-masing. Bila transaksi dibatasi, `invoices` bernilai `null` dan saldo tetap mengikuti rekening yang diizinkan. Tanpa `view dashboard` di suatu perusahaan, `finance`/`invoices` = `null`; kartunya menampilkan pengajuan milik sendiri saja.
5. Kartu **Gabungan** hanya menjumlah kartu `ok` berangka keuangan (tanpa query sendiri) dan menyebut perusahaan yang tidak dihitung beserta alasannya. Kartu ini disembunyikan bila tidak ada satu pun perusahaan yang bisa dijumlah.
6. Di setiap perusahaan, kartu **Invoice belum dibayar** dan **Perlu tindakan Anda** memakai `StatsCard`. Nominal atau jumlah dan keterangan mengikuti izin pada perusahaan itu. Pintasan membuka perusahaan yang dipilih dan mempertahankan filter semula.
7. Dari dalam perusahaan, menu akun di header (`layouts/header.tsx`) menampilkan **Semua perusahaan** di atas daftar perusahaan bila pengguna anggota > 1 perusahaan. Semua tautan lintas perusahaan memakai `<a href>` biasa (muat ulang penuh: pindah perusahaan = pindah database).

**Insiden 3 Des 2026:** PR #52 di-merge tanpa `resources/js/pages/group/index.tsx` (sesi pembuatnya terputus tepat saat menulis berkas itu), tanpa kamus en/zh, dan dengan CI `tests` merah. Produksi menampilkan layar kosong (`Page not found: ./pages/group/index.tsx`) untuk setiap anggota ≥ 2 perusahaan tepat setelah login. `GroupOverviewTest` kini memeriksa `component('group/index')`; dengan `inertia.testing.ensure_pages_exist` aktif tes itu gagal bila berkas halamannya hilang.

### Panduan dan video tutorial

Panduan di tombol **Tutorial** dan `/panduan/dashboard` memakai `resources/video/dashboard/guide.ts`. Komposisi `DashboardStaff`, `DashboardFinanceManager` dan `DashboardAdmin` merujuk ke `tutorial.tsx`, `steps.ts`, `shots.ts` dan `screens/*.webp`. Perbarui materi saat alur, rumus atau izin berubah.

Untuk memperbarui gambar, buka Beranda lokal dengan Playwright Chrome, bahasa Indonesia, data contoh berisi transaksi dan tagihan. Impor `captureDashboard` dari `resources/video/capture/dashboard.js`. Jalankan untuk tiap halaman yang sudah masuk sebagai `staff`, `fm` dan `admin`. Fungsi mengambil gambar 1280 × 720 pada skala 1,5 dan mengembalikan koordinat untuk `shots.ts`. Tinjau hasilnya lewat **Tutorial**. Pengujian ukuran layar memakai `docs/qc/tata-letak/beranda.mjs`.

## Keterkaitan Antar Modul

- **Cash Flow** — Pengeluaran dan Pemasukan mendapat prioritas pertama setelah Ringkasan; grafik & stats bulanan bersumber dari `bank_transactions` yang dikelola modul Cash Flow / Bank Accounts.
- **Kas & Bank (Bank Accounts)** — semua angka saldo memakai accessor `balance` computed (`initial_balance + payments credit + tx credit - tx debit`); dashboard tidak pernah membaca saldo tersimpan. Rincian Bank / Kas mengikuti kolom `bank_accounts.type` (lihat `docs/module/bank-accounts.md` › Jenis akun Kas & Bank). Pemasukan/Pengeluaran di Ringkasan Total halaman Kas & Bank memakai aturan transfer yang sama (semua waktu); statistik per akun tidak.
- **Koneksi Claude (MCP)** — `ringkasan-keuangan` bagian `kas` (`uang_masuk`, `uang_keluar`, `arus_bersih`) = kartu Arus Kas, termasuk aturan transfer antar akun sendiri.
- **Invoices & Payments** — overview pendapatan, laba, outstanding, HPP, PP, invoice tertunda.
- **Reimbursements & Fund Requests** — tidak dibaca `DashboardController` lagi; antreannya hanya tampil sebagai badge rel navigasi via shared prop `actionCounts`. Pembayaran reimbursement & pencairan dana tetap masuk angka Pengeluaran karena tercatat sebagai `bank_transactions` debit.
- **Loans & Receivables** — penerimaan pinjaman / cicilan piutang (kredit) dan cicilan pinjaman / piutang yang diberikan (debit) adalah `bank_transactions` berkategori `financing`, jadi ikut angka Pemasukan/Pengeluaran bulan ini, grafik, dan kategori (hanya tipe `transfer` yang dinetralkan). Hal yang sama berlaku untuk pendanaan yang dicatat manual dari Arus Kas (setoran modal, prive, setor PPN/titipan pajak); di Arus Kas angka itu kini juga tampil, berpenanda Pendanaan.
- **Permissions** — `view dashboard` adalah permission togglable per role (seed di `MasterPermissionSeeder`); jika dicabut, halaman awal mengikuti urutan akses di atas.

## Invarian & Jebakan

- **Prioritas halaman awal** mengikuti daftar di atas. Contohnya, peran dengan hanya izin `view transfer` langsung membuka Transfer & Penyesuaian.
- `DashboardStatsService` memakai kembali hasil `withBalance()` dan kelompok transfer untuk rentang yang sama dalam satu permintaan. Gunakan instance terpisah untuk tiap perusahaan.

- **Definisi pemasukan harus sama di semua blok** — stats bulan ini, seri grafik semua rekening, dan kategori = kredit bank + Payment − transfer antar akun sendiri; `financialOverview.total_income` (sepanjang waktu) hanya Payment. Jangan menambah pemasukan Payment ke `bank_transactions` juga, karena saldo akan dihitung dua kali.
- **Transfer dinetralkan lewat SATU definisi** — `BankTransaction::internalTransferGroups()` / `internalTransferTotal()`; jangan menulis ulang `SUM(CASE …)` sendiri di controller lain. Jebakannya: cukup membuang baris berkategori `transfer` dari kedua sisi ikut membuang **biaya admin** (melekat di kaki debit, `jumlah + biaya admin`), padahal itu beban nyata. Dan menjumlah `Σ debit transfer − Σ kredit transfer` sebagai pengeluaran membuat kaki masuk tanpa lawan menjadi pengeluaran negatif — karena itu kelompoknya per tanggal + tautan, `min(kredit, debit)` per kelompok.
- **Jumlah statistik per akun ≠ angka perusahaan** — bagi satu rekening, transfer adalah uang masuk/keluar (filter rekening di grafik, statistik per akun di Kas & Bank), jadi Pemasukan semua akun yang dijumlahkan lebih besar dari Pemasukan Ringkasan sebesar transfer antar akun. Itu disengaja.
- **Parameter grafik tidak pernah 422** — `DashboardChartRequest` menyaring dan memakai default; jangan mengganti dengan `validated()` tanpa fallback.
- **Semua nominal integer rupiah penuh** — format tampilan di React dengan helper `formatCurrency` / `Intl.NumberFormat('id-ID')`, jangan bagi 100.
- **`total_pp` adalah estimasi 0,5% dibulatkan** (`round`) atas basis item non titipan pajak dari invoice `partially_paid|paid` — bukan angka pajak resmi tercatat.
- **Feed transaksi menggabungkan dua sumber** (`bank_transactions` + `payments`) — pembayaran invoice muncul sebagai income di feed meskipun bukan `BankTransaction`; jangan menjumlahkan feed ini untuk rekonsiliasi.
- Route `/` bukan dashboard — `Route::redirect('/', '/choose-company')`; pengarah itu membawa anggota satu perusahaan ke `/c/{slug}/dashboard` (yang kemudian bisa melempar ke Pengeluaran) dan anggota ≥ 2 perusahaan ke `/grup`.
- **Setiap halaman Inertia baru wajib punya tes `assertInertia(fn ($p) => $p->component('…'))`.** `ensure_pages_exist` hanya bekerja lewat tes; tanpa tes, berkas halaman yang lupa di-commit baru ketahuan di produksi sebagai layar kosong (lihat insiden `/grup` di atas).

## File Kunci

- `app/Http/Controllers/DashboardController.php` — invokable, seluruh agregasi
- `routes/web.php` — `Route::get('/dashboard', DashboardController::class)->name('dashboard')` (baris ±114)
- `app/Http/Requests/DashboardChartRequest.php` — parameter grafik (periode, rentang, rekening) dengan fallback
- `resources/js/pages/dashboard.tsx` — halaman Beranda dan aksi pencatatan, dengan tata letak responsif di `dashboard.css`
- `resources/js/components/dashboard/` — `cash-panel.tsx`, `flow-ribbon.tsx`, `cash-flow-chart.tsx`, `range-calendar.tsx`, `home-dialog.tsx`, `overview.tsx` dan `types.ts`
- `app/Http/Middleware/HandleInertiaRequests.php` — shared prop `actionCounts` (badge sidebar) & `auth.permissions`
- `app/Models/BankAccount.php` — accessor `balance` computed yang menjadi dasar semua angka saldo
- `app/Models/BankTransaction.php` — `internalTransferGroups()` / `internalTransferTotal()`: definisi transfer antar akun sendiri untuk angka tingkat perusahaan
- `tests/Feature/DashboardAccessTest.php`, `DashboardTest.php`, `DashboardChartTest.php`, `KasBankTest.php` (rincian Total Bank / Total Kas), `TransferAntarAkunTest.php` (aturan transfer + invarian saldo)
- Semua perusahaan: `app/Http/Controllers/ChooseCompanyController.php` (pengarah pasca-login), `GroupOverviewController.php`, `app/Services/GroupOverviewService.php` (keanggotaan + snapshot per perusahaan), `DashboardStatsService.php` & `ActionCountService.php` (dipakai bersama Ringkasan & badge rel), `resources/js/pages/group/` (`index.tsx` + `components/{shell,aggregate-card,company-card}.tsx`), `tests/Feature/GroupOverviewTest.php`
