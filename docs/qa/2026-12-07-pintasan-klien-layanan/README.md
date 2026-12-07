# QA 7 Desember 2026 — Pintasan "Simpan sebagai layanan baru" & "Buat klien baru" per baris (editor invoice)

Pengujian berbasis bukti untuk dua pintasan di editor invoice (halaman Buat & Ubah Invoice): (1) popover katalog 🔍 per baris punya baris **+ Simpan sebagai layanan baru** (hanya untuk izin `create services`) yang membuka dialog *Layanan baru*, menyimpan lewat `POST /services` (JSON) dan mengisikan layanan ke baris; (2) pada mode **Tagih ke beberapa klien**, pemilih klien per baris punya **+ Buat klien baru** (satu `QuickClientDialog` bersama kepala invoice) yang hanya mengisi baris pemicu. Kode yang diuji: cabang `fitur/pintasan-klien-layanan` — `307be6d` (fitur) + `c122d91` (perbaikan BUG-01 hasil QA ini), belum di-push.

Cara membaca tabel (kolom **Lapisan**, status, kewajiban bukti) mengikuti [`docs/qa/README.md`](../README.md). PR terkait (sebelum → sesudah): [`docs/pr/2026-12-07-pintasan-klien-layanan`](../../pr/2026-12-07-pintasan-klien-layanan/README.md).

| Berkas | Isi |
|---|---|
| [`test-cases/pintasan-klien-layanan.md`](test-cases/pintasan-klien-layanan.md) | 20 test case (N/A/C) + hasil aktual + bukti layar per langkah |
| [`report/Laporan-QA-pintasan-klien-layanan.pdf`](report/Laporan-QA-pintasan-klien-layanan.pdf) | Laporan PDF (skor terhitung, ringkasan, BUG-01, hasil per case, kendala alat uji, catatan kejujuran, gambar tertanam) |
| [`manifests/pintasan-klien-layanan.json`](manifests/pintasan-klien-layanan.json) | Sumber laporan & skor (dibaca skrip skill `qa-evidence`) |
| `evidence/pintasan-klien-layanan/` | Tangkapan layar per langkah, lebar 420 px (JPEG) |

**Skor (dihitung dari manifest):** 20 dijalankan, 20 lolos, 1 gagal di percobaan pertama (A09, BUG-01), 1 bug diperbaiki, 0 belum diuji. Tes otomatis setelah perbaikan: `ServiceControllerTest` + `ClientControllerTest` + `InvoiceControllerTest` = **81 lulus** (313 assertion); sebelum perbaikan 80 lulus.

## Lingkungan uji — lingkungan pengembangan pengguna, dipulihkan sesudahnya

QA dijalankan **di lingkungan pengembangan yang sama** (bukan salinan terpisah), lalu datanya dikembalikan persis.

| Aspek | Nilai |
|---|---|
| Database | pusat `demo_central`; perusahaan `utama` → `tenant_utama` (dipakai uji), `cabang` → `tenant_cabang` (hanya di-snapshot). MySQL 8.0.45 lokal. Database tes `finance_management_test` hanya dipakai `php artisan test`. Database lain di server MySQL **tidak disentuh** |
| Server | `composer run dev` (`artisan serve` :8000 + queue + Vite) sudah menyala dari folder utama; **tidak dimatikan/dijalankan ulang** |
| Browser | Chromium headless (Playwright MCP), viewport 1280×900; 390×844 untuk N10 |
| Kode | `main` (`03333b0`) untuk tangkapan "sebelum"; lalu `git switch --detach` ke cabang fitur (`307be6d`, kemudian `c122d91` setelah perbaikan); kembali ke `main` di akhir |
| Migrasi | **Tidak ada** (cabang tanpa berkas migrasi). `migrate --pretend` / `tenants:migrate --pretend` hanya menampilkan migrasi tertunda yang sudah ada sebelum QA (AI, kategori Penyesuaian Saldo) — tidak dijalankan |
| Akun | QA Admin, QA Staf (peran `staff`), QA Tanpa Klien dan QA Buat Tanpa Lihat (dua peran sementara `qa-tanpa-klien`, `qa-buat-tanpa-lihat`) — semua **sementara** di `demo_central` (`example.test`, sandi sementara; ikut hilang saat pemulihan). Akun yang ada tidak diubah |

**Data contoh (repositori publik).** Layanan "Contoh Jasa Konsultasi"/"Pembukuan", klien "Contoh Klien Satu/Dua/Tiga" (dan yang dibuat saat uji: "Contoh Klien Baru Kepala/Baris Dua", "Contoh Jasa Legalitas/Audit/Enter/Master Data"). Daftar pemilih klien juga memuat 5 klien bawaan seeder (nama contoh seeder, bukan perusahaan asli). Header halaman hanya menampilkan merek aplikasi; tidak ada nama atau alamat perusahaan pada tangkapan yang di-commit.

## Pemulihan (RESTORE)

**Yang di-snapshot sebelum aksi uji pertama** (scratchpad sesi, bukan repositori):

- `mysqldump --single-transaction --routines --databases demo_central tenant_utama tenant_cabang` (78 tabel).
- `COUNT(*)` **eksak** per tabel per database dan daftar berkas `storage/` selain `logs` & `framework` (653 berkas).
- Cabang & commit working tree utama: `main`, `03333b0607007da32ae4cf87f87003da2ef57f6f`, bersih.

**Yang dipulihkan setelah QA:**

1. `git switch main` → `main` `03333b0`, `git status` bersih.
2. `mysql < snapshot.sql` untuk ketiga database (tidak ada tabel baru yang perlu dibuang; tanpa `DROP DATABASE`).
3. Berkas `storage/` yang tidak ada di daftar awal dihapus ke Recycle Bin: 150 berkas `storage/inertia-devtools/*.json` yang dibuat dev server selama QA.
4. `php artisan optimize:clear`; `php artisan wayfinder:generate`.

**Verifikasi (hasil):**

| Pemeriksaan | Hasil |
|---|---|
| Jumlah tabel | `demo_central` 19 → 19, `tenant_utama` 37 → 37, `tenant_cabang` 22 → 22 (total 78) |
| `COUNT(*)` per tabel (78 tabel) | selisih **0** (`diff` kosong). Sebelum pemulihan terlihat 9 tabel berubah (mis. `users` 2→6, `services` 0→7, `clients` 5→10, `invoices` 4→6) |
| Jumlah baris per database | `demo_central` 280 = 280; `tenant_utama` 411 = 411; `tenant_cabang` 110 = 110 |
| Isi sampel | pengguna `*@example.test` = 0, peran `qa-%` = 0, `tenant_utama.services` = 0, klien "Contoh%" = 0 |
| Berkas `storage/` | selisih daftar berkas = 0 (653 = 653) |
| Working tree | `main` `03333b0`, `git status` bersih |
| Aplikasi | `GET http://127.0.0.1:8000/login` → **200**; `public/hot` terisi dan Vite `/@vite/client` → 200 |

Sisa yang **tidak** dibersihkan: folder `.playwright-mcp/` di repositori utama (tangkapan & log alat uji, ter-ignore git, 173 berkas) dan berkas sementara di scratchpad sesi.
