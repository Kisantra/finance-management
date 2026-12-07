# QA 7 Desember 2026 — Ubah nominal transfer & penyesuaian saldo (Arus Kas)

Pengujian berbasis bukti untuk dua fitur di **Arus Kas › Transfer & Penyesuaian**: (1) Ubah Transfer kini mengubah **jumlah & biaya admin** (kedua kaki diperbarui bersamaan), (2) tab **Penyesuaian** (catat, rincian, ubah, hapus koreksi saldo; selisih dihitung server; tidak masuk Laba Rugi). Kode yang diuji: cabang `fitur/ubah-transfer-penyesuaian` — `f31764e` (fitur) + `15d085d` (dokumentasi) + `6191dc6` (perbaikan BUG-01 hasil QA ini), belum di-push.

Cara membaca tabel (kolom **Lapisan**, status, kewajiban bukti) mengikuti [`docs/qa/README.md`](../README.md). PR terkait (sebelum → sesudah): [`docs/pr/2026-12-07-ubah-transfer-penyesuaian`](../../pr/2026-12-07-ubah-transfer-penyesuaian/README.md).

| Berkas | Isi |
|---|---|
| [`test-cases/ubah-transfer-penyesuaian.md`](test-cases/ubah-transfer-penyesuaian.md) | 13 test case (N/A/C) + hasil aktual + bukti layar per langkah |
| [`report/Laporan-QA-ubah-transfer-penyesuaian.pdf`](report/Laporan-QA-ubah-transfer-penyesuaian.pdf) | Laporan PDF (skor terhitung, ringkasan, BUG-01, hasil per case, kendala alat uji, catatan kejujuran, gambar tertanam) |
| [`manifests/ubah-transfer-penyesuaian.json`](manifests/ubah-transfer-penyesuaian.json) | Sumber laporan & skor (dibaca skrip skill `qa-evidence`) |
| `evidence/ubah-transfer-penyesuaian/` | Tangkapan layar per langkah, lebar 420 px (JPEG) |

**Skor (dihitung dari manifest):** 13 dijalankan, 13 lolos, 1 gagal di percobaan pertama (N02, BUG-01), 1 bug diperbaiki, 0 belum diuji.

## Lingkungan uji — lingkungan pengembangan pengguna, dipulihkan sesudahnya

Atas persetujuan pemilik, QA dijalankan **di lingkungan pengembangan yang sama** (bukan salinan terpisah), lalu datanya dikembalikan persis.

| Aspek | Nilai |
|---|---|
| Database | pusat `demo_central`; perusahaan `utama` → `tenant_utama` (dipakai uji), `cabang` → `tenant_cabang` (hanya di-snapshot). MySQL 8.0.45 lokal. Database lain di server MySQL **tidak disentuh** |
| Server | `composer run dev` (`artisan serve` :8000 + queue + Vite) dinyalakan untuk QA dan **dibiarkan menyala** |
| Browser | Chromium headless (Playwright MCP), viewport 1280×900 (1280×1500 untuk satu tangkapan Kas & Bank) |
| Kode | `main` (`be3fb09`) untuk tangkapan "sebelum"; lalu `git switch --detach` ke cabang fitur (`15d085d`, setelah perbaikan `6191dc6`); kembali ke `main` di akhir |
| Migrasi | `php artisan tenants:migrate --tenants=utama` (kategori sistem Penyesuaian Saldo; migrasi AI yang tertunda ikut jalan) |
| Akun | admin QA & staff QA **sementara** di `demo_central` (sandi acak, tidak dicetak; ikut hilang saat pemulihan). Akun yang ada tidak diubah |

**Data contoh (repositori publik).** Rekening "Bank Contoh A" (saldo awal Rp 10.000.000) dan "Bank Contoh B" (Rp 5.000.000), sub-kategori "Pindah Dana Contoh" di bawah Transfer Internal, transfer Rp 1.000.000 + admin Rp 2.500 (dibuat di `main`), serta penyesuaian berketerangan contoh. Tangkapan yang masuk repositori hanya menampilkan data ini; tangkapan Kas & Bank dan Laba Rugi dipotong (daftar rekening lain, saldo total, dan kop perusahaan tidak ikut).

## Pemulihan (RESTORE)

**Yang di-snapshot sebelum aksi uji pertama** (scratchpad sesi, bukan repositori):

- `mysqldump --single-transaction --routines --databases demo_central tenant_utama tenant_cabang` (78 tabel).
- `COUNT(*)` **eksak** per tabel per database (bukan `information_schema.TABLE_ROWS`) dan daftar berkas `storage/` selain `logs` & `framework` (647 berkas).
- Cabang & commit working tree utama: `main`, `be3fb0915f7ed6afcad8e24718bd01a7481eee40`, bersih.

**Yang dipulihkan setelah QA (juga bila QA gagal):**

1. `git switch main` → `main` `be3fb09`, `git status` bersih.
2. `mysql < snapshot.sql` untuk ketiga database.
3. Tabel yang tidak ada di snapshot dibuang dengan nama eksplisit hasil perbandingan: `tenant_utama.ai_requests` (dibuat migrasi AI yang ikut jalan). Tidak ada `DROP DATABASE`.
4. Berkas `storage/` yang tidak ada di daftar awal dihapus ke Recycle Bin: 90 berkas `storage/inertia-devtools/*.json` yang dibuat dev server selama QA.
5. `php artisan optimize:clear`; rute Wayfinder (berkas hasil-generate, tidak di-commit) dibuat ulang dari kode `main`.

**Verifikasi (hasil):**

| Pemeriksaan | Hasil |
|---|---|
| Jumlah tabel (3 database) | 78 sebelum, 78 sesudah; 0 tabel baru tersisa |
| `COUNT(*)` per tabel (78 tabel) | selisih **0** (`diff` kosong; sebelum pemulihan terlihat 7 tabel berubah + `ai_requests` baru) |
| Isi sampel | `tenant_utama.bank_accounts` = 3 baris, tidak ada kategori "Contoh"/`adjustment`, pengguna `qa-%` di `demo_central` = 0 |
| Berkas `storage/` | tidak ada berkas tambahan; tidak ada yang hilang |
| Working tree | `main` `be3fb09`, bersih |
| Aplikasi | `GET http://127.0.0.1:8000/login` → **200**; `public/hot` terisi (Vite menyala) |

Sisa yang **tidak** dibersihkan: folder `.playwright-mcp/` di repositori utama (tangkapan & log alat uji; ter-ignore git), berkas log `storage/logs/composer-dev-qa.log`, dan folder worktree `ubah-transfer`. Proses sisa `php -S 127.0.0.1:8001` dari sesi dev sebelumnya (milik pengguna) tidak disentuh.
