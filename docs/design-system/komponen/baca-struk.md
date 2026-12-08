# BacaStruk

![Pratinjau BacaStruk](../gambar/baca-struk.png)

Membaca foto/PDF struk yang baru dipilih di `FileUpload` dan menampilkan usulan isian formulir (tanggal, jumlah, penjual, keterangan, kategori) yang bisa diterapkan dengan satu tombol.

## Impor

```tsx
import { BacaStruk, type HasilStruk } from '@/components/shared/baca-struk';
```

## Kapan dipakai

- Di bawah `FileUpload` pada formulir pemasukan, pengeluaran, atau reimbursement, agar AI mengusulkan isian dari struk.
- Komponen hanya tampil bila fitur AI aktif untuk pengguna (prop bersama Inertia `aiAktif`); selain itu tidak merender apa pun. Jangan menulis pembacaan struk sendiri: semua panggilan AI lewat server (`AiGateway`).

## Props

`BacaStruk` (nama tipe props di berkas: `Props`, tidak diekspor):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `berkas` | `File \| null` | - (wajib) | Berkas yang baru dipilih; hanya `image/jpeg`, `image/png`, `application/pdf` yang bisa dibaca. |
| `kosong` | `boolean` | - (wajib) | Formulir belum diisi. `true` = dibaca otomatis begitu berkas dipilih; `false` = menampilkan tombol "Baca struk" agar biaya tidak terpakai tanpa sengaja. |
| `onIsi` | `(hasil: HasilStruk) => void` | - (wajib) | Dipanggil saat pengguna menekan "Isi ke formulir". |
| `untuk` | `'reimbursement' \| 'pemasukan' \| 'pengeluaran'` | - | Jenis formulir; dikirim ke server agar ikut memilih kategori. |
| `labelKategori` | `(kategori: string \| number) => string \| null` | - | Mengubah kategori hasil menjadi label untuk kartu; tanpa ini baris Kategori disembunyikan. |

Tipe `HasilStruk` (diekspor):

| Bidang | Tipe | Arti |
|--------|------|------|
| `terbaca` | `boolean` | Dokumen terbaca sebagai struk atau nota. |
| `jenis` | `string` | Jenis dokumen. |
| `tanggal` | `string \| null` | Tanggal struk. |
| `total` | `number \| null` | Rupiah bulat; `null` bila tidak terbaca atau bukan Rupiah. |
| `total_valas` | `number \| null` | Nominal bukan Rupiah; hanya ditampilkan, tidak diisikan. |
| `mata_uang` | `string \| null` | Kode mata uang. |
| `penjual` | `string \| null` | Nama penjual. |
| `keterangan` | `string \| null` | Keterangan. |
| `kategori` | `string \| number \| null` | Hanya bila `untuk` dikirim: kode reimbursement atau id kategori transaksi. |
| `keyakinan` | `'tinggi' \| 'sedang' \| 'rendah'` | Tingkat keyakinan pembacaan. |
| `catatan` | `string \| null` | Catatan tambahan dari pembaca. |

## Contoh

Dari kode nyata, `resources/js/pages/bank-accounts/components/transaction-form-dialog.tsx:222`:

```tsx
<BacaStruk
    berkas={data.attachment}
    kosong={data.amount === 0 && data.description.trim() === ''}
    untuk={isIncome ? 'pemasukan' : 'pengeluaran'}
    labelKategori={(k) => jalurKategori(categories, Number(k))}
    onIsi={(h) => { /* isi state formulir dari h */ }}
/>
```

Contoh lain: `resources/js/pages/reimbursements/components/reimbursement-form-sheet.tsx:175`.

Minimal:

```tsx
<FileUpload value={berkas} onChange={setBerkas} label={t('Lampiran Bukti')} />
<BacaStruk berkas={berkas} kosong={jumlah === 0} onIsi={(h) => setJumlah(h.total ?? jumlah)} />
```

## Varian & keadaan

- Tidak tampil: AI tidak aktif, `berkas` kosong atau bertipe lain, atau hasil sudah ditutup.
- Memuat: "Membaca struk…" dengan ikon berdenyut (`role="status"`).
- Belum dibaca (formulir sudah terisi): tombol "Baca struk" (`outline`, `sm`).
- Galat (jaringan/server): pesan abu-abu, tombol tidak muncul.
- Tidak terbaca sebagai struk: satu kalimat saran isi manual.
- Hasil: kartu "Terbaca dari struk" + lencana "Saran AI", daftar Tanggal/Jumlah/Penjual/Keterangan (+ Kategori bila ada `labelKategori`), nilai kosong = "tidak terbaca"; catatan; peringatan "Keyakinan rendah, periksa lagi." bila `keyakinan` rendah.
- Jumlah bukan Rupiah ditampilkan apa adanya dengan keterangan "tidak diisikan".
- Setelah "Isi ke formulir": kartu menampilkan konfirmasi "Formulir diisi dari struk. Periksa lagi sebelum menyimpan." dan tombol tutup hilang.

## Catatan

- Mengirim `POST` ke `companyUrl('/ai/baca-struk')` (`axios`, `FormData` dengan `berkas` dan `untuk`). Hasil dari berkas yang sudah diganti diabaikan.
- Efek pembacaan otomatis hanya bergantung pada `berkas` dan `bisa`; nilai `kosong` dibaca saat berkasnya berganti. Mengubah `kosong` saja tidak memicu baca ulang.
- `onIsi` hanya memberi data; pemanggil yang memutuskan kolom mana diisi. Berkas tetap disimpan formulir seperti biasa.
- Aksesibilitas: kartu hasil `role="status"` `aria-live="polite"`; tombol tutup `aria-label` "Tutup hasil baca struk"; ikon dekoratif `aria-hidden`.
- Multi bahasa: semua teks lewat `t()` dan `formatTanggal`; nama label di daftar (Tanggal, Jumlah, dst.) adalah kunci `t()`. Isi hasil (penjual, keterangan) adalah data dan tidak diterjemahkan.
- Prinsip proyek: angka dihitung server, AI hanya mengusulkan; pengguna wajib memeriksa sebelum menyimpan.
