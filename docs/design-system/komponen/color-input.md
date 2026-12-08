# ColorInput

![Pratinjau ColorInput](../gambar/color-input.png)

Pemilih warna ringkas berupa swatch warna plus kolom teks hex, bergaya Obsidian, untuk panel properti yang padat.

## Impor

```tsx
import { ColorInput } from '@/components/ui/color-input';
import type { ColorInputProps } from '@/components/ui/color-input';
```

## Kapan dipakai

- Setiap kali pengguna memilih warna (mis. editor template PDF).
- Tidak punya `hint`, `disabled`, atau ukuran lain: tingginya tetap `h-8` dengan teks 12 px.

Menggantikan: `<input type="color">` + kolom teks hex buatan sendiri.

## Props

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `value` | `string` | - | Warna hex saat ini (mis. `#rrggbb`). Wajib string valid. |
| `onChange` | `(value: string) => void` | - | Dipanggil dengan hex huruf kecil saat swatch diubah atau teks hex valid di-commit. |
| `label` | `string` | - | Label di atas; terhubung ke kolom teks hex lewat `htmlFor`. |
| `error` | `string` | - | Pesan galat di bawah; border jadi `ob-late`. |
| `className` | `string` | - | Diterapkan ke pembungkus terluar. |

## Contoh

Pemakaian nyata (`resources/js/pages/settings/pdf-templates/edit.tsx:2802`):

```tsx
<ColorInput value={el.color} onChange={(v) => onUpdate({ color: v })} />
```

Minimal:

```tsx
const [warna, setWarna] = React.useState('#336699');

<ColorInput label={t('Warna garis')} value={warna} onChange={setWarna} />
```

## Varian & keadaan

- Satu ukuran (`h-8`, `rounded-xl`, border `ob-line`); cincin fokus ada di pembungkus (`focus-within`).
- `error`: border `ob-late` dan pesan di bawah.
- Teks yang sedang diketik disimpan lokal (huruf besar); nilai baru dikirim ke `onChange` saat blur atau Enter, hanya bila formatnya `#rgb` atau `#rrggbb`. Teks tidak valid dikembalikan ke `value` terakhir.
- Perubahan `value` dari luar (mis. undo/redo) disinkronkan ke teks.
- Tidak ada keadaan kosong atau disabled.

## Catatan

- Aksesibilitas: swatch `<input type="color">` bersifat `aria-hidden` dan `tabIndex={-1}`, jadi pengguna keyboard memakai kolom teks hex (itulah yang diberi label).
- Multi bahasa: komponen tidak punya teks tampil kecuali `placeholder` `#000000` (bukan teks yang diterjemahkan); `label` dan `error` dari pemanggil harus lewat `t()`.
- Jebakan: hex 3 digit (`#abc`) diterima dan dikirim apa adanya (huruf kecil, 3 digit), tetapi `<input type="color">` hanya menerima `#rrggbb`, sehingga swatch bisa tampil hitam untuk nilai 3 digit. Normalkan ke 6 digit di pemanggil bila perlu.
- Jebakan: `value` harus string (komponen memanggil `value.toUpperCase()`); beri nilai bawaan seperti `?? '#000000'` untuk data opsional.
