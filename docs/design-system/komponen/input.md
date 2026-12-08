# Input

![Pratinjau Input](../gambar/input.png)

Field teks Obsidian lengkap dengan label, petunjuk, pesan galat, dan slot ikon kiri/kanan.

## Impor

```tsx
import { Input, type InputProps } from '@/components/ui/input';
```

## Kapan dipakai

Pakai untuk input teks/angka biasa. Untuk Rupiah/valas pakai `CurrencyInput`; untuk pilihan dari daftar pakai `Combobox`; untuk teks bebas dengan saran pakai `Autocomplete`; untuk tanggal pakai `DatePicker`.
Menggantikan: `<input>` biasa.

## Props

`Input` (`forwardRef<HTMLInputElement>`).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `label` | `string` | - | Label di atas field (`<label htmlFor>` otomatis). |
| `hint` | `string` | - | Petunjuk kecil di bawah; disembunyikan bila ada `error`. |
| `error` | `string` | - | Pesan galat merah di bawah; border menjadi `ob-late`. |
| `icon` | `React.ReactNode` | - | Ikon kiri (ikon 16 px); padding kiri menjadi `pl-10`. |
| `iconRight` | `React.ReactNode` | - | Ikon/teks kanan (padding kanan `pr-10`); tombol di dalamnya tetap bisa diklik (`[&_button]:pointer-events-auto`). |
| `id` | `string` | `React.useId()` | Id field; dipakai untuk `htmlFor` label. |
| `type` | `string` | `'text'` | Tipe input. |
| `className` | `string` | - | Digabung ke elemen `<input>` (bukan pembungkus). |
| (lainnya) | `React.InputHTMLAttributes<HTMLInputElement>` | - | Diteruskan ke `<input>` (`value`, `onChange`, `placeholder`, `inputMode`, `aria-*`, dst.). |

Tipe `InputProps` diekspor.

## Contoh

Dari halaman yang ada, `resources/js/pages/admin/companies/index.tsx:645`:

```tsx
<Input
    label={t('Nama perusahaan')}
    value={form.data.name}
    onChange={(event) => changeName(event.target.value)}
    error={form.errors.name}
    placeholder={t('PT Semesta Raya')}
    autoFocus
/>
```

Contoh minimal:

```tsx
<Input label={t('Email')} type="email" hint={t('Dipakai untuk masuk.')} />
```

## Varian & keadaan

- Normal: tepi `ob-line`, latar `ob-inner`, tinggi 42 px, `rounded-xl`.
- Error: tepi `ob-late` dan pesan di bawah (menimpa `hint`).
- Disabled: `disabled:pointer-events-none disabled:opacity-50`.
- Fokus: cincin `ring-ob-act-fill` dengan offset `ob-page`.
- Dengan ikon kanan: `iconRight` pada `resources/js/pages/invoices/create.tsx:977` (sufiks `%`).

## Catatan

- `label`, `hint`, `error`, `placeholder`, dan `aria-label` WAJIB lewat `t()`.
- Bila tanpa `label` (mis. field baris tabel), beri `aria-label={t('...')}` (lihat `resources/js/pages/invoices/create.tsx:979`).
- `className` mengenai `<input>`, bukan `div` pembungkus yang `w-full`.
- Kode memanggil `React.useId()` secara kondisional (`id ?? React.useId()`); aman selama komponen tidak berpindah antara punya/tidak punya `id` di antara render.
- Tinggi tetap 42 px; field multibaris pakai `Textarea`.
