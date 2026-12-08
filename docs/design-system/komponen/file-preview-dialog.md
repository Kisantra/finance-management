# FilePreviewDialog

![Pratinjau FilePreviewDialog](../gambar/file-preview-dialog.png)

Dialog pratinjau lampiran: gambar dengan zoom mengikuti kursor, PDF dalam iframe, atau tautan buka tab baru untuk jenis lain.

## Impor

```tsx
import {
    FilePreviewDialog,
    AttachmentPreviewButton,
    isImageFilename,
    isPdfFilename,
} from '@/components/shared/file-preview-dialog';
```

## Kapan dipakai

- `FilePreviewDialog`: saat Anda sudah punya state buka/tutup sendiri dan URL lampiran.
- `AttachmentPreviewButton`: pengganti langsung tautan lampiran; tombol kecil dengan ikon klip yang membuka pratinjau.
- Jangan dipakai untuk memilih/mengunggah berkas (pakai `FileUpload`).

Menggantikan: `<a href={url} target="_blank">` untuk lampiran.

## Props

`FilePreviewDialog`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `open` | `boolean` | - (wajib) | Dialog terbuka atau tidak. |
| `onOpenChange` | `(open: boolean) => void` | - (wajib) | Dipanggil saat dialog ditutup/dibuka. |
| `fileName` | `string` | - (wajib) | Nama berkas; dipakai sebagai judul dan untuk menentukan jenis dari ekstensi. |
| `fileUrl` | `string` | - (wajib) | URL berkas (URL server atau object URL). |

`AttachmentPreviewButton`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `url` | `string` | - (wajib) | URL lampiran. |
| `name` | `string \| null` | - | Nama berkas; bila kosong dipakai `label`. |
| `label` | `string` | `t('Lampiran')` | Teks tombol (juga nama berkas cadangan). |
| `className` | `string` | gaya tautan kecil (`mt-1 inline-flex ... text-xs text-ob-act`) | Menggantikan seluruh kelas tombol. |
| `iconSize` | `string` | `'w-3 h-3'` | Kelas ukuran ikon klip. |

Helper:

| Ekspor | Tanda tangan | Arti |
|--------|--------------|------|
| `isImageFilename` | `(name: string) => boolean` | Benar untuk ekstensi `jpg, jpeg, png, gif, webp, bmp` (tidak peka huruf besar). |
| `isPdfFilename` | `(name: string) => boolean` | Benar untuk ekstensi `pdf`. |

## Contoh

Dari kode nyata, `resources/js/pages/bank-accounts/components/payments-tab.tsx:308`:

```tsx
<AttachmentPreviewButton
    url={row.attachment_url}
    name={row.attachment_name}
/>
```

`FilePreviewDialog` langsung: `resources/js/pages/reimbursements/components/reimbursement-drawer.tsx:411`.

Minimal:

```tsx
<AttachmentPreviewButton url={url} name="struk.pdf" label={t('Lihat struk')} />
```

## Varian & keadaan

- Gambar: zoom 1x sampai 5x; klik beralih antara 2,5x dan 1x, roda mouse mengubah zoom, tombol Perkecil/Perbesar bertambah 0,5x, tampilan persen di tengah.
- PDF: iframe tinggi `70vh`.
- Jenis lain: kartu putus-putus "Pratinjau tidak tersedia untuk jenis file ini." dengan tautan buka tab baru.
- Header selalu memuat tautan "Buka tab baru" ke `fileUrl`. Dialog berukuran `4xl`.

## Catatan

- Jenis ditentukan dari ekstensi `fileName`, bukan dari tipe MIME; `fileName` tanpa ekstensi yang benar jatuh ke kartu "tidak tersedia".
- Dibangun di atas `Dialog` (Radix). Tombol zoom punya `aria-label` (`Perkecil`, `Perbesar`); iframe PDF berjudul `Pratinjau PDF`; gambar beralt `Pratinjau`.
- Multi bahasa: semua teks tetap lewat `t()`; `fileName` adalah data pengguna dan tidak diterjemahkan.
- Pendengar roda dipasang manual dengan `passive: false` agar `preventDefault` bekerja; gulir halaman tertahan selama kursor di atas gambar.
- `AttachmentPreviewButton` memasang `FilePreviewDialog` sendiri, jadi satu tombol = satu dialog.
