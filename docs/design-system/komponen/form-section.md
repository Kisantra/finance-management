# FormSection

![Pratinjau FormSection](../gambar/form-section.png)

Judul bagian di dalam formulir (judul, deskripsi opsional, garis pemisah) yang membungkus field-nya.

## Impor

```tsx
import { FormSection } from '@/components/shared/form-section';
```

## Kapan dipakai

Untuk mengelompokkan field formulir/dialog panjang menjadi bagian bertajuk. Boleh dipakai sebagai judul saja, dengan field sebagai saudara (komentar di kode: `children` opsional).

Menggantikan: `<h3>/<h4>` + garis pemisah yang ditulis manual di formulir.

## Props

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `title` | `string` | - (wajib) | Judul bagian (`<h4>`). |
| `description` | `string` (opsional) | - | Keterangan kecil di bawah judul. |
| `children` | `React.ReactNode` (opsional) | - | Isi bagian (field). |
| `className` | `string` (opsional) | - | Kelas tambahan pada pembungkus (`space-y-4`). |

## Contoh

Pemakaian nyata, `resources/js/pages/feedbacks/index.tsx:278`:

```tsx
<FormSection title={t('Detail Masukan')} description={t('Jelaskan masalah, fitur, atau saran Anda')}>
    <SegmentedControl label={t('Tipe *')} ... />
</FormSection>
```

Contoh minimal:

```tsx
<FormSection title={t('Informasi Dasar')}>
    <Input label={t('Nama Klien *')} value={name} onChange={(e) => setName(e.target.value)} />
</FormSection>
```

Pemakaian sebagai kolom formulir: `resources/js/pages/clients/index.tsx:152`.

## Varian & keadaan

Tidak ada varian, ukuran, atau keadaan. `description` hanya dirender bila terisi.

## Catatan

- Aksesibilitas: judul dirender `<h4>` dengan `text-base font-semibold text-ob-ink`, garis bawah `border-ob-line`; tidak ada landmark atau `aria-*` tambahan.
- Multi bahasa: `title` dan `description` adalah `string` biasa; bungkus dengan `t()` dari pemanggil (komponen tidak menerjemahkan).
- Jangan menaruh `<h1>`-level di sini; judul halaman memakai `PageHeader`.
