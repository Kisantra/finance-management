# PageHeader

![Pratinjau PageHeader](../gambar/page-header.png)

Header halaman Obsidian berisi judul 26/600 tanpa gradient, deskripsi opsional, dan slot aksi di kanan.

## Impor

```tsx
import { PageHeader } from '@/components/shared/page-header';
```

## Kapan dipakai

Wajib di semua halaman utama (juga dipakai di halaman auth). Satu `PageHeader` per halaman; judul halaman modul memakai konteks `menu`.

Menggantikan: `<h1>` + deskripsi + tombol aksi yang ditata manual.

## Props

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `title` | `string` | - (wajib) | Judul halaman (`<h1>`). |
| `description` | `string` (opsional) | - | Keterangan di bawah judul (lebar maks `65ch`). |
| `action` | `React.ReactNode` (opsional) | - | Slot aksi di kanan (tombol, `TutorialButton`, dst.). |
| `className` | `string` (opsional) | - | Kelas tambahan pada pembungkus. |

## Contoh

Pemakaian nyata, `resources/js/pages/clients/index.tsx:407`:

```tsx
<PageHeader
    title={t('Klien', { context: 'menu' })}
    description={t('Kelola data klien dan informasi kontak')}
    action={<Button variant="primary" size="sm" ...>...</Button>}
/>
```

Contoh minimal:

```tsx
<PageHeader title={t('Layanan', { context: 'menu' })} description={t('Kelola daftar layanan')} />
```

## Varian & keadaan

Tidak ada varian. Pembungkus `flex flex-wrap`, sehingga `action` turun baris di layar sempit; `action` hanya dirender bila ada.

## Catatan

- Aksesibilitas: judul adalah satu-satunya `<h1>` halaman; jangan merender ganda.
- Multi bahasa: komponen tidak menerjemahkan; kirim `title`/`description` dari `t()`. Judul yang berupa nama modul wajib konteks `menu` (`t('Klien', { context: 'menu' })`).
- Tipe `title` dan `description` adalah `string`, bukan node.
