# EmptyState

![Pratinjau EmptyState](../gambar/empty-state.png)

Menampilkan keadaan kosong berbingkai putus-putus: ikon opsional, judul, satu kalimat penjelas, dan paling banyak satu aksi.

## Impor

```tsx
import { EmptyState } from '@/components/shared/empty-state';
```

## Kapan dipakai

- Saat daftar, tab, atau kartu tidak punya data dan pengguna perlu tahu apa yang harus dilakukan berikutnya.
- Jangan dipakai di dalam `DataTable` (tabel itu punya `emptyMessage` sendiri) atau untuk keadaan memuat (pakai `Skeleton`).

Menggantikan: `div` teks "Tidak ada data" yang ditulis manual.

## Props

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `icon` | `React.ReactNode` | - | Ikon di tile `bg-ob-chip`; svg di dalamnya dipaksa 20 px. |
| `title` | `string` | - (wajib) | Judul (`h3`). |
| `description` | `string` | - | Kalimat penjelas, lebar maksimum `max-w-sm`. |
| `action` | `React.ReactNode` | - | Aksi tunggal (biasanya `Button`), diberi jarak atas. |
| `className` | `string` | - | Kelas tambahan pada pembungkus. |

## Contoh

Dari kode nyata, `resources/js/pages/bank-accounts/components/payments-tab.tsx:217`:

```tsx
<EmptyState
    icon={<Banknote className="w-7 h-7" />}
    title={t('Belum ada pembayaran')}
    description={t('Pembayaran invoice yang dialokasikan ke rekening ini akan muncul di sini.')}
/>
```

Minimal:

```tsx
<EmptyState
    title={t('Belum ada data')}
    action={<Button onClick={tambah}>{t('Tambah')}</Button>}
/>
```

## Varian & keadaan

- Tidak ada varian; setiap bagian opsional (`icon`, `description`, `action`) hanya dirender bila diberikan.
- Tepi `border-dashed border-ob-line-strong`, sudut `rounded-2xl`, padding `p-8`, isi terpusat.

## Catatan

- Aksesibilitas: judul adalah `h3`; pastikan hierarki judul halaman masuk akal.
- Multi bahasa: `title`, `description` berupa string, jadi bungkus dengan `t()` di pemanggil; komponen tidak menerjemahkan apa pun.
- Pedoman di komentar berkas: satu kalimat yang mengajarkan, maksimal satu aksi.
