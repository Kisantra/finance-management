#!/usr/bin/env node
/**
 * Penjaga design system Obsidian (tahap 2) — kode BARU yang melanggar docs/DESIGN.md ditolak, pelanggaran lama
 * dibekukan di tests/design-check-baseline.json (hitungan per berkas per aturan).
 *
 *   npm run design:check                                  # seluruh resources/js, dibandingkan dengan baseline
 *   npm run design:check -- --scope pages/invoices        # hanya folder/berkas tertentu (boleh berulang)
 *   npm run design:check -- --ringkas                     # hanya ringkasan
 *   npm run design:check -- --root <folder>               # akar sumber lain (dipakai tes pemindai; tanpa baseline)
 *   npm run design:check -- --baseline <berkas.json>      # baseline lain
 *   npm run design:check -- --buat-baseline               # tulis baseline pertama kali (menolak bila berkas sudah ada)
 *   npm run design:check -- --perbarui-baseline           # tulis ulang baseline; MENOLAK menaikkan angka (hanya turun/hapus)
 *
 * Aturan (kode dicetak di tiap galat):
 *   D1-dark        awalan `dark:` — token ob-* sudah berganti per tema.
 *   D2-palet       warna palet mentah Tailwind (bg-zinc-100, text-blue-600, …) dan white/black di luar
 *                  pemakaian sah: `text-white` (teks di atas ob-act-fill), `bg-black/N` (latar overlay) dan
 *                  `shadow-black/N` (bayangan panel melayang). `bg-white` hanya tile BankLogo (baseline).
 *   D3-hex         hex / rgb() / hsl() di kelas arbitrer (bg-[#fff]) dan di prop `style`. Warna data grafik
 *                  (opsi ApexCharts/Chart.js) tidak dipindai: pustaka grafik tidak bisa membaca kelas.
 *   D4-radius      radius di luar skala (rounded-md, rounded-xs, rounded-[10px], termasuk bentuk sisi).
 *                  Skala sah: rounded (mikro) · -sm · -lg · -xl · -2xl · -3xl · -full · -none.
 *   D5-<elemen>    elemen HTML mentah yang sudah punya komponen: select, date, file, color, range, checkbox,
 *                  radio, input, textarea, button, hr, table, label, title (atribut title= → Tooltip).
 *                  Tidak berlaku di components/ui/** (di sana primitifnya dibuat) dan di berkas pembungkus
 *                  tabel/unggah yang disebut di PENGECUALIAN_BERKAS.
 *   D0-abaikan     komentar desain-abaikan tanpa alasan.
 *
 * Pengecualian SATU baris: komentar `// desain-abaikan: <alasan>` (atau `{/* desain-abaikan: <alasan> *\/}`
 * di JSX) di baris yang sama atau tepat di atasnya bila baris itu murni komentar. Tanpa alasan = galat.
 *
 * Tidak dipindai: berkas hasil generator Wayfinder (routes/, actions/, wayfinder/), locales/, dan .d.ts.
 * pages/guide/** DIPINDAI (docs/DESIGN.md tidak mengecualikannya; hanya kerangkanya yang terpisah).
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import ts from 'typescript';

const ROOT = process.cwd();
let SRC = path.join(ROOT, 'resources', 'js');
let berkasBaseline = path.join(ROOT, 'tests', 'design-check-baseline.json');
let pakaiBaseline = true;
const DIABAIKAN = ['routes/', 'actions/', 'wayfinder/', 'locales/'];

/** Pembungkus sah: berkas → kode aturan D5 yang boleh memakai elemen mentah di sana. */
const PENGECUALIAN_BERKAS = {
    'components/shared/data-table.tsx': ['D5-table'],
    'components/shared/journal-box.tsx': ['D5-table'],
    'components/shared/file-upload.tsx': ['D5-input', 'D5-file'],
};

/* ── Argumen ─────────────────────────────────────────────────────────────────────────────────── */

const argv = process.argv.slice(2);
const cakupan = [];
let hanyaRingkasan = false;
let buatBaseline = false;
let perbaruiBaseline = false;
for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--scope' || a === '--cakupan') {
        cakupan.push(argv[++i]);
    } else if (a.startsWith('--scope=') || a.startsWith('--cakupan=')) {
        cakupan.push(a.split('=').slice(1).join('='));
    } else if (a === '--ringkas') {
        hanyaRingkasan = true;
    } else if (a === '--root') {
        SRC = path.resolve(ROOT, argv[++i]);
        pakaiBaseline = false;
    } else if (a === '--baseline') {
        berkasBaseline = path.resolve(ROOT, argv[++i]);
        pakaiBaseline = true;
    } else if (a === '--buat-baseline') {
        buatBaseline = true;
    } else if (a === '--perbarui-baseline') {
        perbaruiBaseline = true;
    } else if (a === '--help' || a === '-h') {
        console.log('Pemakaian: node tests/design-check.mjs [--scope <folder|berkas>]... [--ringkas] [--root <folder>] [--baseline <berkas>] [--buat-baseline | --perbarui-baseline]');
        process.exit(0);
    } else {
        console.error(`Argumen tidak dikenal: ${a}`);
        process.exit(2);
    }
}
if ((buatBaseline || perbaruiBaseline) && cakupan.length > 0) {
    console.error('Baseline hanya bisa ditulis dari pemindaian penuh (tanpa --scope).');
    process.exit(2);
}

function resolveCakupan(p) {
    const ada = [path.resolve(ROOT, p), path.resolve(SRC, p)].find((k) => fs.existsSync(k));
    if (!ada) {
        console.error(`Cakupan tidak ditemukan: ${p}`);
        process.exit(2);
    }
    return ada;
}
const cakupanAbs = cakupan.map(resolveCakupan);
const pindaiPenuh = cakupanAbs.length === 0;

/* ── Daftar berkas ───────────────────────────────────────────────────────────────────────────── */

const rel = (abs) => path.relative(SRC, abs).split(path.sep).join('/');

function daftarBerkas(dir) {
    const hasil = [];
    for (const entri of fs.readdirSync(dir, { withFileTypes: true })) {
        const abs = path.join(dir, entri.name);
        if (entri.isDirectory()) {
            if (entri.name !== 'node_modules') {
                hasil.push(...daftarBerkas(abs));
            }
        } else if (/\.(ts|tsx)$/.test(entri.name) && !entri.name.endsWith('.d.ts')) {
            hasil.push(abs);
        }
    }
    return hasil;
}

const berkasDipindai = daftarBerkas(SRC)
    .filter((abs) => !DIABAIKAN.some((d) => rel(abs).startsWith(d)))
    .filter((abs) => pindaiPenuh || cakupanAbs.some((c) => abs === c || abs.startsWith(c + path.sep)))
    .sort();

/* ── Pola ────────────────────────────────────────────────────────────────────────────────────── */

const AWALAN = 'ring-offset|border-[xytblrse]|bg|text|border|ring|fill|stroke|from|to|via|divide|outline|shadow|decoration|placeholder|accent|caret';
const WARNA = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const TEPI = String.raw`(?<![\w-])`;
const AKHIR = String.raw`(?![\w-])`;

const POLA_DARK = new RegExp(String.raw`(?<![\w-])dark:(?=[\w!\[&*-])`, 'g');
const POLA_PALET = new RegExp(`${TEPI}(?:${AWALAN})-(?:${WARNA})-(?:50|[1-9]00|950)${AKHIR}`, 'g');
const POLA_PUTIH_HITAM = new RegExp(`${TEPI}(${AWALAN})-(white|black)(\\/(?:\\d+|\\[[^\\]\\s]+\\]))?${AKHIR}`, 'g');
const POLA_HEX_KELAS = new RegExp(`${TEPI}(?:${AWALAN})-\\[[^\\]\\s]*(?:#[0-9a-fA-F]{3,8}\\b|rgba?\\(|hsla?\\(|oklch\\()`, 'g');
const POLA_WARNA_LITERAL = /#[0-9a-fA-F]{3,8}\b|\brgba?\((?![^)]*var\()|\bhsla?\((?![^)]*var\()/;
const POLA_RADIUS = new RegExp(
    `${TEPI}rounded(?:-(?:t|r|b|l|s|e|tl|tr|br|bl|ss|se|ee|es))?(?:-(none|xs|sm|md|lg|xl|2xl|3xl|full|\\[[^\\]\\s]*\\]|\\([^)\\s]*\\)))?${AKHIR}`,
    'g',
);
const RADIUS_SAH = new Set([undefined, 'none', 'sm', 'lg', 'xl', '2xl', '3xl', 'full']);

/** Pemakaian white/black yang sah (lihat docs/DESIGN.md › Components). */
function putihHitamSah(awalan, warna, opasitas) {
    return (
        (awalan === 'text' && warna === 'white' && !opasitas) ||
        (awalan === 'bg' && warna === 'black' && Boolean(opasitas)) ||
        (awalan === 'shadow' && warna === 'black' && Boolean(opasitas))
    );
}

const ELEMEN = {
    select: ['D5-select', 'Combobox', '@/components/ui/combobox'],
    textarea: ['D5-textarea', 'Textarea', '@/components/ui/textarea'],
    button: ['D5-button', 'Button', '@/components/ui/button'],
    hr: ['D5-hr', 'Separator', '@/components/ui/separator'],
    table: ['D5-table', 'DataTable', '@/components/shared/data-table'],
    label: ['D5-label', 'Label', '@/components/ui/label'],
};
const INPUT_TIPE = {
    date: ['D5-date', 'DatePicker', '@/components/ui/date-picker'],
    file: ['D5-file', 'FileUpload', '@/components/shared/file-upload'],
    color: ['D5-color', 'ColorInput', '@/components/ui/color-input'],
    range: ['D5-range', 'Slider', '@/components/ui/slider'],
    checkbox: ['D5-checkbox', 'Checkbox', '@/components/ui/checkbox'],
    radio: ['D5-radio', 'SegmentedControl', '@/components/ui/segmented-control'],
};
const INPUT_UMUM = ['D5-input', 'Input / CurrencyInput', '@/components/ui/input atau @/components/shared/currency-input'];
const ELEMEN_TITLE = ['D5-title', 'Tooltip', '@/components/ui/tooltip'];

/* ── Pemindaian satu berkas ──────────────────────────────────────────────────────────────────── */

const temuan = []; // { berkas, baris, kolom, kode, pesan }
const galatTetap = []; // galat yang tidak bisa dibekukan (D0)

function pindai(abs) {
    const teks = fs.readFileSync(abs, 'utf8');
    const berkas = rel(abs);
    const sf = ts.createSourceFile(abs, teks, ts.ScriptTarget.Latest, true, abs.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const baris = teks.split(/\r?\n/);
    const dalamUi = berkas.startsWith('components/ui/');
    const bebasD5 = PENGECUALIAN_BERKAS[berkas] ?? [];

    const abaikan = new Map();
    baris.forEach((isi, i) => {
        const m = isi.match(/desain-abaikan\b\s*:?\s*(.*)$/);
        if (!m) {
            return;
        }
        const alasan = m[1].replace(/\*\/.*$/, '').replace(/[}\s]+$/, '').trim();
        abaikan.set(i + 1, alasan || null);
        if (!alasan) {
            galatTetap.push({ berkas, baris: i + 1, kolom: 1, kode: 'D0-abaikan', pesan: 'komentar desain-abaikan wajib diberi alasan' });
        }
    });
    const diabaikan = (b) => {
        if (abaikan.get(b)) {
            return true;
        }
        const atas = (baris[b - 2] ?? '').trim();
        return /^(\/\/|\{\/\*|\/\*|\*)/.test(atas) && Boolean(abaikan.get(b - 1));
    };

    const lapor = (pos, kode, pesan) => {
        const { line, character } = sf.getLineAndCharacterOfPosition(pos);
        if (!diabaikan(line + 1)) {
            temuan.push({ berkas, baris: line + 1, kolom: character + 1, kode, pesan });
        }
    };

    const periksaTeksKelas = (node) => {
        const awal = node.getStart(sf);
        const isi = node.getText(sf);
        for (const m of isi.matchAll(POLA_DARK)) {
            lapor(awal + m.index, 'D1-dark', 'awalan `dark:` dilarang: token ob-* sudah berganti per tema. Hapus varian dark:.');
        }
        for (const m of isi.matchAll(POLA_PALET)) {
            lapor(awal + m.index, 'D2-palet', `warna palet mentah \`${m[0]}\`: pakai token ob-* (mis. bg-ob-inner, text-ob-ink-2, border-ob-line, nada ob-pos/neg/wait/late/act).`);
        }
        for (const m of isi.matchAll(POLA_PUTIH_HITAM)) {
            if (!putihHitamSah(m[1], m[2], m[3])) {
                lapor(awal + m.index, 'D2-palet', `\`${m[0]}\` di luar pemakaian sah (hanya text-white, bg-black/N, shadow-black/N): pakai token ob-* (ob-card, ob-ink, ob-invert, ob-invert-ink).`);
            }
        }
        for (const m of isi.matchAll(POLA_HEX_KELAS)) {
            lapor(awal + m.index, 'D3-hex', `warna literal di kelas arbitrer \`${m[0]}…\`: pakai token ob-*.`);
        }
        for (const m of isi.matchAll(POLA_RADIUS)) {
            if (!RADIUS_SAH.has(m[1])) {
                lapor(awal + m.index, 'D4-radius', `radius di luar skala \`${m[0]}\`: pakai rounded-sm/lg/xl/2xl/3xl/full (kartu 3xl, kartu-dalam 2xl, kontrol xl, tile lg, pil full).`);
            }
        }
    };

    const namaTag = (n) => (ts.isIdentifier(n.tagName) ? n.tagName.text : null);
    const atribut = (n, nama) => n.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText(sf) === nama);

    const periksaElemen = (node) => {
        const nama = namaTag(node);
        if (!nama || nama[0] !== nama[0].toLowerCase() || nama[0] === nama[0].toUpperCase()) {
            return;
        }
        const D5 = (info, tambahan = '', awalPesan = `<${nama}${tambahan}> mentah`) => {
            const [kode, komponen, impor] = info;
            if (!dalamUi && !bebasD5.includes(kode)) {
                lapor(node.getStart(sf), kode, `${awalPesan}: pakai ${komponen} (${impor}).`);
            }
        };
        if (nama === 'input') {
            const tipe = atribut(node, 'type');
            const nilai = tipe?.initializer && ts.isStringLiteral(tipe.initializer) ? tipe.initializer.text : null;
            if (nilai === 'hidden') {
                return;
            }
            D5(INPUT_TIPE[nilai] ?? INPUT_UMUM, nilai ? ` type="${nilai}"` : '');
        } else if (ELEMEN[nama]) {
            D5(ELEMEN[nama]);
        }
        const title = atribut(node, 'title');
        if (title) {
            D5(ELEMEN_TITLE, '', `atribut title= pada <${nama}> (tooltip bawaan peramban)`);
        }
    };

    const periksaStyle = (attr) => {
        if (attr.name.getText(sf) !== 'style' || !attr.initializer) {
            return;
        }
        const jelajah = (n) => {
            if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && POLA_WARNA_LITERAL.test(n.text)) {
                lapor(n.getStart(sf), 'D3-hex', `warna literal di prop style \`${n.text}\`: pakai token ob-* (kelas atau var(--ob-*)).`);
            }
            ts.forEachChild(n, jelajah);
        };
        jelajah(attr.initializer);
    };

    const kunjungi = (node) => {
        if (
            ts.isStringLiteral(node) ||
            ts.isNoSubstitutionTemplateLiteral(node) ||
            ts.isTemplateHead(node) ||
            ts.isTemplateMiddle(node) ||
            ts.isTemplateTail(node)
        ) {
            periksaTeksKelas(node);
        } else if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
            periksaElemen(node);
        } else if (ts.isJsxAttribute(node)) {
            periksaStyle(node);
        }
        ts.forEachChild(node, kunjungi);
    };
    kunjungi(sf);
}

for (const abs of berkasDipindai) {
    pindai(abs);
}

/* ── Hitungan & baseline ─────────────────────────────────────────────────────────────────────── */

/** berkas → kode → jumlah */
const hitung = {};
for (const t of temuan) {
    hitung[t.berkas] ??= {};
    hitung[t.berkas][t.kode] = (hitung[t.berkas][t.kode] ?? 0) + 1;
}

function urutkanBaseline(obj) {
    const hasil = {};
    for (const b of Object.keys(obj).sort()) {
        hasil[b] = Object.fromEntries(Object.entries(obj[b]).sort(([a], [c]) => a.localeCompare(c)));
    }
    return hasil;
}
const tulisBaseline = (files) =>
    fs.writeFileSync(berkasBaseline, JSON.stringify({ versi: 1, berkas: urutkanBaseline(files) }, null, 4) + '\n', 'utf8');
const totalPerKode = (files) => {
    const t = {};
    for (const k of Object.values(files)) {
        for (const [kode, n] of Object.entries(k)) {
            t[kode] = (t[kode] ?? 0) + n;
        }
    }
    return Object.fromEntries(Object.entries(t).sort(([a], [b]) => a.localeCompare(b)));
};
const cetakTotal = (judul, files) => {
    const t = totalPerKode(files);
    console.log(judul);
    for (const [kode, n] of Object.entries(t)) {
        console.log(`  ${kode.padEnd(14)} ${n}`);
    }
    console.log(`  ${'jumlah'.padEnd(14)} ${Object.values(t).reduce((a, b) => a + b, 0)} di ${Object.keys(files).length} berkas`);
};

if (galatTetap.length > 0 && (buatBaseline || perbaruiBaseline)) {
    console.error('Perbaiki galat D0 dulu (komentar desain-abaikan tanpa alasan) sebelum menulis baseline.');
    process.exit(1);
}

if (buatBaseline) {
    if (fs.existsSync(berkasBaseline)) {
        console.error(`${path.relative(ROOT, berkasBaseline)} sudah ada. Pakai --perbarui-baseline (hanya boleh menurunkan angka).`);
        process.exit(1);
    }
    tulisBaseline(hitung);
    cetakTotal(`Baseline dibuat: ${path.relative(ROOT, berkasBaseline)}`, hitung);
    process.exit(0);
}

const baseline = (() => {
    if (!pakaiBaseline || !fs.existsSync(berkasBaseline)) {
        return {};
    }
    try {
        return JSON.parse(fs.readFileSync(berkasBaseline, 'utf8')).berkas ?? {};
    } catch (e) {
        console.error(`Baseline tidak valid (${path.relative(ROOT, berkasBaseline)}): ${e.message}`);
        process.exit(2);
    }
})();

if (perbaruiBaseline) {
    const naik = [];
    for (const [b, kodeMap] of Object.entries(hitung)) {
        for (const [kode, n] of Object.entries(kodeMap)) {
            const lama = baseline[b]?.[kode] ?? 0;
            if (n > lama) {
                naik.push(`  ${b}  ${kode}: baseline ${lama} → kini ${n}`);
            }
        }
    }
    if (naik.length > 0) {
        console.error('Baseline TIDAK boleh dinaikkan. Perbaiki pelanggaran baru (atau pakai // desain-abaikan: <alasan>):\n' + naik.join('\n'));
        process.exit(1);
    }
    tulisBaseline(hitung);
    cetakTotal(`Baseline diperbarui: ${path.relative(ROOT, berkasBaseline)}`, hitung);
    process.exit(0);
}

/* ── Perbandingan ────────────────────────────────────────────────────────────────────────────── */

const galat = [...galatTetap];
const melebihi = []; // { berkas, kode, lama, kini }
const turun = [];
const dipindai = new Set(berkasDipindai.map(rel));

for (const [b, kodeMap] of Object.entries(hitung)) {
    for (const [kode, n] of Object.entries(kodeMap)) {
        const lama = baseline[b]?.[kode] ?? 0;
        if (n > lama) {
            melebihi.push({ berkas: b, kode, lama, kini: n });
            for (const t of temuan.filter((x) => x.berkas === b && x.kode === kode)) {
                galat.push({ ...t, pesan: `${t.pesan}${lama > 0 ? ` [baseline ${lama}, kini ${n}]` : ''}` });
            }
        }
    }
}
for (const [b, kodeMap] of Object.entries(baseline)) {
    if (!dipindai.has(b) && !pindaiPenuh) {
        continue;
    }
    for (const [kode, lama] of Object.entries(kodeMap)) {
        const kini = hitung[b]?.[kode] ?? 0;
        if (kini < lama) {
            turun.push({ berkas: b, kode, lama, kini });
        }
    }
}

const urut = (a, b) => a.berkas.localeCompare(b.berkas) || a.baris - b.baris || a.kolom - b.kolom;
galat.sort(urut);

if (!hanyaRingkasan) {
    let terakhir = '';
    for (const g of galat) {
        if (g.berkas !== terakhir) {
            console.log(`\nresources/js/${g.berkas}`);
            terakhir = g.berkas;
        }
        console.log(`  ${String(g.baris).padStart(4)}:${String(g.kolom).padEnd(3)} ${g.kode.padEnd(12)} ${g.pesan}`);
    }
}

console.log(`\nDipindai: ${berkasDipindai.length} berkas${pindaiPenuh ? '' : ` (cakupan: ${cakupan.join(', ')})`}`);
const barisBaseline = pakaiBaseline ? Object.keys(baseline).length : 0;
const semua = totalPerKode(hitung);
console.log(
    `Pelanggaran terdeteksi: ${Object.values(semua).reduce((a, b) => a + b, 0)}${Object.keys(semua).length ? ` (${Object.entries(semua).map(([k, n]) => `${k} ${n}`).join(', ')})` : ''}`,
);
console.log(pakaiBaseline ? `Baseline beku: ${barisBaseline} berkas (${path.relative(ROOT, berkasBaseline)})` : 'Tanpa baseline (mode --root).');

if (turun.length > 0) {
    const jumlah = turun.reduce((a, t) => a + (t.lama - t.kini), 0);
    console.log(`\nℹ ${jumlah} pelanggaran lama sudah diperbaiki (${turun.length} entri). Ketatkan baseline: npm run design:check -- --perbarui-baseline`);
}

if (galat.length > 0) {
    const ringkas = melebihi.length ? `${melebihi.length} entri berkas/aturan melebihi baseline` : '';
    console.log(`\n✖ ${galat.length} galat${ringkas ? ` (${ringkas})` : ''}.`);
    console.log('  Perbaiki memakai komponen/token yang disarankan. Pengecualian sah: `// desain-abaikan: <alasan>` di baris itu. Jangan menaikkan baseline.');
    process.exit(1);
}
console.log('\n✔ 0 galat baru');
