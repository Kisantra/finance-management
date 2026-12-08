# LoanStatusPill

![Pratinjau LoanStatusPill](../gambar/loan-status-pill.png)

`LoanStatusPill` adalah pil status Pinjaman (Aktif atau Lunas) dalam `pages/loans/components/pjm.tsx`, yang juga memuat `interestLabel` dan `totalInterest`; ini komponen domain (bukan di folder ui/shared) yang dipakai di 3 berkas modul Pinjaman (pil sendiri di 2 berkas).

## Impor

```tsx
import { LoanStatusPill, interestLabel, totalInterest } from '@/pages/loans/components/pjm';
```

Dari dalam folder yang sama: `from './pjm'` atau `from './components/pjm'`.

## Kapan dipakai

- Menampilkan status pinjaman di daftar dan drawer.
- `interestLabel`/`totalInterest` untuk tampilan bunga dan batas maksimum pada form pembayaran.
- Jangan membuat pil status manual; pil dibangun dari `StatusPill` (`@/components/dashboard/widget`).

Menggantikan: `<span>` status manual dan rumus bunga di komponen halaman.

## Props

`LoanStatusPill`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `status` | `LoanRow['status']` (dari `../types`) | - (wajib) | `paid_off` menampilkan Lunas (ikon centang, `pos`); nilai lain menampilkan Aktif (`act`). Tidak punya prop `className`. |

Fungsi:

| Nama | Tipe | Arti |
|------|------|------|
| `interestLabel(row)` | `(row: LoanRow) => string` | Bunga tetap (`interest_type === 'fixed'`): nominal rupiah atau "-" (em dash) bila kosong; selain itu "{{rate}}% p.a." dengan koma desimal, atau "0%" bila tanpa tarif. |
| `totalInterest(row)` | `(row: LoanRow) => number` | Tetap: `interest_amount ?? 0`; selain itu `Math.round(principal_amount * rate / 100 / 12 * term_months)`. |

## Contoh

Pemakaian nyata: `resources/js/pages/loans/index.tsx:232` dan `resources/js/pages/loans/components/loan-drawer.tsx:49`:

```tsx
<LoanStatusPill status={row.status} />
```

Contoh minimal:

```tsx
<LoanStatusPill status="paid_off" />
<span>{interestLabel(row)}</span>
```

## Varian & keadaan

Dua tampilan: Aktif (`act`, titik) dan Lunas (`pos`, ikon centang). Setiap status selain `paid_off` ditampilkan sebagai Aktif.

## Catatan

- Aksesibilitas: status lunas memakai ikon centang selain warna.
- Multi bahasa: pil memakai konteks `pinjaman` (`t('Lunas', { context: 'pinjaman' })`, `t('Aktif', { context: 'pinjaman' })`); label bunga lewat `t('{{rate}}% p.a.', ...)`.
- Jebakan: `interest_rate` datang dari kolom decimal sehingga 9% terbaca "9.00"; `interestLabel` mengonversi lewat `Number(...)` dan mengganti titik dengan koma karena titik di halaman ini berarti pemisah ribuan.
- Jebakan: `totalInterest` menyalin `JadwalAngsuranService::totalBungaPinjaman()` dan hanya PETUNJUK di layar; server yang menegakkan batas, dan bila keduanya menyimpang yang berlaku server.
- Jumlah berkas pemakai: 3 berkas mengimpor `pjm.tsx`; `LoanStatusPill` dipakai di 2 berkas (`index.tsx`, `loan-drawer.tsx`).
