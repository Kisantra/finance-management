# Katalog komponen

Katalog komponen React aplikasi Finance Management, satu berkas per komponen di [`komponen/`](komponen/). Aturan visual (token, radius, pola halaman, larangan) ada di [`DESIGN.md`](../DESIGN.md); aturan proyek dan tabel Quick Decision di [`.agents/README.md`](../../.agents/README.md).

Format tiap berkas: ringkasan satu kalimat, Impor, Kapan dipakai, Props (dari tipe TypeScript), Contoh (dengan rujukan `path:baris`), Varian & keadaan, Catatan. Bila kode dan dokumen berbeda, kode yang benar: perbarui dokumennya di commit yang sama.

Aturan pakai: **sebelum menulis JSX mentah, cari elemennya di tabel ini.** Kolom "Menggantikan" menyebut elemen mentah yang dilarang. Bila tidak ada komponen yang cocok, jangan menulis UI sekali pakai: laporkan celah dan buat komponen reusable lebih dulu.

## Sumber bersama

- [Token Obsidian](../../resources/design-system/tokens.css) mengatur warna terang dan gelap, keluarga font, serta pemetaan kelas Tailwind. Ubah nilai di sini, lalu selaraskan front matter [panduan desain](../DESIGN.md).
- [Aplikasi](../../resources/css/app.css) mengimpor token tersebut. [Playground](../../resources/design-system/playground/style.css) memakai CSS aplikasi dan komponen React yang sama.
- [Pembuat katalog](../../resources/design-system/build.mjs) membaca token dan panduan untuk menghasilkan salinan di `storage/design-system/`. Jalankan `node resources/design-system/build.mjs --only=tokens,readme,css` setelah mengubah fondasi.

## Playground Obsidian

Jalankan `npm run playground` dan buka [katalog interaktif](http://127.0.0.1:5199/#Button). Tekan `/` untuk mencari komponen atau buka menu di ponsel. Tombol **Salin tautan** menyertakan komponen aktif. Gunakan tab **Kode** untuk menyalin cuplikan dari dokumentasi dan tombol **Atur ulang pratinjau** untuk mengembalikan contoh awal.

Playground memakai komponen React dan tema aplikasi dengan data fiktif. Navigasi aplikasi, penyimpanan kategori, dan perubahan bahasa diisolasi dari server. BacaStruk, SaranKategori, dan TutorialButton berupa contoh statis. Tidak diperlukan akun atau basis data.

- `npm run playground:types` memeriksa tipe pratinjau dan playground.
- `python tests/browser/test_design_playground.py` memeriksa katalog di desktop dan ponsel dengan Playwright Chromium. Atur `PLAYGROUND_URL` untuk menguji build statis dan `PLAYWRIGHT_CHANNEL=chrome` untuk memakai Chrome lokal.
- `npm run playground:build` menulis versi statis di `storage/design-system/playground/`. Jalankan `npm run playground:preview` dan buka [pratinjau statis lokal](http://127.0.0.1:4199/#Button). Laravel dan build produksi aplikasi tidak menyajikan direktori ini.
- Untuk menambah komponen, perbarui tabel di bawah, berkas di `komponen/`, dan contoh bernama sama di [previews](../../resources/design-system/previews/). Contoh yang memerlukan interaksi lokal tambahan ada di [playground](../../resources/design-system/playground/).

## UI primitif (`@/components/ui/`) — 24 komponen

| Komponen | Impor | Ringkasan | Menggantikan | Dokumen |
|---|---|---|---|---|
| `Autocomplete` | `@/components/ui/autocomplete` | Field teks bebas dengan daftar saran: pengguna boleh mengetik nilai apa pun, opsi hanya membantu mengisi (beda dengan `Combobox` yang nilainya wajib salah satu opsi). | `<input>` + `<datalist>` atau dropdown saran buatan sendiri. | [autocomplete.md](komponen/autocomplete.md) |
| `Avatar` | `@/components/ui/avatar` | Avatar bulat berbasis Radix yang menampilkan gambar pengguna, atau inisial bila gambar tidak ada atau gagal dimuat. | div inisial buatan sendiri. | [avatar.md](komponen/avatar.md) |
| `Badge` | `@/components/ui/badge` | Lencana bulat kecil untuk label status atau kategori, dengan nada warna per makna (satu hue satu makna). | `<span>` status buatan sendiri dengan kelas warna manual. | [badge.md](komponen/badge.md) |
| `Button` | `@/components/ui/button` | Tombol berbentuk pil dengan varian aksi (primer, nada status, outline, ghost, link), ukuran, ikon, dan keadaan memuat. | `<button>` manual. | [button.md](komponen/button.md) |
| `Card` | `@/components/ui/card` | Kartu Obsidian (radius 24, tepi 1 px, tanpa bayangan) beserta sub-komponen header, judul, deskripsi, isi, dan footer. | `div` pembungkus dengan kelas `bg-ob-card rounded-3xl border` manual. | [card.md](komponen/card.md) |
| `Checkbox` | `@/components/ui/checkbox` | Kotak centang Radix bergaya Obsidian; tercentang memakai `ob-act-fill`. | `<input type="checkbox">`. | [checkbox.md](komponen/checkbox.md) |
| `ColorInput` | `@/components/ui/color-input` | Pemilih warna ringkas berupa swatch warna plus kolom teks hex, bergaya Obsidian, untuk panel properti yang padat. | `<input type="color">` + kolom teks hex buatan sendiri. | [color-input.md](komponen/color-input.md) |
| `Combobox` | `@/components/ui/combobox` | Dropdown pilihan yang bisa dicari (berbasis cmdk), mode tunggal atau banyak pilihan, dengan judul grup, bagian bergaris, penanda, dan aksi "buat baru". | `<select>` HTML. | [combobox.md](komponen/combobox.md) |
| `DatePicker` | `@/components/ui/date-picker` | Pemilih tanggal dalam popover dengan tiga mode: satu tanggal, rentang tanggal (dengan tombol Terapkan), dan bulan ("YYYY-MM"). | `<input type="date">` (dan `<input type="month">`). | [date-picker.md](komponen/date-picker.md) |
| `Dialog` | `@/components/ui/dialog` | Modal Obsidian (kartu `rounded-3xl` di atas latar hitam 60%) dibangun dari Radix Dialog, dengan header, footer, judul, dan deskripsi bawaan. | modal HTML buatan sendiri. | [dialog.md](komponen/dialog.md) |
| `DropdownMenu` | `@/components/ui/dropdown-menu` | Menu aksi melayang bergaya Obsidian (panel `bg-ob-card`, hover `ob-hover`) dibangun dari Radix Dropdown Menu, lengkap dengan item, label, pemisah, submenu, checkbox, dan radio. | dropdown/menu aksi buatan sendiri. | [dropdown-menu.md](komponen/dropdown-menu.md) |
| `Input` | `@/components/ui/input` | Field teks Obsidian lengkap dengan label, petunjuk, pesan galat, dan slot ikon kiri/kanan. | `<input>` biasa. | [input.md](komponen/input.md) |
| `Label` | `@/components/ui/label` | Label lepas Radix (13 px, `text-ob-ink-2`) untuk disandingkan dengan kontrol seperti `Checkbox` atau `Switch`. | `<label>` manual. | [label.md](komponen/label.md) |
| `Popover` | `@/components/ui/popover` | Panel melayang Radix (`bg-ob-card`, `rounded-2xl`, berbayang) yang dipicu klik, untuk isi interaktif kecil. | tooltip/flyout manual. | [popover.md](komponen/popover.md) |
| `ScrollArea` | `@/components/ui/scroll-area` | Area gulir Radix dengan bilah gulir bergaya Obsidian (thumb `ob-line-strong`). | `overflow-y-auto` manual. | [scroll-area.md](komponen/scroll-area.md) |
| `SegmentedControl` | `@/components/ui/segmented-control` | Pilihan eksklusif (satu dari beberapa) berupa grup tombol berperan radio, dalam gaya kartu terpisah atau trek pil Obsidian. | tombol pilihan segmented/radio buatan sendiri. | [segmented-control.md](komponen/segmented-control.md) |
| `Separator` | `@/components/ui/separator` | Garis pemisah tipis (`bg-ob-line`) horizontal atau vertikal berbasis Radix. | `<hr>` atau `border-t` pembatas manual. | [separator.md](komponen/separator.md) |
| `Sheet` | `@/components/ui/sheet` | Panel samping yang menempel di tepi kanan layar (laci) bergaya Obsidian, dibangun dari Radix Dialog, dengan header, isi yang menggulir, dan footer tetap. | laci/drawer buatan sendiri. | [sheet.md](komponen/sheet.md) |
| `Skeleton` | `@/components/ui/skeleton` | Blok placeholder berdenyut (`bg-ob-chip`, `rounded-xl`) yang menandai konten sedang dimuat. | keadaan memuat buatan sendiri (div abu-abu manual). | [skeleton.md](komponen/skeleton.md) |
| `Slider` | `@/components/ui/slider` | Input rentang (range) bergaya Obsidian dengan lintasan `ob-chip`, isi `ob-act-fill` sampai nilai, kenop putih, dan label nilai opsional di kanan. | `<input type="range">` manual. | [slider.md](komponen/slider.md) |
| `Switch` | `@/components/ui/switch` | Sakelar on/off Radix: aktif `ob-act-fill`, mati `ob-chip`. | toggle HTML manual. | [switch.md](komponen/switch.md) |
| `Tabs` | `@/components/ui/tabs` | Tab navigasi bergaya pil (segmen dengan thumb yang meregang) atau garis bawah, plus `TabsPanel` untuk isi tiap tab. | tab HTML buatan sendiri. | [tabs.md](komponen/tabs.md) |
| `Textarea` | `@/components/ui/textarea` | Field teks multibaris Obsidian dengan label, petunjuk, dan pesan galat, tinggi mengikuti `rows`/isi dan bisa ditarik vertikal. | `<textarea>` biasa. | [textarea.md](komponen/textarea.md) |
| `Tooltip` | `@/components/ui/tooltip` | Tooltip Radix berlatar `ob-invert` untuk keterangan singkat saat hover/fokus. | atribut `title=`. | [tooltip.md](komponen/tooltip.md) |

## Shared (`@/components/shared/`) — 16 komponen

| Komponen | Impor | Ringkasan | Menggantikan | Dokumen |
|---|---|---|---|---|
| `BacaStruk` | `@/components/shared/baca-struk` | Membaca foto/PDF struk yang baru dipilih di `FileUpload` dan menampilkan usulan isian formulir (tanggal, jumlah, penjual, keterangan, kategori) yang bisa diterapkan dengan satu tombol. | - | [baca-struk.md](komponen/baca-struk.md) |
| `BankLogo` | `@/components/shared/bank-logo` | Menampilkan logo bank di atas tile putih berdasarkan nama bank yang diketik bebas, dan jatuh ke `fallback` bila bank tidak dikenali katalog. | `<img src="...logo-bank...">` manual. | [bank-logo.md](komponen/bank-logo.md) |
| `ConfirmDialog` | `@/components/shared/confirm-dialog` | Dialog konfirmasi kecil untuk aksi menghapus atau aksi berisiko, dengan tombol Batal dan Konfirmasi serta keadaan memuat. | `window.confirm()` dan modal konfirmasi HTML manual. | [confirm-dialog.md](komponen/confirm-dialog.md) |
| `CurrencyInput` | `@/components/shared/currency-input` | Input nominal uang berformat Indonesia (titik ribuan, koma desimal) yang menyimpan angka mentah dan menampilkan prefiks mata uang. | `<Input type="number">` atau `Input` biasa untuk nominal. | [currency-input.md](komponen/currency-input.md) |
| `DataTable` | `@/components/shared/data-table` | Tabel data berbasis `@tanstack/react-table` dengan pengurutan dan paginasi dari server, kerangka memuat, dan pesan kosong. | `<table>` manual untuk data tabular biasa. | [data-table.md](komponen/data-table.md) |
| `EmptyState` | `@/components/shared/empty-state` | Menampilkan keadaan kosong berbingkai putus-putus: ikon opsional, judul, satu kalimat penjelas, dan paling banyak satu aksi. | `div` teks "Tidak ada data" yang ditulis manual. | [empty-state.md](komponen/empty-state.md) |
| `FilePreviewDialog` | `@/components/shared/file-preview-dialog` | Dialog pratinjau lampiran: gambar dengan zoom mengikuti kursor, PDF dalam iframe, atau tautan buka tab baru untuk jenis lain. | `<a href={url} target="_blank">` untuk lampiran. | [file-preview-dialog.md](komponen/file-preview-dialog.md) |
| `FileUpload` | `@/components/shared/file-upload` | Area unggah satu berkas (seret-lepas, klik, atau tempel gambar dengan Ctrl+V) dengan validasi ukuran/format, chip berkas terpilih, dan pratinjau. | `<input type="file">` (dilarang). | [file-upload.md](komponen/file-upload.md) |
| `FinancingBadge` | `@/components/shared/financing` | Penanda seragam untuk kategori Pendanaan (`financing`): uang yang menggeser saldo rekening tetapi tidak masuk Laba Rugi, terdiri dari `FinancingBadge`, `FinancingHint`, `ManagedByNote`, `withFinancingGroup()` dan beberapa helper pendamping dalam satu berkas. | badge/teks "Pendanaan" yang ditulis manual, dan daftar kategori tanpa pengelompokan pendanaan. | [financing.md](komponen/financing.md) |
| `FormSection` | `@/components/shared/form-section` | Judul bagian di dalam formulir (judul, deskripsi opsional, garis pemisah) yang membungkus field-nya. | `<h3>/<h4>` + garis pemisah yang ditulis manual di formulir. | [form-section.md](komponen/form-section.md) |
| `JournalBox` | `@/components/shared/journal-box` | Kotak "Jurnal" yang menampilkan baris debit/kredit hasil turunan dari rekening dan kategori, sebagai tabel semantik rata kanan, baik jurnal tersimpan dari server maupun pratinjau dari isian formulir. | tabel jurnal debit/kredit manual. | [journal-box.md](komponen/journal-box.md) |
| `PageHeader` | `@/components/shared/page-header` | Header halaman Obsidian berisi judul 26/600 tanpa gradient, deskripsi opsional, dan slot aksi di kanan. | `<h1>` + deskripsi + tombol aksi yang ditata manual. | [page-header.md](komponen/page-header.md) |
| `Pagination` | `@/components/shared/pagination` | Navigasi halaman dengan ringkasan "Menampilkan X–Y dari Z data", tombol halaman pertama/sebelumnya/berikutnya/terakhir, dan nomor halaman beringkas. | tombol halaman manual. | [pagination.md](komponen/pagination.md) |
| `QuickAddCategoryDialog` | `@/components/shared/quick-add-category-dialog` | Dialog kecil untuk menambah kategori transaksi (subkategori atau kelompok) langsung dari formulir Catat Pemasukan/Pengeluaran tanpa meninggalkan halaman. | - | [quick-add-category-dialog.md](komponen/quick-add-category-dialog.md) |
| `SaranKategori` | `@/components/shared/saran-kategori` | Kartu saran kategori di bawah pemilih Kategori dialog Catat Pemasukan/Pengeluaran, memakai riwayat transaksi lama lebih dulu dan AI bila riwayat tidak cukup. | - | [saran-kategori.md](komponen/saran-kategori.md) |
| `StatsCard` | `@/components/shared/stats-card` | Kartu statistik horizontal (label, angka besar, keterangan kecil opsional, ikon bernada di kanan) untuk ringkasan di halaman utama maupun di dalam dialog. | div kartu angka manual. | [stats-card.md](komponen/stats-card.md) |

## Domain (di luar `ui` dan `shared`) — 10 komponen

| Komponen | Impor | Ringkasan | Menggantikan | Dokumen |
|---|---|---|---|---|
| `AppLink` | `@/components/app-link` | `AppLink` adalah `<Link>` Inertia yang otomatis memberi prefiks `/c/{slug}` perusahaan aktif pada `href`; ini komponen domain (bukan di folder ui/shared) yang dipakai di 10 berkas. | `<a href>` biasa dan `<Link>` Inertia langsung untuk tautan modul. Untuk navigasi imperatif (`router.visit`) pakai `companyUrl()` dari `@/lib/company`. | [app-link.md](komponen/app-link.md) |
| `PasswordInput` | `@/components/auth/auth-form` | `PasswordInput` adalah `Input` katalog untuk kata sandi dengan tombol tampil/sembunyi, dan berkas yang sama memuat `AuthStatus`, `AuthIcon`, `AuthLink` untuk halaman autentikasi; ini komponen domain (bukan di folder ui/shared) yang dipakai di 3 sampai 4 berkas halaman per ekspor. | `<input type="password">` manual dan `<Link>` bergaya manual di halaman tamu. | [auth-form.md](komponen/auth-form.md) |
| `CashFlowChart` | `@/components/dashboard/cash-flow-chart` | `CashFlowChart` adalah grafik batang arus kas Obsidian (pemasukan solid, pengeluaran bergaris) tanpa pustaka grafik, dengan `CashFlowChartSkeleton` untuk keadaan memuat dan `compactRupiah` untuk angka ringkas; ini komponen domain (bukan di folder ui/shared) yang dipakai di 3 berkas (`CashFlowChart` dan `CashFlowChartSkeleton` di 1 berkas, `compactRupiah` di 3 berkas). | grafik batang manual dengan `<div>` berukuran tetap. | [cash-flow-chart.md](komponen/cash-flow-chart.md) |
| `InvoiceStatusPill` | `@/components/shared/invoice-ob` | `InvoiceStatusPill` adalah pil status invoice Obsidian dalam kit bersama `pages/invoices/components/ob.tsx`, yang juga memuat penanda Debit Note/jatuh tempo, `Avatar`, `SumRow`, kelas gaya (`CARD`, `FIELD`, `FIELD_SM`, `BTN`, `SURFACE`), dan pembantu format tanggal/rupiah; ini komponen domain (bukan di folder ui/shared) yang diimpor di 28 berkas (modul Invoice, Reimbursement, Piutang, Pinjaman, tutorial, panduan). | pil status manual, `<div>` kartu manual, `new Date().toLocaleDateString(...)`, dan format rupiah buatan sendiri. | [invoice-ob.md](komponen/invoice-ob.md) |
| `LanguageSwitcher` | `@/components/language-switcher` | `LanguageSwitcher` adalah pemilih bahasa (Indonesia, English, Mandarin) berbentuk pil dropdown untuk header aplikasi dan halaman tamu; ini komponen domain (bukan di folder ui/shared) yang dipakai di 3 berkas (`layouts/header.tsx`, `layouts/auth-layout.tsx`, `pages/group/components/shell.tsx`). | `<select>` bahasa manual dan tombol bendera buatan sendiri. | [language-switcher.md](komponen/language-switcher.md) |
| `LoanStatusPill` | `@/pages/loans/components/pjm` | `LoanStatusPill` adalah pil status Pinjaman (Aktif atau Lunas) dalam `pages/loans/components/pjm.tsx`, yang juga memuat `interestLabel` dan `totalInterest`; ini komponen domain (bukan di folder ui/shared) yang dipakai di 3 berkas modul Pinjaman (pil sendiri di 2 berkas). | `<span>` status manual dan rumus bunga di komponen halaman. | [status-pill-loan.md](komponen/status-pill-loan.md) |
| `ReceivableStatusPill` | `@/pages/receivables/components/ptg` | `ReceivableStatusPill` adalah pil status Piutang (Draft, Menunggu persetujuan, Aktif, Lunas, Ditolak) dalam `pages/receivables/components/ptg.tsx`, yang juga memuat `STATUS_LABEL`, `TYPE_LABEL`, `totalInterest`, dan `interestLabel`; ini komponen domain (bukan di folder ui/shared) yang dipakai di 4 berkas modul Piutang (pil sendiri di 2 berkas). | `<span>` status manual dan rumus bunga di komponen halaman. | [status-pill-receivable.md](komponen/status-pill-receivable.md) |
| `ReimbursementStatusPill` | `@/components/shared/status-pill-reimbursement` | `ReimbursementStatusPill` adalah pil status Reimbursement (Draft, Menunggu persetujuan, Disetujui, Ditolak, Lunas) dalam `pages/reimbursements/components/rb.tsx`, yang juga memuat `PersonAvatar`, helper `rbAction`, dan `STATUS_LABEL`; ini komponen domain (bukan di folder ui/shared) yang dipakai di 4 berkas modul Reimbursement (pil sendiri di 2 berkas). | `<span>` status manual dan `router.post` untuk aksi di dalam drawer. | [status-pill-reimbursement.md](komponen/status-pill-reimbursement.md) |
| `TutorialButton` | `@/components/tutorial/tutorial-button` | `TutorialButton` adalah tombol "Tutorial" untuk header halaman modul yang membuka dialog video panduan per peran; ini komponen domain (bukan di folder ui/shared) yang dipakai di 20 berkas halaman, dan `TutorialVideosLazy` dipakai di 2 berkas (termasuk dirinya sendiri di dalam dialog). | tombol bantuan manual yang membuka modal sendiri. | [tutorial-button.md](komponen/tutorial-button.md) |
| `Widget` | `@/components/dashboard/widget` | `Widget` adalah kartu dashboard Obsidian (judul, hitungan, aksi di kepala, isi), dilengkapi `WidgetLink`, `ScrollList`, `WidgetEmpty`, `WidgetError`, dan `StatusPill` untuk isi kartu; ini komponen domain (bukan di folder ui/shared) yang dipakai di 11 berkas lain (Widget di 3 berkas, StatusPill di 10). | `<div>` kartu manual dengan `rounded-3xl border bg-ob-card`, `<ul>` dengan `overflow-y-auto` manual, dan `<span>` status manual. | [widget.md](komponen/widget.md) |

## Design System di Claude & sinkronisasi

Katalog ini juga terbit sebagai artifact Claude bernama **"Kisantra Finance · Obsidian"** (tipe Design System): token tema terang/gelap, brand book (dari `DESIGN.md`), 50 komponen dengan pratinjau hidup (komponen React ASLI, bukan tiruan), bundel, dan aset (logo Kisantra + logo bank). Artifact adalah **salinan turunan**: sumber kebenaran tetap repo (`resources/design-system/tokens.css`, `DESIGN.md`, `docs/design-system/komponen/*.md`, `resources/js/components/**`). Jangan mengedit artifact lewat halamannya; ubah repo lalu sinkronkan ulang.

Berkas di `resources/design-system/`:

| Berkas | Fungsi |
|---|---|
| `build.mjs` | Menghasilkan `storage/design-system/project/**` (di luar git): `tokens.json` dari `tokens.css`, `README.md` dari `DESIGN.md`, README komponen dari dokumen di atas, bundel esbuild (`bundle.js`, `bundle.css` hasil Tailwind 4, `index.d.ts` dari tabel Props, React 19 di `components/lib/`), pratinjau, cover, indeks. |
| `entry.tsx` | Daftar ekspor bundel (`window.KisantraObsidian`). Komponen baru WAJIB ditambahkan di sini. |
| `previews/<Nama>.tsx`, `cover.html`, `previews/heights.json` | Sumber pratinjau (data contoh fiktif), cover, tinggi kartu hasil ukur. |
| `stubs/inertia.tsx` | Pengganti `@inertiajs/react` (tautan jadi `<a>`, tanpa server). |
| `tokens-meta.mjs` | Catatan pemakaian token dan pasangan kontras yang diperiksa. |
| `assets-map.json` | Peta aset terunggah (id blob) milik artifact; ganti bila artifact diganti. |
| `harness.mjs` | Meniru lingkungan pratinjau, memotret dengan Chrome headless, dan memeriksa galat konsol. |

Menjalankan ulang (dari akar repo, tanpa `npm install`):

```bash
node resources/design-system/build.mjs                 # bangun semua (atau --only=tokens,bundle,css,previews,...)
node resources/design-system/harness.mjs --measure     # hanya bila pratinjau baru/berubah: ukur tinggi kartu, lalu build ulang
node resources/design-system/harness.mjs --check       # 0 galat konsol di tema terang & gelap; foto di storage/design-system/foto/
node resources/design-system/harness.mjs --shoot       # simpan tangkapan layar terang ke docs/design-system/gambar/
```

Menerbitkan ulang ke artifact (oleh agen Claude Code dengan alat artifact): baca indeks `project/design-system.json` yang live, kirim hanya berkas yang berubah ke artifact "Kisantra Finance · Obsidian" dengan `publish_files` (`mode: patch`, `base_version` dari hasil terakhir), dan kirim indeks PALING AKHIR dengan `lastChange.by = "Claude"`. Aset gambar/SVG baru diunggah dulu lewat `upload_asset`, dicatat di `assetGroups` indeks dan `assets-map.json`.

Catatan: komponen yang butuh server atau pustaka video (`BacaStruk`, `SaranKategori`, `TutorialButton`) hanya punya pratinjau statis. Semua contoh di pratinjau memakai data fiktif; stempel, tanda tangan, dan kop surat tidak pernah disertakan. Aturan pemeliharaan: komponen baru atau berubah → perbarui dokumennya, `entry.tsx`, pratinjaunya, lalu sinkronkan.
