# Pagination

![Pratinjau Pagination](../gambar/pagination.png)

Navigasi halaman dengan ringkasan "Menampilkan X–Y dari Z data", tombol halaman pertama/sebelumnya/berikutnya/terakhir, dan nomor halaman beringkas.

## Impor

```tsx
import { Pagination } from '@/components/shared/pagination';
```

## Kapan dipakai

Di bawah daftar/tabel yang dipaginasi server. Terima objek meta paginasi Laravel apa adanya. Bila `last_page <= 1` komponen mengembalikan `null` (tidak tampil).

Menggantikan: tombol halaman manual.

## Props

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `meta` | `PaginationMeta` | - (wajib) | Meta paginasi (lihat di bawah). |
| `onPageChange` | `(page: number) => void` | - (wajib) | Dipanggil dengan nomor halaman tujuan. |
| `className` | `string` (opsional) | - | Kelas tambahan pada pembungkus. |

`PaginationMeta` (tipe tidak diekspor):

| Bidang | Tipe | Arti |
|--------|------|------|
| `current_page` | `number` | Halaman aktif. |
| `last_page` | `number` | Halaman terakhir. |
| `per_page` | `number` | Jumlah per halaman (tidak dipakai komponen). |
| `total` | `number` | Total data. |
| `from` | `number \| null` | Nomor data pertama di halaman ini. |
| `to` | `number \| null` | Nomor data terakhir di halaman ini. |

## Contoh

Pemakaian nyata, `resources/js/pages/cash-flow/all.tsx:437`:

```tsx
<Pagination meta={pagination} onPageChange={(page) => apply({ page })} />
```

Contoh minimal:

```tsx
<Pagination meta={items} onPageChange={(page) => router.get(url, { page }, { preserveState: true })} />
```

## Varian & keadaan

- `last_page <= 1`: tidak merender apa pun.
- Nomor halaman: sampai 7 halaman semuanya tampil; lebih dari itu diringkas dengan `…` (awal: 1–5 … akhir; akhir: 1 … 5 halaman terakhir; tengah: 1 … sekitar halaman aktif … akhir).
- Tombol pertama/sebelumnya nonaktif di halaman 1; berikutnya/terakhir nonaktif di halaman terakhir.
- Halaman aktif bergaya `bg-ob-invert`; di layar sempit kontrol di atas, ringkasan di bawah (kolom), `sm:` ke atas berdampingan.
- Bila `from`/`to` null, ringkasan menjadi "Total {{count}} data".

## Catatan

- Aksesibilitas: tombol ikon punya `aria-label` (`Halaman pertama`, `Halaman sebelumnya`, `Halaman berikutnya`, `Halaman terakhir`); halaman aktif `aria-current="page"`; tombol nomor halaman tidak punya `aria-label` (angkanya sendiri). Cincin fokus `ob-act-fill`.
- Multi bahasa: ringkasan memakai `Trans` dengan jamak (`{{count}}`), label aria lewat `t()`.
- Selisih dengan katalog di `.claude/CLAUDE.md`: katalog menulis props `currentPage`, `lastPage`, `perPage`, `total`; kode sebenarnya memakai `meta` (objek `current_page`, `last_page`, ...) dan `onPageChange`. Kode yang benar.
