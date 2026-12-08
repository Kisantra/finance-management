# SaranKategori

![Pratinjau SaranKategori](../gambar/saran-kategori.png)

Kartu saran kategori di bawah pemilih Kategori dialog Catat Pemasukan/Pengeluaran, memakai riwayat transaksi lama lebih dulu dan AI bila riwayat tidak cukup.

## Impor

```tsx
import { SaranKategori, jalurKategori } from '@/components/shared/saran-kategori';
```

## Kapan dipakai

Di dialog pencatatan transaksi, tepat di bawah `Combobox` kategori. Saran diminta ke server (`POST /bank-transactions/saran-kategori`, `SaranKategoriService`) setiap kali kolom Deskripsi ditinggalkan (`pemicu` bertambah). Pilihan pengguna tidak pernah ditimpa sendiri; saran baru dipakai bila pengguna menekan "Pakai".

`jalurKategori` dipakai juga untuk memberi label "Induk › Anak" pada kartu Baca struk.

## Props

`SaranKategori` (tipe props `Props`, tidak diekspor):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `tipe` | `'credit' \| 'debit'` | - (wajib) | Arah transaksi; dikirim sebagai `transaction_type`. |
| `deskripsi` | `string` | - (wajib) | Isi kolom Deskripsi (dipangkas; minimal 3 karakter agar diminta). |
| `jumlah` | `number` | - (wajib) | Nominal, ikut terkirim apa adanya saat diminta. |
| `kategoriId` | `number \| null` | - (wajib) | Kategori terpilih; saran yang sama dengan ini disembunyikan. |
| `opsi` | `OpsiKategori[]` | - (wajib) | Opsi pemilih yang sama dengan Combobox: induk (`disabled`) lalu anak berawalan "↳ ". |
| `pemicu` | `number` | - (wajib) | Penghitung; permintaan dikirim saat nilainya berubah (0 = belum pernah). |
| `onPakai` | `(kategoriId: number) => void` | - (wajib) | Dipanggil saat tombol "Pakai" ditekan. |

`OpsiKategori` (tidak diekspor): `{ value: number; label: string; disabled?: boolean }`.

Helper:

| Ekspor | Tanda tangan | Arti |
|--------|--------------|------|
| `jalurKategori` | `(opsi: OpsiKategori[], id: number) => string \| null` | Label "Induk › Anak" untuk `id` dari opsi pemilih (awalan "↳ " dibuang); tanpa induk hanya nama; `null` bila tidak ditemukan. |

## Contoh

Pemakaian nyata, `resources/js/pages/bank-accounts/components/transaction-form-dialog.tsx:296`:

```tsx
<SaranKategori
    tipe={type}
    deskripsi={data.description}
    jumlah={data.amount}
    kategoriId={data.category_id}
    opsi={categories}
    pemicu={pemicuSaran}
    onPakai={(id) => setData('category_id', id)}
/>
```

Contoh minimal:

```tsx
<SaranKategori tipe="debit" deskripsi={desc} jumlah={amount} kategoriId={catId} opsi={opsi} pemicu={picu} onPakai={setCatId} />
```

## Varian & keadaan

- Memuat: baris "Mencari saran kategori…" dengan ikon `Sparkles` berdenyut, `role="status"`.
- Saran dari riwayat: ikon `History`, badge "Dari riwayat", kalimat "Sama dengan {{count}} transaksi sebelumnya, mis. "{{contoh}}"."
- Saran AI: ikon `Sparkles`, badge "Saran AI", dan alasan dari server; bila keyakinan `rendah` ditambah "Keyakinan rendah, periksa lagi."
- Galat dari server tanpa saran: hanya teks galat redup. Kegagalan jaringan/izin/batas laju: tidak menampilkan apa pun (disengaja).
- Tidak tampil bila saran kosong, kategori tidak ditemukan di `opsi`, sudah ditutup (tombol X), atau sama dengan `kategoriId`.
- Deskripsi dikosongkan (kurang dari 3 karakter): saran lama dibuang; permintaan yang sama (tipe + deskripsi) tidak diulang.

## Catatan

- Aksesibilitas: kartu saran `role="status"` dengan `aria-live="polite"`; tombol tutup `aria-label` "Tutup saran" (ikon `X`).
- Multi bahasa: semua teks tetap lewat `t()`; `alasan` dari AI datang dari server apa adanya. Nama kategori adalah data.
- Efek permintaan sengaja hanya bergantung pada `pemicu` (komentar di kode); permintaan dibatalkan dengan `AbortController` saat efek dibersihkan.
- Memakai `axios` langsung ke `companyUrl('/bank-transactions/saran-kategori')`; fitur AI mengikuti sakelar dan izin di server (`docs/module/ai.md`).
- Badge dirender sebagai `<div>`, sehingga pembungkusnya `<div>` bukan `<p>`.
