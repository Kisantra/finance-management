# Separator

![Pratinjau Separator](../gambar/separator.png)

Garis pemisah tipis (`bg-ob-line`) horizontal atau vertikal berbasis Radix.

## Impor

```tsx
import { Separator } from '@/components/ui/separator';
```

## Kapan dipakai

Pakai untuk memisahkan bagian isi secara visual. Jangan dipakai sebagai tepi kartu (itu tugas `Card`).
Menggantikan: `<hr>` atau `border-t` pembatas manual.

## Props

`Separator` (membungkus `@radix-ui/react-separator` Root, dengan ref).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` | Arah garis (`h-px w-full` atau `h-full w-px`). |
| `decorative` | `boolean` | `true` | Bila `true`, disembunyikan dari pohon aksesibilitas. |
| `className` | `string` | - | Digabung dengan `shrink-0 bg-ob-line` + kelas arah. |
| (lainnya) | `React.ComponentPropsWithoutRef<typeof SeparatorPrimitive.Root>` | - | Diteruskan ke Radix Separator Root. |

## Contoh

Dari halaman yang ada, `resources/js/pages/cash-flow/components/transaction-detail-dialog.tsx:544`:

```tsx
<>
    <Separator />
    <a ...>
```

Contoh minimal:

```tsx
<div className="flex h-5 items-center gap-3">
    <span>{t('Kiri')}</span>
    <Separator orientation="vertical" />
    <span>{t('Kanan')}</span>
</div>
```

## Varian & keadaan

Dua orientasi saja. Tidak ada keadaan disabled/error. Garis vertikal butuh induk bertinggi (`h-full` mengikuti induk).

## Catatan

- Bawaan `decorative` = `true`; set `decorative={false}` bila pemisah bermakna semantik (Radix memberi `role="separator"`).
- Tidak menampilkan teks, jadi tidak ada urusan `t()`.
