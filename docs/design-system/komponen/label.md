# Label

![Pratinjau Label](../gambar/label.png)

Label lepas Radix (13 px, `text-ob-ink-2`) untuk disandingkan dengan kontrol seperti `Checkbox` atau `Switch`.

## Impor

```tsx
import { Label } from '@/components/ui/label';
```

## Kapan dipakai

Pakai bila label berdiri sendiri di samping kontrol tanpa label bawaan (Checkbox, Switch). `Input`, `Textarea`, dan komponen field lain sudah membawa label sendiri lewat prop `label` (dengan `mb-1.5`); jangan dobel.
Menggantikan: `<label>` manual.

## Props

`Label` (membungkus `@radix-ui/react-label` Root, dengan ref).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `className` | `string` | - | Digabung dengan `text-[13px] font-medium leading-none text-ob-ink-2 peer-disabled:cursor-not-allowed peer-disabled:opacity-50`. |
| `htmlFor` | `string` | - | Dari `<label>`: id kontrol yang dilabeli. |
| (lainnya) | `React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>` | - | Diteruskan ke Radix Label (mis. `asChild`) dan elemen `label`. |

## Contoh

Dari halaman yang ada, `resources/js/pages/auth/login.tsx:66`:

```tsx
<Label htmlFor="remember" className="cursor-pointer select-none">
    {t('Ingat saya selama 30 hari')}
</Label>
```

Contoh minimal:

```tsx
<Switch id="aktif" checked={aktif} onCheckedChange={setAktif} />
<Label htmlFor="aktif">{t('Aktif')}</Label>
```

## Varian & keadaan

Tidak ada varian. Redup otomatis (`peer-disabled`) bila label berada setelah kontrol berkelas `peer` yang disabled (`Checkbox` dan `Switch` memasang `peer`).

## Catatan

- Tanpa margin bawaan: jarak ke kontrol diatur tata letak pemanggil (komentar di berkas).
- Hubungkan dengan `htmlFor` dan `id` agar klik label mengaktifkan kontrol dan pembaca layar membacanya.
- Teks label lewat `t()`.
