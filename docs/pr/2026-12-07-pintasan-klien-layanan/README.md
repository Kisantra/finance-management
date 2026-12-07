# Pintasan layanan & klien per baris di editor invoice

Dua pintasan agar pengisi invoice tidak perlu meninggalkan editor (dan kehilangan isian) hanya untuk menambah master data:

1. **Simpan sebagai layanan baru** — di popover katalog 🔍 tiap baris item. Nama awal = teks yang dicari (atau nama yang sudah diketik di baris), harga awal = harga baris (dibulatkan ke Rupiah), pilih **Kategori**, simpan. Layanan masuk Master Data › Layanan, langsung muncul di katalog & saran nama semua baris tanpa muat ulang, dan baris itu terisi nama + harga. Hanya tampil untuk pengguna dengan izin `create services` **dan** `view services`.
2. **Buat klien baru** — di pemilih klien per baris pada mode **Tagih ke beberapa klien**. Memakai dialog *Klien baru* yang sama dengan pintasan klien kepala invoice; klien baru hanya mengisi baris yang memicu (kepala invoice dan baris lain tidak berubah). Hanya untuk `create clients` + `view clients`.

Tidak ada migrasi dan tidak ada izin baru. `POST /services` kini menjawab JSON (201 + layanan) bila diminta JSON; Master Data › Layanan tetap memakai kunjungan Inertia (redirect + toast). Bukti pengujian: [`docs/qa/2026-12-07-pintasan-klien-layanan`](../../qa/2026-12-07-pintasan-klien-layanan/README.md). Dokumentasi modul: [`docs/module/invoices.md`](../../module/invoices.md), [`docs/module/services.md`](../../module/services.md).

Semua tangkapan layar memakai data contoh ("Contoh Jasa …", "Contoh Klien …").

---

## Sebelum → sesudah

**Sebelum** — popover katalog hanya memilih layanan yang sudah ada; layanan baru harus dibuat di Master Data lebih dulu.

![Sebelum: popover katalog tanpa pintasan](screens/01-sebelum-katalog.webp)

**Sesudah** — baris **Simpan sebagai layanan baru** di bawah daftar (teks cari ikut ditampilkan), lalu dialog *Layanan baru*:

| Popover katalog | Dialog Layanan baru |
|---|---|
| ![Sesudah: popover dengan pintasan Simpan sebagai layanan baru](screens/03-sesudah-katalog.webp) | ![Sesudah: dialog Layanan baru dengan nama dari teks cari dan kategori terpilih](screens/04-sesudah-dialog-layanan.webp) |

**Sebelum** — pemilih klien per baris (mode banyak klien) hanya daftar klien yang sudah ada.

![Sebelum: pemilih klien per baris tanpa Buat klien baru](screens/02-sebelum-klien-baris.webp)

**Sesudah** — **+ Buat klien baru** di akhir daftar, dialog *Klien baru*, lalu klien terpilih di baris pemicu saja:

| Pemilih klien baris | Dialog Klien baru | Hasil |
|---|---|---|
| ![Sesudah: pemilih klien baris dengan Buat klien baru](screens/05-sesudah-klien-baris.webp) | ![Sesudah: dialog Klien baru dari baris](screens/06-sesudah-dialog-klien.webp) | ![Sesudah: baris 2 memakai klien baru, baris 1 tetap](screens/07-sesudah-baris-terisi.webp) |

---

## Yang berubah

- `resources/js/pages/invoices/components/quick-service-dialog.tsx` (baru): dialog nama, kategori (`serviceTypes` dari server), harga; Enter/submit di dialog tidak ikut mengirim form invoice.
- `resources/js/pages/invoices/create.tsx`: `CatalogPicker` punya baris pintasan; pemilih klien baris menerima `create`; `QuickClientDialog` dibagi dua asal (kepala/baris); layanan baru ditambahkan ke daftar editor tanpa muat ulang.
- `ServiceController::store`: jawaban JSON untuk fetch; `InvoiceController::formOptions` mengirim `serviceTypes`.
- Terjemahan en/zh untuk teks baru.

## Hasil QA singkat

20 test case, 20 lolos; satu cacat ditemukan dan diperbaiki sebelum PR ini (`c122d91`): pintasan layanan tampil untuk izin `create services` tanpa `view services` sehingga Simpan berujung 403 — syaratnya kini sama dengan pintasan klien. Tes otomatis Service/Client/Invoice controller: 81 lulus.

Catatan untuk peninjau (bukan cacat fitur ini): nama layanan boleh kembar (tidak ada aturan unik, juga di Master Data), dan harga baris bersen (mis. 2.500.000,60) menjadi harga katalog yang dibulatkan (2.500.001) setelah layanan disimpan.
