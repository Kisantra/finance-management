# ReceivableStatusPill

![Pratinjau ReceivableStatusPill](../gambar/receivable-status-pill.png)

`ReceivableStatusPill` adalah pil status Piutang (Draft, Menunggu persetujuan, Aktif, Lunas, Ditolak) dalam `pages/receivables/components/ptg.tsx`, yang juga memuat `STATUS_LABEL`, `TYPE_LABEL`, `totalInterest`, dan `interestLabel`; ini komponen domain (bukan di folder ui/shared) yang dipakai di 4 berkas modul Piutang (pil sendiri di 2 berkas).

## Impor

```tsx
import { ReceivableStatusPill, STATUS_LABEL, TYPE_LABEL, totalInterest, interestLabel } from '@/pages/receivables/components/ptg';
```

Dari dalam folder yang sama: `from './ptg'` atau `from './components/ptg'`.

## Kapan dipakai

- Menampilkan status piutang di daftar dan drawer.
- `totalInterest` dan `interestLabel` untuk tampilan bunga dan batas maksimum bunga di form pembayaran.
- Jangan membuat pil status manual; pil dibangun dari `StatusPill` (`@/components/dashboard/widget`).

Menggantikan: `<span>` status manual dan rumus bunga di komponen halaman.

## Props

`ReceivableStatusPill`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `status` | `ReceivableStatus` (dari `../types`) | - (wajib) | `paid_off` (Lunas, ikon centang, `pos`), `rejected` (Ditolak, ikon silang, `late`), `pending_approval` (Menunggu persetujuan, `wait`), `active` (Aktif, `act`); selain itu Draft (`neutral`). Tidak punya prop `className`. |

Konstanta dan fungsi:

| Nama | Tipe | Arti |
|------|------|------|
| `STATUS_LABEL` | `Record<ReceivableStatus, string>` | Label status (`draft`, `pending_approval`, `active`, `paid_off`, `rejected`), didaftarkan dengan `tk()`. |
| `TYPE_LABEL` | `Record<ReceivableRow['type'], string>` | `employee_loan` = Karyawan, `company_loan` = Perusahaan. |
| `totalInterest(row)` | `(row: ReceivableRow) => number` | `Math.round(principal_amount * (interest_rate ?? 0) / 100)`; persentase atas seluruh pokok, tidak diprorata per bulan. |
| `interestLabel(row)` | `(row: ReceivableRow) => string` | "12,5%" atau "tanpa bunga" bila angka nol. |

## Contoh

Pemakaian nyata: `resources/js/pages/receivables/index.tsx:287` dan `resources/js/pages/receivables/components/receivable-drawer.tsx:70`:

```tsx
<ReceivableStatusPill status={row.status} />
```

Contoh minimal:

```tsx
<ReceivableStatusPill status="pending_approval" />
<span>{interestLabel(row)}</span>
```

## Varian & keadaan

Lima tampilan: Draft (`neutral`), Menunggu persetujuan (`wait`), Aktif (`act`), Lunas (`pos` + ikon centang), Ditolak (`late` + ikon silang).

## Catatan

- Aksesibilitas: status akhir (lunas/ditolak) memakai ikon centang/silang agar "selesai" dibedakan dari "berjalan" tanpa mengandalkan warna saja.
- Multi bahasa: pil lewat `t()`; "Lunas" dan "Aktif" memakai konteks `pinjaman` (`t('Lunas', { context: 'pinjaman' })`), jadi kunci kamusnya `Lunas_pinjaman` dan `Aktif_pinjaman`.
- Jebakan: `totalInterest` menyalin `JadwalAngsuranService::totalBungaPiutang()` dan hanya petunjuk di layar; server yang menegakkan batas. Rumusnya BERBEDA dari Pinjaman (persentase atas seluruh pokok, tidak diprorata per bulan); jangan disamakan.
- Jebakan: `interestLabel` membandingkan sebagai ANGKA (`Number(...) === 0`), karena kolom decimal dikirim sebagai string dan `"0.0000"` itu truthy; titik desimal diganti koma karena titik di halaman ini berarti pemisah ribuan.
- Jebakan: `STATUS_LABEL` bernama sama dengan yang di `ob.tsx` dan `rb.tsx`.
- Jumlah berkas pemakai: 4 berkas mengimpor `ptg.tsx` (`index.tsx`, `receivable-drawer.tsx`, `receivable-approve-sheet.tsx`, `receivable-pay-sheet.tsx`); `ReceivableStatusPill` dipakai di 2 berkas.
