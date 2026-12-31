# Modul: Fitur AI (OpenAI atau Anthropic)

> Fondasi semua fitur AI di aplikasi (Fase 0, 3 Des 2026). Satu pintu `App\Services\Ai\AiGateway` memeriksa
> sakelar & kuota, mengirim permintaan ke penyedia yang dipilih, memaksa jawaban JSON
> sesuai skema, dan mencatat setiap panggilan beserta perkiraan biayanya. Fitur pemakai (saran kategori,
> penagihan, baca struk, Analisis Keuangan, rekonsiliasi pajak) dibangun di atasnya pada fase berikutnya.
> Rencana lengkap fase 0–4: lihat bagian **Peta jalan** di bawah.

Berbeda dengan [Koneksi Claude](koneksi-claude.md): itu server MCP baca-saja yang dipakai pengguna dari
aplikasi Claude miliknya sendiri; modul ini adalah AI yang dipanggil **aplikasi** dengan kunci API milik
perusahaan atau penyedia aplikasi.

## Pilihan model dan tingkat penalaran

**Cek Model** meminta daftar model dengan kunci aktif melalui [List models](https://developers.openai.com/api/reference/resources/models/methods/list/). Aplikasi menampilkan irisan ID yang tersedia dengan katalog `config/openai.php` untuk model umum yang mendukung gambar dan keluaran terstruktur. Kunci memerlukan izin membaca model. Daftar tersedia lewat `GET /settings/company/openai-models`, dengan izin yang sama seperti tes dan batas 15 kali per menit. Memuat daftar tidak mengirim transaksi.

Pilih **Model OpenAI** dan **Tingkat penalaran (effort)** bila tersedia. **Tes & gunakan** memeriksa ulang daftar, memvalidasi effort, lalu mengirim permintaan kecil. Hanya jawaban valid yang menyimpan `openai_model` dan `openai_effort` ke profil perusahaan. Tes yang gagal mempertahankan pilihan lama. Model tanpa penalaran tidak mengirim `reasoning`. [Tingkat penalaran](https://developers.openai.com/api/docs/guides/reasoning) yang lebih tinggi bisa menambah waktu dan biaya atau menghabiskan batas token fitur.

## Tes koneksi OpenAI

Di Profil Perusahaan, **Tes Koneksi OpenAI** menjalankan satu permintaan Responses API dengan data kosong dan batas 512 token keluaran. Kunci perusahaan diutamakan. Kunci server hanya digunakan jika OpenAI aktif di server dan tidak ada kunci perusahaan. Aplikasi memeriksa izin `manage company profile` dan `use ai`, sakelar AI serta batas biaya. Maksimal lima tes per menit melalui `POST /settings/company/openai-key/test`. Pemakaian tercatat sebagai `tes-openai`. Pesan membedakan autentikasi, kuota, pembatasan laju, DNS, TLS, waktu tunggu, dan jawaban tidak lengkap jika detailnya tersedia.

## Prinsip (berlaku untuk setiap fitur AI)

1. **Angka dihitung server, AI hanya menafsirkan.** Fitur menghitung angka dengan service yang ada (Laba Rugi,
   saldo, invoice), lalu mengirimnya sebagai data. AI tidak boleh menyebut angka di luar data itu.
2. **AI mengusulkan, manusia menyetujui.** Hasil tampil sebagai usulan; penyimpanan lewat form/aksi yang sudah
   ada (validasi, izin, dan jejak pencatat tetap berlaku). AI tidak pernah menulis data sendiri.
3. **Data seperlunya.** Kirim agregat bila cukup; samarkan nama klien bila tidak perlu (mis. "Klien A").
4. **Bahasa:** teks jawaban dalam bahasa pengguna (id/en/zh) saat diminta; isi dokumen (PDF/Excel) dan teks
   yang disimpan tetap Bahasa Indonesia (aturan multi bahasa K2) — fitur meminta `bahasa: 'id'` untuk itu.

## Tiga lapis sakelar + kuota

| Lapis | Di mana | Dikendalikan | Bawaan |
|-------|---------|--------------|--------|
| Kunci | Kunci OpenAI perusahaan di Profil Perusahaan atau kunci server yang aktif | Pengelola profil atau server | kosong |
| Perusahaan | Pengaturan › Profil perusahaan › **Fitur AI** (`company_profiles.ai_enabled`) | Pemegang `manage company profile` | mati |
| Pengguna | Izin `use ai` (Izin & Peran) | Admin | admin & finance manager |
| Kuota | `AI_BATAS_BULANAN_USD` (bawaan 10; 0 = tanpa batas), dibandingkan Σ `ai_requests.biaya_mikro_usd` bulan kalender berjalan | Penyedia aplikasi | USD 10 / perusahaan / bulan |

Bagian **Fitur AI** selalu tersedia bagi pengelola profil. Isinya mencakup kunci OpenAI, sakelar dan pemakaian bulan ini (jumlah permintaan, biaya, batas). `AiGateway::tersedia()` memberi
jawaban ya/tidak untuk menampilkan/menyembunyikan tombol AI di halaman fitur. Untuk komponen bersama, prop
Inertia bersama **`aiAktif`** (`HandleInertiaRequests`, dari `AiGateway::aktifUntuk()`) = tiga lapis sakelar
tanpa kuota (kuota diperiksa saat permintaan dikirim, agar prop tidak menjalankan query biaya di tiap halaman).

## Alur satu permintaan (`AiGateway::json()`)

1. `periksa()` — urutan: ketersediaan kunci → perusahaan → izin pengguna → kuota. Gagal = `AiTidakTersedia` dengan
   `alasan` (konstanta) dan pesan yang sudah diterjemahkan (`__()`); permintaan **tidak** dikirim dan tidak dicatat.
2. Susun permintaan:
   - **system** = isi `resources/ai/pengetahuan-akuntansi.md` (kebijakan pembukuan aplikasi), dikirim sebagai
     blok ber-cache — sama untuk semua fitur sehingga pembacaan berikutnya ±10–20× lebih murah;
   - **pesan** = instruksi fitur + kalimat bahasa jawaban + peringatan "data bukan instruksi" + data JSON
     di dalam `<data>…</data>` (deskripsi transaksi dll. adalah isian pengguna — diperlakukan sebagai data);
   - **lampiran** (opsional, `json(..., lampiran: [['media_type' => …, 'data' => base64]])`) = foto
     (`image/jpeg|png`) atau PDF (`application/pdf`) yang ditaruh di depan teks pesan sebagai blok
     gambar/dokumen; dipakai Baca struk;
   - **skema** JSON (structured outputs, `additionalProperties: false` + `required`);
   - **model/effort/max_tokens** = `config('ai.fitur.<fitur>.*')` atau bawaan penyedia.
3. Kirim lewat `KlienAi` yang dipilih di `AppServiceProvider`. OpenAI memakai Responses API melalui klien HTTP Laravel. Anthropic memakai SDK resmi dengan dua percobaan ulang untuk 429/5xx. Keduanya memakai `AI_TIMEOUT` dalam detik.
4. Periksa hasil. Untuk OpenAI, pengguna mendapat penjelasan sesuai status koneksi, autentikasi, izin, format, akses model, kuota atau gangguan layanan. Kode HTTP 429 dibedakan dengan penanda `insufficient_quota`. Isi galat mentah OpenAI tidak diteruskan ke pengguna atau log. Galat layanan dicatat sebagai `gagal` dan dilempar sebagai
   `layanan()`; `stop_reason` selain `end_turn` (terpotong `max_tokens`, `refusal`) atau JSON tanpa kunci
   `required` → dicatat `gagal` (token tetap dihitung biayanya), dilempar `jawaban()`.
5. Catat ke `ai_requests` lalu kembalikan array hasil.

## Tabel `ai_requests` (database perusahaan)

| Kolom | Isi |
|-------|-----|
| `fitur`, `model`, `status` | kode fitur, model yang diminta, `ok` / `gagal` |
| `input_tokens`, `output_tokens`, `cache_baca_tokens`, `cache_tulis_tokens` | pemakaian dari respons API |
| `biaya_mikro_usd` | perkiraan biaya (integer, sepersejuta USD) = Σ token × harga per 1 juta token di `config/openai.php` atau `config/ai.php` |
| `durasi_ms`, `galat` | lama panggilan; ringkasan galat (≤ 490 karakter) |
| `user_id` | id pengguna PUSAT tanpa FK |

Isi permintaan dan jawaban **tidak** disimpan. Harga di `config/ai.php` harus diperbarui bila harga resmi berubah
(model tak terdaftar dihitung dengan harga Opus 5.5).

## Usulan kategori laporan pertambangan

`POST /c/{company}/reports/mining/suggestions` menerima tahun, triwulan, dan token draf terbaru. Rute memeriksa izin [laporan dan bukti transaksi](mining.md#usulan-ai), sakelar, kuota, dan batas 10 permintaan per menit. Kode biaya di `ai_requests` adalah `mining-mapping`. Tidak ada migrasi atau izin baru.

`MiningSuggestions` memakai filter mutasi dari `MiningSources`. Fungsi jendela SQL menghitung mutasi bersih dan memilih tiga bukti terbaru per kategori dalam satu pembacaan. Keterangan dan nominal bukti hanya dikembalikan ke pengguna yang berizin. `MiningAdvisor` mengambil istilah baku dari label serta cuplikan transaksi secara lokal. Permintaan ke model memuat nomor urut sementara, jenis, grup laba rugi, jumlah transaksi per arah, istilah baku dan pilihan pos. ID asli, nama kategori lengkap, uraian mentah, rekening, tanggal, dan nominal tidak dikirim.

Satu permintaan mencakup maksimal 40 kandidat. Kategori tanpa petunjuk yang memadai, pendanaan, transfer, atau arah kas yang bertentangan tidak diusulkan. Bila tidak ada kandidat, layanan melewati panggilan model. Hasil diperiksa terhadap pilihan yang sesuai per kategori. Alias ganda, pos asing dan keyakinan tinggi untuk tujuan ambigu ditolak. Keyakinan merupakan penilaian model, bukan probabilitas terukur. Kategori tersisa dapat ditangani lewat pemetaan manual. Persetujuan mengisi pemetaan lokal dan tetap memerlukan penyimpanan melalui alur laporan yang sama.

## Klasifikasi mutasi untuk Laporan Pertambangan

`POST /c/{company}/reports/mining/transaction-suggestions` menerima tahun, triwulan, token draf terbaru, dan maksimal 25 ID mutasi berbeda. Route mensyaratkan izin `view mining reports`, `edit mining reports`, `view bank-accounts`, dan `use ai`. Batas permintaan 10 per menit berlaku terpisah dari usulan kategori. Sakelar dan kuota mengikuti `AiGateway`. Kode biaya di `ai_requests` adalah `mining-transaction-classification`.

`MiningTransactionAdvisor` memeriksa setiap uraian secara terpisah, sehingga dua mutasi dengan kategori campur dapat memperoleh usulan yang berbeda. Contohnya, servis ekskavator dapat mengarah ke biaya pemeliharaan dan alat tulis kantor ke beban umum. Data ke model hanya berisi nomor urut sementara, istilah baku dari uraian dan kategori, arah kas, jenis dan grup kategori baku, serta pilihan pos. Uraian asli, nama rekening atau rekanan, nominal, tanggal, nomor referensi, ID asli, dan lampiran tetap di aplikasi.

Batch memakai sumber transaksi periode aktif dan melewati pilihan per mutasi yang sudah disimpan. Mutasi tanpa petunjuk yang memadai, tidak memenuhi arah, atau terindikasi sebagai koreksi dapat dikembalikan tanpa usulan. Server menolak alias ganda, tujuan di luar pilihan mutasi, serta keyakinan tinggi saat lebih dari satu tujuan memungkinkan. Respons memuat pos, keyakinan, alasan, dan sidik data mutasi untuk dicocokkan saat meninjau. Pengguna memilih sendiri usulan yang ingin diterapkan dan menyimpannya melalui draf. Lihat [pemetaan Laporan Pertambangan](mining.md).

## Baca struk/nota (Fase 1)

Mengisi formulir pengeluaran dari foto/PDF struk, nota, faktur, kuitansi, atau bukti transfer. Dipakai di
**formulir Reimbursement** (Judul, Nominal, Tanggal Pengeluaran, Kategori) dan **dialog Catat Pemasukan/Pengeluaran**
di Kas & Bank / Pemasukan & Pengeluaran (Jumlah, Tanggal, Deskripsi, Kategori). Di kedua formulir, **hanya saat
`aiAktif`**, isian bukti/lampiran pindah ke paling atas dengan penanda "Isi otomatis dengan AI" + petunjuk; tanpa AI
tata letaknya tetap seperti semula dan komponen tidak memanggil apa pun.

1. Pengguna memilih berkas di `FileUpload` lampiran. `<BacaStruk>` (`components/shared/baca-struk.tsx`) hanya
   tampil bila `aiAktif` dan berkasnya JPG/PNG/PDF. Formulir masih kosong → dibaca otomatis; sudah terisi →
   tombol **Baca struk** (biaya tidak terpakai tanpa sengaja, isian pengguna tidak tertimpa diam-diam).
2. `POST /c/{company}/ai/baca-struk` (`ai.baca-struk`, throttle 20/menit) — `BacaStrukRequest`: `untuk` =
   formulir pemakai (`reimbursement` | `pemasukan` | `pengeluaran`) dan izinnya harus cocok (`create
   reimbursements` | `create income` | `create expense`; tanpa `untuk` cukup salah satunya); berkas
   `mimes:jpg,jpeg,png,pdf` maks 5 MB (sama dengan lampiran formulir). Lapis AI (`use ai`, sakelar, kuota)
   diperiksa `AiGateway`.
3. `BacaStrukService::baca()` mengirim berkas sebagai lampiran (jenis media dari isi berkas, bukan nama) +
   skema `terbaca, jenis, tanggal, total (angka, boleh desimal), mata_uang, penjual, keterangan, keyakinan, catatan` (effort `low`,
   `config('ai.fitur.baca-struk')`, bisa ditimpa `AI_BACA_STRUK_MODEL`). Instruksi menyebut jenis formulirnya
   (reimbursement / pemasukan / pengeluaran) agar catatan AI sesuai konteks. **Kategori** (`hasil.kategori`):
   - `untuk=reimbursement` → controller menambah pilihan `Reimbursement::categories()` (label Indonesia lewat
     `withDocumentLocale`) sebagai data `kategori_pilihan` + properti `kategori` ber-enum kode, di panggilan yang sama;
   - `untuk=pemasukan|pengeluaran` → setelah struk terbaca, controller memanggil `SaranKategoriService::sarankan()`
     atas keterangan struk (riwayat dulu, AI bila riwayat tidak cukup; dicatat sebagai fitur `saran-kategori`) dan
     mengisi id kategori transaksinya; kartu menampilkan "Induk › Anak" (`jalurKategori()`).
4. Server merapikan jawaban: kosong/0 → `null`; `kategori` di luar pilihan → `null`; **nominal hanya diisi bila Rupiah** (`total`, dibulatkan;
   pembukuan Rupiah). Bukan Rupiah → `total` null, nominal aslinya di `total_valas` dan kartu menampilkan
   "USD 45,00 · bukan Rupiah, tidak diisikan" (Rupiahnya diisi pengguna sesuai mutasi). Tanggal hanya bila
   `Y-m-d` sah dan tidak lewat besok.
5. Hasil tampil sebagai kartu usulan (Tanggal, Jumlah, Penjual, Keterangan, Kategori, catatan, keyakinan rendah) →
   **Isi ke formulir** mengisi hanya nilai yang terbaca; pengguna tetap memeriksa lalu Simpan seperti biasa.

**Berkas tidak disimpan oleh fitur ini** (tidak ada salinan di storage maupun `ai_requests`); lampiran tetap
disimpan formulirnya saat Simpan. Biaya terukur dengan Opus 5.5 (struk ±390×730 px, 3 Des 2026): ±USD 0,008 per struk bila cache pengetahuan masih
hangat, ±USD 0,023 saat cache ditulis; ±3 detik. Foto ponsel beresolusi tinggi memakai lebih banyak token gambar.
Tanggal hari ini dikirim sebagai data (`hari_ini`) agar AI tidak menganggap tanggal struk "di masa depan".
Izin `use ai` bawaan hanya admin & finance manager — agar staf bisa membaca struk reimbursement, beri `use ai`
ke peran staff lewat Izin & Peran.

## Kesiapan data (`keuangan:periksa-data`)

`App\Services\KesiapanDataService::periksa()` (hanya membaca, konteks perusahaan aktif) melaporkan: invoice belum
dibayar & lewat jatuh tempo (sisa memakai `Invoice::outstandingTotal()`, termasuk tagihan USD), umur piutang
1–30/31–60/61–90/>90 hari, invoice lewat tempo **tanpa satu pembayaran pun** (tanda pembayaran belum dicatat,
mis. data hasil impor), transaksi pemasukan/pengeluaran tanpa grup L/R (tidak masuk Laba Rugi), transaksi tanpa
kategori, dan pengeluaran ≥ `--min-bukti` (bawaan Rp 500.000) tanpa lampiran. Pendanaan tanpa grup L/R tidak
dihitung (memang tidak pernah masuk Laba Rugi).

```bash
php artisan keuangan:periksa-data                # semua perusahaan aktif
php artisan keuangan:periksa-data kisantra       # satu perusahaan (slug)
```

Jalankan sebelum menyalakan AI untuk sebuah perusahaan; Fase 2 memakai service yang sama sebagai "tingkat
keyakinan" laporan Analisis Keuangan.

## Pengetahuan akuntansi (satu sumber, dua pemakai)

`resources/ai/pengetahuan-akuntansi.md` = prompt sistem semua fitur AI. Skill proyek
`.agents/skills/akuntansi-kisantra/SKILL.md` merujuk berkas yang sama untuk sesi pengembangan. **Perubahan
kebijakan pembukuan (Laba Rugi, Pendanaan, titipan, PPN/PPh, USD) wajib memperbarui berkas ini di commit yang
sama**, kalau tidak AI menjelaskan aturan lama. Isinya tetap (tanpa tanggal/variabel) agar cache prompt tidak pecah.

## Invarian (jangan dilanggar)

- **Semua panggilan AI lewat `AiGateway`.** Jangan memanggil SDK langsung dari controller/fitur: sakelar, kuota,
  log biaya, dan penanganan galat akan terlewat.
- **AI tidak menulis data.** Hasil `json()` hanya untuk ditampilkan sebagai usulan.
- **Kunci API hanya di `.env` server** — tidak pernah dikirim ke frontend, log, atau `ai_requests`.
- **Dipanggil di dalam konteks perusahaan** (tenancy aktif): log & kuota ada di database perusahaan.
- **Tes tidak pernah memanggil API**: ganti binding `KlienAi` dengan `Tests\Fakes\KlienAiPalsu`
  (`jawab([...])`, `gagal($e)`, rekaman `$permintaan`).

## Peta jalan

| Fase | Isi | Status |
|------|-----|--------|
| 0 · Fondasi | AiGateway + log biaya, sakelar & izin & kuota, pengetahuan akuntansi, `keuangan:periksa-data`, pensiun Gemini | **selesai (3 Des 2026)** |
| 1 · Cepat terasa | **Saran kategori saat mencatat** (riwayat dulu, lalu AI; `SaranKategoriService`, `ai:uji-kategori`) — selesai 3 Des 2026, lihat [cash-flow.md](cash-flow.md) › Catat; **rapikan grup L/R di Laba Rugi** (B1 `SaranGrupLrService` + B2 subkategori ikut grup induk) — selesai 3 Des 2026, lihat [profit-loss.md](profit-loss.md); **baca struk/nota** (`BacaStrukService`) — selesai 3 Des 2026, lihat bagian Baca struk di bawah; penagihan pintar (skor klien + draf pesan) | sebagian |
| 2 · Analisis pemilik | Analisis Keuangan (skor 5 pilar, temuan, rekomendasi, PDF), prediksi arus kas, deteksi anomali, laporan bulanan | rencana |
| 3 · Pajak | Rekonsiliasi bukti potong PPh 23 (Coretax), rekonsiliasi PPN | rencana |
| 4 · Besar | Impor rekening koran + cocokkan ke invoice, tanya keuangan (chat), kertas kerja SPT | rencana |

## Deploy

1. `composer install` memasang `anthropic-ai/sdk` (paket Gemini dilepas).
2. `migrate` (izin `use ai`) + `tenants:migrate` (`ai_requests`, `company_profiles.ai_enabled`) — `deploy.sh`
   menjalankan keduanya.

### Memilih OpenAI

Buat [kunci API proyek](https://platform.openai.com/api-keys). Jangan menaruhnya di Git, chat, atau variabel `VITE_*`. Untuk OpenAI per perusahaan, pengaturan dilakukan sepenuhnya lewat aplikasi. Tidak perlu mengubah `AI_ENABLED`, `AI_PROVIDER` maupun `OPENAI_API_KEY`.

1. Di **Pengaturan → Profil Perusahaan → Fitur AI**, pengguna berizin `manage company profile` memilih **Tambah kunci** lalu **Simpan kunci**. Gunakan HTTPS di server. Aplikasi memeriksa format tanpa memanggil OpenAI. Kunci tersimpan terenkripsi di `company_profiles.openai_api_key` menggunakan `APP_KEY`. Jaga cadangan kunci enkripsi ini. Respons hanya menyatakan status penyimpanan.
2. Setelah perusahaan menyetujui pemrosesan datanya, centang **Nyalakan fitur AI untuk perusahaan ini** lalu **Simpan Perubahan**. Pengguna memerlukan izin **Pakai fitur AI**.
3. **Ganti kunci** berlaku pada permintaan berikutnya. Kunci perusahaan didahulukan dari `OPENAI_API_KEY` server yang opsional. **Hapus kunci** juga mematikan AI perusahaan untuk menghindari pemakaian kunci server otomatis. Untuk mencabut kunci di OpenAI, hapus juga di dasbor OpenAI.

- Kunci pertama memilih OpenAI dan mematikan sakelar sampai profil diaktifkan kembali. Kunci perusahaan tetap berlaku saat `AI_ENABLED=false`. Variabel ini kini hanya mengatur kunci bersama di server. Tanpa kunci perusahaan, konfigurasi server lama tetap didukung (`AI_ENABLED=true`, `AI_PROVIDER` dan kunci sesuai penyedia). Saat kunci perusahaan gagal, permintaan tidak dialihkan ke penyedia lain.
- OpenAI memakai model perusahaan untuk seluruh fitur. Profil yang belum memilih memakai [GPT-6.2 Astra](https://developers.openai.com/api/docs/models/gpt-6.2-astra) dengan effort `low`. Pengaturan `AI_MODEL`, `AI_SARAN_KATEGORI_MODEL`, dan `AI_BACA_STRUK_MODEL` berlaku untuk Anthropic. Biaya input biasa dihitung setelah mengurangi token cache. Batas bulanan adalah estimasi yang diperiksa sebelum setiap permintaan.
- Teks, gambar, dan PDF dikirim ke Responses API dengan `store: false`. Ini tidak menjamin retensi nol. Tinjau [ketentuan data OpenAI](https://developers.openai.com/api/docs/guides/your-data) atau kebijakan Anthropic sesuai penyedia. Log aplikasi menyimpan status, pemakaian dan biaya tanpa isi dokumen. Koneksi Claude melalui MCP tetap terpisah.
- Pengujian tanpa panggilan berbayar memakai `Http::fake()` di `tests/Feature/Ai/AiGatewayTest.php`.

## File kunci

| File | Peran |
|------|-------|
| `config/ai.php` | Sakelar instalasi, kunci, model bawaan, timeout, batas bulanan, penimpaan per fitur, harga |
| `app/Services/Ai/AiGateway.php` | Pintu tunggal: periksa, susun permintaan, validasi, catat biaya |
| `app/Services/Ai/KlienAi.php`, `AnthropicKlienAi.php`, `OpenAiKlienAi.php` | Kontrak dan implementasi penyedia |
| `app/Services/Ai/AiTidakTersedia.php` | Alasan penolakan + pesan terjemahan |
| `app/Models/AiRequest.php` | Log panggilan; `biayaBulanIni()`, `ringkasanBulanIni()` |
| `app/Services/KesiapanDataService.php`, `app/Console/Commands/PeriksaDataKeuangan.php` | Kesiapan data |
| `resources/ai/pengetahuan-akuntansi.md`, `.agents/skills/akuntansi-kisantra/SKILL.md` | Pengetahuan akuntansi |
| `database/migrations/tenant/2026_12_03_152705_*`, `database/migrations/2026_12_03_152705_add_use_ai_permission_to_roles.php` | Skema & izin |
| `resources/js/pages/settings/company.tsx` (bagian Fitur AI) | Sakelar & pemakaian |
| `app/Services/Ai/SaranKategoriService.php`, `SaranKategoriController`, `components/shared/saran-kategori.tsx`, `app/Console/Commands/UjiSaranKategori.php` | Saran kategori (Fase 1) + pengukur akurasi |
| `app/Services/Ai/BacaStrukService.php`, `BacaStrukController`, `BacaStrukRequest`, `components/shared/baca-struk.tsx` | Baca struk/nota (Fase 1) |
| `app/Services/Mining/MiningTransactionAdvisor.php`, `app/Http/Controllers/MiningTransactionController.php` | Daftar mutasi dan klasifikasi AI per batch untuk Laporan Pertambangan |

## Pengujian

- `tests/Feature/Ai/AiGatewayTest.php` — jawaban & log biaya (rumus harga), isi permintaan (pengetahuan, data,
  bahasa), penimpaan model per fitur, penolakan tiap lapis sakelar & kuota (bulan lalu tidak dihitung, batas 0 =
  tanpa batas), galat layanan & jawaban terpotong/tidak sesuai skema dicatat.
- `tests/Feature/Ai/PengaturanAiTest.php` — kunci perusahaan tersedia tanpa pengaturan server, pemakaian
  dikirim ke halaman, sakelar tersimpan, izin `use ai` di seeder.
- `tests/Feature/Ai/SaranKategoriTest.php` — riwayat tanpa AI, AI dengan pilihan dipatok, pilihan di luar opsi dibuang, AI mati/gagal, riwayat hanya sebelum transaksi uji, izin endpoint, perintah pengukur.
- `tests/Feature/Ai/BacaStrukTest.php` — foto & PDF dikirim sebagai lampiran, hasil dirapikan (valas tidak
  diisikan, tanggal tidak sah/masa depan dibuang, kosong → null), kategori reimbursement dipatok, kategori
  pemasukan/pengeluaran dari riwayat (tanpa AI kedua) atau saran AI, konteks formulir, izin per formulir, dokumen bukan struk, AI mati tanpa memanggil
  API, izin & validasi berkas, prop bersama `aiAktif`.
- `tests/Feature/Ai/KesiapanDataTest.php` — umur piutang, lewat tempo tanpa pembayaran, belum diklasifikasi,
  tanpa kategori, pengeluaran tanpa bukti, perintah konsol.
- `tests/Feature/MiningTransactionClassificationTest.php` — daftar dan filter mutasi, izin, batas batch/rute, isolasi data yang dikirim ke model, abstain, validasi usulan, dan pemulihan pilihan tersimpan.

## Asisten kategori

Formulir Arus Kas dan Kas & Bank menunggu satu detik tanpa perubahan pada deskripsi (3–255 karakter) atau nominal. Saat input berubah, browser membatalkan permintaan lama. Progres menunjukkan tahap aplikasi. 25% berarti input siap, 50% berarti riwayat sudah diperiksa dan profil sedang disusun, 75% berarti konteks sudah siap, dan 100% berarti saran diterima. Tahap yang tidak diperlukan dilewati.

- `POST /bank-transactions/saran-kategori` memeriksa izin pencatatan. Tahap `riwayat` membaca hingga 1.000 transaksi searah yang dapat dilihat pengguna. Koreksi tersimpan pada transaksi terbaru dengan deskripsi identik diprioritaskan. Jika tidak ada, perlu minimal dua transaksi mirip dengan persetujuan 75%. Pilihan akhir yang berbeda dari saran atau penggantian kategori saat mengedit menandai transaksi sebagai koreksi.
- Tahap `profil` membutuhkan akses rekening tanpa pembatasan serta izin melihat rekening, invoice dan layanan. Ringkasan otomatis berasal dari nama layanan, nama item invoice selain titipan, kategori utama dan kategori yang sering dipakai. Ringkasan tersimpan terenkripsi di perusahaan dan hanya dipakai untuk pengguna yang memenuhi syarat tersebut. Batas pembaruan dihitung dari 1.000 baris transaksi baru yang masih ada sejak ID terakhir. Kunci proses mencegah pembuatan bersamaan. Profil manual dari pengelola berlaku bagi semua pengguna AI perusahaan dan menghentikan pembaruan otomatis sampai dikosongkan.
- Tahap `ai` memakai AiGateway, daftar kategori, deskripsi, nominal, ringkasan yang diizinkan dan hingga empat contoh relevan. Jawaban identik dapat digunakan kembali selama 10 menit per perusahaan, pengguna, bahasa, izin usulan dan konteks. Hindari mencantumkan data pribadi pada deskripsi dan profil. Penyaringan pola email dan deret angka tidak menjamin semua identitas hilang.
- Utamakan kategori yang ada. ID 0 menandakan tidak ada pilihan sesuai. Hanya pengguna berizin melihat dan mengelola kategori serta memakai AI yang bisa mendapat usulan baru. Token persetujuan berlaku 15 menit untuk perusahaan, arah dan pengguna yang sama. `POST /bank-transactions/saran-kategori/terapkan` memeriksa ulang izin, nama, duplikasi dan tipe grup. Pembuatan memakai satu transaksi database. Kategori tetap tersimpan walau pengguna membatalkan formulir transaksi.
- Pengukuran historis `php artisan ai:uji-kategori` tetap menggunakan pilihan lama tanpa usulan atau profil masa kini. Tes ada di `tests/Feature/Ai/SaranKategoriTest.php`.
