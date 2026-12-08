# InvoiceStatusPill

![Pratinjau InvoiceStatusPill](../gambar/invoice-status-pill.png)

`InvoiceStatusPill` adalah pil status invoice Obsidian dalam kit bersama `pages/invoices/components/ob.tsx`, yang juga memuat penanda Debit Note/jatuh tempo, `Avatar`, `SumRow`, kelas gaya (`CARD`, `FIELD`, `FIELD_SM`, `BTN`, `SURFACE`), dan pembantu format tanggal/rupiah; ini komponen domain (bukan di folder ui/shared) yang diimpor di 28 berkas (modul Invoice, Reimbursement, Piutang, Pinjaman, tutorial, panduan).

## Impor

```tsx
import {
    InvoiceStatusPill, DebitNoteChip, OverdueChip, Avatar, SumRow,
    CARD, FIELD, FIELD_SM, BTN, SURFACE,
    rp, rpSen, usd, shortDate, longDate, dateTime, monthLabel, daysFromToday, issuedAgo, dueInfo,
    STATUS_LABEL, initials, readPref, writePref, getCsrfToken, type InvoiceStatus,
} from '@/pages/invoices/components/ob';
```

Dari dalam folder yang sama dipakai `from './ob'` atau `from './components/ob'`.

## Kapan dipakai

- Pakai kit ini (bukan menulis ulang) untuk apa pun di modul-modul bergaya Obsidian yang butuh: status invoice, tombol bergaya Obsidian (`BTN`), kartu (`CARD`), permukaan dialog (`SURFACE`), pembungkus field (`FIELD`), baris ringkasan angka (`SumRow`), atau format rupiah/tanggal.
- `BTN` dan `SURFACE` dipakai lintas modul (mis. `TutorialButton`, halaman `/panduan`); `FIELD` dipakai di 18 berkas.
- Jangan menyalin kelas-kelasnya ke berkas lain; impor dari sini.

Menggantikan: pil status manual, `<div>` kartu manual, `new Date().toLocaleDateString(...)`, dan format rupiah buatan sendiri.

## Props

`InvoiceStatusPill`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `status` | `string` | - (wajib) | `paid` (Lunas, ikon centang, `pos`), `partially_paid` (Sebagian, `wait`), `sent` (Terbit, `act`); selain itu Draft (`neutral`). |
| `className` | `string` | - | Diteruskan ke `StatusPill`. |

`DebitNoteChip` (bungkus `Badge variant="outline"` + ikon `ReceiptText`):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `className` | `string` | - | Kelas tambahan. |

`OverdueChip`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `label` | `string` | - (wajib) | Teks (mis. dari `dueInfo().label`), ditampilkan dengan ikon jam. |

`Avatar` (bukan `@/components/ui/avatar`; lingkaran inisial 36 px, `aria-hidden`):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `name` | `string` | - (wajib) | Nama; inisial dua huruf lewat `initials()` (awalan badan usaha seperti PT/CV diabaikan). |
| `className` | `string` | - | Kelas tambahan. |

`SumRow`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `label` | `React.ReactNode` | - (wajib) | Label kiri. |
| `value` | `React.ReactNode` | - (wajib) | Nilai kanan (`tabular-nums`, tidak terputus baris). |
| `strong` | `boolean` | - | Gaya total: tebal dan lebih besar. |
| `className` | `string` | - | Kelas tambahan. |

Konstanta gaya (string kelas Tailwind):

| Nama | Isi |
|------|-----|
| `CARD` | Kartu: `rounded-3xl`, tepi `ob-line`, `bg-ob-card`, padding 22. |
| `FIELD` | Pembungkus field: gaya label 13 px `ob-ink-2` untuk `<label>` di dalamnya. |
| `FIELD_SM` | `FIELD` + input/tombol tinggi 34 px untuk baris item. |
| `BTN` | Objek kelas tombol: `primary`, `secondary`, `ghost`, `icon`, `small` (dipasang ke `className` `Button`). |
| `SURFACE` | Permukaan `Dialog`/`Sheet` Obsidian (tepi `ob-line`, latar `ob-card`). |

Pembantu:

| Fungsi | Tanda tangan | Hasil |
|--------|--------------|-------|
| `rp` | `(n: number) => string` | Rupiah bulat (`formatCurrency(Math.round(n))`). |
| `rpSen` | `(amount: number) => string` | "Rp 21.670,80" bila bersen, "Rp 1.500.000" bila bulat. |
| `usd` | `(n: number, maxDecimals = 2) => string` | "USD 44.116,00"; `maxDecimals` bawaan 2. |
| `shortDate` | `(iso: string) => string` | "16 Sep". |
| `longDate` | `(iso: string) => string` | "16 Sep 2026". |
| `dateTime` | `(iso: string) => string` | "25 Sep 2026 · 10.12". |
| `monthLabel` | `(ym: string) => string` | "Sep 2026" dari "2026-09". |
| `daysFromToday` | `(iso: string) => number` | Selisih hari kalender dari hari ini (positif = masa depan). |
| `issuedAgo` | `(iso: string) => string` | "hari ini", "kemarin", "{{count}} hari lalu". |
| `dueInfo` | `(status: string, dueIso: string) => { label: string \| null; tone: 'late' \| 'soon' \| 'muted'; overdue: boolean }` | Penanda jatuh tempo; hanya invoice terbit/sebagian yang bisa `overdue`. |
| `initials` | `(name: string) => string` | Inisial dua huruf, awalan badan usaha dilewati. |
| `readPref` | `<T extends string>(key: string, fallback: T) => T` | Baca `localStorage`; gagal diam bila diblokir. |
| `writePref` | `(key: string, value: string) => void` | Tulis `localStorage`; gagal diam. |
| `getCsrfToken` | `() => string` | Isi meta `csrf-token`, atau string kosong. |

Tipe dan peta: `InvoiceStatus = 'draft' | 'sent' | 'partially_paid' | 'paid'`; `STATUS_LABEL: Record<InvoiceStatus, string>` (nilai didaftarkan dengan `tk()`: Draft, Terbit, Sebagian, Lunas).

## Contoh

Pemakaian nyata: `resources/js/pages/invoices/index.tsx:597` (`InvoiceStatusPill`), `resources/js/pages/invoices/index.tsx:570` (`DebitNoteChip`), `resources/js/pages/invoices/index.tsx:579` (`OverdueChip`), `resources/js/pages/invoices/index.tsx:552` (`Avatar`), `resources/js/pages/invoices/components/invoice-drawer.tsx:537` (`SumRow strong`), `resources/js/pages/guide/components/shell.tsx:77` (`BTN.primary`).

Kutipan dari `resources/js/pages/invoices/components/invoice-drawer.tsx:537`:

```tsx
<SumRow label={t('Total')} value={rp(detail.total_amount)} strong className="mt-1 border-t border-ob-line pt-2" />
```

Contoh minimal:

```tsx
<div className={CARD}>
    <InvoiceStatusPill status="partially_paid" />
    <SumRow label={t('Subtotal layanan')} value={rp(1_500_000)} />
    <SumRow label={t('Total')} value={rp(1_650_000)} strong />
    <Button className={BTN.primary}>{t('Simpan')}</Button>
</div>
```

## Varian & keadaan

- `InvoiceStatusPill`: empat tampilan (Lunas, Sebagian, Terbit, Draft); status tak dikenal jatuh ke Draft.
- `BTN`: `primary`, `secondary`, `ghost` (tinggi 44), `icon` (40 x 40), `small` (tinggi 32).
- `SumRow`: biasa (14 px, nilai medium) atau `strong` (16 px tebal, nilai 18 px).
- `dueInfo.tone`: `late` (lewat jatuh tempo), `soon` (hari ini atau 7 hari ke depan), `muted` (selebihnya, lunas, draft; `label` bisa `null` untuk draft).

## Catatan

- Aksesibilitas: `Avatar` `aria-hidden` (nama harus muncul di teks sebelahnya); `OverdueChip` memakai ikon jam + teks sehingga warna hanya redundansi.
- Multi bahasa: semua teks dalam pil, chip, `issuedAgo`, `dueInfo` lewat `t()`/`tk()`; format tanggal lewat `formatTanggal`. `usd` ditandai `i18n-abaikan` (kode mata uang + angka sama di semua bahasa).
- Jebakan: `STATUS_LABEL` ada juga di `rb.tsx`, `ptg.tsx` (berbeda isi); jangan salah impor.
- Jebakan: `Avatar` di sini berbeda dari `@/components/ui/avatar` (`Avatar`/`AvatarFallback`); `layouts/auth-layout.tsx` dan `pages/admin/companies/index.tsx` memakai versi `ui`.
- Jebakan: `parseIso` memotong 10 karakter pertama, jadi `iso` harus diawali `YYYY-MM-DD`; `monthLabel` menerima "YYYY-MM".
- Jebakan: `FIELD`/`FIELD_SM` mengandalkan pemilih turunan; komentar di kode menyebut aturan warna tepi lama sengaja dihapus agar tepi merah saat error tidak tertutup.
- Komponen `Avatar`/`DebitNoteChip`/`InvoiceStatusPill` membungkus `StatusPill` (`@/components/dashboard/widget`) dan `Badge`.
- Jumlah berkas pemakai: 28 berkas mengimpor `ob.tsx` (jalur `@/pages/invoices/components/ob` maupun `./ob`). Per ekspor (di luar `ob.tsx`): `InvoiceStatusPill` 2, `DebitNoteChip` 2, `OverdueChip` 2, `Avatar` 1, `SumRow` 6, `CARD` 6, `FIELD` 18, `FIELD_SM` 1, `BTN` 24, `SURFACE` 14.
