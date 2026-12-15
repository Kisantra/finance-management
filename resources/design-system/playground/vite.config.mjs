import { defineConfig, normalizePath } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(here, '../../..');

// Playground terpisah dari server HMR Laravel, Wayfinder, public/hot dan .env perusahaan.
export default defineConfig({
    root: here,
    base: './',
    publicDir: false,
    envDir: false,
    cacheDir: resolve(root, 'storage/design-system/.vite-playground'),
    server: { host: '127.0.0.1', port: 5199, strictPort: true },
    preview: { host: '127.0.0.1', port: 4199, strictPort: true },
    build: {
        outDir: resolve(root, 'storage/design-system/playground'),
        emptyOutDir: true,
        chunkSizeWarningLimit: 1500,
    },
    resolve: {
        alias: {
            '@/lib/banks': resolve(here, 'banks.ts'),
            '@/wayfinder': resolve(here, '../stubs/wayfinder.ts'),
            '@': resolve(root, 'resources/js'),
            'playground-category': resolve(here, 'category.ts'),
            '@ds': resolve(here, '../entry.tsx'),
            '@inertiajs/react': resolve(here, 'inertia.ts'),
        },
    },
    plugins: [
        react({ exclude: /\/\.vite-playground\// }),
        tailwindcss(),
        {
            name: 'demo-kategori-lokal',
            enforce: 'pre',
            transform(code, id) {
                if (id === normalizePath(resolve(root, 'resources/js/components/shared/quick-add-category-dialog.tsx'))) {
                    return "import { createCategory as fetch } from 'playground-category';\n" + code;
                }
            },
        },
    ],
});
