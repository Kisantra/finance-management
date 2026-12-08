# Dialog

![Pratinjau Dialog](../gambar/dialog.png)

Modal Obsidian (kartu `rounded-3xl` di atas latar hitam 60%) dibangun dari Radix Dialog, dengan header, footer, judul, dan deskripsi bawaan.

## Impor

```tsx
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogOverlay,
    DialogPortal,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
```

## Kapan dipakai

- Formulir singkat, detail, atau konteks yang menahan perhatian pengguna.
- Konfirmasi hapus/aksi kritis: pakai `ConfirmDialog` (shared) yang sudah memakai komponen ini.
- Panel samping yang panjang: pakai `Sheet`.

Menggantikan: modal HTML buatan sendiri.

## Props

`Dialog`, `DialogTrigger`, `DialogPortal`, `DialogClose` adalah `Root`, `Trigger`, `Portal`, `Close` dari `@radix-ui/react-dialog` tanpa perubahan (mis. `open`, `onOpenChange`, `defaultOpen`, `modal`; `asChild` pada Trigger/Close).

`DialogContent` (diteruskan ke `DialogPrimitive.Content`; menyertakan Portal dan Overlay sendiri):

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `size` | `'sm' \| 'md' \| 'lg' \| 'xl' \| '2xl' \| '3xl' \| '4xl' \| 'full'` | `'lg'` | Lebar maksimum (`max-w-sm` ... `max-w-4xl`; `full` = `max-w-full mx-4`). |
| `hideClose` | `boolean` | `false` | Menyembunyikan pil tutup X di kanan atas. |
| `className` | `string` | - | Digabung ke kelas panel. |
| `onFocusOutside` | `(event) => void` | - | Dipanggil dulu; setelah itu fokus-keluar tetap dicegah (lihat Catatan). |
| lainnya | props Radix `Dialog.Content` | - | Mis. `onEscapeKeyDown`, `onInteractOutside`, `aria-describedby`. |

`DialogHeader`, `DialogFooter`: `React.HTMLAttributes<HTMLDivElement>` (`className`, `children`, dst.).

`DialogTitle`, `DialogDescription`: props Radix `Title`/`Description` + `className`. `DialogOverlay`: props Radix `Overlay` (sudah dipasang oleh `DialogContent`; dipakai langsung hanya untuk komposisi khusus).

## Contoh

Pemakaian nyata (`resources/js/pages/bank-accounts/components/account-form-dialog.tsx:156`, header di baris 157-167, footer di baris 256):

```tsx
<Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent size="2xl">
        <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form className="space-y-5 px-6 py-5">...</form>
        <DialogFooter>...</DialogFooter>
    </DialogContent>
</Dialog>
```

Minimal:

```tsx
<Dialog open={open} onOpenChange={setOpen}>
    <DialogContent size="md">
        <DialogHeader>
            <DialogTitle>{t('Judul')}</DialogTitle>
            <DialogDescription>{t('Keterangan singkat.')}</DialogDescription>
        </DialogHeader>
        <div className="px-6 py-5">{t('Isi dialog')}</div>
        <DialogFooter>
            <DialogClose asChild><Button variant="zinc">{t('Batal')}</Button></DialogClose>
        </DialogFooter>
    </DialogContent>
</Dialog>
```

## Varian & keadaan

- Ukuran lewat `size`; tinggi maksimum `90vh` dengan gulir internal.
- Panel tanpa padding: `DialogHeader` memberi tepi 24 px (`pt-6`, `pl-6`, `pr-16` untuk ruang pil tutup, garis bawah `ob-line`), isi harus diberi `px-6` sendiri, `DialogFooter` memberi `px-6 pb-6` dengan garis atas dan menumpuk terbalik di layar kecil. Dialog tanpa header/footer bawaan cukup `className="p-6"`.
- Animasi buka/tutup hanya berlaku bila `prefers-reduced-motion` tidak meminta pengurangan (`motion-safe:`).
- Tidak ada varian warna; keadaan memuat/kosong diatur isi dialog.

## Catatan

- Aksesibilitas: pil tutup membawa teks sr-only `t('Tutup')`. Radix mengharapkan `DialogTitle` (dan `DialogDescription` atau `aria-describedby`) di dalam konten untuk pembaca layar; fokus terkunci di dalam dialog dan Esc menutup.
- Multi bahasa: satu-satunya teks bawaan adalah "Tutup" lewat `t()`; judul/deskripsi/tombol dari pemanggil harus lewat `t()`.
- Jebakan: `onFocusOutside` selalu di-`preventDefault` (kecuali sudah dicegah) agar elemen portal Radix lain (Combobox, Popover, DatePicker) yang berada di luar DOM dialog tidak merebut balik fokus. Akibatnya fokus tidak otomatis kembali ke dalam dialog saat elemen luar difokus.
- Jebakan: tombol tutup diposisikan `absolute right-6 top-6`; jangan taruh tombol lain di sudut itu dan biarkan `pr-16` pada header.
