# AGENTS.md

Pintu masuk untuk agen atau model apa pun (Claude Code, Codex, Gemini, Cursor). Repo ini adalah satu-satunya sumber kebenaran: jangan bertanya ke pemilik proyek untuk hal yang sudah tertulis di bawah.

## Urutan baca

1. [Panduan proyek](.agents/README.md) — aturan kerja, katalog komponen, Quick Decision, multi bahasa, izin, dan perintah umum.
2. [`docs/DESIGN.md`](docs/DESIGN.md) — visual: [token Obsidian](resources/design-system/tokens.css), pola halaman, Do's and Don'ts, Iteration Guide.
3. [`docs/design-system/README.md`](docs/design-system/README.md) — indeks komponen; detail tiap komponen di `docs/design-system/komponen/<nama>.md`.
4. [`docs/module/README.md`](docs/module/README.md) — dokumentasi per modul bisnis (wajib dibaca sebelum menyentuh modul).

## Skill proyek

Pilih skill sesuai tugas dan baca `.agents/skills/<nama>/SKILL.md` sebelum mengerjakannya. Jika alat tidak menemukan skill secara otomatis, buka tautan di bawah secara langsung. Gunakan versi di repo saat ada skill pribadi bernama sama. Aturan proyek dan `docs/DESIGN.md` berlaku juga saat contoh dalam skill memakai teknologi atau gaya lain.

| Tugas | Skill |
|---|---|
| Perhitungan keuangan, pajak, dan pengetahuan akuntansi AI | [akuntansi-kisantra](.agents/skills/akuntansi-kisantra/SKILL.md) |
| Query, relasi, dan performa Laravel | [eloquent-best-practices](.agents/skills/eloquent-best-practices/SKILL.md), [performance-optimization](.agents/skills/performance-optimization/SKILL.md) |
| Desain antarmuka dan implementasi komponen | [frontend-design](.agents/skills/frontend-design/SKILL.md), [shadcn](.agents/skills/shadcn/SKILL.md), [tailwindcss-development](.agents/skills/tailwindcss-development/SKILL.md) |
| Analisis visual dari situs atau gambar | [design-system-extractor](.agents/skills/design-system-extractor/SKILL.md) |
| Pengujian browser dan laporan QA | [webapp-testing](.agents/skills/webapp-testing/SKILL.md), [qa-evidence](.agents/skills/qa-evidence/SKILL.md) |
| Pencarian, pembuatan, dan evaluasi skill | [find-skills](.agents/skills/find-skills/SKILL.md), [skill-creator](.agents/skills/skill-creator/SKILL.md), [writing-skills](.agents/skills/writing-skills/SKILL.md) |

Simpan skill baru di `.agents/skills/<nama>/` beserta skrip, referensi, dan asetnya. Gunakan `name` yang sama dengan nama folder, tulis `description` yang menjelaskan kapan skill dipakai, lalu perbarui tabel ini. Simpan konfigurasi khusus alat di lokasi bawaan masing-masing.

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
