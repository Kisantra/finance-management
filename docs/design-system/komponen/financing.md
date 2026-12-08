# FinancingBadge

![Pratinjau FinancingBadge](../gambar/financing-badge.png)

Penanda seragam untuk kategori Pendanaan (`financing`): uang yang menggeser saldo rekening tetapi tidak masuk Laba Rugi, terdiri dari `FinancingBadge`, `FinancingHint`, `ManagedByNote`, `withFinancingGroup()` dan beberapa helper pendamping dalam satu berkas.

## Impor

```tsx
import {
    FinancingBadge,
    FinancingHint,
    ManagedByNote,
    withFinancingGroup,
    isFinancingCategory,
    quickAddParents,
    managedByLabel,
    FINANCING_SECTION,
    type CategoryPickerOption,
    type ManagedBy,
} from '@/components/shared/financing';
```

## Kapan dipakai

Wajib di mana pun kategori `financing` tampil atau dipilih (setoran modal, prive, setor PPN, setor titipan pajak klien, pokok utang/piutang).

- `withFinancingGroup(options)` untuk mengubah opsi kategori dari server menjadi opsi `Combobox` dengan bagian "Pendanaan · tidak masuk Laba Rugi" (selalu grup terakhir).
- `FinancingBadge` di baris daftar/tabel untuk transaksi pendanaan.
- `FinancingHint` di bawah pemilih kategori setelah kategori pendanaan dipilih (memberi tahu saldo bertambah/berkurang, Laba Rugi tidak berubah).
- `ManagedByNote` untuk baris hanya-lihat yang pokoknya dikelola modul Utang/Piutang (`managed_by` dari server).
- Jangan dipakai untuk status atau arah transaksi: nadanya sengaja netral (outline + ikon `Landmark`).

Menggantikan: badge/teks "Pendanaan" yang ditulis manual, dan daftar kategori tanpa pengelompokan pendanaan.

## Props

`FinancingBadge` (komponen fungsi, tanpa pustaka dasar):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `className` | `string` (opsional) | - | Kelas tambahan, digabung dengan `shrink-0 gap-1 whitespace-nowrap`. Dirender sebagai `Badge variant="outline"` dengan ikon `Landmark` dan teks `t('Pendanaan')`. |

`FinancingHint`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `direction` | `'credit' \| 'debit'` | - (wajib) | `credit` = saldo bertambah, `debit` = saldo berkurang. |
| `accountName` | `string \| null` (opsional) | - | Nama rekening; kosong dipakai `t('rekening')`. |
| `amount` | `number` (opsional) | `0` | Nominal isian Jumlah; `0` memakai kalimat tanpa nominal. |
| `className` | `string` (opsional) | - | Kelas tambahan pada wadah `role="note"`. |

`ManagedByNote`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `managedBy` | `ManagedBy` | - (wajib) | Data pengelola dari server. |
| `className` | `string` (opsional) | - | Kelas tambahan pada `<span>` pembungkus. |

Tipe `ManagedBy`:

| Bidang | Tipe | Arti |
|--------|------|------|
| `module` | `'loans' \| 'receivables'` | Modul pengelola; menentukan izin `view loans`/`view receivables` dan URL `/loans` atau `/receivables`. |
| `label` | `'Utang' \| 'Piutang' \| string` | Label dari server; hanya cadangan, tampilan memakai kamus berdasarkan `module`. |
| `search` | `string \| null` | Kata cari yang membuka datanya di halaman modul; `null` = halaman indeks modul. |

Tipe `CategoryPickerOption` (opsi kategori dari server):

| Bidang | Tipe | Arti |
|--------|------|------|
| `value` | `number` | Id kategori. |
| `label` | `string` | Label tampil. |
| `disabled` | `boolean` (opsional) | Judul grup (induk), tidak bisa dipilih. |
| `financing` | `boolean` (opsional) | Kategori bertipe `financing` (judul grup maupun sub). |

Helper:

| Ekspor | Tanda tangan | Arti |
|--------|--------------|------|
| `withFinancingGroup` | `(options: CategoryPickerOption[]) => ComboboxOption[]` | Opsi pendanaan pertama diberi `section` + `sectionIcon` (`Landmark`); sub pendanaan yang bisa dipilih diberi `tag` `t('Pendanaan')` + `tagIcon` untuk pemicu. |
| `isFinancingCategory` | `(options: CategoryPickerOption[], value: number \| null \| undefined) => boolean` | `true` bila `value` ada, opsinya `financing` dan tidak `disabled`. |
| `quickAddParents` | `(options: CategoryPickerOption[]) => Array<{ value: number; label: string }>` | Induk (`disabled`, bukan `financing`, `value > 0`) untuk dialog tambah kategori cepat. |
| `managedByLabel` | `(managedBy: ManagedBy) => string` | Label modul dalam bahasa aktif; jatuh ke `managedBy.label` bila modul tak dikenal. |
| `FINANCING_SECTION` | `string` (kunci terjemahan `tk(...)`) | "Pendanaan · tidak masuk Laba Rugi"; tampilkan dengan `t(FINANCING_SECTION)`. |

## Contoh

Pemakaian nyata:

- `resources/js/pages/bank-accounts/components/transaction-form-dialog.tsx:130` memanggil `withFinancingGroup(categories)` untuk opsi kategori, lalu `:131` `isFinancingCategory(categories, data.category_id)`.
- `resources/js/pages/bank-accounts/components/transaction-form-dialog.tsx:306`: `<FinancingHint direction={type} accountName={selectedAccountName} amount={data.amount} />`.
- `resources/js/pages/cash-flow/all.tsx:369`: `{row.is_financing && <FinancingBadge className="xl:hidden" />}`.
- `resources/js/pages/cash-flow/all.tsx:400`: `{row.managed_by && <ManagedByNote managedBy={row.managed_by} className="mt-1" />}`.

Contoh minimal:

```tsx
const options = withFinancingGroup(categories); // categories: CategoryPickerOption[] dari server

<Combobox label={t('Kategori')} options={options} value={categoryId} onChange={(v) => setCategoryId(Number(v))} />
{isFinancingCategory(categories, categoryId) && (
    <FinancingHint direction="credit" accountName="Rekening Contoh" amount={1500000} />
)}
```

## Varian & keadaan

- `FinancingHint` memilih satu dari empat kalimat utuh: `credit`/`debit` dikali ada/tidaknya nominal (`amount > 0`). Nominal diformat `formatCurrency`.
- `ManagedByNote`: bila pengguna punya izin `view <module>` (lewat `useCan`), bagian "kelola di ..." menjadi tautan Inertia `Link` ke `/loans` atau `/receivables` (ditambah `?search=` bila `search` ada); bila tidak, hanya teks biasa. Klik tautan tidak merambat (`stopPropagation`), aman di dalam baris yang bisa diklik.
- `withFinancingGroup`: opsi pendanaan `disabled` (judul grup) tidak diberi tag; bagian "Pendanaan" dibuka hanya sekali oleh opsi pendanaan pertama.
- Tidak ada ukuran atau keadaan memuat/kosong.

## Catatan

- Aksesibilitas: ikon `Landmark`, `Info`, `Lock`, `ArrowRight` bertanda `aria-hidden`; `FinancingHint` memakai `role="note"`; tautan `ManagedByNote` punya cincin fokus `ob-act-fill`.
- Multi bahasa: semua teks lewat `t()`/`tk()`; kalimat `FinancingHint` dirender dengan `Trans` (bagian `<b>` tebal), satu kalimat utuh per kombinasi, jangan dirangkai dari potongan. `managedByLabel` memakai kamus per `module` (konteks `menu`), bukan `label` server, agar ikut bahasa tampilan. Nama rekening dan kategori adalah data, tidak diterjemahkan.
- Bagian `section`/`tag` memakai fitur `Combobox` (lihat dokumen Combobox).
- Dokumen domain: `docs/module/cash-flow.md` bagian Pendanaan.
