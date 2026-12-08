# Widget

![Pratinjau Widget](../gambar/widget.png)

`Widget` adalah kartu dashboard Obsidian (judul, hitungan, aksi di kepala, isi), dilengkapi `WidgetLink`, `ScrollList`, `WidgetEmpty`, `WidgetError`, dan `StatusPill` untuk isi kartu; ini komponen domain (bukan di folder ui/shared) yang dipakai di 11 berkas lain (Widget di 3 berkas, StatusPill di 10).

## Impor

```tsx
import { Widget, WidgetLink, ScrollList, WidgetEmpty, WidgetError, StatusPill } from '@/components/dashboard/widget';
```

## Kapan dipakai

- `Widget`: kartu berjudul di dashboard, laporan, dan ringkasan grup. Header setinggi minimal 32 px agar judul sejajar antar kartu satu baris.
- `WidgetLink`: tautan kecil "Lihat semua →" di slot `action` kartu.
- `ScrollList`: daftar yang menggulir di dalam kartu.
- `WidgetEmpty` / `WidgetError`: keadaan kosong dan gagal per kartu (bukan per halaman).
- `StatusPill`: pil status Obsidian; dasar semua pil status modul (`InvoiceStatusPill`, `ReimbursementStatusPill`, dst.). Jangan membuat pil status manual.
- Jangan dipakai untuk kartu umum di halaman form; pakai `Card`.

Menggantikan: `<div>` kartu manual dengan `rounded-3xl border bg-ob-card`, `<ul>` dengan `overflow-y-auto` manual, dan `<span>` status manual.

## Props

`Widget` (elemen `<section>`, dilabeli judulnya lewat `aria-labelledby`):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `title` | `React.ReactNode` | - (wajib) | Judul kartu (`<h2>`). |
| `count` | `React.ReactNode` | - | Hitungan di samping judul, mis. "3 dari 5". |
| `action` | `React.ReactNode` | - | Slot kanan kepala kartu; boleh turun baris di layar sempit. |
| `height` | `number` | - | Tinggi tetap dalam px, hanya berlaku di `xl` ke atas. |
| `className` | `string` | - | Kelas tambahan untuk `<section>`. |
| `bodyClassName` | `string` | - | Kelas tambahan untuk pembungkus isi. |
| `children` | `React.ReactNode` | - (wajib) | Isi kartu. |
| `aria-label` | `string` | - | Dideklarasikan di tipe tetapi tidak dibaca komponen (lihat Catatan). |

`WidgetLink`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `href` | `string` | - (wajib) | Tujuan; diteruskan ke `AppLink` (otomatis berawalan `/c/{slug}`). |
| `children` | `React.ReactNode` | - (wajib) | Teks tautan. |
| `className` | `string` | - | Kelas tambahan. |

`ScrollList` (elemen `<ul>`, `tabIndex={0}`):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `children` | `React.ReactNode` | - (wajib) | Butir daftar (`<li>`). |
| `className` | `string` | - | Kelas tambahan. |
| `label` | `string` | - (wajib) | `aria-label` daftar. |
| `height` | `number` | - (wajib) | Tinggi viewport di `xl` (px); di bawah `xl` daftar mengikuti isi. |

`WidgetEmpty`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `title` | `string` | - (wajib) | Judul keadaan kosong. |
| `description` | `string` | - | Satu kalimat penjelas. |
| `action` | `React.ReactNode` | - | Satu aksi (mis. tombol atau tautan). |

`WidgetError` (`role="alert"`, tombol "Coba lagi" sudah lewat `t()`):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `title` | `string` | - (wajib) | Judul galat. |
| `description` | `string` | - | Penjelasan. |
| `onRetry` | `() => void` | - (wajib) | Dipanggil saat tombol "Coba lagi" ditekan. |

`StatusPill`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `tone` | `'act' \| 'wait' \| 'pos' \| 'neg' \| 'late' \| 'neutral'` | - (wajib) | Nada warna (`ob-act`, `ob-wait`, `ob-pos`, `ob-neg`, `ob-late`, atau `ob-chip` untuk netral). |
| `children` | `React.ReactNode` | - (wajib) | Teks status. |
| `icon` | `React.ReactNode` | titik kecil `bg-current` | Pengganti titik di kiri, mis. ikon centang. |
| `className` | `string` | - | Kelas tambahan. |

## Contoh

Pemakaian nyata: `resources/js/pages/dashboard.tsx:254` (`Widget` dengan `height`, `className`, `bodyClassName`, `action`), `resources/js/pages/dashboard.tsx:346` (`WidgetError`), `resources/js/pages/dashboard.tsx:540` (`ScrollList`), `resources/js/pages/dashboard.tsx:525` (`WidgetLink` di `action`), `resources/js/pages/dashboard.tsx:141` (`StatusPill` dengan `tone="wait"`).

Kutipan dari `resources/js/pages/dashboard.tsx:519-525`:

```tsx
<Widget
    title={t('Rekening')}
    height={300}
    className="xl:col-span-5"
    bodyClassName="gap-2"
    action={can('view bank-accounts') && <WidgetLink href="/bank-accounts">{t('Semua rekening →')}</WidgetLink>}
>
```

Contoh minimal:

```tsx
<Widget title={t('Invoice terbaru')} count={t('{{shown}} dari {{total}}', { shown: 3, total: 8 })} height={300}>
    {rows.length === 0 ? (
        <WidgetEmpty title={t('Belum ada invoice')} description={t('Invoice yang sudah terbit akan muncul di sini.')} />
    ) : (
        <ScrollList label={t('Daftar invoice, {{count}} item, dapat digulir', { count: rows.length })} height={216}>
            {rows.map((r) => (
                <li key={r.id}>
                    {r.number} <StatusPill tone="pos">{t('Lunas')}</StatusPill>
                </li>
            ))}
        </ScrollList>
    )}
</Widget>
```

## Varian & keadaan

- `StatusPill`: enam nada (`act`, `wait`, `pos`, `neg`, `late`, `neutral`); latar tembus 12% untuk lima nada pertama, `neutral` memakai `bg-ob-chip`. Tinggi tetap 22 px.
- `Widget` tanpa `height`: kartu mengikuti isi. Dengan `height`: tinggi tetap hanya di `xl`.
- `ScrollList`: kelas `has-more` (fade 12 px) hanya muncul bila masih ada sisa gulir di bawah (selisih lebih dari 4 px).
- `WidgetEmpty`: kotak bergaris putus-putus setinggi slot. `WidgetError`: tepi `ob-late`, ikon "!" dan tombol "Coba lagi".

## Catatan

- Aksesibilitas: `Widget` memakai `useId` untuk `aria-labelledby`; `ScrollList` fokusable (`tabIndex={0}`) dan wajib `label`; `WidgetError` ber-`role="alert"`.
- Jebakan: prop `aria-label` pada `Widget` ada di tipe tetapi tidak diteruskan ke elemen mana pun; labelnya selalu berasal dari `title`.
- Jebakan: `ScrollList` memasang ulang pengamat gulir tiap `children` berubah, jadi kirim `children` yang stabil bila daftarnya besar.
- Multi bahasa: semua teks dari pemanggil harus sudah lewat `t()`; satu-satunya teks internal adalah "Coba lagi" di `WidgetError`. `StatusPill` tidak menerjemahkan apa pun sendiri.
- `StatusPill` dipakai juga oleh kit `ob.tsx` dan pil status Reimbursement, Piutang, dan Pinjaman.
- Jumlah berkas pemakai (di luar `widget.tsx`): modul ini 11 berkas, `Widget` 3 berkas, `WidgetLink`/`ScrollList`/`WidgetEmpty` 1 berkas (`pages/dashboard.tsx`), `WidgetError` 2 berkas, `StatusPill` 10 berkas.
