# Skeleton

![Pratinjau Skeleton](../gambar/skeleton.png)

Blok placeholder berdenyut (`bg-ob-chip`, `rounded-xl`) yang menandai konten sedang dimuat.

## Impor

```tsx
import { Skeleton } from '@/components/ui/skeleton';
```

## Kapan dipakai

Pakai selagi data dimuat, dengan bentuk dan ukuran meniru konten akhir. Bukan pengganti `EmptyState` (data kosong).
Menggantikan: keadaan memuat buatan sendiri (div abu-abu manual).

## Props

`Skeleton` (fungsi biasa, tanpa ref) merender `<div>`.

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `className` | `string` | - | Digabung dengan `animate-pulse rounded-xl bg-ob-chip motion-reduce:animate-none`; atur ukuran lewat `h-*`/`w-*`. |
| (lainnya) | `React.HTMLAttributes<HTMLDivElement>` | - | Diteruskan ke `div`. |

## Contoh

Dari halaman yang ada, `resources/js/pages/group/components/aggregate-card.tsx:34`:

```tsx
<Skeleton className="h-10 w-80 max-w-full" />
<Skeleton className="h-3.5 w-72 max-w-full" />
```

Contoh minimal:

```tsx
<div className="flex flex-col gap-2">
    <Skeleton className="h-4 w-48" />
    <Skeleton className="h-4 w-32" />
</div>
```

## Varian & keadaan

Tidak ada varian. Tanpa ukuran bawaan: wajib beri `h-*` dan `w-*` (atau biarkan mengisi induk). Animasi mati bila pengguna memilih `prefers-reduced-motion` (`motion-reduce:animate-none`).

## Catatan

- Tidak punya atribut ARIA; beri `aria-busy` pada wadahnya bila perlu mengumumkan status memuat.
- Tidak menampilkan teks, jadi tidak ada urusan `t()`.
- `rounded-xl` bawaan; untuk bulat/pil timpa lewat `className` (mis. `rounded-full`).
