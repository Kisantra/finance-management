# Sheet

![Pratinjau Sheet](../gambar/sheet.png)

Panel samping yang menempel di tepi kanan layar (laci) bergaya Obsidian, dibangun dari Radix Dialog, dengan header, isi yang menggulir, dan footer tetap.

## Impor

```tsx
import {
    Sheet,
    SheetBody,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetOverlay,
    SheetPortal,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
```

## Kapan dipakai

- Detail atau formulir panjang yang berdampingan dengan halaman (pengajuan dana, detail invoice, pinjaman).
- Untuk dialog tengah layar yang pendek: pakai `Dialog`.

Menggantikan: laci/drawer buatan sendiri.

## Props

`Sheet`, `SheetTrigger`, `SheetClose`, `SheetPortal` adalah `Root`, `Trigger`, `Close`, `Portal` dari `@radix-ui/react-dialog` tanpa perubahan (`open`, `onOpenChange`, dst.).

`SheetContent` (diteruskan ke `DialogPrimitive.Content`; menyertakan Portal dan Overlay sendiri):

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `size` | `'sm' \| 'md' \| 'lg' \| 'xl' \| '2xl' \| '3xl'` | `'lg'` | Lebar: `w-full max-w-sm` ... `max-w-3xl`. |
| `hideClose` | `boolean` | `false` | Menyembunyikan pil tutup X. |
| `className` | `string` | - | Digabung ke kelas panel (mis. menimpa latar). |
| `onFocusOutside` | `(event) => void` | - | Dipanggil dulu; setelah itu fokus-keluar tetap dicegah. |
| lainnya | props Radix `Dialog.Content` | - | Mis. `onEscapeKeyDown`, `aria-describedby`. |

`SheetHeader`, `SheetBody`, `SheetFooter`: `React.HTMLAttributes<HTMLDivElement>`.

- `SheetHeader`: `shrink-0`, garis bawah `ob-line`, `pl-6 pr-16 pt-6 pb-4`.
- `SheetBody`: `flex-1 overflow-y-auto px-6 py-5` (area yang menggulir).
- `SheetFooter`: `shrink-0`, garis atas, `justify-end gap-2`, `px-6 pb-6 pt-4`.

`SheetTitle`, `SheetDescription`: props Radix `Title`/`Description` + `className`. `SheetOverlay`: props Radix `Overlay` (sudah dipasang oleh `SheetContent`).

## Contoh

Pemakaian nyata (`resources/js/pages/fund-requests/index.tsx:584`; isi bersusunan header/isi/footer di baris 960, 978, 1086):

```tsx
<Sheet open={createOpen} onOpenChange={setCreateOpen}>
    <SheetContent size="xl">
        <FundRequestForm mode="create" onClose={() => setCreateOpen(false)} />
    </SheetContent>
</Sheet>
```

Minimal:

```tsx
<Sheet open={open} onOpenChange={setOpen}>
    <SheetContent size="lg">
        <SheetHeader>
            <SheetTitle>{t('Detail')}</SheetTitle>
            <SheetDescription>{t('Keterangan singkat.')}</SheetDescription>
        </SheetHeader>
        <SheetBody>{t('Isi panel')}</SheetBody>
        <SheetFooter>
            <SheetClose asChild><Button variant="zinc">{t('Tutup')}</Button></SheetClose>
        </SheetFooter>
    </SheetContent>
</Sheet>
```

## Varian & keadaan

- Hanya dari kanan (tidak ada prop `side`); tinggi penuh layar, sudut kiri `rounded-l-3xl`, garis kiri `ob-line`, layout `flex flex-col`.
- Lebar lewat `size` (maksimum `3xl`; tidak ada `4xl` atau `full` seperti `Dialog`).
- Animasi masuk/keluar hanya bila gerak tidak dikurangi (`motion-safe:`).
- Kosong/memuat diatur isi panel; komponen tidak punya keadaan sendiri.

## Catatan

- Aksesibilitas: pil tutup membawa teks sr-only `t('Tutup')`. Karena Radix Dialog, fokus terkunci di panel dan Esc menutup; sediakan `SheetTitle` (boleh `className="sr-only"`, seperti `resources/js/pages/invoices/components/invoice-drawer.tsx:246`) untuk pembaca layar.
- Multi bahasa: satu-satunya teks bawaan adalah "Tutup" lewat `t()`.
- Selisih katalog: `Sheet` belum tercantum di katalog komponen `.claude/CLAUDE.md`, tetapi ada di kode dan dipakai halaman.
- Jebakan: `onFocusOutside` selalu dicegah (sama seperti `Dialog`) agar popover/combobox berportal tidak merebut fokus.
- Jebakan: pil tutup `absolute right-6 top-6`; `SheetHeader` menyisakan `pr-16`, dan `SheetTitle` memakai `pr-6`.
- Beberapa halaman menimpa tampilan panel lewat `className` (mis. `hideClose` + latar sendiri); itu berada di luar kontrak komponen.
