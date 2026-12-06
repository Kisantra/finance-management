import { defineConfig, loadEnv } from 'vite';
import laravel from 'laravel-vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    // Akses jarak jauh lewat Tailscale Serve (privat, hanya perangkat di tailnet): isi TAILSCALE_HOST di .env.
    // Serve meneruskan https://<host> → :8000 (Laravel) dan https://<host>:5173 → :5173 (Vite + HMR).
    const tailscaleHost = env.TAILSCALE_HOST || null;

    return {
        plugins: [
            laravel({
                input: [
                    'resources/css/app.css',
                    'resources/js/inertia.tsx',
                ],
                refresh: true,
            }),
            react(),
            wayfinder(),
            tailwindcss(),
        ],
        // Remotion dimuat lazy (tutorial); prebundle sejak awal agar Vite dev tidak re-optimize di tengah
        // sesi dan memuat React dua kali ("Invalid hook call").
        optimizeDeps: {
            include: ['remotion', '@remotion/player', '@remotion/google-fonts/PlusJakartaSans'],
        },
        server: tailscaleHost
            ? {
                  origin: `https://${tailscaleHost}:5173`,
                  allowedHosts: [tailscaleHost],
                  cors: { origin: [`https://${tailscaleHost}`, /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/] },
              }
            : undefined,
        build: {
            chunkSizeWarningLimit: 1500,
        },
        resolve: {
            alias: {
                '@': path.resolve(__dirname, './resources/js'),
                '@video': path.resolve(__dirname, './resources/video'),
            },
        },
    };
});
