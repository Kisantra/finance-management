# FileUpload

![Pratinjau FileUpload](../gambar/file-upload.png)

Area unggah satu berkas (seret-lepas, klik, atau tempel gambar dengan Ctrl+V) dengan validasi ukuran/format, chip berkas terpilih, dan pratinjau.

## Impor

```tsx
import { FileUpload } from '@/components/shared/file-upload';
```

## Kapan dipakai

- Semua unggah lampiran atau gambar, termasuk bukti transaksi dan struk.
- Hanya satu berkas per komponen (`multiple: false`).

Menggantikan: `<input type="file">` (dilarang).

## Props

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `value` | `File \| null` | - | Berkas yang baru dipilih (terkendali). |
| `onChange` | `(file: File \| null) => void` | - | Dipanggil dengan berkas terpilih, atau `null` saat dihapus. |
| `label` | `string` | - | Label di atas area. |
| `hint` | `string` | - | Petunjuk di bawah; disembunyikan bila ada galat. |
| `error` | `string` | - | Galat dari luar (mis. validasi server); didahulukan atas galat internal. |
| `accept` | `string[]` | `['.jpg', '.jpeg', '.png', '.pdf']` | Ekstensi yang diterima. Hanya `.jpg`, `.jpeg`, `.png`, `.pdf` yang dipetakan ke MIME; ekstensi lain diabaikan. |
| `maxSizeMb` | `number` | `5` | Batas ukuran dalam MB. |
| `existingFileName` | `string \| null` | - | Nama lampiran yang sudah tersimpan; bila ada dan `value` kosong, tampil chip lampiran lama. |
| `existingFileUrl` | `string \| null` | - | URL lampiran lama; bila ada, namanya menjadi tombol pratinjau. |
| `onRemoveExisting` | `() => void` | - | Bila diberikan, chip lampiran lama punya tombol hapus. |
| `disabled` | `boolean` | - | Menonaktifkan area (redup, tanpa interaksi) dan menonaktifkan tempel. |
| `className` | `string` | - | Kelas tambahan pada pembungkus. |

## Contoh

Dari kode nyata, `resources/js/pages/bank-accounts/components/transaction-form-dialog.tsx:157`:

```tsx
<FileUpload
    value={data.attachment}
    onChange={(f) => setData('attachment', f)}
    accept={['.pdf', '.jpg', '.jpeg', '.png']}
    maxSizeMb={5}
    error={errors.attachment}
/>
```

Lampiran lama dengan tombol hapus: `resources/js/pages/cash-flow/components/adjustment-dialog.tsx:255` (props `existingFileName`, `onRemoveExisting`).

Minimal:

```tsx
<FileUpload label={t('Lampiran Bukti')} value={berkas} onChange={setBerkas} hint={t('Opsional')} />
```

## Varian & keadaan

- Dropzone: tepi putus-putus; saat menyeret `border-ob-act-fill` dengan teks "Lepaskan file di sini..."; saat ada galat tepi `ob-late`; `disabled` redup dan tidak bisa diklik.
- Berkas terpilih: chip dengan nama (klik membuka `FilePreviewDialog`) dan tombol hapus (`aria-label` "Hapus pilihan").
- Lampiran lama: chip dengan nama (tombol bila ada `existingFileUrl`, teks biasa bila tidak) dan tombol hapus hanya bila `onRemoveExisting` ada (`aria-label` "Hapus lampiran").
- Galat internal: ukuran melebihi batas atau format tidak didukung, tampil bila `error` tidak diberikan.
- Petunjuk "Ctrl+V untuk menempel gambar" muncul saat kursor di atas dropzone, hanya bila `accept` memuat salah satu dari `.jpg`, `.jpeg`, `.png`.

## Catatan

- Membungkus `react-dropzone` (`useDropzone`); hanya `disabled`, `maxSize`, `accept`, dan `multiple: false` yang diatur; tidak ada prop dropzone lain yang diteruskan.
- Tempel (paste) dipasang di `document`: selama tidak ada `value`, tidak ada lampiran lama, dan tidak `disabled`, gambar dari papan klip diterima dan diberi nama `clipboard-<waktu>.<ekstensi>`. Dengan beberapa `FileUpload` kosong dalam satu halaman, tempelan masuk ke semuanya.
- Pratinjau berkas baru memakai object URL yang dicabut saat dialog ditutup.
- Komponen tidak meminta `accept` MIME selain peta di atas; `accept` dengan ekstensi di luar peta tidak membatasi apa pun dan bisa membuat daftar format tampil tanpa efek.
- Aksesibilitas: label dirender sebagai `<label>` tanpa `htmlFor` (tidak terhubung ke input unggah); dropzone dari `react-dropzone` bisa difokus dan memiliki cincin fokus.
- Multi bahasa: semua teks tetap lewat `t()`/`<Trans>`; nama berkas adalah data pengguna.
- Untuk membaca struk dengan AI setelah berkas dipilih, pasangkan dengan `BacaStruk`.
- Untuk panel ringkas, impor `FilePicker` dari modul yang sama. Berikan `accept` berupa string, `label` terjemahan, dan `onSelectFile(file)`. Tanpa `label`, picu pemilih dari `Button` lewat `ref.current?.click()`. Mode ini mereset pilihan setelah dibaca agar berkas yang sama bisa dipilih lagi. `accept` hanya memfilter dialog pemilihan. Validasi tetap dilakukan oleh pemanggil atau server.
