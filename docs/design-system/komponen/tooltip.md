# Tooltip

![Pratinjau Tooltip](../gambar/tooltip.png)

Tooltip Radix berlatar `ob-invert` untuk keterangan singkat saat hover/fokus.

## Impor

```tsx
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
```

## Kapan dipakai

Pakai untuk keterangan tambahan singkat atas elemen (teks terpotong, ikon, penjelasan kolom). Jangan untuk informasi penting yang harus terlihat tanpa hover (sentuh tidak memicu hover).
Menggantikan: atribut `title=`.

## Props

Ekspor langsung dari Radix (`@radix-ui/react-tooltip`):

| Ekspor | Asal | Prop berguna (dari Radix) |
|--------|------|---------------------------|
| `TooltipProvider` | `TooltipPrimitive.Provider` | `delayDuration`, `skipDelayDuration`, `disableHoverableContent` |
| `Tooltip` | `TooltipPrimitive.Root` | `open`, `defaultOpen`, `onOpenChange`, `delayDuration` |
| `TooltipTrigger` | `TooltipPrimitive.Trigger` | `asChild` dan atribut tombol |

`TooltipContent` (dibungkus `Portal`, dengan ref).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `sideOffset` | `number` | `4` | Jarak dari pemicu. |
| `className` | `string` | - | Digabung dengan `z-50 overflow-hidden rounded-lg bg-ob-invert px-2.5 py-1.5 text-xs text-ob-invert-ink ob-fade-in`. |
| (lainnya) | `React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>` | - | Diteruskan ke Radix Content (`side`, `align`, `alignOffset`, `collisionPadding`, dst.). |

## Contoh

Dari halaman yang ada, `resources/js/pages/bank-accounts/components/account-sidebar.tsx:234`:

```tsx
<TooltipProvider delayDuration={300}>
    <Tooltip>
        <TooltipTrigger asChild>
            <span className="min-w-0 truncate">{text}</span>
        </TooltipTrigger>
        <TooltipContent>{account.type === 'cash' ? t('Penanggung jawab: {{name}}', { name: text }) : text}</TooltipContent>
    </Tooltip>
</TooltipProvider>
```

Contoh minimal:

```tsx
<TooltipProvider>
    <Tooltip>
        <TooltipTrigger asChild><Button size="icon" aria-label={t('Info')}><Info /></Button></TooltipTrigger>
        <TooltipContent side="top">{t('Keterangan singkat.')}</TooltipContent>
    </Tooltip>
</TooltipProvider>
```

## Varian & keadaan

Tidak ada varian. Posisi lewat `side` pada `TooltipContent` (contoh nyata: `side="top"` di `resources/js/pages/recurring-invoices/create-template.tsx:336`, bersama `max-w-48 text-center leading-relaxed`). Penundaan tampil diatur `delayDuration` di `TooltipProvider` atau `Tooltip`.

## Catatan

- `Tooltip` WAJIB berada di dalam `TooltipProvider` (komponen ini tidak menyertakannya otomatis).
- Tooltip muncul pada hover/fokus: pemicu sebaiknya elemen yang bisa difokus (tombol/tautan) agar pengguna keyboard dapat melihatnya; `span` biasa seperti pada contoh nyata hanya terjangkau mouse.
- Teks isi lewat `t()`; pemicu hanya-ikon tetap butuh `aria-label` sendiri.
- Konten dirender lewat `Portal` ke `body`, jadi gaya turunan dari induk tidak berlaku.
- `TooltipButton` menggabungkan `Button` dan `Tooltip` di dalam `TooltipProvider`. Berikan `tip={t(...)}` dan props tombol biasa. Teks petunjuk menjadi nama aksesibel bawaan. Gunakan `aria-label` bila nama aksi berbeda dari petunjuk. Komponen meneruskan ref dan event ke tombol agar bisa dipakai dalam `DropdownMenuTrigger asChild`.
