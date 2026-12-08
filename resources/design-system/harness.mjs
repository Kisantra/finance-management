#!/usr/bin/env node
/*
 * Harness lokal yang meniru lingkungan pratinjau artifact Claude (tokens.css + bundle.css + lib + bundle.js
 * lalu preview.html) dan memotret tiap pratinjau dengan Chrome headless.
 *
 *   node resources/design-system/harness.mjs --check            # 0 galat konsol? terang & gelap; foto ke storage/design-system/foto/
 *   node resources/design-system/harness.mjs --shoot            # + simpan PNG tema terang ke docs/design-system/gambar/<nama-kebab>.png
 *   node resources/design-system/harness.mjs --serve            # hanya server (port 5199) untuk dibuka manual
 *   opsi: --only=Button,Badge  --port=5199  --chrome="C:/path/chrome.exe"
 *
 * Server hanya menyajikan storage/design-system/project dan public/images/banks (BUKAN stempel/tanda tangan).
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const run = (cmd, args, ms = 60000) =>
    new Promise((resolve) => {
        const p = spawn(cmd, args);
        let stderr = '';
        let stdout = '';
        p.stdout.on('data', (d) => (stdout += d));
        p.stderr.on('data', (d) => (stderr += d));
        const timer = setTimeout(() => p.kill(), ms);
        p.on('close', () => {
            clearTimeout(timer);
            resolve({ stderr, stdout });
        });
    });
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.join(ROOT, 'storage', 'design-system', 'project');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? '').slice(k.length + 3) || d;
const PORT = Number(arg('port', 5199));
const onlySet = arg('only', '').split(',').filter(Boolean);
const CHROME = arg('chrome', ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p)));

function tokensCss() {
    const j = JSON.parse(fs.readFileSync(path.join(OUT, 'tokens.json'), 'utf8'));
    const [first, ...rest] = j.color.themes.map((t) => t.id);
    const val = (t, th) => t.value[th] ?? t.value[first];
    let css = `:root, [data-theme="${first}"] {\n${j.color.tokens.map((t) => `  --${t.name}: ${val(t, first)};`).join('\n')}\n}\n`;
    for (const th of rest) css += `[data-theme="${th}"] {\n${j.color.tokens.map((t) => `  --${t.name}: ${val(t, th)};`).join('\n')}\n}\n`;
    const lens = [...j.spacing.tokens, ...j.radius.tokens, ...j.shadow.tokens].map((t) => `  --${t.name}: ${t.value};`).join('\n');
    css += `:root {\n${lens}\n  --font-sans: ${j.type.families.sans};\n}\n`;
    return css;
}

const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.md': 'text/plain' };
function frame(name, theme, measure = false) {
    const f = path.join(OUT, 'components', name, 'preview.html');
    let html = fs.readFileSync(f, 'utf8');
    const head =
        `<link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/p/components/bundle.css">` +
        `<script src="/p/components/lib/react.js"></script><script src="/p/components/lib/react-dom.js"></script><script src="/p/components/bundle.js"></script>`;
    html = html.replace(/<html([^>]*)>/i, `<html$1 data-theme="${theme}">`).replace(/<head>/i, `<head>${head}`);
    if (measure) html = html.replace(/<\/body>/i, `<script>addEventListener('load',()=>setTimeout(()=>{document.title='H='+document.documentElement.scrollHeight},1200))</script></body>`);
    return html;
}
function serve() {
    return new Promise((resolve) => {
        const srv = http.createServer((req, res) => {
            const u = new URL(req.url, 'http://x');
            try {
                if (u.pathname === '/tokens.css') {
                    res.setHeader('content-type', 'text/css');
                    return res.end(tokensCss());
                }
                let m = u.pathname.match(/^\/f\/([A-Za-z0-9]+)$/);
                if (m) {
                    res.setHeader('content-type', 'text/html; charset=utf-8');
                    return res.end(frame(m[1], u.searchParams.get('theme') === 'dark' ? 'dark' : 'light', u.searchParams.has('measure')));
                }
                m = u.pathname.match(/^\/p\/(.+)$/);
                let file = m ? path.join(OUT, m[1]) : null;
                m = u.pathname.match(/^\/_blob\/([0-9a-f]+)$/);
                if (m) {
                    const map = JSON.parse(fs.readFileSync(path.join(HERE, 'assets-map.json'), 'utf8'));
                    const hit = Object.values(map).flatMap((g) => Object.values(g)).find((v) => v.id === m[1]);
                    if (hit) {
                        res.setHeader('content-type', hit.type);
                        return res.end(fs.readFileSync(path.join(ROOT, hit.source)));
                    }
                }
                m = u.pathname.match(/^\/images\/banks\/([a-z0-9-]+\.svg)$/);
                if (m) file = path.join(ROOT, 'public/images/banks', m[1]);
                if (file && file.startsWith(ROOT) && fs.existsSync(file)) {
                    res.setHeader('content-type', MIME[path.extname(file)] ?? 'application/octet-stream');
                    return res.end(fs.readFileSync(file));
                }
            } catch (e) {
                res.statusCode = 500;
                return res.end(String(e));
            }
            res.statusCode = 404;
            res.end('404');
        });
        srv.listen(PORT, '127.0.0.1', () => resolve(srv));
    });
}
const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

async function main() {
    const srv = await serve();
    if (process.argv.includes('--serve')) {
        console.log(`http://127.0.0.1:${PORT}/f/Button?theme=dark`);
        return;
    }
    if (process.argv.includes('--measure')) {
        const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-chrome-'));
        const out = {};
        const comps = fs.readdirSync(path.join(OUT, 'components')).filter((d) => d !== 'Cover' && fs.existsSync(path.join(OUT, 'components', d, 'preview.html')));
        for (const name of comps.filter((d) => !onlySet.length || onlySet.includes(d))) {
            const r = await run(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${profile}`, '--window-size=560,100', '--virtual-time-budget=5000', '--dump-dom', `http://127.0.0.1:${PORT}/f/${name}?theme=light&measure=1`]);
            const h = r.stdout.match(/<title>H=(\d+)<\/title>/)?.[1];
            if (h) out[name] = Number(h);
            else console.log('tanpa ukuran', name);
        }
        fs.writeFileSync(path.join(HERE, 'previews', 'heights.json'), JSON.stringify(out, null, 2) + '\n');
        fs.rmSync(profile, { recursive: true, force: true });
        srv.close();
        console.log('heights.json', Object.keys(out).length);
        return;
    }
    const dirs = fs.readdirSync(path.join(OUT, 'components')).filter((d) => fs.existsSync(path.join(OUT, 'components', d, 'preview.html')));
    const names = dirs.filter((d) => !onlySet.length || onlySet.includes(d));
    const foto = path.join(ROOT, 'storage', 'design-system', 'foto');
    const gambar = path.join(ROOT, 'docs', 'design-system', 'gambar');
    fs.mkdirSync(foto, { recursive: true });
    if (process.argv.includes('--shoot')) fs.mkdirSync(gambar, { recursive: true });
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-chrome-'));
    let bad = 0;
    for (const name of names) {
        const first = fs.readFileSync(path.join(OUT, 'components', name, 'preview.html'), 'utf8').split('\n')[0];
        const h = Number(first.match(/height=(\d+)/)?.[1] ?? 240);
        const isCover = name === 'Cover';
        const w = isCover ? 960 : 560;
        for (const theme of ['light', 'dark']) {
            const png = path.join(foto, `${name}-${theme}.png`);
            const r = await run(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`, `--screenshot=${png}`, `--window-size=${w},${h}`, '--virtual-time-budget=5000', '--enable-logging=stderr', '--v=0', `http://127.0.0.1:${PORT}/f/${name}?theme=${theme}`]);
            const errs = (r.stderr || '').split('\n').filter((l) => /CONSOLE\(|Uncaught|ERROR:CONSOLE/i.test(l) && !/fonts\.(googleapis|gstatic)|Failed to load resource.*(fonts|net::ERR_(INTERNET|NAME|CONNECTION))|favicon/i.test(l));
            if (errs.length) {
                bad++;
                console.log(`GALAT ${name} (${theme}):\n  ${errs.slice(0, 4).map((l) => l.slice(0, 300)).join('\n  ')}`);
            }
            if (theme === 'light' && process.argv.includes('--shoot') && !isCover && fs.existsSync(png)) fs.copyFileSync(png, path.join(gambar, `${kebab(name)}.png`));
        }
    }
    fs.rmSync(profile, { recursive: true, force: true });
    srv.close();
    console.log(`selesai: ${names.length} pratinjau, ${bad} dengan galat konsol`);
    process.exitCode = bad ? 1 : 0;
}
await main();
