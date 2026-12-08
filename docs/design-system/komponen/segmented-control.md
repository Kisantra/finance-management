# SegmentedControl

![Pratinjau SegmentedControl](../gambar/segmented-control.png)

Pilihan eksklusif (satu dari beberapa) berupa grup tombol berperan radio, dalam gaya kartu terpisah atau trek pil Obsidian.

## Impor

```tsx
import { SegmentedControl } from '@/components/ui/segmented-control';
import type { SegmentedOption } from '@/components/ui/segmented-control';
```

## Kapan dipakai

- Pilihan tunggal dengan sedikit opsi (2 sampai 6) yang sebaiknya selalu terlihat: tipe, prioritas, status, tampilan.
- Bukan untuk daftar panjang atau yang perlu dicari: pakai `Combobox`. Bukan untuk berpindah halaman/panel: pakai `Tabs`.

Menggantikan: tombol pilihan segmented/radio buatan sendiri.

## Props

`SegmentedControl<T extends string = string>`:

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `options` | `SegmentedOption<T>[]` | - | Daftar opsi. |
| `value` | `T` | - | Nilai opsi aktif. |
| `onChange` | `(value: T) => void` | - | Dipanggil dengan nilai opsi yang diklik. |
| `label` | `string` | - | Label di atas; juga menjadi `aria-label` grup radio. |
| `error` | `string` | - | Pesan galat di bawah (merah). |
| `hint` | `string` | - | Teks bantu; disembunyikan saat ada `error`. |
| `columns` | `2 \| 3 \| 4 \| 5 \| 6` | jumlah opsi | Jumlah kolom grid. |
| `layout` | `'stack' \| 'inline'` | `'inline'` | `stack` = ikon di atas label (kartu lebih tinggi); `inline` = satu baris ringkas. |
| `variant` | `'card' \| 'pill'` | `'card'` | `card` = opsi berupa kartu terpisah; `pill` = trek Obsidian (latar `ob-rail`, pil aktif terbalik). |
| `disabled` | `boolean` | - | Menonaktifkan semua opsi. |
| `className` | `string` | - | Pembungkus terluar. |

`SegmentedOption<T>`:

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `value` | `T` | - | Nilai opsi (juga `key`). |
| `label` | `string` | - | Teks tombol. |
| `icon` | `React.ReactNode` | - | Ikon di depan/atas label. |
| `activeClassName` | `string` | `bg-ob-invert ... text-ob-invert-ink` (pil) atau `border-ob-invert ...` (kartu) | Kelas Tailwind pengganti saat opsi ini aktif. |

## Contoh

Pemakaian nyata, kartu (`resources/js/pages/bank-accounts/components/account-form-dialog.tsx:170`):

```tsx
<SegmentedControl
    label={t('Jenis *')}
    options={typeOptions()}
    value={data.type}
    onChange={changeType}
    columns={2}
    error={errors.type}
/>
```

Varian pil: `resources/js/pages/invoices/components/invoice-drawer.tsx:462`.

Minimal:

```tsx
const [prioritas, setPrioritas] = React.useState<'low' | 'high'>('low');

<SegmentedControl
    label={t('Prioritas')}
    options={[{ value: 'low', label: t('Rendah') }, { value: 'high', label: t('Tinggi') }]}
    value={prioritas}
    onChange={setPrioritas}
/>
```

## Varian & keadaan

- `variant="card"` (bawaan): opsi aktif `bg-ob-invert`, tidak aktif `bg-ob-inner` bertepi `ob-line`, hover `ob-hover`; `rounded-xl`, tinggi 36 px (`inline`) atau tumpukan ikon+label (`stack`).
- `variant="pill"`: trek `rounded-full` bertepi `ob-line` berlatar `ob-rail`, pil aktif terbalik (`bg-ob-invert`), tinggi 36 px.
- `disabled`: opasitas 50% dan tidak dapat diklik.
- `error`/`hint`: baris kecil di bawah grup.
- Tidak ada keadaan kosong; `options` kosong menghasilkan grid kosong.

## Catatan

- Aksesibilitas: grup berperan `radiogroup` (`aria-label` = `label`), tiap tombol `role="radio"` dengan `aria-checked`. Tidak ada navigasi panah (roving tabindex): tiap opsi menjadi titik Tab sendiri. `<label>` tidak terhubung dengan `htmlFor` ke elemen mana pun.
- Multi bahasa: komponen tidak memuat teks sendiri; `label`, `hint`, `error`, dan label tiap opsi wajib lewat `t()` oleh pemanggil. Gunakan `tk()` bila daftar opsi didefinisikan di level modul.
- Jebakan: `columns` bawaan = jumlah opsi, tetapi bila lebih dari 6 opsi dan `columns` tidak diisi grid jatuh ke 3 kolom (`grid-cols-3`).
- Jebakan: `onChange` tetap dipanggil dengan nilai yang sama saat opsi aktif diklik lagi (tidak ada penjagaan); pemanggil boleh mengabaikannya.
- Beri literal opsi `as const` (mis. `'fit' as const`) agar tipe `T` menyempit saat opsi dibuat inline.
