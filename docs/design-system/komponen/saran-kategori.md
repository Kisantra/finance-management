# SaranKategori

![Pratinjau SaranKategori](../gambar/saran-kategori.png)

Kartu saran kategori di bawah Deskripsi dialog Catat Pemasukan/Pengeluaran, memakai riwayat transaksi lama lebih dulu dan AI bila riwayat tidak cukup.

## Impor

```tsx
import { SaranKategori, jalurKategori } from '@/components/shared/saran-kategori';
```

## Kapan dipakai

Di dialog pencatatan transaksi, tepat di bawah Deskripsi. Saran diminta ke server (`POST /bank-transactions/saran-kategori`, `SaranKategoriService`) setelah satu detik tanpa perubahan. Pilihan pengguna tidak pernah ditimpa sendiri; saran baru dipakai bila pengguna menekan "Pakai".

`jalurKategori` dipakai juga untuk memberi label "Kategori utama › Subkategori" pada kartu Baca struk.

## Props

`SaranKategori` (tipe props `Props`, tidak diekspor):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `browse` | boolean | false | Di direktori kategori, buka hasil yang ada atau buat dan buka usulan tanpa mencatat transaksi. |
| `tipe` | `'credit' \| 'debit'` | - (wajib) | Arah transaksi; dikirim sebagai `transaction_type`. |
| `deskripsi` | `string` | - (wajib) | Isi kolom Deskripsi (dipangkas; minimal 3 karakter agar diminta). |
| `jumlah` | `number` | - (wajib) | Nominal, ikut terkirim apa adanya saat diminta. |
| `kategoriId` | `number \| null` | - (wajib) | Kategori terpilih; saran yang sama dengan ini disembunyikan. |
| `opsi` | `OpsiKategori[]` | - (wajib) | Opsi pemilih yang sama dengan Combobox: induk (`disabled`) lalu anak berawalan "↳ ". |
| `onOpsi` | (opsi: OpsiKategori[]) => void | wajib | Memperbarui pilihan setelah pembuatan. |
| `onSaran` | (id: number atau null) => void | wajib | Mengingat pilihan yang disarankan. |
| `onPakai` | `(kategoriId: number) => void` | - (wajib) | Dipanggil saat tombol "Pakai" ditekan. |

`OpsiKategori` (tidak diekspor): `{ value: number; label: string; disabled?: boolean }`.

Helper:

| Ekspor | Tanda tangan | Arti |
|--------|--------------|------|
| `jalurKategori` | `(opsi: OpsiKategori[], id: number) => string \| null` | Label "Kategori utama › Subkategori" untuk `id` dari opsi pemilih (awalan "↳ " dibuang); tanpa induk hanya nama; `null` bila tidak ditemukan. |

## Contoh

Pemakaian nyata, `resources/js/pages/bank-accounts/components/transaction-form-dialog.tsx:296`:

```tsx
<SaranKategori
    tipe={type}
    deskripsi={data.description}
    jumlah={data.amount}
    kategoriId={data.category_id}
    opsi={categories}
    onSaran={setSuggestedId}
    onOpsi={setCategories}
    onPakai={(id) => setData('category_id', id)}
/>
```

Contoh minimal:

```tsx
<SaranKategori tipe="debit" deskripsi={desc} jumlah={amount} kategoriId={catId} opsi={opsi} onSaran={setSuggestedId} onOpsi={setCategories} onPakai={setCatId} />
```

## Varian & keadaan

Tahap yang sudah selesai ditunjukkan dengan persentase dan langkah aktif dengan teks. **Pakai** memilih kategori yang sudah ada. **Buat & gunakan** menambahkan kategori setelah persetujuan. Mengetik ulang membatalkan permintaan sebelumnya. Pesan kegagalan tidak menghalangi pengisian manual. Lihat [mekanisme AI](../../module/ai.md#asisten-kategori).
