---
version: alpha
name: Kisantra Finance Management — Obsidian
description: Design system aktif aplikasi Finance Management (Laravel + Inertia + React). Permukaan berlapis "dark soft-surface", tepi 1 px tembus, satu aksen biru, tanpa gradient, tanpa bayangan di kartu. Satu set token `--ob-*` dengan dua nilai (terang dan gelap).
colors:
  primary: "#2563eb"
  light:
    page: "#f6f6f8"
    rail: "#efeff2"
    card: "#ffffff"
    inner: "#f1f1f4"
    chip: "#e4e4e9"
    hover: "#e9e9ee"
    ink: "#141416"
    ink-2: "#52525c"
    ink-3: "#66666f"
    line: "rgba(0, 0, 0, 0.08)"
    line-soft: "rgba(0, 0, 0, 0.06)"
    line-strong: "rgba(0, 0, 0, 0.14)"
    invert: "#141416"
    invert-ink: "#ffffff"
    pos: "#047857"
    neg: "#c2410c"
    wait: "#854d0e"
    late: "#b91c1c"
    act: "#1d4ed8"
    act-fill: "#2563eb"
    badge: "#f59e0b"
    badge-ink: "#141416"
    bar-past: "rgba(37, 99, 235, 0.75)"
    bar-now: "#2563eb"
    hatch: "rgba(20, 20, 22, 0.55)"
    hatch-edge: "rgba(20, 20, 22, 0.35)"
    scroll: "#c9c9d1"
  dark:
    page: "#0b0b0d"
    rail: "#0f0f12"
    card: "#151518"
    inner: "#1c1c21"
    chip: "#26262c"
    hover: "#22222a"
    ink: "#f2f2f3"
    ink-2: "#a3a3ab"
    ink-3: "#8b8b95"
    line: "rgba(255, 255, 255, 0.07)"
    line-soft: "rgba(255, 255, 255, 0.06)"
    line-strong: "rgba(255, 255, 255, 0.14)"
    invert: "#f2f2f3"
    invert-ink: "#0b0b0d"
    pos: "#34d399"
    neg: "#fb923c"
    wait: "#fbbf24"
    late: "#f87171"
    act: "#60a5fa"
    act-fill: "#2563eb"
    badge: "#fbbf24"
    badge-ink: "#0b0b0d"
    bar-past: "rgba(59, 130, 246, 0.7)"
    bar-now: "#60a5fa"
    hatch: "rgba(255, 255, 255, 0.4)"
    hatch-edge: "rgba(255, 255, 255, 0.35)"
    scroll: "#2e2e36"
typography:
  family:
    fontFamily: "Plus Jakarta Sans"
  page-title:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.01em
  hero-number:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 40px
    fontWeight: 600
    fontFeature: "tnum"
  dialog-title:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
  widget-title:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
  stat-value:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 600
    fontFeature: "tnum"
  body:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
  label:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 500
  caption:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 400
rounded:
  micro: 4px
  tile: 8px
  control: 12px
  inner: 16px
  card: 24px
  pill: 9999px
spacing:
  card-padding: 22px
  card-gap: 20px
  widget-header: 32px
  field-height: 42px
  button-sm: 32px
  button-md: 40px
  button-lg: 44px
  button-xl: 48px
  rail-collapsed: 76px
  rail-expanded: 260px
  min-text: 12px
motion:
  base:
    duration: 150ms
    timingFunction: ease-out
  panel:
    duration: 220ms
    timingFunction: ease-out
components:
  page:
    backgroundColor: "{colors.light.page}"
    textColor: "{colors.light.ink}"
  card:
    backgroundColor: "{colors.light.card}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.card}"
    padding: "{spacing.card-padding}"
  card-inner:
    backgroundColor: "{colors.light.inner}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.inner}"
  chip:
    backgroundColor: "{colors.light.chip}"
    textColor: "{colors.light.ink-2}"
    rounded: "{rounded.pill}"
  input:
    backgroundColor: "{colors.light.inner}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.control}"
    height: "{spacing.field-height}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.pill}"
    height: "{spacing.button-md}"
  button-outline:
    backgroundColor: "{colors.light.card}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.pill}"
    height: "{spacing.button-md}"
  button-outline-hover:
    backgroundColor: "{colors.light.hover}"
    textColor: "{colors.light.ink}"
  pill-active:
    backgroundColor: "{colors.light.invert}"
    textColor: "{colors.light.invert-ink}"
    rounded: "{rounded.pill}"
  tooltip:
    backgroundColor: "{colors.light.invert}"
    textColor: "{colors.light.invert-ink}"
    rounded: "{rounded.tile}"
---

# Kisantra Finance Management — Obsidian

Berkas ini adalah satu-satunya sumber kebenaran visual aplikasi. Nilai token di front matter disalin dari `resources/css/app.css` (blok `:root` untuk terang, `.dark` untuk gelap, dan `@theme inline`). Bila keduanya berbeda, `app.css` yang benar: perbarui berkas ini. Detail komponen (props, contoh, larangan) ada di [`docs/design-system/README.md`](docs/design-system/README.md); aturan proyek dan multi bahasa di [`.claude/CLAUDE.md`](.claude/CLAUDE.md).

## Overview

Obsidian adalah gaya "dark soft-surface" untuk aplikasi keuangan berbahasa Indonesia (Rupiah, NPWP/PKP, Terbilang). Kesan yang dituju: tenang, padat informasi, angka mudah dibaca.

- **Permukaan berlapis**: halaman (`ob-page`) → kartu (`ob-card`) → isi kartu (`ob-inner`) → chip/tile (`ob-chip`) → hover (`ob-hover`). Kedalaman dibuat oleh selisih warna permukaan dan tepi 1 px, bukan bayangan.
- **Satu aksen**: biru `ob-act-fill` untuk tombol primer, fokus, dan hari terpilih. Warna lain hanya membawa makna status.
- **Dua tema, satu kelas**: variabel `--ob-*` berganti nilai sendiri antara terang dan gelap. Kode halaman tidak pernah menulis awalan `dark:`.
- **Tanpa gradient, tanpa ungu**. Ungu dan indigo diubah menjadi netral oleh komponen (`StatsCard`, `Badge`).
- **Satu keluarga huruf**: Plus Jakarta Sans (400–800), angka tabular global.
- Aplikasi memakai komponen katalog (`resources/js/components/ui`, `components/shared`) apa adanya; halaman tidak menimpa gayanya.

## Colors

Token dipakai lewat kelas Tailwind (`bg-ob-card`, `text-ob-ink-2`, `border-ob-line`). Jangan menulis hex, jangan memakai palet mentah (`bg-zinc-100`, `text-blue-600`).

Konvensi spesifikasi dua tema: `colors.primary` tidak bergantung tema; permukaan, teks, tepi, dan nada status dikelompokkan di bawah `colors.light` dan `colors.dark` dengan nama yang sama. Nama token = nama kelas tanpa awalan (`colors.light.card` ↔ `bg-ob-card`).

| Peran | Kelas | Aturan pakai |
|-------|-------|--------------|
| Latar halaman | `bg-ob-page` | Dasar `<main>`. |
| Rel & kontrol header | `bg-ob-rail` | Rel navigasi, pil header, wadah grup pil (`Tabs`, `SegmentedControl`). |
| Kartu | `bg-ob-card` | Semua kartu, dialog, sheet, panel melayang. |
| Isi kartu | `bg-ob-inner` | Baris, input, kotak keterangan (`JournalBox`, `FinancingHint`). |
| Chip / tile ikon | `bg-ob-chip` | Tile ikon, skeleton, avatar, jalur switch. |
| Hover | `bg-ob-hover` | Hover baris dan item menu. |
| Teks | `text-ob-ink` / `text-ob-ink-2` / `text-ob-ink-3` | Utama / sekunder / paling redup. Ketiganya lolos kontras ≥ 5:1 di kedua tema; jangan memakai opasitas untuk meredupkan teks. |
| Tepi | `border-ob-line` (lazim), `-line-soft` (pemisah baris), `-line-strong` (kontrol, zona upload putus-putus) | Tepi 1 px. |
| Terbalik | `bg-ob-invert` + `text-ob-invert-ink` | Pil aktif, tooltip. Hitam di terang, putih di gelap. |
| Aksi | `bg-ob-act-fill` | Tombol primer, cincin fokus, hari terpilih. Nilai sama di kedua tema. |
| Hitungan menunggu | `bg-ob-badge` + `text-ob-badge-ink` | Badge angka kecil di rel. |

**Nada status (satu hue, satu makna):**

| Kelas | Makna |
|-------|-------|
| `ob-pos` | uang masuk, lunas, berhasil |
| `ob-neg` | uang keluar, jatuh tempo dekat |
| `ob-wait` | menunggu (review, persetujuan) |
| `ob-late` | lewat tempo, gagal, destruktif |
| `ob-act` | aktif, terkirim, informasi |

Chip status = latar `bg-ob-<nada>/12` + teks `text-ob-<nada>` + titik; status final memakai ikon centang/silang. Arah uang juga dibawa tanda `+`/`−` dan ikon: warna hanya redundansi (aksesibilitas). Kategori pada donat memakai ramp netral satu hue, bukan nada status. Pendanaan (`financing`) selalu netral (Badge `outline` + ikon `Landmark`), karena itu jenis, bukan arah atau status.

Token pendukung grafik dan tekstur: `--ob-bar-past`, `--ob-bar-now` (batang grafik), `--ob-hatch`, `--ob-hatch-edge` (kelas `.ob-hatch` = pengeluaran / di luar rentang / placeholder), `--ob-scroll` (jempol gulir `.ob-scroll`). `.ob-light` memaksa token terang di dalam sebuah elemen (mis. pemutar video tutorial saat mode gelap); kelas `dark` pada wadah memaksa gelap (panel pratinjau halaman autentikasi).

## Typography

Satu keluarga: `Plus Jakarta Sans`, tumpukan `--font-sans`/`--font-heading` jatuh ke fallback CJK (`PingFang SC`, `Microsoft YaHei`, `Noto Sans SC`) sehingga huruf Han tampil benar; `initI18n()` memasang `<html lang="zh-CN">` pada tampilan Mandarin. `font-variant-numeric: tabular-nums` aktif global.

| Peran | Ukuran / berat | Dipakai di |
|-------|----------------|------------|
| Judul halaman | 26 / 600, tracking −0,01em | `PageHeader` (tanpa gradient) |
| Angka pahlawan | 40 / 600 | Ringkasan |
| Nilai kartu statistik | 24 / 600 | `StatsCard` |
| Judul dialog / sheet | 18 / 600 | `DialogTitle`, `SheetTitle` |
| Judul kartu / widget | 16 / 600 | `CardTitle`, `Widget`, `FormSection` |
| Isi | 14 / 400 | teks umum, deskripsi `PageHeader` |
| Label, hitungan header | 13 / 500 | `Label`, hitungan widget |
| Keterangan | 12 | hint, error, kepala tabel. **Minimum 12 px.** |

Teks EN/ZH bisa lebih panjang atau pendek dari Indonesia: jangan mematok lebar tombol atau pil pada panjang teks Indonesia.

## Layout

- **Kartu**: padding 22 px (`p-[22px]`), celah antar kartu 20 px (`gap-5`). Kepala widget setinggi 32 px (judul + hitungan) agar baseline sejajar antar kartu.
- **Tinggi tetap hanya di `xl`**; di bawah `xl` kartu mengikuti isi. Daftar dinamis menggulir di dalam kartu (`ScrollList`: viewport kelipatan baris, `tabindex=0`, `aria-label`, fade 12 px hanya saat masih ada sisa).
- **Navigasi**: rel 76 px (ikon grup + badge) ↔ 260 px (ikon + label); pintasan `[`. Header: breadcrumb kiri, kontrol pil `bg-ob-rail` kanan, tanpa garis bawah.
- **Grid dasbor**: `grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-12` (`pages/dashboard.tsx`).
- **Kerangka**: halaman aplikasi memakai `AppLayout`; halaman pengaturan membungkus isinya dengan `SettingsLayout`; autentikasi memakai `AuthLayout`. `/panduan` selalu publik dan memakai kerangkanya sendiri, bukan `AppLayout`.

### Pola halaman

Setiap pola: susunan, komponen, satu rujukan Obsidian. Rujukan sudah diperiksa: tanpa hex, tanpa palet mentah, dan tanpa `dark:` yang bermakna (lihat Known Gaps untuk sisa `dark:ob-*` redundan di beberapa halaman).

**1. Halaman daftar** — rujukan: `resources/js/pages/cash-flow/all.tsx`
1. `PageHeader` (judul, deskripsi, aksi di kanan; `TutorialButton` di sampingnya).
2. Tab modul (`CashFlowTabs` membungkus `Tabs`) dan baris `StatsCard` bila ada ringkasan.
3. Filter: `Input` pencarian, `Combobox`, `DatePicker mode="range"`; pil status = satu baris yang bisa digeser (`ob-no-scrollbar flex max-w-full overflow-x-auto`, pil `shrink-0 whitespace-nowrap`).
4. Isi: tabel mulai `md` (kolom sekunder `hidden md:table-cell`), di bawah `md` daftar bertumpuk (judul + nominal / meta + status). Wadah gulir tabel wajib `relative`.
5. `Pagination` memakai `meta` dari server; kosong → `EmptyState` satu aksi; memuat → `Skeleton` berbentuk baris.
Rujukan tambahan pola pil status + daftar bertumpuk: `pages/loans/index.tsx`, `pages/reimbursements/index.tsx`.

**2. Rincian (drawer)** — rujukan: `resources/js/pages/loans/components/loan-drawer.tsx`
`Sheet` dari sisi kanan. Kepala: `SheetTitle` + `SheetDescription` + tombol tutup ikon (`aria-label`). Isi: pil status (komponen pil modul), pasangan label–nilai dalam kartu-dalam `ob-inner`, tabel/jadwal bila ada. Kaki: aksi destruktif di kiri (`mr-auto`, nada `ob-late`), aksi sekunder `outline`, aksi primer `Button` default; aksi hanya tampil bila izin ada. Hapus lewat `ConfirmDialog`.

**3. Formulir dialog** — rujukan: `resources/js/pages/bank-accounts/components/account-form-dialog.tsx`
`Dialog` + `DialogContent` (ukuran `sm`…`4xl` sesuai jumlah kolom) + `DialogHeader` + isi berkolom + `DialogFooter` (Batal `ghost`/`outline`, Simpan primer dengan `loading`). Kontrol: `Input`, `Combobox`, `Autocomplete`, `SegmentedControl`, `CurrencyInput`, `DatePicker`, `FileUpload`; galat per kolom lewat prop `error`. Formulir panjang yang berdiri sebagai panel samping memakai `Sheet` (rujukan: `pages/loans/components/loan-form-sheet.tsx`). Tombol Batal/Simpan dinonaktifkan selama `processing`; Simpan memakai `loading`.

**4. Halaman pengaturan** — rujukan: `resources/js/pages/settings/invoice-numbering.tsx`
Halaman dibungkus `SettingsLayout` (judul, deskripsi, aksi). Isi dibagi `FormSection` atau `Card`; kontrol `Input`, `SegmentedControl`, `Switch`; satu tombol simpan. Halaman pengaturan hub: `pages/settings/index.tsx`; pola kartu: `pages/settings/claude.tsx`.

**5. Laporan** — rujukan sementara: `resources/js/pages/group/index.tsx` (kartu agregat lintas perusahaan + `PageHeader`)
Susunan: `PageHeader`, pemilih periode, kartu ringkasan, bagian per entitas yang masing-masing memuat sendiri (prop deferred; satu bagian gagal tidak menjatuhkan halaman) dengan skeleton berbentuk baris dan pesan gagal per bagian. Laporan Laba Rugi (`pages/reports/profit-loss/index.tsx`) belum Obsidian dan **tidak boleh dijadikan rujukan** (lihat Known Gaps).

**6. Widget dasbor** — rujukan: `resources/js/pages/dashboard.tsx`
`Widget` (judul, hitungan, aksi, tinggi tetap di `xl`) berisi `ScrollList` atau grafik. Tiga keadaan wajib: kosong `WidgetEmpty` (judul, satu kalimat, satu aksi), gagal `WidgetError` + "Coba lagi" (per widget, bukan per halaman), memuat skeleton berbentuk baris (bukan spinner). Status baris memakai `StatusPill`.

**7. Halaman daftar admin & autentikasi** — rujukan: `resources/js/pages/admin/companies/index.tsx` (daftar + dialog) dan `resources/js/layouts/auth-layout.tsx` (panel pratinjau kanan memakai kelas `dark` pada wadahnya sehingga token di dalamnya selalu gelap; kartu melayang memakai `shadow-black/40`; panel diberi tanda "Pratinjau aplikasi · data contoh" karena halaman publik).

## Elevation & Depth

- **Kartu dan kontrol tanpa bayangan.** Pembeda lapisan = warna permukaan + tepi 1 px (`border-ob-line`).
- **Hanya panel melayang yang berbayang**: menu, popover, daftar `Combobox`/`Autocomplete`, kalender `DatePicker`, `Dialog`, `Sheet` → `shadow-xl shadow-black/20` (satu-satunya pengecualian; pada panel di atas permukaan hampir hitam, mis. halaman autentikasi, `shadow-black/40`).
- Latar overlay dialog: `bg-black/60` tanpa blur.
- Tepi putus-putus hanya untuk placeholder/keadaan kosong (`border-dashed border-ob-line-strong`); tekstur `.ob-hatch` untuk pengeluaran atau di luar rentang.

## Shapes

Radius hanya dari skala berikut, tidak ada nilai lain:

| Token | Kelas | Dipakai |
|-------|-------|---------|
| `rounded.card` 24 px | `rounded-3xl` | kartu, dialog, sheet |
| `rounded.inner` 16 px | `rounded-2xl` | kartu-dalam, panel melayang, `EmptyState`, `JournalBox` |
| `rounded.control` 12 px | `rounded-xl` | input, item menu, skeleton, baris |
| `rounded.tile` 8 px | `rounded-lg` | tile ikon, tooltip |
| `rounded.pill` | `rounded-full` | tombol, chip, badge, grup pil, hitungan |
| `rounded.micro` 4 px | `rounded` | hanya `Checkbox` (kontrol mikro) |

## Motion

150–220 ms `ease-out`. Transisi warna `transition-colors duration-150 ease-out`; flyout/sub-menu masuk dengan `ob-fade-in` (150 ms); `/panduan` memakai `ob-rise` (320 ms). Semua dimatikan pada `prefers-reduced-motion` (kelas `.ob-motion`, `.ob-fade-in`, `.ob-rise`). Memuat = skeleton berbentuk baris (`animate-pulse`), bukan spinner.

## Voice & Content Strategy

- Bahasa Indonesia baku, ringkas, kata kerja di awal tombol ("Simpan Pemasukan", "Catat pembayaran"). Satu kalimat untuk keadaan kosong, satu aksi.
- **Semua teks tampil lewat `t()`** (React) atau `__()` (server); kunci = teks Indonesia persis. Nilai di dalam kalimat memakai placeholder berbahasa Inggris (`{{name}}`, `{{count}}`), bukan rangkaian potongan. Konstanta tingkat modul memakai `tk()`. Aturan lengkap: `.claude/CLAUDE.md` › Multi Bahasa; istilah: `docs/i18n/glosarium.md`.
- Rupiah dan angka selalu format `id-ID` di semua bahasa (`Rp 1.500.000`); gunakan `CurrencyInput` untuk masukan dan `formatCurrency` untuk tampilan. Tanggal lewat `formatDate`/`formatTanggal`, jangan menulis nama bulan sendiri.
- Ikon-saja wajib `aria-label` (dalam `t()`).
- PDF, Excel, dan terbilang selalu Bahasa Indonesia.

## Components

Katalog lengkap (50 komponen: 24 `ui`, 16 `shared`, 10 domain; props, contoh, varian, catatan) di [`docs/design-system/README.md`](docs/design-system/README.md). Ringkasan gaya bawaan Obsidian yang berlaku untuk semuanya:

- Hanya kelas `ob-*`; tanpa `dark:`, hex, atau gradient.
- Fokus: `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ob-act-fill focus-visible:ring-offset-2 focus-visible:ring-offset-ob-page`.
- Nonaktif: `disabled:pointer-events-none disabled:opacity-50`.
- Kontrol formulir: tinggi 42 px, `rounded-xl border border-ob-line bg-ob-inner px-3.5 text-sm`; label 13/500 `text-ob-ink-2` dengan `mb-1.5`; hint 12 `text-ob-ink-3`; error = tepi `border-ob-late` + pesan `text-xs text-ob-late`.
- Tombol: pil `rounded-full font-semibold`; `primary` = `bg-ob-act-fill text-white`; `outline` = `border border-ob-line bg-ob-card hover:bg-ob-hover`; `red`/`green`/`yellow` = tinta nada (`bg-ob-late/12 text-ob-late`), bukan teks putih. Ukuran `sm` 32 · `md` 40 · `lg` 44 · `xl` 48 px.
- Grup pil (`Tabs`, `SegmentedControl`, `Pagination`): wadah `rounded-full border border-ob-line bg-ob-rail p-[3px]`; aktif `bg-ob-invert text-ob-invert-ink`.
- `Badge` dan chip status: `rounded-full px-2.5 py-0.5 text-xs font-semibold`, latar `bg-ob-<nada>/12`.
- Tabel (`DataTable`): kepala `border-b border-ob-line text-xs font-medium text-ob-ink-3`, baris `border-b border-ob-line-soft hover:bg-ob-hover`, sel `py-2.5`.
- `Dialog`/`Sheet`: panel tanpa padding; header, isi, footer masing-masing `px-6`.
- `BankLogo`: satu-satunya permukaan putih tetap (tile `bg-white` di kedua tema, logo resmi dirancang untuk latar terang).

## Do's and Don'ts

> Ditegakkan otomatis oleh `npm run design:check` (CI): tanpa `dark:` (`D1-dark`), tanpa palet mentah (`D2-palet`), tanpa hex/rgb (`D3-hex`), radius dari skala (`D4-radius`), elemen mentah yang sudah punya komponen (`D5-*`). Pelanggaran lama dibekukan di `tests/design-check-baseline.json` dan hanya boleh berkurang; pengecualian sah satu baris: `// desain-abaikan: <alasan>`. Aturan lain (gradient, bayangan kartu, ungu, spinner, lebar tombol, dst.) belum diperiksa mesin.

**Do**
- Pakai komponen katalog lebih dulu (Quick Decision di `.claude/CLAUDE.md`); cek `docs/design-system/komponen/<nama>.md` sebelum menulis markup.
- Pakai kelas token (`bg-ob-card`, `text-ob-ink-2`, `border-ob-line`).
- Satu hue satu makna; arah uang dibawa tanda `+`/`−` dan ikon.
- Radius dari skala di Shapes saja.
- Sediakan keadaan kosong, gagal, dan memuat untuk setiap daftar/widget.
- Bungkus semua teks tampil dengan `t()`; periksa dengan `npm run i18n:check`.
- Periksa di 390 px (tanpa geser samping) dan di kedua tema.
- Nominal selalu lewat `CurrencyInput` (masukan) dan format `id-ID` (tampilan); simpan integer.

**Don't**
- Tanpa awalan `dark:` (variabel sudah berganti per tema).
- Tanpa hex dan tanpa warna palet mentah (`bg-zinc-100`, `text-blue-600`, `border-red-500`).
- Tanpa radius di luar skala (`rounded-md`, `rounded-[10px]`).
- Tanpa ungu atau indigo sebagai warna makna.
- Tanpa gradient (judul, tombol, latar).
- Tanpa bayangan di kartu atau kontrol; bayangan hanya panel melayang.
- Jangan menulis `<select>` (→ `Combobox`), `<input type="date">` (→ `DatePicker`), `<input type="file">` (→ `FileUpload`), `<input type="color">` (→ `ColorInput`), `<input type="range">` (→ `Slider`), `<input>`/`<textarea>`/`<button>`/`<hr>`/tabel jurnal manual (→ `Input`, `Textarea`, `Button`, `Separator`, `JournalBox`), atau `title=` sebagai tooltip (→ `Tooltip`).
- Jangan menulis Livewire, TallStackUI, atau Alpine baru.
- Jangan mencampur gaya warisan Archipelago dalam satu halaman (dokumen arsipnya: `docs/archive/design-system-archipelago.md`).
- Jangan meredupkan teks dengan opasitas; pakai `ob-ink-2`/`ob-ink-3`.
- Jangan mematok lebar tombol/pil pada panjang teks Indonesia.
- Jangan memakai spinner untuk memuat daftar.

## Responsive Behavior

- Target terkecil: 360 px (QA di 390 px), **tanpa geser samping** pada halaman.
- Breakpoint: `md` (tablet) memulai tabel dan grid dua kolom; `xl` memulai tinggi tetap widget dan grid 12 kolom.
- Di bawah `md`, data tabular menjadi daftar bertumpuk (judul + nominal, meta + status).
- Wadah gulir tabel wajib `relative` (teks `sr-only` di `<th>` berposisi absolut dan tanpa itu melebarkan `<main>`); tabel `sr-only` dibungkus `<div className="sr-only">`.
- Grup pil status = satu baris yang bisa digeser: `ob-no-scrollbar flex max-w-full overflow-x-auto`, pil `shrink-0 whitespace-nowrap`, induk flex `min-w-0 max-w-full`.
- `Widget` memakai `min-h-8 flex-wrap` agar aksi boleh turun baris; `PageHeader` menurunkan aksi ke baris baru.
- Nominal di `JournalBox` tanpa awalan "Rp" (ada di kepala kolom) agar muat di 390 px.

## Iteration Guide

Membuat halaman atau komponen baru tanpa bertanya, berurutan:

1. **Baca dokumen modulnya** di `docs/module/<modul>.md` bila halaman menyentuh modul yang ada.
2. **Pilih pola halaman** dari "Pola halaman" di atas dan buka berkas rujukannya; salin susunan, bukan nilai.
3. **Pilih komponen lewat Quick Decision** di `.claude/CLAUDE.md`; buka `docs/design-system/komponen/<nama>.md` untuk props dan jebakan. Bila tidak ada komponen yang cocok: berhenti, laporkan celah katalog, jangan menulis UI sekali pakai.
4. **Pakai token**, bukan nilai mentah: kelas `ob-*`, radius dari skala, tanpa `dark:`, tanpa hex.
5. **Teks lewat `t()`** (server `__()`), konstanta modul lewat `tk()`; tambahkan entri `resources/js/locales/en.json` dan `zh.json` memakai glosarium, lalu `npm run i18n:check -- --scope <folder>` sampai 0 galat.
6. **Sediakan keadaan kosong, gagal, dan memuat** (`EmptyState`/`WidgetEmpty`, `WidgetError`/pesan galat, `Skeleton` berbentuk baris).
7. **Aksesibilitas**: `aria-label` pada tombol ikon, fokus terlihat, nominal tidak hanya dibedakan warna.
8. **Periksa di 390 px dan di dua tema** (terang dan gelap) tanpa geser samping.
9. **Perbarui dokumen**: perubahan perilaku modul → `docs/module/<modul>.md`; perubahan tampilan/label → `resources/video/<slug>/guide.ts`; komponen baru atau berubah → `docs/design-system/komponen/<nama>.md`, indeks `docs/design-system/README.md`, dan tabel katalog di `.claude/CLAUDE.md`.

## Known Gaps

- **Dua tema di spesifikasi**: spesifikasi DESIGN.md (alpha) menganjurkan sub-peta `light` dan `dark` di bawah `colors` untuk warna bergantung tema; berkas ini mengikutinya. Hanya `colors.primary` (biru aksi, sama di kedua tema) yang berada di tingkat atas.
- **Komponen di front matter** memakai nilai terang sebagai rujukan (spesifikasi tidak memiliki varian tema untuk `components`). Nilai gelap = sub-peta `colors.dark` dengan nama token yang sama. Alat yang menghitung kontras otomatis hanya memeriksa pasangan terang.
- **Palet warisan di `app.css`** (`--color-primary-*`, `--color-secondary-*`, `--color-dark-*`, `--color-background` dst.) masih ada untuk halaman yang belum dimigrasi; bukan bagian Obsidian dan sengaja tidak dimasukkan ke front matter. Jangan dipakai di kode baru.
- **Halaman belum Obsidian** (memuat palet mentah dan/atau banyak `dark:`): `pages/reports/profit-loss/index.tsx`, `pages/settings/company.tsx`, `pages/settings/profile.tsx`, `pages/settings/password.tsx`, `pages/cash-flow/components/transaction-detail-dialog.tsx`, `pages/cash-flow/components/cash-flow-stats.tsx`, `pages/bank-accounts/components/transfer-dialog.tsx`, `pages/bank-accounts/components/transaction-form-dialog.tsx`. Jangan dijadikan rujukan.
- **Sisa `dark:ob-*` redundan** (tanpa efek karena variabel sudah berganti) masih ada di beberapa halaman Obsidian, mis. `bg-ob-inner dark:bg-ob-inner` pada `Skeleton` di `pages/loans/index.tsx`, `pages/reimbursements/index.tsx`, `pages/receivables/index.tsx`, dan judul sheet. Jangan ditiru; boleh dibersihkan.
- **Perbedaan kecil token vs dokumen lama**: tepi gelap `ob-line` = 7 % putih (app.css), bukan 8 % seperti tabel arsip Archipelago.
- **Laporan**: belum ada halaman laporan Obsidian murni; `pages/group/index.tsx` dipakai sebagai rujukan sementara.
- **Aksesibilitas komponen** yang diketahui kurang (didokumentasikan di README tiap komponen): `Tabs` tanpa `role="tab"`/navigasi panah, `DataTable` pengurutan lewat `th` yang tidak fokus keyboard, `Combobox` tombol hapus tanpa `aria-label`.
- Tahap 3 akan menambahkan tangkapan layar tiap komponen ke artefak Design System; belum ada di repo.
