# Popover

![Pratinjau Popover](../gambar/popover.png)

Panel melayang Radix (`bg-ob-card`, `rounded-2xl`, berbayang) yang dipicu klik, untuk isi interaktif kecil.

## Impor

```tsx
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
```

## Kapan dipakai

Pakai untuk flyout berisi kontrol (pencarian katalog, daftar notifikasi). Untuk keterangan pasif pakai `Tooltip`; untuk daftar aksi pakai `DropdownMenu`; untuk dialog penuh pakai `Dialog`.
Menggantikan: tooltip/flyout manual.

## Props

Ekspor langsung dari Radix (`@radix-ui/react-popover`):

| Ekspor | Asal | Prop berguna (dari Radix) |
|--------|------|---------------------------|
| `Popover` | `PopoverPrimitive.Root` | `open`, `defaultOpen`, `onOpenChange`, `modal` |
| `PopoverTrigger` | `PopoverPrimitive.Trigger` | `asChild` dan atribut tombol |
| `PopoverAnchor` | `PopoverPrimitive.Anchor` | `asChild`; penambat posisi tanpa menjadi pemicu |

`PopoverContent` (dibungkus `Portal`, dengan ref).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `align` | `'start' \| 'center' \| 'end'` | `'center'` | Perataan terhadap pemicu. |
| `sideOffset` | `number` | `4` | Jarak dari pemicu. |
| `className` | `string` | - | Digabung dengan `z-50 w-72 rounded-2xl border border-ob-line bg-ob-card p-2 text-ob-ink shadow-xl shadow-black/20 outline-none ob-fade-in`. |
| (lainnya) | `React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>` | - | Diteruskan ke Radix Content (`side`, `alignOffset`, `collisionPadding`, `onOpenAutoFocus`, dst.). |

## Contoh

Dari halaman yang ada, `resources/js/pages/invoices/components/item-table-helpers.tsx:185`:

```tsx
<Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setSearch(''); }}>
    <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon" title={t('Pilih dari katalog layanan')}>
            <Search className="h-3.5 w-3.5" />
        </Button>
    </PopoverTrigger>
    <PopoverContent className="w-64 p-0 overflow-hidden" align="start">
        {/* isi */}
```

Contoh minimal:

```tsx
<Popover>
    <PopoverTrigger asChild><Button variant="outline">{t('Filter')}</Button></PopoverTrigger>
    <PopoverContent align="end">{t('Isi panel.')}</PopoverContent>
</Popover>
```

## Varian & keadaan

Tidak ada varian. Lebar bawaan 288 px (`w-72`) dan padding `p-2`; halaman biasa menimpa dengan `w-64 p-0 overflow-hidden` atau lebar lain (mis. `resources/js/components/notifications/notification-bell.tsx:126`). Buka/tutup terkontrol lewat `open` + `onOpenChange` pada `Popover`. `PopoverAnchor` belum dipakai di halaman mana pun saat dokumen ini ditulis.

## Catatan

- Fokus dikelola Radix: masuk ke panel saat dibuka dan kembali ke pemicu saat ditutup; Esc menutup.
- Pemicu hanya-ikon wajib punya `aria-label={t('...')}`; contoh nyata memakai `title` saja, sebaiknya tambahkan `aria-label`.
- Ini satu-satunya jenis permukaan berbayang di Obsidian (komentar di berkas); jangan menambahkan bayangan ke kartu biasa.
- Panel dirender lewat `Portal` ke `body`, jadi gaya turunan dari induk tidak berlaku.
- Semua teks dalam panel lewat `t()`.
