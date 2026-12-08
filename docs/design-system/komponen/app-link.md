# AppLink

![Pratinjau AppLink](../gambar/app-link.png)

`AppLink` adalah `<Link>` Inertia yang otomatis memberi prefiks `/c/{slug}` perusahaan aktif pada `href`; ini komponen domain (bukan di folder ui/shared) yang dipakai di 10 berkas.

## Impor

```tsx
import { AppLink } from '@/components/app-link';
```

## Kapan dipakai

- Setiap tautan internal ke halaman modul (`/invoices`, `/settings/company`, `/admin/users`, dst.): tulis path tanpa prefiks, `AppLink` yang menambahkannya.
- Jangan dipakai untuk path central (login, panduan, dst.): dibiarkan apa adanya oleh `isCentralPath`, jadi memakai `Link` biasa atau `AppLink` sama saja.
- Jangan menulis literal `/c/{slug}/...` sendiri.

Menggantikan: `<a href>` biasa dan `<Link>` Inertia langsung untuk tautan modul. Untuk navigasi imperatif (`router.visit`) pakai `companyUrl()` dari `@/lib/company`.

## Props

Tipe: `Omit<React.ComponentProps<typeof Link>, 'href'> & { href: string }`.

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `href` | `string` | - (wajib) | Path tanpa prefiks perusahaan; bila bukan path central, dibungkus `companyUrl(href)`. |
| (sisanya) | `React.ComponentProps<typeof Link>` tanpa `href` | - | Diteruskan apa adanya ke `Link` dari `@inertiajs/react` (`className`, `onClick`, `preserveScroll`, `role`, dst.). |

## Contoh

Pemakaian nyata: `resources/js/layouts/header.tsx:220`:

```tsx
<AppLink href={crumb.href} className="shrink-0 font-medium text-ob-ink-3 hover:text-ob-ink">
```

Contoh minimal:

```tsx
<AppLink href="/invoices" className="text-ob-act hover:underline">
    {t('Buka Invoice')}
</AppLink>
```

## Varian & keadaan

Tidak ada varian; gaya sepenuhnya dari `className` pemanggil. Tautan ke path central tidak diberi prefiks.

## Catatan

- Prefiks sengaja EKSPLISIT di `href` yang dirender (bukan lewat interceptor router): browser memakai atribut `href` untuk klik-tengah, "buka di tab baru", dan "salin tautan", jadi prefiks harus sudah ada saat render.
- Multi bahasa: tidak ada teks internal; teks tautan dari pemanggil harus lewat `t()`.
- `WidgetLink` (`components/dashboard/widget.tsx`) dibangun di atas `AppLink`.
- Jumlah berkas pemakai (di luar `app-link.tsx`): 10 berkas.
