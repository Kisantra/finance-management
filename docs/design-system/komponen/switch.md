# Switch

![Pratinjau Switch](../gambar/switch.png)

Sakelar on/off Radix: aktif `ob-act-fill`, mati `ob-chip`.

## Impor

```tsx
import { Switch } from '@/components/ui/switch';
```

## Kapan dipakai

Pakai untuk pengaktifan/penonaktifan pengaturan yang langsung berlaku. Untuk pilihan ya/tidak dalam form pakai `Checkbox`.
Menggantikan: toggle HTML manual.

## Props

`Switch` (membungkus `@radix-ui/react-switch` Root, dengan ref).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `className` | `string` | - | Digabung dengan kelas bawaan (36x20 px, pil). |
| `checked` | `boolean` | - | Dari Radix: keadaan terkontrol. |
| `onCheckedChange` | `(checked: boolean) => void` | - | Dari Radix: dipanggil saat berubah. |
| (lainnya) | `React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>` | - | Diteruskan ke Radix Root (`defaultChecked`, `disabled`, `required`, `name`, `value`, `id`, `aria-*`, dst.). |

## Contoh

Dari halaman yang ada, `resources/js/pages/invoices/create.tsx:865`:

```tsx
<label className="inline-flex cursor-pointer items-center gap-2.5 text-ob-ink">
    <Switch checked={multiClient} onCheckedChange={toggleMultiClient} />
    {t('Tagih ke beberapa klien')}
</label>
```

Contoh minimal:

```tsx
<Switch id="aktif" checked={aktif} onCheckedChange={setAktif} />
<Label htmlFor="aktif">{t('Aktif')}</Label>
```

## Varian & keadaan

- Mati: latar `ob-chip`, tepi `ob-line-strong`, kenop `ob-ink-3`.
- Aktif: latar `ob-act-fill`, kenop putih bergeser 16 px.
- Disabled: `disabled:pointer-events-none disabled:opacity-50`. Fokus: cincin `ring-ob-act-fill`. Transisi mati bila `motion-reduce`.
- Tanpa bayangan.

## Catatan

- Tanpa label bawaan: bungkus dalam `<label>` atau sandingkan `Label htmlFor`; bila ada deskripsi tambahan, hubungkan dengan `aria-describedby` (contoh: `resources/js/pages/invoices/components/print-invoice-dialog.tsx:283`).
- Kenop mati sengaja `ob-ink-3` demi kontras (komentar di berkas); jangan diganti putih.
- Teks label lewat `t()`.
