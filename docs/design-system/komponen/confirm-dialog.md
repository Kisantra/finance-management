# ConfirmDialog

![Pratinjau ConfirmDialog](../gambar/confirm-dialog.png)

Dialog konfirmasi kecil untuk aksi menghapus atau aksi berisiko, dengan tombol Batal dan Konfirmasi serta keadaan memuat.

## Impor

```tsx
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
```

## Kapan dipakai

- Konfirmasi hapus dan aksi kritis (nonaktifkan, batalkan) yang tidak butuh isian tambahan.
- Jangan dipakai bila pengguna harus mengisi sesuatu (alasan, ketik nama): buat `Dialog` sendiri.

Menggantikan: `window.confirm()` dan modal konfirmasi HTML manual.

## Props

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `open` | `boolean` | - (wajib) | Dialog terbuka atau tidak. |
| `onOpenChange` | `(open: boolean) => void` | - (wajib) | Dipanggil saat dialog ditutup (Esc, klik luar, tombol Batal). |
| `title` | `string` | - (wajib) | Judul dialog. |
| `description` | `string` | - | Penjelasan akibat aksi; dirender sebagai `DialogDescription`. |
| `confirmLabel` | `string` | `t('Hapus')` | Teks tombol konfirmasi. |
| `cancelLabel` | `string` | `t('Batal')` | Teks tombol batal. |
| `variant` | `'danger' \| 'warning'` | `'danger'` | `danger`: ikon tempat sampah, tombol `red`, nada `ob-late`. `warning`: ikon segitiga, tombol `yellow`, nada `ob-wait`. |
| `loading` | `boolean` | `false` | Tombol konfirmasi menampilkan keadaan memuat; tombol Batal dinonaktifkan. |
| `onConfirm` | `() => void` | - (wajib) | Dipanggil saat tombol konfirmasi ditekan. Dialog tidak menutup sendiri. |

## Contoh

Dari kode nyata, `resources/js/pages/admin/companies/index.tsx:192`:

```tsx
<ConfirmDialog
    open={deactivateTarget !== null}
    onOpenChange={(open) => !open && busySlug === null && setDeactivateTarget(null)}
    variant="warning"
    title={t('Nonaktifkan {{name}}?', { name: deactivateTarget?.name ?? '' })}
    confirmLabel={t('Nonaktifkan')}
    loading={busySlug !== null && deactivateTarget !== null}
    onConfirm={() => deactivateTarget && changeStatus(deactivateTarget, 'deactivate')}
/>
```

Minimal:

```tsx
<ConfirmDialog
    open={open}
    onOpenChange={setOpen}
    title={t('Hapus data ini?')}
    description={t('Tindakan ini tidak dapat dibatalkan.')}
    onConfirm={hapus}
/>
```

## Varian & keadaan

- `danger` (bawaan) dan `warning`, lihat tabel props.
- `loading`: tombol konfirmasi `loading`, tombol Batal `disabled`.
- Ukuran dialog tetap `sm`. Di layar sempit tombol bertumpuk penuh lebar, konfirmasi di atas.

## Catatan

- Dibangun di atas `Dialog` (`@/components/ui/dialog`, Radix). Penutupan lewat Esc/klik luar memanggil `onOpenChange(false)` walau `loading`; jaga di pemanggil bila perlu (lihat contoh di atas).
- Aksesibilitas: deskripsi memakai `DialogDescription` supaya Radix memasang `aria-describedby`; kalimat akibat aksi ikut dibacakan.
- Multi bahasa: `confirmLabel` dan `cancelLabel` bawaan memakai `t()` yang dievaluasi saat render; semua string lain dari pemanggil, bungkus dengan `t()`.
- Komponen tidak menutup dirinya setelah `onConfirm`; pemanggil menutup (biasanya di `onSuccess`).
