# DropdownMenu

![Pratinjau DropdownMenu](../gambar/dropdown-menu.png)

Menu aksi melayang bergaya Obsidian (panel `bg-ob-card`, hover `ob-hover`) dibangun dari Radix Dropdown Menu, lengkap dengan item, label, pemisah, submenu, checkbox, dan radio.

## Impor

```tsx
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
```

## Kapan dipakai

- Daftar aksi pendek (ekspor, ubah, hapus, keluar) atau pilihan kecil (bahasa) yang muncul dari satu tombol.
- Bukan untuk memilih nilai formulir: pakai `Combobox`. Bukan untuk keterangan hover: pakai `Tooltip`; konten bebas: `Popover`.

Menggantikan: dropdown/menu aksi buatan sendiri.

## Props

Komponen ini membungkus `@radix-ui/react-dropdown-menu`; semua props Radix diteruskan (mis. `open`, `onOpenChange`, `modal` pada `DropdownMenu`; `asChild` pada Trigger dan Item; `onSelect`, `disabled`, `textValue` pada Item; `align`, `side`, `sideOffset` pada Content).

| Ekspor | Dasar | Props tambahan / bawaan |
|---|---|---|
| `DropdownMenu` | Radix `Root` | - |
| `DropdownMenuTrigger` | Radix `Trigger` | - |
| `DropdownMenuGroup` | Radix `Group` | - |
| `DropdownMenuPortal` | Radix `Portal` | - |
| `DropdownMenuSub` | Radix `Sub` | - |
| `DropdownMenuRadioGroup` | Radix `RadioGroup` | `value`, `onValueChange` (dari Radix) |
| `DropdownMenuContent` | Radix `Content` (sudah dibungkus Portal) | `sideOffset` bawaan `4`; `className` digabung ke panel. |
| `DropdownMenuItem` | Radix `Item` | `inset?: boolean` (tambah `pl-8`); `className`. |
| `DropdownMenuSeparator` | Radix `Separator` | `className` (garis `h-px bg-ob-line`). |
| `DropdownMenuLabel` | Radix `Label` | `inset?: boolean`; teks `text-xs font-semibold text-ob-ink-3`. |
| `DropdownMenuSubTrigger` | Radix `SubTrigger` | `inset?: boolean`; menambah panah kanan otomatis. |
| `DropdownMenuSubContent` | Radix `SubContent` | `className`. |
| `DropdownMenuCheckboxItem` | Radix `CheckboxItem` | `checked`, `onCheckedChange` (Radix); indikator centang di kiri (`pl-8`). |
| `DropdownMenuRadioItem` | Radix `RadioItem` | `value` (Radix); indikator titik di kiri (`pl-8`). |

## Contoh

Pemakaian nyata (`resources/js/pages/invoices/index.tsx:250-262`, diringkas):

```tsx
<DropdownMenu>
    <DropdownMenuTrigger asChild>
        <Button variant="outline">{t('Ekspor')}</Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem asChild>
            <a href={exportUrl('pdf')}><FileText className="h-4 w-4" /> {t('Rekap PDF')}</a>
        </DropdownMenuItem>
    </DropdownMenuContent>
</DropdownMenu>
```

Grup radio ada di `resources/js/components/language-switcher.tsx:72`; label + pemisah + item merah di `resources/js/pages/group/components/shell.tsx:73`.

Minimal:

```tsx
<DropdownMenu>
    <DropdownMenuTrigger asChild><Button variant="outline">{t('Aksi')}</Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => ubah()}>{t('Ubah')}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => hapus()} className="text-ob-late">{t('Hapus')}</DropdownMenuItem>
    </DropdownMenuContent>
</DropdownMenu>
```

## Varian & keadaan

- Tidak ada prop varian. Aksi destruktif memakai `className="text-ob-late"` pada item (teks fokus sengaja tidak dipatok agar item berwarna tetap merah saat disorot).
- Sorotan: Radix memindahkan fokus ke item saat kursor lewat, jadi `focus:bg-ob-hover` sekaligus menjadi keadaan hover.
- `disabled` pada item: opasitas 50% dan tidak bisa diklik (`data-[disabled]`).
- Item dengan ikon: `gap-2` bawaan; sisipkan ikon `h-4 w-4` sebelum teks.
- Panel: `min-w-[8rem]`, `rounded-2xl`, animasi `ob-fade-in`; atur lebar lewat `className` (mis. `w-56`).

## Catatan

- Aksesibilitas: navigasi panah, Home/End, typeahead, dan Esc berasal dari Radix; tombol pemicu yang hanya berisi ikon perlu `aria-label` dari pemanggil.
- Multi bahasa: komponen tidak memuat teks sendiri; semua teks item/label wajib `t()` oleh pemanggil.
- Jebakan: pakai `onSelect` (bukan `onClick`) untuk aksi dengan keyboard; untuk tautan pakai `asChild` dengan `<a>`/`AppLink`.
- Jebakan: `DropdownMenuContent` sudah membungkus Portal sendiri, jangan membungkus lagi dengan `DropdownMenuPortal`.
- `DropdownMenuShortcut` tidak tersedia.
