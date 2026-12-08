# ScrollArea

![Pratinjau ScrollArea](../gambar/scroll-area.png)

Area gulir Radix dengan bilah gulir bergaya Obsidian (thumb `ob-line-strong`).

## Impor

```tsx
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
```

## Kapan dipakai

Pakai untuk daerah isi yang tingginya dibatasi dan harus bergulir dengan bilah gulir seragam (mis. isi dialog).
Menggantikan: `overflow-y-auto` manual.

## Props

`ScrollArea` (membungkus `@radix-ui/react-scroll-area` Root; sudah menyertakan Viewport, `ScrollBar` vertikal, dan Corner).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `className` | `string` | - | Digabung dengan `relative overflow-hidden`; beri tinggi (`h-*`/`max-h-*`/`flex-1 min-h-0`). |
| `children` | `React.ReactNode` | - | Isi yang digulir (masuk ke Viewport `h-full w-full rounded-[inherit]`). |
| (lainnya) | `React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.Root>` | - | Diteruskan ke Radix Root (`type`, `scrollHideDelay`, `dir`, dst.; bawaan menurut Radix). |

`ScrollBar` (Radix ScrollAreaScrollbar).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `orientation` | `'vertical' \| 'horizontal'` | `'vertical'` | Arah bilah (vertikal `h-full w-2.5`, horizontal `h-2.5 flex-col`). |
| `className` | `string` | - | Digabung dengan kelas bilah. |
| (lainnya) | `React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>` | - | Diteruskan ke Radix Scrollbar (mis. `forceMount`). |

## Contoh

Dari halaman yang ada, `resources/js/pages/transaction-categories/components/template-dialog.tsx:256`:

```tsx
<ScrollArea className="min-h-0 flex-1 [&_[data-radix-scroll-area-viewport]>div]:block!">
    <div className="space-y-5 px-6 py-5">
        {/* isi */}
    </div>
</ScrollArea>
```

Contoh minimal:

```tsx
<ScrollArea className="h-64">
    <ul>{items.map((i) => <li key={i.id}>{i.name}</li>)}</ul>
</ScrollArea>
```

## Varian & keadaan

`ScrollArea` selalu merender satu `ScrollBar` vertikal sendiri. Bilah horizontal: sub-komponen `ScrollBar` diekspor, tetapi belum dipakai di halaman mana pun saat dokumen ini ditulis, dan kode `ScrollArea` tidak menyediakan cara menyisipkannya selain mengubah komponen.

## Catatan

- Tanpa tinggi terbatas pada `className`, tidak ada yang digulir.
- Radix membungkus anak langsung dalam `div` ber-`display: table`, yang bisa membuat teks panjang meluap ke samping; halaman nyata memaksanya `block` lewat `[&_[data-radix-scroll-area-viewport]>div]:block!` (lihat komentar di `template-dialog.tsx` sekitar baris 254).
- Tidak menampilkan teks sendiri; isi anak yang lewat `t()`.
