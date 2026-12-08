# Avatar

![Pratinjau Avatar](../gambar/avatar.png)

Avatar bulat berbasis Radix yang menampilkan gambar pengguna, atau inisial bila gambar tidak ada atau gagal dimuat.

## Impor

```tsx
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
```

## Kapan dipakai

Pakai untuk wajah/inisial pengguna atau anggota. Jangan dipakai untuk logo bank (pakai `BankLogo`) atau ikon status.
Menggantikan: div inisial buatan sendiri.

## Props

`Avatar` (membungkus `@radix-ui/react-avatar` Root, dengan ref).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `className` | `string` | - | Digabung dengan `relative flex h-9 w-9 shrink-0 overflow-hidden rounded-full` (ukuran bawaan 36 px; ubah lewat `h-*`/`w-*`). |
| (lainnya) | `React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>` | - | Diteruskan ke Radix Avatar Root (mis. `asChild`) dan elemen `span`-nya. |

`AvatarImage` (Radix Image).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `className` | `string` | - | Digabung dengan `aspect-square h-full w-full object-cover`. |
| (lainnya) | `React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Image>` | - | Diteruskan ke Radix Image (`src`, `alt`, `onLoadingStatusChange`, dst.). |

`AvatarFallback` (Radix Fallback).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `className` | `string` | - | Digabung dengan `flex h-full w-full items-center justify-center rounded-full bg-ob-chip text-xs font-bold text-ob-ink-2`. |
| (lainnya) | `React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Fallback>` | - | Diteruskan ke Radix Fallback (mis. `delayMs`). |

## Contoh

Dari halaman yang ada, `resources/js/pages/admin/companies/index.tsx:323`:

```tsx
<Avatar key={member.id} className="h-8 w-8 ring-2 ring-ob-inner">
    <AvatarFallback className="text-[11px]">{initials(member.name)}</AvatarFallback>
</Avatar>
```

Contoh minimal:

```tsx
<Avatar>
    <AvatarImage src={user.avatar_url} alt={t('Foto {{name}}', { name: user.name })} />
    <AvatarFallback>{initials(user.name)}</AvatarFallback>
</Avatar>
```

## Varian & keadaan

Tidak ada varian. Ukuran diatur lewat `className`. Fallback tampil selama/ketika gambar tidak tersedia; `AvatarImage` boleh dihilangkan sama sekali (seperti contoh nyata di atas).

## Catatan

- Ukuran teks fallback `text-xs`; untuk avatar kecil timpa lewat `className` pada `AvatarFallback` (contoh nyata memakai `text-[11px]`).
- `alt` pada `AvatarImage` adalah teks tampil bagi pembaca layar: bungkus dengan `t()`. Inisial di fallback berasal dari data pengguna dan tidak diterjemahkan.
- Bila avatar murni dekoratif (mis. tumpukan wajah), bungkus dengan `aria-hidden`, seperti pada contoh nyata (`div aria-hidden="true"` di sekelilingnya).
- `resources/js/pages/invoices/index.tsx:552` memakai `<Avatar name=...>` yang BUKAN komponen ini (komponen lokal dengan prop `name`); komponen ini tidak punya prop `name`.
