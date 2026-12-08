# Combobox

![Pratinjau Combobox](../gambar/combobox.png)

Dropdown pilihan yang bisa dicari (berbasis cmdk), mode tunggal atau banyak pilihan, dengan judul grup, bagian bergaris, penanda, dan aksi "buat baru".

## Impor

```tsx
import { Combobox } from '@/components/ui/combobox';
import type { ComboboxOption, ComboboxCreateAction } from '@/components/ui/combobox';
```

## Kapan dipakai

- Setiap pilihan dari daftar (status, rekening, klien, kategori).
- Pilihan lebih dari satu: tambahkan `multiple`.
- Bila nilai bebas di luar daftar boleh: pakai `Autocomplete`. Untuk 2 sampai 6 pilihan pendek yang sebaiknya selalu terlihat: pertimbangkan `SegmentedControl`.

Menggantikan: `<select>` HTML.

## Props

Props berupa gabungan dua bentuk, dibedakan oleh `multiple`.

Mode tunggal (`multiple` tidak diisi atau `false`):

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `multiple` | `false` | `false` | Penanda mode tunggal. |
| `options` | `ComboboxOption[]` | - | Daftar opsi. |
| `value` | `string \| number \| null` | - | Nilai terpilih; `undefined`/`null` = kosong. |
| `onChange` | `(value: string \| number \| null) => void` | - | Dipanggil dengan nilai opsi, atau `null` saat dihapus lewat tombol X. |
| `placeholder` | `string` | `t('Pilih...')` | Teks pemicu saat kosong. |
| `searchPlaceholder` | `string` | `t('Cari...')` | Placeholder kolom cari. |
| `label` | `string` | - | Label di atas (terhubung ke tombol pemicu). |
| `hint` | `string` | - | Teks bantu; disembunyikan saat ada `error`. |
| `error` | `string` | - | Pesan galat; border jadi `ob-late`. |
| `disabled` | `boolean` | - | Menonaktifkan pemicu. |
| `clearable` | `boolean` | `true` | Menampilkan tombol X bila ada nilai. |
| `className` | `string` | - | Pembungkus terluar. |
| `emptyText` | `string` | `t('Tidak ada data.')` | Teks saat hasil cari kosong. |
| `popoverWidth` | `string` | `w-(--radix-popover-trigger-width)` | Kelas lebar panel (mis. `w-96`); lebar minimum tetap selebar pemicu. |
| `create` | `ComboboxCreateAction` | - | Baris "+ buat baru" di akhir daftar. |

Mode banyak (`multiple: true`): sama seperti di atas kecuali:

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `multiple` | `true` | - | Mengaktifkan banyak pilihan; panel tetap terbuka saat memilih. |
| `value` | `(string \| number)[]` | `[]` | Nilai terpilih. |
| `onChange` | `(value: (string \| number)[]) => void` | - | Dipanggil dengan larik baru (juga `[]` saat dihapus). |
| `create` | - | - | Tidak ada di tipe mode banyak. |

`ComboboxOption`:

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `value` | `string \| number` | - | Nilai opsi (juga `key`). |
| `label` | `string` | - | Teks tampil. |
| `description` | `string` | - | Baris kecil di bawah label (ikut dicari). |
| `disabled` | `boolean` | - | Opsi dirender sebagai judul grup (tidak bisa dipilih), mis. kategori induk. |
| `section` | `string` | - | Membuka bagian baru tepat sebelum opsi ini: garis pemisah + judul kecil kapital. Tetap tampil saat pencarian bila ada isi yang cocok. |
| `sectionIcon` | `React.ReactNode` | - | Ikon kecil di depan judul bagian. |
| `tag` | `string` | - | Penanda kecil (gaya Badge `outline`) di pemicu saat opsi terpilih (hanya mode tunggal). |
| `tagIcon` | `React.ReactNode` | - | Ikon di dalam penanda. |

`ComboboxCreateAction`:

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `label` | `string` | - | Teks baris (mis. "Buat klien baru"). |
| `onCreate` | `(search: string) => void` | - | Dipanggil dengan teks pencarian saat ini (sudah di-`trim`); daftar menutup. |

## Contoh

Pemakaian nyata (`resources/js/pages/bank-accounts/components/account-form-dialog.tsx:192`):

```tsx
<Combobox
    label={t('Penanggung Jawab')}
    options={custodianChoices}
    value={data.custodian_id}
    onChange={(v) => setData('custodian_id', v ? Number(v) : null)}
    placeholder={t('Pilih anggota perusahaan')}
    searchPlaceholder={t('Cari nama...')}
    emptyText={t('Tidak ada anggota.')}
    error={errors.custodian_id}
/>
```

Banyak pilihan (`resources/js/pages/invoices/index.tsx:378`) dan aksi buat baru (`resources/js/pages/invoices/create.tsx:794`); penanda & bagian Pendanaan disusun oleh `withFinancingGroup()` (`resources/js/components/shared/financing.tsx:43` dan `:48`).

Minimal:

```tsx
const [status, setStatus] = React.useState<string | number | null>(null);

<Combobox
    label={t('Status')}
    options={[{ value: 'draft', label: t('Draf') }, { value: 'paid', label: t('Lunas') }]}
    value={status}
    onChange={setStatus}
    placeholder={t('Semua status')}
/>
```

## Varian & keadaan

- Mode: tunggal, `multiple` (pemicu menampilkan satu label, atau lencana jumlah + daftar label; bagian bawah panel memuat tombol "Hapus semua pilihan ({{count}})").
- `error`: border `ob-late`. `disabled`: opasitas 50%, tombol X disembunyikan. Panel terbuka: border `ob-act-fill` setengah transparan, panah berputar.
- Kosong: `emptyText` tampil bila hasil cari kosong (lebih rapat bila ada `create`); aksi `create` tetap tampil walau hasil kosong.
- Penyaringan memakai `label` dan `description` (huruf kecil, mengandung teks); judul grup (`disabled`) ikut tampil bila ada anak yang cocok; `shouldFilter` cmdk dimatikan.
- Tinggi pemicu 42 px, panel maksimal `max-h-60`.

## Catatan

- Membungkus `cmdk` (`Command`) di dalam `Popover` (Radix). Pemicu adalah `<button type="button">` dengan `aria-expanded`/`aria-haspopup` dari Radix; daftar diberi label `t('Daftar pilihan')`.
- Multi bahasa: `placeholder`, `searchPlaceholder`, `emptyText`, "Daftar pilihan", dan "Hapus semua pilihan" diterjemahkan lewat `t()`; label opsi harus diterjemahkan pemanggil (nama kategori dan data pengguna tampil apa adanya).
- Jebakan: `onChange` mode tunggal bertipe `string | number | null`, jadi konversi sendiri (`Number(v)`, `v as string`) dan tangani `null`.
- Aksesibilitas: tombol X adalah `<span role="button">` berlabel `aria-label={t('Kosongkan pilihan')}` dan merespons Enter maupun Spasi saat fokus keyboard.
- Jebakan: nilai item cmdk adalah `String(option.value)`; jangan memakai nilai `__create__` dan hindari nilai ganda (juga dipakai sebagai `key`).
- Pencarian tidak memeriksa `value`, hanya `label` dan `description`.
