# Checkbox

![Pratinjau Checkbox](../gambar/checkbox.png)

Kotak centang Radix bergaya Obsidian; tercentang memakai `ob-act-fill`.

## Impor

```tsx
import { Checkbox } from '@/components/ui/checkbox';
```

## Kapan dipakai

Pakai untuk pilihan ya/tidak dalam form atau pemilihan baris tabel. Untuk pengaktifan fitur on/off gunakan `Switch`; untuk pilihan eksklusif gunakan `SegmentedControl`.
Menggantikan: `<input type="checkbox">`.

## Props

`Checkbox` (membungkus `@radix-ui/react-checkbox` Root, dengan ref).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `className` | `string` | - | Digabung dengan kelas bawaan (16x16 px, tepi `ob-line-strong`, latar `ob-inner`). |
| `checked` | `boolean \| 'indeterminate'` | - | Dari Radix: keadaan terkontrol. |
| `onCheckedChange` | `(checked: boolean \| 'indeterminate') => void` | - | Dari Radix: dipanggil saat berubah. |
| (lainnya) | `React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>` | - | Diteruskan ke Radix Root (`defaultChecked`, `disabled`, `required`, `name`, `value`, `id`, dst.). |

## Contoh

Dari halaman yang ada, `resources/js/pages/auth/login.tsx:61`:

```tsx
<Checkbox
    id="remember"
    checked={data.remember}
    onCheckedChange={(checked) => setData('remember', !!checked)}
/>
<Label htmlFor="remember" className="cursor-pointer select-none">
    {t('Ingat saya selama 30 hari')}
</Label>
```

Contoh minimal:

```tsx
<Checkbox id="setuju" checked={setuju} onCheckedChange={(v) => setSetuju(v === true)} />
<Label htmlFor="setuju">{t('Saya setuju')}</Label>
```

## Varian & keadaan

- Tercentang: `data-[state=checked]` memberi `border-ob-act-fill bg-ob-act-fill text-white` dengan ikon `Check`.
- Disabled: `disabled:pointer-events-none disabled:opacity-50`.
- Fokus: cincin `ring-ob-act-fill` dengan offset `ob-page`.
- Tidak ada gaya/ikon khusus untuk `indeterminate`: indikator selalu ikon `Check` (pemakaian "pilih semua": `resources/js/pages/bank-accounts/components/transactions-tab.tsx:294`).

## Catatan

- Tidak punya prop `label` atau `error`; sandingkan dengan `Label` memakai `htmlFor` = `id`.
- `onCheckedChange` bisa memberi `'indeterminate'`; ubah ke boolean (`!!checked` atau `=== true`).
- Kelas `peer` dipasang pada Root sehingga elemen saudara berikutnya dengan `peer-disabled:` (seperti `Label`) ikut redup bila checkbox disabled.
- Teks label lewat `t()`; jangan mengandalkan warna saja.
