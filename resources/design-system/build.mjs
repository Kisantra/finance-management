#!/usr/bin/env node
/*
 * Sinkronisasi Design System "Kisantra Finance · Obsidian" ke folder artifact Claude.
 *
 *   node resources/design-system/build.mjs            # semua
 *   node resources/design-system/build.mjs --only=tokens,bundle   # sebagian (tokens readme komponen libs bundle css previews cover dts)
 *
 * Keluaran: storage/design-system/project/** (di luar git). Cara menerbitkan: docs/design-system/README.md
 * › "Design System di Claude & sinkronisasi". Memakai esbuild, @tailwindcss/node, @tailwindcss/oxide
 * yang sudah terpasang; tidak menambah dependensi.
 */
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FONT_STACK, OB_TOKENS, RADIUS, SHADOW, SPACING, TYPE_STYLES } from './tokens-meta.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.join(ROOT, 'storage', 'design-system', 'project');
const NAMESPACE = 'KisantraObsidian';
const TITLE = 'Kisantra Finance · Obsidian';
const only = (process.argv.find((a) => a.startsWith('--only=')) ?? '').slice(7).split(',').filter(Boolean);
const want = (k) => only.length === 0 || only.includes(k);

const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const wr = (rel, text) => {
    const f = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text);
};
const log = (...a) => console.log('[ds]', ...a);

/* Berkas dokumen komponen -> nama folder komponen (pengenal JS ASCII). `live` = ada di bundel. */
export const KOMPONEN = [
    ['button', 'Button', 'Aksi', true], ['badge', 'Badge', 'Aksi', true], ['tooltip', 'Tooltip', 'Overlay', true],
    ['input', 'Input', 'Formulir', true], ['textarea', 'Textarea', 'Formulir', true], ['label', 'Label', 'Formulir', true],
    ['checkbox', 'Checkbox', 'Formulir', true], ['switch', 'Switch', 'Formulir', true], ['slider', 'Slider', 'Formulir', true],
    ['color-input', 'ColorInput', 'Formulir', true], ['segmented-control', 'SegmentedControl', 'Formulir', true],
    ['combobox', 'Combobox', 'Formulir', true], ['autocomplete', 'Autocomplete', 'Formulir', true],
    ['date-picker', 'DatePicker', 'Formulir', true], ['currency-input', 'CurrencyInput', 'Formulir', true],
    ['file-upload', 'FileUpload', 'Formulir', true], ['form-section', 'FormSection', 'Formulir', true],
    ['card', 'Card', 'Tata letak', true], ['separator', 'Separator', 'Tata letak', true], ['scroll-area', 'ScrollArea', 'Tata letak', true],
    ['page-header', 'PageHeader', 'Tata letak', true], ['stats-card', 'StatsCard', 'Tata letak', true],
    ['skeleton', 'Skeleton', 'Umpan balik', true], ['empty-state', 'EmptyState', 'Umpan balik', true],
    ['avatar', 'Avatar', 'Tampilan data', true], ['data-table', 'DataTable', 'Tampilan data', true], ['pagination', 'Pagination', 'Navigasi', true],
    ['tabs', 'Tabs', 'Navigasi', true],
    ['dialog', 'Dialog', 'Overlay', true], ['sheet', 'Sheet', 'Overlay', true], ['popover', 'Popover', 'Overlay', true],
    ['dropdown-menu', 'DropdownMenu', 'Overlay', true], ['confirm-dialog', 'ConfirmDialog', 'Overlay', true],
    ['file-preview-dialog', 'FilePreviewDialog', 'Overlay', true],
    ['journal-box', 'JournalBox', 'Keuangan', true], ['financing', 'FinancingBadge', 'Keuangan', true],
    ['bank-logo', 'BankLogo', 'Keuangan', true], ['cash-flow-chart', 'CashFlowChart', 'Keuangan', true],
    ['invoice-ob', 'InvoiceStatusPill', 'Domain', true], ['status-pill-loan', 'LoanStatusPill', 'Domain', true],
    ['status-pill-receivable', 'ReceivableStatusPill', 'Domain', true], ['status-pill-reimbursement', 'ReimbursementStatusPill', 'Domain', true],
    ['widget', 'Widget', 'Domain', true], ['auth-form', 'PasswordInput', 'Domain', true], ['app-link', 'AppLink', 'Domain', true],
    ['language-switcher', 'LanguageSwitcher', 'Domain', true], ['quick-add-category-dialog', 'QuickAddCategoryDialog', 'Domain', true],
    ['baca-struk', 'BacaStruk', 'Domain', false], ['saran-kategori', 'SaranKategori', 'Domain', false], ['tutorial-button', 'TutorialButton', 'Domain', false],
];

/* ---------- tokens ---------- */
function parseVars(block) {
    const o = {};
    for (const m of block.matchAll(/--ob-([a-z0-9-]+):\s*([^;]+);/g)) o[m[1]] = m[2].trim();
    return o;
}
function themes() {
    const css = rd('resources/design-system/tokens.css');
    const light = css.match(/:root,\s*\.ob-light\s*\{([^}]*)\}/);
    const dark = css.match(/\n\.dark\s*\{([^}]*)\}/);
    if (!light || !dark) throw new Error('Blok token --ob-* tidak ditemukan di tokens.css');
    return { light: parseVars(light[1]), dark: parseVars(dark[1]) };
}
function parseColor(v) {
    v = v.trim();
    let m = v.match(/^#([0-9a-f]{6})$/i);
    if (m) return { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4, 6), 16), a: 1 };
    m = v.match(/^rgba?\(([^)]+)\)$/);
    if (m) {
        const p = m[1].split(',').map((s) => parseFloat(s));
        return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 };
    }
    throw new Error('Warna tidak terbaca: ' + v);
}
const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
const lum = (c) => {
    const f = (x) => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
};
const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
};
export function contrastReport() {
    const T = themes();
    const rows = [];
    for (const [name, meta] of Object.entries(OB_TOKENS)) {
        if (!meta.on) continue;
        for (const th of ['light', 'dark']) {
            for (const ground of meta.on) {
                const bg = over(parseColor(T[th][ground]), parseColor(T[th].page));
                const fg = over(parseColor(T[th][name]), bg);
                const r = ratio(fg, bg);
                rows.push({ token: name, theme: th, ground, ratio: Math.round(r * 100) / 100, min: meta.min, pass: r >= meta.min, nonText: !!meta.nonText });
            }
            if (meta.white) {
                const bg = parseColor(T[th][name]);
                const r = ratio({ r: 255, g: 255, b: 255, a: 1 }, bg);
                rows.push({ token: name, theme: th, ground: 'teks putih', ratio: Math.round(r * 100) / 100, min: 4.5, pass: r >= 4.5, nonText: false });
            }
        }
    }
    return rows;
}
function tokens() {
    const T = themes();
    const rep = contrastReport();
    const names = Object.keys(T.light);
    const miss = names.filter((n) => !(n in T.dark)).concat(Object.keys(T.dark).filter((n) => !(n in T.light)));
    if (miss.length) throw new Error('Token tidak sejajar antar tema: ' + miss);
    const colorTokens = names.map((n) => {
        const meta = OB_TOKENS[n];
        if (!meta) throw new Error(`Token ob-${n} belum punya catatan di tokens-meta.mjs`);
        let usage = meta.usage;
        const fails = rep.filter((r) => r.token === n && !r.pass);
        if (fails.length) {
            const txt = fails.map((f) => `${f.theme === 'light' ? 'terang' : 'gelap'} pada ${f.ground} ${f.ratio}:1`).join('; ');
            usage += meta.nonText
                ? ` Kontras tepi/ikon di bawah 3:1 (${txt}): sumber memang dekoratif, jangan jadikan satu-satunya penanda batas kontrol.`
                : ` PERHATIAN kontras di bawah ${meta.min}:1 (${txt}); pasangan sumber dipertahankan.`;
        }
        if (/^(line|line-soft|line-strong)$/.test(n) === false && /rgba/.test(T.light[n] + T.dark[n])) {
            usage += ' Nilai berupa rgba() langsung (bukan hasil color-mix).';
        }
        return { name: 'ob-' + n, value: { light: T.light[n], dark: T.dark[n] }, usage };
    });
    const json = {
        name: TITLE,
        version: 1,
        color: { themes: [{ id: 'light', name: 'Terang' }, { id: 'dark', name: 'Gelap' }], tokens: colorTokens },
        type: {
            fonts: [],
            families: { sans: FONT_STACK },
            groups: [{ name: 'Plus Jakarta Sans', family: 'sans', styles: TYPE_STYLES }],
        },
        spacing: { tokens: SPACING },
        radius: { tokens: RADIUS },
        shadow: { tokens: SHADOW },
    };
    wr('tokens.json', JSON.stringify(json, null, 2) + '\n');
    log('tokens.json', colorTokens.length, 'token warna');
    const fails = rep.filter((r) => !r.pass);
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(path.join(path.dirname(OUT), 'kontras.json'), JSON.stringify(rep, null, 2));
    log('kontras: gagal', fails.length, 'dari', rep.length);
}

/* ---------- README ---------- */
const pecahTautan = (s) =>
    s
        .replace(/\[([^\]]+)\]\((?:\.\.?\/|\/)[^)]*\)/g, (_m, t) => t)
        .replace(/\[([^\]]+)\]\(((?!https?:)[^)]+\.(?:md|tsx?|ts))\)/g, (_m, t) => t);

const KONSUMSI = `## Memakai design system ini

Aplikasi sumbernya Laravel + Inertia + React. Bundel di sini adalah **komponen React ASLI aplikasi** (bukan tiruan), dibundel dengan esbuild dari \`resources/js/components/**\`.

- Global bundel: \`window.${NAMESPACE}\` (\`components/bundle.js\`, skrip klasik). Butuh React 19 + ReactDOM: dibawa sebagai \`components/lib/react.js\` dan \`components/lib/react-dom.js\` (React 19 tidak punya build UMD, jadi dibundel; muat keduanya sebelum \`bundle.js\`).
- Gaya: \`tokens.css\` (token \`--ob-*\`) lalu \`components/bundle.css\` (hasil kompilasi Tailwind 4 dari \`resources/css/app.css\`).
- Tema: token berganti sendiri lewat atribut \`data-theme="light|dark"\` pada \`<html>\`. Kode halaman tidak pernah menulis awalan \`dark:\`.
- Di aplikasi, \`@inertiajs/react\` (Link/usePage/router) tidak ada di sini: bundel memakai stub (tautan menjadi \`<a>\` biasa). \`t()\` mengembalikan teks Indonesia; kunci terjemahan = teks Indonesia persis.
- Semua teks, nama, dan angka di pratinjau adalah **data contoh** (fiktif).
- Komponen yang butuh server (BacaStruk, SaranKategori) atau pustaka video (TutorialButton) hanya punya pratinjau statis; catatan ada di README komponennya.
- Aset: \`assets/Logo\` (logo aplikasi) dan \`assets/Logo bank\` (katalog \`BankLogo\`, dipakai lewat \`bankName\`, bukan berkas langsung).

`;

function readme() {
    let s = rd('docs/DESIGN.md');
    s = s.replace(/^---[\s\S]*?\n---\n/, '');
    s = s.replace(/^\s*# Kisantra Finance Management — Obsidian\s*\n/, '');
    s = pecahTautan(s);
    s = s.replace(/^Berkas ini adalah satu-satunya sumber kebenaran visual aplikasi\.[^\n]*\n/m, 'Sumber kebenaran visual aplikasi Finance Management. Nilai token disalin dari `resources/design-system/tokens.css` (blok `.ob-light` untuk terang, `.dark` untuk gelap); bila berbeda, `tokens.css` yang benar.\n');
    s = s.replace(/^## Overview\n/m, KONSUMSI + '## Prinsip (Overview)\n');
    s = s.replace(/\n- Tahap 3 akan menambahkan[^\n]*\n/, '\n');
    wr('README.md', s.trim() + '\n');
    log('README.md');
}

/* ---------- README komponen ---------- */
function komponen() {
    for (const [file, name, , live] of KOMPONEN) {
        let s = rd(`docs/design-system/komponen/${file}.md`);
        s = s.replace(/^# .*\n+/, '');
        s = s.replace(/^!\[[^\]]*\]\([^)]*\)\n+/gm, ''); // gambar tangkapan repo: tidak ikut
        s = pecahTautan(s);
        const catatan = live
            ? ''
            : `> Pratinjau di sini statis (rendisi mock): komponen ini butuh ${name === 'TutorialButton' ? 'pustaka video Remotion dan registri panduan aplikasi' : 'server aplikasi (endpoint AI/riwayat transaksi)'}, jadi tidak ikut bundel. Kode sumber: lihat bagian Impor.\n\n`;
        wr(`components/${name}/README.md`, catatan + s.trim() + '\n');
    }
    log('README komponen', KOMPONEN.length);
}

/* ---------- libs React 19 ---------- */
async function libs() {
    const tmp = path.join(HERE, '.tmp');
    fs.mkdirSync(tmp, { recursive: true });
    fs.writeFileSync(path.join(tmp, 'react-entry.js'), `import R from 'react';\nimport * as J from 'react/jsx-runtime';\nwindow.React = R;\nwindow.ReactJSXRuntime = J;\n`);
    fs.writeFileSync(
        path.join(tmp, 'react-dom-entry.js'),
        `import * as D from 'react-dom';\nimport * as C from 'react-dom/client';\nwindow.ReactDOM = Object.assign({}, D, C);\n`,
    );
    const common = { bundle: true, format: 'iife', minify: true, platform: 'browser', define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'none', absWorkingDir: ROOT, logLevel: 'warning' };
    const reactExt = { name: 'react-global', setup(b) { b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'g' })); b.onLoad({ filter: /.*/, namespace: 'g' }, () => ({ contents: 'module.exports = window.React;', loader: 'js' })); } };
    const r1 = await esbuild.build({ ...common, entryPoints: [path.join(tmp, 'react-entry.js')], write: false });
    const r2 = await esbuild.build({ ...common, entryPoints: [path.join(tmp, 'react-dom-entry.js')], plugins: [reactExt], write: false });
    const v = JSON.parse(rd('node_modules/react/package.json')).version;
    wr('components/lib/react.js', r1.outputFiles[0].text);
    wr('components/lib/react-dom.js', r2.outputFiles[0].text);
    fs.rmSync(tmp, { recursive: true, force: true });
    log('libs React', v, r1.outputFiles[0].text.length, r2.outputFiles[0].text.length);
    return v;
}
const reactVersion = () => JSON.parse(rd('node_modules/react/package.json')).version;

/* ---------- bundle ---------- */
const globalsPlugin = {
    name: 'globals',
    setup(b) {
        const map = { react: 'window.React', 'react/jsx-runtime': 'window.ReactJSXRuntime', 'react-dom': 'window.ReactDOM', 'react-dom/client': 'window.ReactDOM' };
        b.onResolve({ filter: /^(react|react\/jsx-runtime|react-dom|react-dom\/client)$/ }, (a) => ({ path: a.path, namespace: 'g' }));
        b.onLoad({ filter: /.*/, namespace: 'g' }, (a) => ({ contents: `module.exports = ${map[a.path]};`, loader: 'js' }));
    },
};
const appPlugin = {
    name: 'app',
    setup(b) {
        b.onResolve({ filter: /^@inertiajs\/react$/ }, () => ({ path: path.join(HERE, 'stubs', 'inertia.tsx') }));
        b.onResolve({ filter: /^@\// }, (a) => b.resolve('./' + a.path.slice(2), { resolveDir: path.join(ROOT, 'resources/js'), kind: a.kind }));
        b.onLoad({ filter: /\.css$/ }, () => ({ contents: '', loader: 'js' }));
        b.onResolve({ filter: /locales\/(en|zh)\.json$/ }, () => ({ path: 'vazio', namespace: 'vazio' }));
        b.onLoad({ filter: /.*/, namespace: 'vazio' }, () => ({ contents: '{}', loader: 'json' }));
        b.onLoad({ filter: /resources[\\/]js[\\/]lib[\\/]banks\.ts$/ }, (a) => {
            let src = fs.readFileSync(a.path, 'utf8');
            src = src.replace(/return `\/images\/banks\/\$\{bank\.slug\}\.svg`;/, 'return ((globalThis as any).__BANK_LOGOS ?? {})[bank.slug] ?? `/images/banks/${bank.slug}.svg`;');
            return { contents: src, loader: 'ts', resolveDir: path.dirname(a.path) };
        });
    },
};
const scriptSafe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '\\x3C!--');

async function bundle() {
    const exportsOf = fs.readFileSync(path.join(HERE, 'entry.tsx'), 'utf8');
    const res = await esbuild.build({
        entryPoints: [path.join(HERE, 'entry.tsx')],
        bundle: true,
        format: 'iife',
        globalName: NAMESPACE,
        minify: true,
        platform: 'browser',
        target: 'es2020',
        jsx: 'automatic',
        define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}', 'import.meta.env.DEV': 'false' },
        plugins: [globalsPlugin, appPlugin],
        legalComments: 'none',
        absWorkingDir: ROOT,
        write: false,
        logLevel: 'warning',
        tsconfigRaw: { compilerOptions: { jsx: 'react-jsx' } },
    });
    const live = KOMPONEN.filter((k) => k[3]).map((k) => ({ name: k[1] }));
    let js = res.outputFiles[0].text;
    js = scriptSafe(js);
    js = `/* @ds-bundle: ${JSON.stringify({ format: 4, namespace: NAMESPACE, components: live })} */\n${js}\nwindow.${NAMESPACE} = ${NAMESPACE};\n`;
    if (js.length > 6e6) throw new Error('bundle.js > 6 MB');
    wr('components/bundle.js', js);
    log('bundle.js', (js.length / 1024).toFixed(0), 'KB');
    void exportsOf;
}

/* ---------- css ---------- */
async function css() {
    const { compile } = await import(pathToFileURL(path.join(ROOT, 'node_modules/@tailwindcss/node/dist/index.mjs')).href);
    const { Scanner } = await import(pathToFileURL(path.join(ROOT, 'node_modules/@tailwindcss/oxide/index.js')).href).then((m) => m.default ?? m);
    let src = rd('resources/css/app.css');
    src = src.replace("@import '../design-system/tokens.css';", rd('resources/design-system/tokens.css'));
    const font = fs.readFileSync(path.join(ROOT, 'resources/css/fonts/plus-jakarta-sans.woff2')).toString('base64');
    const fontCss = rd('resources/css/fonts/plus-jakarta-sans.css').replace('./plus-jakarta-sans.woff2', `data:font/woff2;base64,${font}`);
    src = src.replace("@import './fonts/plus-jakarta-sans.css';", fontCss);
    src = src.replace(/^@source .*$/gm, '');
    src = src.replace(/@custom-variant dark .*;/, '@custom-variant dark (&:where(.dark, .dark *, [data-theme="dark"], [data-theme="dark"] *));');
    // Token terang/gelap datang dari tokens.css (data-theme); di sini hanya kelas pemaksa .ob-light dan .dark.
    src = src.replace(/:root,\s*\n\.ob-light \{/, '.ob-light {');
    const compiler = await compile(src, { base: ROOT, onDependency() {} });
    const sources = [
        { base: path.join(ROOT, 'resources/js/components'), pattern: '**/*', negated: false },
        { base: path.join(ROOT, 'resources/js/lib'), pattern: '**/*', negated: false },
        { base: path.join(ROOT, 'resources/js/pages/invoices/components'), pattern: 'ob.tsx', negated: false },
        { base: path.join(ROOT, 'resources/js/pages/loans/components'), pattern: 'pjm.tsx', negated: false },
        { base: path.join(ROOT, 'resources/js/pages/receivables/components'), pattern: 'ptg.tsx', negated: false },
        { base: path.join(ROOT, 'resources/js/pages/reimbursements/components'), pattern: 'rb.tsx', negated: false },
        { base: HERE, pattern: 'previews/**/*', negated: false },
    ];
    const candidates = new Scanner({ sources }).scan();
    let out = compiler.build(candidates);
    out +=
        '\nbody{margin:0;background:var(--ob-page);color:var(--ob-ink);font-family:var(--font-sans);-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}\n';
    if (/<\/style/i.test(out)) out = out.replace(/<\/style/gi, '<\\/style');
    wr('components/bundle.css', out);
    log('bundle.css', (out.length / 1024).toFixed(0), 'KB,', candidates.length, 'kandidat');
}

/* ---------- index.d.ts dari tabel Props di dokumen ---------- */
function dts() {
    const L = ["import type * as React from 'react';", `// Tipe props diturunkan dari tabel Props di components/<Nama>/README.md (dokumentasi, tidak diperiksa tipe).`, ''];
    const names = [];
    for (const [file, name, , live] of KOMPONEN) {
        if (!live) continue;
        const s = rd(`docs/design-system/komponen/${file}.md`);
        const props = [];
        for (const line of s.split('\n')) {
            const m = line.split('\\|').join(String.fromCharCode(1)).match(/^\|\s*`([A-Za-z_]+)`\s*\|\s*(.+?)\s*\|\s*(.*?)\s*\|\s*(.*)\|\s*$/);
            if (!m) continue;
            let type = m[2].split(String.fromCharCode(1)).join('|').trim();
            const tm = type.match(/^`(.*)`$/);
            type = tm ? tm[1] : 'unknown';
            if (/[`]/.test(type)) type = 'unknown';
            const req = /wajib/i.test(m[3]);
            props.push(`    ${/^[A-Za-z_]+$/.test(m[1]) ? m[1] : JSON.stringify(m[1])}${req ? '' : '?'}: ${type};`);
        }
        names.push(name);
        L.push(`export interface ${name}Props {`, ...(props.length ? [...new Set(props)] : ['    [key: string]: unknown;']), '}', `export declare const ${name}: React.ComponentType<${name}Props>;`, '');
    }
    L.push(
        'export declare function t(key: string): string;',
        'export declare const TooltipButton: React.ComponentType<ButtonProps & { tip: string }>;',
        'export declare const DocumentTable: React.ComponentType<{ width: number | "100%"; className?: string; children: React.ReactNode }>;',
        'export declare const FilePicker: React.ComponentType<React.RefAttributes<HTMLInputElement> & { accept: string; label?: string; onSelectFile: (file: File) => void }>;',
    );
    L.push(`declare global { interface Window { ${NAMESPACE}: Record<string, unknown> } }`, '');
    wr('components/index.d.ts', L.join('\n'));
    log('index.d.ts', names.length);
}

/* ---------- previews & cover ---------- */
async function previews() {
    const mod = await import(pathToFileURL(path.join(HERE, 'previews.mjs')).href);
    await mod.buildPreviews({ HERE, ROOT, wr, log, KOMPONEN, NAMESPACE, globalsPlugin });
}

/* ---------- aset + indeks ---------- */
function assetsMap() {
    const f = path.join(HERE, 'assets-map.json');
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}
function assets() {
    wr('assets/Logo/README.md', '# Logo\n\n- `kisantra.png` — logo perusahaan Kisantra (berkas publik aplikasi, `public/images/kisantra.png`). PNG berwarna; pakai apa adanya di atas latar terang, jangan diwarnai ulang. Stempel, tanda tangan, dan kop surat sengaja TIDAK disertakan.\n');
    wr('assets/Logo bank/README.md', '# Logo bank\n\nKatalog `BANKS` (`@/lib/banks`): satu SVG per bank/dompet digital yang dikenali `BankLogo` dari nama bank bebas (`bankName`). Logo resmi dirancang untuk latar terang, karena itu `BankLogo` selalu menaruhnya di tile putih (`bg-white`) di kedua tema. Gunakan komponen `BankLogo`, bukan berkas langsung; nama berkas = `slug` bank (mis. `bca.svg`).\n');
    log('README aset');
}
function index() {
    const map = assetsMap();
    const files = (g) => Object.fromEntries(Object.entries(map[g]).map(([name, v]) => [name, { name, blob: v.id, size: v.size, type: v.type }]));
    const groups = map ? Object.keys(map) : [];
    const json = {
        v: 3,
        layout: 'files',
        createdOnFiles: { v: 1, at: new Date().toISOString() },
        title: TITLE,
        namespace: NAMESPACE,
        libraries: [
            { name: 'react', version: reactVersion(), global: 'React', file: 'components/lib/react.js' },
            { name: 'react-dom', version: reactVersion(), global: 'ReactDOM', file: 'components/lib/react-dom.js' },
        ],
        sections: {},
        groups,
        assetGroups: Object.fromEntries(groups.map((g) => [g, { name: g, tile: g === 'Logo' ? 'l' : 'm', order: Object.keys(map[g]), files: files(g) }])),
        blobs: {},
        docs: { readme: 'project/README.md', sections: [] },
        lastChange: { by: 'Claude', at: new Date().toISOString(), via: 'Claude Code', note: 'Sinkronisasi dari repositori (resources/design-system/build.mjs)' },
    };
    wr('design-system.json', JSON.stringify(json, null, 2) + '\n');
    log('design-system.json (indeks) — kirim TERAKHIR, setelah membaca versi live-nya');
}

const steps = { tokens, readme, komponen, libs, bundle, css, dts, previews, assets, index };
for (const [k, fn] of Object.entries(steps)) {
    if (want(k)) await fn();
}
void reactVersion;
