# ReimbursementStatusPill

![Pratinjau ReimbursementStatusPill](../gambar/reimbursement-status-pill.png)

`ReimbursementStatusPill` adalah pil status Reimbursement (Draft, Menunggu persetujuan, Disetujui, Ditolak, Lunas) dalam `pages/reimbursements/components/rb.tsx`, yang juga memuat `PersonAvatar`, helper `rbAction`, dan `STATUS_LABEL`; ini komponen domain (bukan di folder ui/shared) yang dipakai di 4 berkas modul Reimbursement (pil sendiri di 2 berkas).

## Impor

```tsx
import {
    ReimbursementStatusPill, PersonAvatar, rbAction, initialsOf, STATUS_LABEL,
    type ReimbursementStatus, type ActionResult,
} from '@/pages/reimbursements/components/rb';
```

Dari dalam folder yang sama: `from './rb'` atau `from './components/rb'`.

## Kapan dipakai

- Tampilkan status reimbursement di daftar dan drawer. Jangan membuat pil status manual; pil dibangun dari `StatusPill` (`@/components/dashboard/widget`).
- `rbAction`: aksi lewat fetch JSON agar hash drawer `#reimbursement/{id}` tidak terbuang (kunjungan Inertia dengan redirect back mengganti halaman di belakang drawer).
- Komponen visual umum (BTN, CARD, FIELD, SURFACE, rp, tanggal) diambil dari kit `invoice-ob` (`pages/invoices/components/ob.tsx`), bukan dari sini.

Menggantikan: `<span>` status manual dan `router.post` untuk aksi di dalam drawer.

## Props

`ReimbursementStatusPill`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `status` | `string` | - (wajib) | `paid` (Lunas, ikon centang, `pos`), `rejected` (Ditolak, ikon silang, `late`), `approved` (Disetujui, `act`), `pending` (Menunggu persetujuan, `wait`); selain itu Draft (`neutral`). |
| `className` | `string` | - | Diteruskan ke `StatusPill`. |

`PersonAvatar` (lingkaran inisial 32 px, `aria-hidden`):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `name` | `string \| null \| undefined` | - (wajib) | Nama pemohon; kosong menjadi "?". |
| `className` | `string` | - | Kelas tambahan. |

`rbAction(url, method, body?)`:

| Parameter | Tipe | Bawaan | Arti |
|-----------|------|--------|------|
| `url` | `string` | - (wajib) | Alamat aksi. |
| `method` | `'POST' \| 'DELETE'` | - (wajib) | Metode HTTP. |
| `body` | `Record<string, unknown> \| FormData` | - | JSON (diberi `Content-Type`) atau `FormData`. |

Mengembalikan `Promise<ActionResult>`: `{ ok: boolean; message?: string; id?: number; errors: Record<string, string> }` (`errors` berisi pesan pertama per field, atau kunci `_` untuk galat umum).

Lain-lain: `initialsOf(name: string | null | undefined): string` (dua huruf kapital, atau "?"); `STATUS_LABEL: Record<ReimbursementStatus, string>`; `ReimbursementStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'paid'`.

## Contoh

Pemakaian nyata: `resources/js/pages/reimbursements/index.tsx:245` dan `resources/js/pages/reimbursements/components/reimbursement-drawer.tsx:174`:

```tsx
<ReimbursementStatusPill status={detail.status} />
```

Contoh minimal:

```tsx
<div className="flex items-center gap-2">
    <PersonAvatar name="Budi Santoso" />
    <ReimbursementStatusPill status="pending" />
</div>
```

## Varian & keadaan

Lima tampilan: Draft (`neutral`), Menunggu persetujuan (`wait`), Disetujui (`act`), Ditolak (`late` + ikon silang), Lunas (`pos` + ikon centang). Status tak dikenal jatuh ke Draft.

## Catatan

- Aksesibilitas: status final memakai ikon centang/silang, bukan hanya warna; `PersonAvatar` `aria-hidden` (nama harus ada di teks sebelahnya).
- Multi bahasa: label pil lewat `t()`, `STATUS_LABEL` didaftarkan dengan `tk()`; pesan galat fallback `rbAction` ("Server membalas {{status}}.") lewat `t()`.
- Jebakan: `STATUS_LABEL` di sini berbeda isi dari yang di `ob.tsx` dan `ptg.tsx` (nama sama).
- Jumlah berkas pemakai: 4 berkas mengimpor `rb.tsx` (termasuk `pages/reimbursements/types.ts` yang hanya mengimpor tipe); `ReimbursementStatusPill` dipakai di 2 berkas (`index.tsx`, `reimbursement-drawer.tsx`).
