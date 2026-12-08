# TutorialButton

![Pratinjau TutorialButton](../gambar/tutorial-button.png)

`TutorialButton` adalah tombol "Tutorial" untuk header halaman modul yang membuka dialog video panduan per peran; ini komponen domain (bukan di folder ui/shared) yang dipakai di 20 berkas halaman, dan `TutorialVideosLazy` dipakai di 2 berkas (termasuk dirinya sendiri di dalam dialog).

## Impor

```tsx
import { TutorialButton, TutorialVideosLazy } from '@/components/tutorial/tutorial-button';
```

## Kapan dipakai

- `TutorialButton`: di `action` `PageHeader` setiap halaman utama modul yang punya folder `resources/video/<slug>/`.
- `TutorialVideosLazy`: hanya bila video harus tampil inline di luar dialog (halaman `/panduan`, `pages/guide/components/article.tsx`). Memuat Remotion secara lazy.
- Jangan dipakai bila `slug` tidak terdaftar: komponen mengembalikan `null` (tidak ada tombol).

Menggantikan: tombol bantuan manual yang membuka modal sendiri.

## Props

`TutorialButton`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `slug` | `string` | - (wajib) | Nama folder `resources/video/<slug>/`; harus ada di `GUIDES` dan `TUTORIAL_LOADERS` (`@video/registry`). |
| `className` | `string` | - | Kelas tambahan untuk tombol (digabung dengan `BTN.secondary`). |

`TutorialVideosLazy` (`{ slug: string } & Omit<TutorialVideosProps, 'tutorials'>`):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `slug` | `string` | - (wajib) | Modul yang videonya dimuat; bila tidak ada di `TUTORIAL_LOADERS`, mengembalikan `null`. |
| `autoPlay` | `boolean` | `false` (di `TutorialVideos`) | Putar otomatis. |
| `fitViewport` | `boolean` | `false` (di `TutorialVideos`) | Sesuaikan ukuran pemutar dengan tinggi viewport. |
| `roleKeys` | `RoleKey[]` | sesuai peran pengguna login | Tab peran yang tampil. |
| `initial` | `string` | peran utama pengguna | Tab yang dibuka pertama (kunci peran atau `leading.key`). |
| `leading` | `LeadingTab` | - | Tab tambahan di depan tab peran: `{ key, label, meta, render }`. |

## Contoh

Pemakaian nyata: `resources/js/pages/dashboard.tsx:239` (`<TutorialButton slug="dashboard" />`) dan `resources/js/pages/guide/components/article.tsx:174` (`TutorialVideosLazy` dengan `roleKeys`, `initial`, `leading`).

Contoh minimal:

```tsx
<PageHeader
    title={t('Klien', { context: 'menu' })}
    action={<TutorialButton slug="clients" />}
/>
```

## Varian & keadaan

- Dialog belum pernah dibuka: Remotion belum diunduh (state `open` bernilai `null`, dialog tidak dipasang). Setelah dibuka, dialog tetap terpasang agar animasi tutup berjalan.
- Memuat: `TutorialVideosLazy` menampilkan `Skeleton` `aspect-video` selama bundel dimuat.
- Tombol memakai `Button variant="outline"` dengan ikon `CircleHelp`; dialog `size="4xl"` tanpa tombol tutup bawaan (`hideClose`), tombol tutup sendiri ber-`aria-label`.

## Catatan

- Aksesibilitas: tombol tutup memakai `aria-label={t('Tutup tutorial')}`; judul dialog lewat `DialogTitle`, deskripsi lewat `DialogDescription`.
- Multi bahasa: hanya kerangka dialog yang diterjemahkan ("Tutorial", judul `Tutorial {{module}}`, tautan panduan, "Tutup tutorial"). Isi video dan panduan tetap Bahasa Indonesia (keputusan K3); di EN/ZH dialog menambahkan "Panduan tersedia dalam Bahasa Indonesia." Judul modul memakai konteks `menu`.
- `JUDUL_MODUL` mendaftarkan judul panduan yang belum punya padanan di menu (`Notifikasi`, `Pengguna & Izin`) lewat `tk()` agar kamus memuatnya.
- Tautan "Baca panduan lengkap" menuju `/panduan/{slug}` (rute publik, tanpa prefiks perusahaan).
- Komponen ini mengambil `BTN` dan `SURFACE` dari kit `pages/invoices/components/ob.tsx`.
- Cache `React.lazy` disimpan per `slug`, jadi komponen tidak dibuat ulang tiap render.
- Jumlah berkas pemakai (di luar `tutorial-button.tsx`): `TutorialButton` 20 berkas, `TutorialVideosLazy` 2 berkas.
