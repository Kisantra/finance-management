# Badge

![Pratinjau Badge](../gambar/badge.png)

Lencana bulat kecil untuk label status atau kategori, dengan nada warna per makna (satu hue satu makna).

## Impor

```tsx
import { Badge, badgeVariants, type BadgeProps } from '@/components/ui/badge';
```

## Kapan dipakai

Pakai untuk status/kategori ringkas (Lunas, Sedang dibuka, jumlah filter aktif). Bukan tombol dan bukan tag yang bisa diklik. Untuk penanda kategori Pendanaan pakai `FinancingBadge` (`@/components/shared/financing`).
Menggantikan: `<span>` status buatan sendiri dengan kelas warna manual.

## Props

`Badge` merender `<div>`.

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `variant` | `'default' \| 'secondary' \| 'blue' \| 'green' \| 'emerald' \| 'yellow' \| 'orange' \| 'red' \| 'purple' \| 'zinc' \| 'outline' \| null` | `'default'` | Nada warna. |
| `size` | `'sm' \| 'md' \| 'lg' \| null` | `'md'` | Ukuran. |
| `className` | `string` | - | Digabung dengan kelas varian. |
| (lainnya) | `React.HTMLAttributes<HTMLDivElement>` | - | Diteruskan ke `div`. |

Ekspor tambahan:

| Ekspor | Tipe | Arti |
|--------|------|------|
| `badgeVariants` | fungsi `cva` | Menghasilkan string kelas dari `{ variant, size }`; untuk elemen non-`div` yang perlu gaya lencana. |
| `BadgeProps` | interface | `React.HTMLAttributes<HTMLDivElement>` + `VariantProps<typeof badgeVariants>`. |

## Contoh

Dari halaman yang ada, `resources/js/pages/admin/companies/index.tsx:246`:

```tsx
<Badge variant={status.variant}>{t(status.label)}</Badge>
{company.is_current && <Badge variant="outline">{t('Sedang dibuka')}</Badge>}
```

Contoh minimal:

```tsx
<Badge variant="green" size="sm">{t('Lunas')}</Badge>
```

## Varian & keadaan

| Varian | Tampilan (token) |
|--------|------------------|
| `default`, `secondary`, `zinc` | `bg-ob-chip text-ob-ink-2` (netral) |
| `blue` | `bg-ob-act/12 text-ob-act` |
| `green`, `emerald` | `bg-ob-pos/12 text-ob-pos` |
| `yellow` | `bg-ob-wait/12 text-ob-wait` |
| `orange` | `bg-ob-neg/12 text-ob-neg` |
| `red` | `bg-ob-late/12 text-ob-late` |
| `purple` | netral (ungu tidak dipakai di Obsidian) |
| `outline` | tepi `border-ob-line`, latar transparan |

Ukuran: `sm` (`px-2 py-0.5 text-xs`), `md` (`px-2.5 py-0.5 text-xs`), `lg` (`px-3 py-1 text-sm`). Tidak ada keadaan disabled/error/memuat.

## Catatan

- Teks lencana harus lewat `t()`; bila label berasal dari peta status, simpan dengan `tk()` dan render `t()`.
- Komponen berupa `div` (bukan `span`): jangan ditaruh di dalam `<p>`/`<button>` tanpa memeriksa HTML-nya valid.
- `purple` sengaja jatuh ke netral (komentar di berkas); `green` dan `emerald` tampil sama.
- Tidak ada atribut ARIA otomatis; makna warna jangan jadi satu-satunya penanda, selalu sertakan teks.
