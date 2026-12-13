# DataTable

![Pratinjau DataTable](../gambar/data-table.png)

Tabel data berbasis `@tanstack/react-table` dengan pengurutan dan paginasi dari server, kerangka memuat, dan pesan kosong.

## Impor

```tsx
import { DataTable, type ColumnDef } from '@/components/shared/data-table';
```

## Kapan dipakai

- Daftar sederhana dengan kolom tetap yang diurutkan/dipaginasi di server (`manualSorting`, `manualPagination` selalu aktif).
- Jangan dipakai untuk tabel dengan baris yang sangat khusus (baris bisa dibuka, kelompok); beberapa halaman menulis tabel sendiri.

Menggantikan: `<table>` manual untuk data tabular biasa.

## Props

`DataTable<TData>` (generik atas tipe baris).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `columns` | `ColumnDef<TData, unknown>[]` | - (wajib) | Definisi kolom TanStack. |
| `data` | `TData[]` | - (wajib) | Baris data. |
| `loading` | `boolean` | `false` | Menampilkan 5 baris kerangka (`Skeleton`) menggantikan baris data. |
| `pagination` | `PaginationMeta` | - | Metadata paginasi server. Paginasi hanya tampil bila `pagination` dan `onPageChange` keduanya diberikan. |
| `sorting` | `SortingState` | `[]` | Status pengurutan terkendali. |
| `onSortingChange` | `(sorting: SortingState) => void` | - | Dipanggil saat kepala kolom diklik; tanpa ini kolom tidak bisa diurutkan. |
| `onPageChange` | `(page: number) => void` | - | Dipanggil saat halaman berganti. |
| `emptyMessage` | `string` | `t('Tidak ada data.')` | Teks saat tidak ada baris. |
| `getRowClassName` | `(row: TData) => string \| undefined` | - | Kelas tambahan per baris, mis. menyorot baris terpilih (`(u) => u.id === dipilih ? 'bg-ob-inner' : undefined`). |
| `className` | `string` | - | Kelas tambahan pada pembungkus. |

Bentuk `PaginationMeta` (tipe tidak diekspor): `{ current_page: number; last_page: number; per_page: number; total: number; from: number | null; to: number | null }`.

Ekspor tambahan: `ColumnDef` (tipe, diekspor ulang dari `@tanstack/react-table`).

## Contoh

Dari kode nyata, `resources/js/pages/settings/pdf-templates/index.tsx:285`:

```tsx
<DataTable columns={columns} data={templates} />
```

Minimal dengan pengurutan dan paginasi server:

```tsx
const columns: ColumnDef<Baris, unknown>[] = [
    { accessorKey: 'name', header: t('Nama') },
];

<DataTable
    columns={columns}
    data={rows.data}
    sorting={sorting}
    onSortingChange={setSorting}
    pagination={rows}
    onPageChange={(page) => router.get(url, { page })}
/>
```

## Varian & keadaan

- Memuat: 5 baris kerangka, `aria-busy` pada `tbody`, teks `sr-only` "Memuat..." di baris pertama.
- Kosong: satu baris dengan `emptyMessage`.
- Terurut: kepala kolom mendapat `aria-sort` (`ascending`/`descending`/`none`) dan ikon panah; kolom yang tidak bisa diurutkan tidak punya `aria-sort`.
- Pembungkus tabel `overflow-x-auto` untuk layar sempit.

## Catatan

- Membungkus `@tanstack/react-table` (`useReactTable`, `getCoreRowModel`, `flexRender`); opsi lain pustaka tidak diteruskan.
- Pengurutan dan paginasi bersifat manual: komponen tidak mengurutkan atau memotong data; pemanggil mengambil data baru dari server.
- Aksesibilitas: kolom yang bisa diurutkan berisi tombol (`SortHeaderButton`) di dalam `th`, jadi bisa difokus dan diurutkan dengan Enter/Spasi; `th` membawa `aria-sort`. Tabel kustom bisa memakai `SortHeaderButton` yang sama (`import { SortHeaderButton } from '@/components/shared/data-table'`; props `sorted`, `onClick`, `children`) di dalam `<th aria-sort=... className="p-0">`.
- Multi bahasa: `emptyMessage` bawaan dan "Memuat..." lewat `t()`; judul kolom (`header:`) ikut dipindai pemindai i18n, tulis dengan `t()`/`tk()`.
- `colSpan` baris kosong/kerangka memakai `columns.length`.
- Untuk pratinjau dokumen dengan sel gabungan, impor `DocumentTable` dari modul yang sama. Berikan `width` dalam piksel atau `"100%"` serta struktur baris sebagai `children`. Kolom memakai tata letak tetap untuk menjaga ukuran sel saat zoom. Gunakan `DataTable` untuk daftar data yang perlu pengurutan atau paginasi.
