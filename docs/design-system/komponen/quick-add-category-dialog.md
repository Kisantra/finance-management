# QuickAddCategoryDialog

![Pratinjau QuickAddCategoryDialog](../gambar/quick-add-category-dialog.png)

Dialog kecil untuk menambah kategori transaksi (subkategori atau kategori utama) langsung dari formulir Catat Pemasukan/Pengeluaran tanpa meninggalkan halaman.

## Impor

```tsx
import { QuickAddCategoryDialog, type QuickAddCategoryResult } from '@/components/shared/quick-add-category-dialog';
import { quickAddParents } from '@/components/shared/financing';
```

## Kapan dipakai

Sebagai pintasan "+ buat baru" di pemilih kategori pemasukan/pengeluaran. Hanya bertipe `income`/`expense`; kategori Pendanaan tidak bisa dibuat di sini (`quickAddParents` membuang kategori utama Pendanaan dan kategori sistem). Dialog memanggil `POST /transaction-categories` sendiri; pemanggil cukup menyisipkan hasilnya ke daftar opsi.

## Props

`QuickAddCategoryDialog` (tipe props `Props`, tidak diekspor):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `open` | `boolean` | - (wajib) | Dialog terbuka. Saat ditutup, semua isian di-reset. |
| `onOpenChange` | `(open: boolean) => void` | - (wajib) | Diteruskan ke `Dialog`. |
| `type` | `'income' \| 'expense'` | - (wajib) | Tipe kategori yang dibuat; menentukan contoh placeholder dan isi `type` di request. |
| `parentOptions` | `Array<{ value: number; label: string }>` | - (wajib) | Daftar kategori utama untuk mode Subkategori; biasanya `quickAddParents(categories)`. |
| `onAdded` | `(result: QuickAddCategoryResult) => void` | - (wajib) | Dipanggil setelah server menerima kategori baru. |

`QuickAddCategoryResult`:

| Bidang | Tipe | Arti |
|--------|------|------|
| `id` | `number` | Id kategori baru. |
| `label` | `string` | Nama dari server. |
| `parentId` | `number \| null` | ID kategori utama; `null` untuk kategori utama. |
| `formattedLabel` | `string` | Label siap tampil di pemilih: sub diawali `↳ `, kategori utama apa adanya. |
| `isGroup` | `boolean` | `true` bila tanpa kategori utama. |

## Contoh

Pemakaian nyata, `resources/js/pages/bank-accounts/components/transaction-form-dialog.tsx:323`:

```tsx
<QuickAddCategoryDialog
    open={quickAddOpen}
    onOpenChange={setQuickAddOpen}
    type={isIncome ? 'income' : 'expense'}
    parentOptions={quickAddParents(categories)}
    onAdded={handleCategoryAdded}
/>
```

Contoh minimal:

```tsx
<QuickAddCategoryDialog
    open={open}
    onOpenChange={setOpen}
    type="expense"
    parentOptions={[{ value: 12, label: 'Biaya Operasional' }]}
    onAdded={(k) => { setCategoryId(k.id); setOpen(false); }}
/>
```

## Varian & keadaan

- Mode (pil di dalam dialog): `Subkategori` (bawaan; wajib memilih kategori utama lewat `Combobox`) atau `Kategori utama` (hanya nama; ada keterangan bahwa kategori utama tidak bisa dipilih langsung saat mencatat). Pindah mode menghapus galat.
- Validasi klien: nama kosong ("Nama kategori wajib diisi"), kategori utama belum dipilih pada mode Subkategori ("Pilih kategori utama"). Galat server (`errors.label`, `errors.parent_id`) ditampilkan pada field masing-masing; kegagalan jaringan: "Terjadi kesalahan jaringan" pada field nama.
- Menyimpan: tombol Tambah berubah "Menyimpan…" dan kedua tombol nonaktif.
- Enter di kolom nama menyimpan; kolom nama `autoFocus`.
- `parentOptions` kosong: `Combobox` menampilkan "Buat kategori utama terlebih dahulu."

## Catatan

- Membungkus `Dialog` (Radix) `size="sm"`, `Combobox`, `Input`, `Button`. Tidak ada props yang diteruskan dari elemen DOM.
- Request memakai `fetch` JSON dengan token CSRF dari `<meta name="csrf-token">` ke `companyUrl('/transaction-categories')`.
- Judul dialog memakai `DialogTitle`. Pemilihan mode memakai `SegmentedControl` dengan varian `pill`.
- Multi bahasa: semua label, placeholder, pesan galat klien lewat `t()`. Nama kategori yang diketik adalah data.
