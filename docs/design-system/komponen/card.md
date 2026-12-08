# Card

![Pratinjau Card](../gambar/card.png)

Kartu Obsidian (radius 24, tepi 1 px, tanpa bayangan) beserta sub-komponen header, judul, deskripsi, isi, dan footer.

## Impor

```tsx
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
```

## Kapan dipakai

Pakai sebagai wadah isi halaman/panel. Untuk angka ringkasan pakai `StatsCard`; untuk modal pakai `Dialog`.
Menggantikan: `div` pembungkus dengan kelas `bg-ob-card rounded-3xl border` manual.

## Props

Semua sub-komponen adalah `forwardRef` dengan props `className` (digabung dengan kelas bawaan) dan atribut HTML elemennya.

| Ekspor | Elemen | Tipe props | Kelas bawaan |
|--------|--------|------------|--------------|
| `Card` | `div` | `React.HTMLAttributes<HTMLDivElement>` | `rounded-3xl border border-ob-line bg-ob-card text-ob-ink` |
| `CardHeader` | `div` | `React.HTMLAttributes<HTMLDivElement>` | `flex flex-col space-y-1.5 p-[22px]` |
| `CardTitle` | `h3` | `React.HTMLAttributes<HTMLHeadingElement>` | `text-base font-semibold text-ob-ink` |
| `CardDescription` | `p` | `React.HTMLAttributes<HTMLParagraphElement>` | `text-[13px] text-ob-ink-2` |
| `CardContent` | `div` | `React.HTMLAttributes<HTMLDivElement>` | `p-[22px] pt-0` |
| `CardFooter` | `div` | `React.HTMLAttributes<HTMLDivElement>` | `flex items-center p-[22px] pt-0` |

Tidak ada prop khusus selain `className` dan atribut HTML standar.

## Contoh

Dari halaman yang ada, `resources/js/pages/settings/claude.tsx:265`:

```tsx
<Card>
    <CardHeader>
        <h2 className="text-base font-semibold text-ob-ink">{t('Hubungkan Claude')}</h2>
        <CardDescription>{t('Tambahkan aplikasi ini sebagai konektor kustom di Claude, lalu izinkan aksesnya.')}</CardDescription>
    </CardHeader>
    <CardContent className="flex flex-col gap-6">{/* isi */}</CardContent>
</Card>
```

Contoh minimal:

```tsx
<Card>
    <CardHeader>
        <CardTitle>{t('Ringkasan')}</CardTitle>
        <CardDescription>{t('Data bulan ini.')}</CardDescription>
    </CardHeader>
    <CardContent>{/* isi */}</CardContent>
    <CardFooter><Button>{t('Simpan')}</Button></CardFooter>
</Card>
```

## Varian & keadaan

Tidak ada varian, ukuran, atau keadaan. Padding seragam 22 px; `CardContent` dan `CardFooter` tanpa padding atas agar menyambung dengan `CardHeader`. Bila tidak memakai `CardHeader`, atur padding sendiri lewat `className` (mis. `p-5`, seperti `resources/js/pages/cash-flow/components/cash-flow-stats.tsx:28`).

## Catatan

- `CardTitle` merender `h3`; contoh nyata di `claude.tsx` memakai `h2` manual. Sesuaikan level heading dengan struktur halaman.
- `CardTitle` dan `CardFooter` belum dipakai langsung di halaman mana pun saat dokumen ini ditulis, tetapi diekspor.
- Teks judul/deskripsi lewat `t()`.
- Tidak ada bayangan bawaan; jangan menambahkannya (permukaan berbayang hanya panel melayang seperti `PopoverContent`).
