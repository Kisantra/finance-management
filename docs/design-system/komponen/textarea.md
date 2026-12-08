# Textarea

![Pratinjau Textarea](../gambar/textarea.png)

Field teks multibaris Obsidian dengan label, petunjuk, dan pesan galat, tinggi mengikuti `rows`/isi dan bisa ditarik vertikal.

## Impor

```tsx
import { Textarea, type TextareaProps } from '@/components/ui/textarea';
```

## Kapan dipakai

Pakai untuk teks panjang (deskripsi, catatan, alasan). Teks satu baris pakai `Input`.
Menggantikan: `<textarea>` biasa.

## Props

`Textarea` (`forwardRef<HTMLTextAreaElement>`).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `label` | `string` | - | Label di atas field (`<label htmlFor>`). |
| `hint` | `string` | - | Petunjuk di bawah; disembunyikan bila ada `error`. |
| `error` | `string` | - | Pesan galat; border menjadi `ob-late`. |
| `id` | `string` | `React.useId()` | Id field. |
| `className` | `string` | - | Digabung ke elemen `<textarea>`. |
| (lainnya) | `React.TextareaHTMLAttributes<HTMLTextAreaElement>` | - | Diteruskan ke `<textarea>` (`rows`, `value`, `onChange`, `placeholder`, dst.). |

Tipe `TextareaProps` diekspor.

## Contoh

Dari halaman yang ada, `resources/js/pages/bank-accounts/components/transfer-dialog.tsx:227`:

```tsx
<Textarea
    label={t('Deskripsi *')}
    value={data.description}
    onChange={(e) => setData('description', e.target.value)}
    placeholder={t('Misal: Pemindahan dana operasional')}
    rows={2}
    error={errors.description}
/>
```

Contoh minimal:

```tsx
<Textarea label={t('Catatan')} rows={3} hint={t('Opsional.')} />
```

## Varian & keadaan

- Tinggi minimum `min-h-20` (80 px); `resize-y`. Untuk lebih rendah timpa `className="min-h-0"` (dipakai di `resources/js/pages/cash-flow/components/adjustment-dialog.tsx:251`).
- Error: tepi `ob-late` dan pesan di bawah. Disabled: `disabled:pointer-events-none disabled:opacity-50`. Fokus: cincin `ring-ob-act-fill`.

## Catatan

- `label`, `hint`, `error`, `placeholder` lewat `t()`.
- Sama seperti `Input`, `id ?? React.useId()` dipanggil kondisional; hindari berpindah antara ada/tidak ada `id` antar render.
- `className` mengenai `<textarea>`, bukan pembungkusnya.
