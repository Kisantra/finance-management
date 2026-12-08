# LanguageSwitcher

![Pratinjau LanguageSwitcher](../gambar/language-switcher.png)

`LanguageSwitcher` adalah pemilih bahasa (Indonesia, English, Mandarin) berbentuk pil dropdown untuk header aplikasi dan halaman tamu; ini komponen domain (bukan di folder ui/shared) yang dipakai di 3 berkas (`layouts/header.tsx`, `layouts/auth-layout.tsx`, `pages/group/components/shell.tsx`).

## Impor

```tsx
import { LanguageSwitcher } from '@/components/language-switcher';
```

## Kapan dipakai

- Di header aplikasi dan layout halaman tamu (masuk, lupa/atur ulang kata sandi, verifikasi email). Satu komponen untuk keduanya.
- Jangan membuat pemilih bahasa baru; jangan memanggil `POST /language` sendiri.

Menggantikan: `<select>` bahasa manual dan tombol bendera buatan sendiri.

## Props

`LanguageSwitcherProps`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `className` | `string` | - | Ukuran dan latar pil pemicu (header: rel, halaman tamu: kartu). |
| `align` | `'start' \| 'end'` | `'end'` | Perataan panel dropdown terhadap pemicu. |
| `compact` | `boolean` | `false` | Sembunyikan ikon di bawah `sm` (header ponsel padat; kode bahasa tetap tampil). |

## Contoh

Pemakaian nyata: `resources/js/layouts/header.tsx:232`:

```tsx
<LanguageSwitcher compact className="h-11 bg-ob-rail px-4" />
```

Pemakaian lain: `resources/js/layouts/auth-layout.tsx:39`.

Contoh minimal:

```tsx
<LanguageSwitcher className="h-10 bg-ob-card px-3.5" />
```

## Varian & keadaan

- Tiga pilihan tetap: `id` (ID, Indonesia), `en` (EN, English), `zh` (ZH, 中文; atribut `lang="zh-CN"`).
- Saat mengganti: pemicu `disabled` dan ikon berubah jadi `Loader2` berputar sampai halaman dimuat ulang; bila permintaan gagal (`onError`), pemicu aktif kembali.
- Memilih bahasa yang sedang aktif tidak melakukan apa-apa.
- Item aktif bercetak tebal.

## Catatan

- Cara kerja: `router.post('/language', { locale })` dibalas 409 + `X-Inertia-Location`, yaitu muat ulang penuh, sehingga kamus bahasa baru dimuat sebelum render dan tidak ada sisa bahasa lama. Pilihan tamu ikut tersimpan ke akun saat masuk.
- Multi bahasa: nama bahasa ditulis dalam bahasanya sendiri (endonim) dan sengaja TIDAK diterjemahkan; yang diterjemahkan hanya `aria-label` ("Bahasa: {{language}}") dan judul panel ("Bahasa"). Bahasa aktif dibaca dari `bahasaAktif()` di `@/i18n`.
- Aksesibilitas: pemicu ber-`aria-label` yang memuat nama bahasa aktif; item membawa atribut `lang` masing-masing; fokus memakai cincin `ob-act-fill`.
- Dibangun dari `DropdownMenu`, `DropdownMenuRadioGroup`, `DropdownMenuRadioItem` (`@/components/ui/dropdown-menu`, pustaka Radix).
- Jumlah berkas pemakai (di luar `language-switcher.tsx`): 3 berkas.
