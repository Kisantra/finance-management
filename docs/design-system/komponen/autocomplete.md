# Autocomplete

![Pratinjau Autocomplete](../gambar/autocomplete.png)

Field teks bebas dengan daftar saran: pengguna boleh mengetik nilai apa pun, opsi hanya membantu mengisi (beda dengan `Combobox` yang nilainya wajib salah satu opsi).

## Impor

```tsx
import { Autocomplete } from '@/components/ui/autocomplete';
import type { AutocompleteOption, AutocompleteProps } from '@/components/ui/autocomplete';
```

## Kapan dipakai

- Teks bebas yang punya saran umum (mis. nama bank: boleh ketik bank di luar daftar).
- Jangan dipakai bila nilai wajib salah satu opsi: pakai `Combobox`.

Menggantikan: `<input>` + `<datalist>` atau dropdown saran buatan sendiri.

## Props

`AutocompleteProps` mewarisi semua atribut `<input>` (diteruskan ke elemen `<input>`: `placeholder`, `name`, `required`, `maxLength`, `autoFocus`, dst.) kecuali `value`, `onChange`, dan `role`. `onFocus`, `onBlur`, `onKeyDown` tetap bisa diisi dan dipanggil lebih dulu oleh komponen.

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `value` | `string` | - | Teks field (terkontrol). |
| `onChange` | `(value: string) => void` | - | Dipanggil tiap ketikan dan saat opsi dipilih (menerima teks, bukan event). |
| `options` | `AutocompleteOption[]` | - | Daftar saran. |
| `label` | `string` | - | Label di atas field; juga dipakai sebagai `aria-label` daftar. |
| `hint` | `string` | - | Teks bantu di bawah field; disembunyikan saat ada `error`. |
| `error` | `string` | - | Pesan galat merah di bawah field; border jadi `ob-late` dan `aria-invalid` menyala. |
| `icon` | `React.ReactNode` | - | Slot ikon kiri 24 px (mis. logo dari nilai yang sedang diketik); field memakai padding kiri lebih besar. |
| `id` | `string` | `React.useId()` | Id input; id daftar = `{id}-list`. |
| `className` | `string` | - | Diterapkan ke pembungkus terluar (bukan ke `<input>`). |
| `disabled` | `boolean` | - | Menonaktifkan field (diteruskan ke `<input>`). |

`AutocompleteOption`:

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `value` | `string` | - | Teks yang diisikan ke field saat opsi dipilih; juga `key`. |
| `label` | `string` | `value` | Teks baris utama. |
| `description` | `string` | - | Baris kecil di bawah label (ikut dicari). |
| `icon` | `React.ReactNode` | - | Ikon di kiri baris. |
| `keywords` | `string[]` | - | Kata lain yang ikut dicari (singkatan, nama lama), tidak ditampilkan. |

Komponen diekspor dengan `React.forwardRef<HTMLInputElement, AutocompleteProps>`, jadi `ref` menunjuk ke `<input>`.

## Contoh

Pemakaian nyata (`resources/js/pages/bank-accounts/components/account-form-dialog.tsx:220`):

```tsx
<Autocomplete
    label={t('Nama Bank *')}
    value={data.bank_name}
    onChange={(v) => setData('bank_name', v)}
    options={bankOptions()}
    placeholder={t('Ketik atau pilih, mis. BCA')}
    icon={<BankLogo bankName={data.bank_name} className="h-6 w-6 rounded-lg" />}
/>
```

(Diringkas: prop `fallback` pada `BankLogo` dan prop galat dihilangkan.)

Minimal:

```tsx
const [kota, setKota] = React.useState('');

<Autocomplete
    label={t('Kota')}
    value={kota}
    onChange={setKota}
    options={[{ value: 'Jakarta' }, { value: 'Bandung', description: t('Jawa Barat') }]}
    hint={t('Ketik atau pilih dari daftar.')}
/>
```

## Varian & keadaan

- Tanpa varian ukuran: tinggi tetap 42 px, `rounded-xl`.
- `error`: border `ob-late`, pesan di bawah, `aria-invalid`.
- `disabled`: opasitas 50% dan tidak bisa diklik.
- Daftar terbuka: border `ob-act-fill` setengah transparan.
- Kosong: bila hasil saringan kosong, panel tidak tampil sama sekali (tidak ada teks "tidak ada data").
- Saat field baru difokus semua saran tampil; penyaringan baru berlaku setelah pengguna mengetik (cocok dengan `value`, `label`, `description`, `keywords`, tanpa membedakan huruf besar/kecil).
- Opsi yang sama dengan teks field tampil tebal dengan tanda centang.

## Catatan

- Aksesibilitas: field berperan `combobox` (`aria-autocomplete="list"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`); daftar berperan `listbox` dengan opsi `option`. Panah atas/bawah memilih saran (berputar), Enter mengisi saran yang tersorot, Esc menutup daftar saja (Esc kedua baru menutup dialog di belakangnya), Tab menutup daftar. Enter tanpa saran tersorot tetap mengirim form.
- Fokus tidak pernah pindah ke panel; klik opsi memakai `onMouseDown` + `preventDefault` agar blur tidak menutup daftar sebelum pilihan terbaca.
- Dibangun di atas `Popover` + `PopoverAnchor` (Radix). Lebar panel mengikuti lebar anchor.
- Multi bahasa: komponen tidak memuat teks sendiri; `label`, `hint`, `error`, `placeholder`, dan teks opsi harus dibungkus `t()` oleh pemanggil bila tampilan (nilai data seperti nama bank dibiarkan apa adanya).
- Jebakan: `type` selalu dipaksa `"text"` dan `role`/`autoComplete` tidak bisa diganti (di-set setelah `{...props}`).
