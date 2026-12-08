# Button

![Pratinjau Button](../gambar/button.png)

Tombol berbentuk pil dengan varian aksi (primer, nada status, outline, ghost, link), ukuran, ikon, dan keadaan memuat.

## Impor

```tsx
import { Button, buttonVariants, type ButtonProps } from '@/components/ui/button';
```

## Kapan dipakai

Pakai untuk semua aksi klik. Satu aksen biru (`primary`) untuk aksi utama per tampilan. Untuk tautan navigasi yang ingin bergaya tombol pakai `asChild` dengan `<a>`/`Link` sebagai anak.
Menggantikan: `<button>` manual.

## Props

`Button` (`forwardRef<HTMLButtonElement>`).

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `variant` | `'primary' \| 'zinc' \| 'red' \| 'green' \| 'yellow' \| 'blue' \| 'outline' \| 'ghost' \| 'link' \| null` | `'primary'` | Gaya tombol. |
| `size` | `'sm' \| 'md' \| 'lg' \| 'xl' \| 'icon' \| 'icon-sm' \| null` | `'md'` | Ukuran. |
| `asChild` | `boolean` | `false` | Bila `true`, gaya dipasang ke satu elemen anak lewat Radix `Slot`; `loading`/`icon` diabaikan. |
| `loading` | `boolean` | - | Menampilkan spinner `Loader2` menggantikan ikon, dan menonaktifkan tombol. |
| `icon` | `React.ReactNode` | - | Ikon di depan teks, dibungkus `span h-4 w-4`. |
| `disabled` | `boolean` | - | Dari `ButtonHTMLAttributes`; efektifnya `disabled \|\| loading`. |
| `className` | `string` | - | Digabung dengan kelas varian. |
| (lainnya) | `React.ButtonHTMLAttributes<HTMLButtonElement>` | - | Diteruskan ke `<button>` (`type`, `onClick`, `aria-*`, dst.). |

Ekspor tambahan:

| Ekspor | Tipe | Arti |
|--------|------|------|
| `buttonVariants` | fungsi `cva` | String kelas dari `{ variant, size }`, untuk elemen yang bukan `Button`. |
| `ButtonProps` | interface | Tipe props di atas. |

## Contoh

Dari halaman yang ada, `resources/js/pages/clients/index.tsx:413`:

```tsx
<Button variant="primary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
    {t('Tambah Klien')}
</Button>
```

Contoh minimal (memuat), mengikuti `resources/js/pages/auth/forgot-password.tsx:47`:

```tsx
<Button type="submit" size="lg" loading={processing}>{t('Simpan')}</Button>
```

## Varian & keadaan

- Varian: `primary` dan `blue` sama (`bg-ob-act-fill`, teks putih); `zinc` dan `outline` sama (tepi `ob-line`, `bg-ob-card`); `red`/`green`/`yellow` memakai nada `ob-late`/`ob-pos`/`ob-wait` di atas latar tembus; `ghost` teks `ob-ink-2`; `link` tanpa tinggi/padding, `text-ob-act`, garis bawah saat hover.
- Ukuran: `sm` h-8, `md` h-10, `lg` h-11, `xl` h-12, `icon` 40x40 px, `icon-sm` 32x32 px.
- Disabled: `disabled:pointer-events-none disabled:opacity-50`. Memuat: spinner + tombol nonaktif.
- Fokus: cincin `ring-ob-act-fill` dengan offset `ob-page`.

## Catatan

- Tombol hanya-ikon (`size="icon"`/`"icon-sm"`) WAJIB diberi `aria-label={t('...')}` (contoh: `resources/js/pages/admin/companies/index.tsx:264`).
- Teks tombol dan `aria-label` lewat `t()`.
- Dengan `asChild`, ikon/spinner tidak ditaruh otomatis dan `loading` tidak menonaktifkan apa pun; letakkan sendiri di elemen anak (komentar di berkas).
- Tipe bawaan `<button>` HTML adalah `submit`: di dalam form beri `type="button"` untuk tombol non-kirim.
- `variant="link"` mengeset `h-auto p-0` sehingga ukuran `size` tidak mengubah tingginya.
