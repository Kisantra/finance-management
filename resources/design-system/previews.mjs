/*
 * Membangun components/<Nama>/preview.html dari resources/design-system/previews/<Nama>.tsx (+ Cover).
 * Tiap pratinjau: skrip IIFE kecil yang membaca komponen dari window.KisantraObsidian ('@ds'),
 * React dari window.React dan merender ke #root. Tanpa jaringan.
 */
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

export async function buildPreviews({ HERE, wr, log, KOMPONEN, NAMESPACE }) {
    const dir = path.join(HERE, 'previews');
    const dsPlugin = {
        name: 'ds',
        setup(b) {
            const map = { '@ds': `window.${NAMESPACE}`, react: 'window.React', 'react/jsx-runtime': 'window.ReactJSXRuntime', 'react-dom/client': 'window.ReactDOM' };
            b.onResolve({ filter: /^(@ds|react|react\/jsx-runtime|react-dom\/client)$/ }, (a) => ({ path: a.path, namespace: 'g' }));
            b.onLoad({ filter: /.*/, namespace: 'g' }, (a) => ({ contents: `module.exports = ${map[a.path]};`, loader: 'js' }));
        },
    };
    const OVERLAY = new Set(['Dialog', 'Sheet', 'ConfirmDialog', 'FilePreviewDialog', 'QuickAddCategoryDialog', 'Tooltip', 'Popover', 'DropdownMenu']);
    const heightsFile = path.join(dir, 'heights.json');
    const measured = fs.existsSync(heightsFile) ? JSON.parse(fs.readFileSync(heightsFile, 'utf8')) : {};
    const mapFile = path.join(HERE, 'assets-map.json');
    const assetsMap = fs.existsSync(mapFile) ? JSON.parse(fs.readFileSync(mapFile, 'utf8')) : null;
    const bankMap = assetsMap ? Object.fromEntries(Object.entries(assetsMap['Logo bank']).map(([f, v]) => [f.replace(/\.svg$/, ''), `/_blob/${v.id}`])) : null;
    let n = 0;
    for (const [, name] of KOMPONEN) {
        const file = path.join(dir, `${name}.tsx`);
        if (!fs.existsSync(file)) {
            log('PRATINJAU HILANG', name);
            continue;
        }
        const src = fs.readFileSync(file, 'utf8');
        const meta = src.match(/export const card = \{([^}]*)\}/);
        const group = meta?.[1].match(/group:\s*'([^']+)'/)?.[1] ?? 'Lainnya';
        let height = Number(meta?.[1].match(/height:\s*(\d+)/)?.[1] ?? '200');
        if (measured[name] && !OVERLAY.has(name)) height = measured[name] + 4;
        const res = await esbuild.build({
            stdin: {
                contents: `import Demo from './${name}.tsx';\nimport { createRoot } from 'react-dom/client';\ncreateRoot(document.getElementById('root')).render(<Demo />);`,
                resolveDir: dir,
                loader: 'tsx',
            },
            bundle: true,
            format: 'iife',
            minify: true,
            jsx: 'automatic',
            target: 'es2020',
            plugins: [dsPlugin],
            write: false,
            legalComments: 'none',
            logLevel: 'warning',
        });
        const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '\\x3C!--');
        const html = `<!-- @dsCard group="${group}" height=${height} -->\n<!doctype html>\n<html lang="id">\n<head><meta charset="utf-8"><title>${name} — pratinjau</title><style>body{padding:20px;min-height:100vh;box-sizing:border-box}</style></head>\n<body>\n<div id="root"></div>\n${name === 'BankLogo' && bankMap ? `<script>window.__BANK_LOGOS=${JSON.stringify(bankMap)};</script>\n` : ''}<script>\n${js}</script>\n</body>\n</html>\n`;
        wr(`components/${name}/preview.html`, html);
        n++;
    }
    log('previews', n);
    const cover = path.join(HERE, 'cover.html');
    if (fs.existsSync(cover)) {
        wr('components/Cover/preview.html', fs.readFileSync(cover, 'utf8'));
        log('cover');
    }
}
