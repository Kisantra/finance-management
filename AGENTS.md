# AGENTS.md

Pintu masuk untuk agen atau model apa pun (Claude Code, Codex, Gemini, Cursor). Repo ini adalah satu-satunya sumber kebenaran: jangan bertanya ke pemilik proyek untuk hal yang sudah tertulis di bawah.

## Urutan baca

1. [`.claude/CLAUDE.md`](.claude/CLAUDE.md) — aturan proyek, katalog komponen, Quick Decision, aturan multi bahasa, izin, dan perintah umum.
2. [`DESIGN.md`](DESIGN.md) — visual: token Obsidian, pola halaman, Do's and Don'ts, Iteration Guide.
3. [`docs/design-system/README.md`](docs/design-system/README.md) — indeks komponen; detail tiap komponen di `docs/design-system/komponen/<nama>.md`.
4. [`docs/module/README.md`](docs/module/README.md) — dokumentasi per modul bisnis (wajib dibaca sebelum menyentuh modul).

## Aturan terpenting

- Stack frontend = Inertia + React 18 + shadcn/ui; jangan menulis Livewire, TallStackUI, atau Alpine baru. Blade hanya untuk template PDF.
- Pakai komponen katalog lebih dulu; jangan menulis `<select>`, `<input type="date">`, `<input type="file">`, atau `<input>` mentah. Tidak ada komponen yang cocok → laporkan celahnya, jangan membuat UI sekali pakai.
- Gaya hanya lewat token `ob-*`: tanpa `dark:`, tanpa hex atau warna palet mentah, tanpa gradient, tanpa bayangan di kartu, radius hanya dari skala, tanpa ungu.
- Semua teks tampil lewat `t()` (React) atau `__()` (server); lalu `npm run i18n:check` harus 0 galat.
- Sebelum selesai, jalankan `npm run design:check` (menolak `dark:`, warna palet/hex, radius di luar skala, elemen mentah; baseline pelanggaran lama tidak boleh dinaikkan).
- Uang = integer Rupiah; masukan lewat `CurrencyInput`, tampilan format `id-ID`.
- URL perusahaan lewat `companyUrl()` (`/c/{company}`), jangan literal path.
- Permission baru wajib lewat migrasi dan `MasterPermissionSeeder`; perubahan perilaku modul wajib memperbarui `docs/module/<modul>.md` dan `resources/video/<slug>/guide.ts` di commit yang sama.
- Repo ini publik: jangan menulis rahasia, IP server, atau data perusahaan/klien asli; contoh dan screenshot memakai data contoh.
