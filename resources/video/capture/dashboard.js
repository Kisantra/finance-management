// Jalankan dengan Playwright Chrome pada Beranda lokal yang sudah masuk memakai data contoh.
// Panggil sekali per peran. Simpan koordinat hasilnya di dashboard/shots.ts bersama berkas WebP.
import { writeFile } from 'node:fs/promises';

export async function captureDashboard(page, role, output = 'resources/video/dashboard/screens') {
    const url = new URL(page.url());
    if (!['127.0.0.1', 'localhost'].includes(url.hostname) || !url.pathname.endsWith('/dashboard')) {
        throw new Error('Buka Beranda perusahaan uji lokal.');
    }
    const context = await page.context().browser().newContext({
        storageState: await page.context().storageState(), viewport: { width: 1280, height: 720 },
        deviceScaleFactor: 1.5, colorScheme: 'light', reducedMotion: 'reduce', locale: 'id-ID',
    });
    const shots = {};
    try {
        const p = await context.newPage();
        const client = await context.newCDPSession(p);
        const go = path => p.goto(new URL(path, url).href, { waitUntil: 'networkidle' });
        const el = query => p.locator(query).first();
        const tab = name => p.getByRole('radio', { name, exact: true });
        const button = name => p.getByRole('button', { name, exact: true });
        const dialog = p.getByRole('dialog').last();
        const bottom = () => p.locator('main').evaluate(m => m.scrollTo({ top: m.scrollHeight, behavior: 'instant' }));
        const close = () => p.keyboard.press('Escape');
        const snap = async (name, targets) => {
            await p.mouse.move(4, 4);
            await p.waitForLoadState('networkidle');
            await el('.animate-pulse:visible, [aria-busy=true]').waitFor({ state: 'hidden' });
            await p.evaluate(() => document.fonts.ready);
            await p.waitForTimeout(450);
            const boxes = {};
            for (const [key, target] of Object.entries(targets)) {
                const b = await target.boundingBox();
                if (!b || b.y >= 720 || b.y + b.height <= 0) throw new Error(name + '.' + key);
                boxes[key] = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
            }
            const { data } = await client.send('Page.captureScreenshot', { format: 'webp', quality: 86 });
            await writeFile(output + '/' + name + '.webp', Buffer.from(data, 'base64'));
            shots[name] = boxes;
        };

        await p.addInitScript(() => {
            localStorage.setItem('theme', 'light');
            Object.keys(localStorage).filter(k => k.startsWith('dashboard.chart')).forEach(k => localStorage.removeItem(k));
        });
        await go('dashboard');
        await el('.home-ribbon').waitFor();
        const balance = el('.home-balance');
        const performance = el('.home-performance');
        const openAccounts = () => el('.home-balance-head .home-filter').click();
        const account = el('.home-account-row');
        if (role === 'staff') {
            await snap('staff-top', { balance, flow: el('.home-ribbon'), trend: tab('Tren'), queue: el('.home-invoices') });
            await tab('Tren').click();
            await snap('staff-trend', { chart: el('.home-trend'), week: tab('Mingguan') });
            await tab('Mingguan').click();
            await snap('staff-weekly', { chart: el('.home-trend') });
            await tab('Aliran').click();
            await el('.home-ribbon').waitFor();
            await openAccounts();
            await snap('staff-account-open', { dialog, account });
            await account.click();
            await snap('staff-account', { balance, filter: el('.home-balance-head .home-filter') });
            await openAccounts();
            await dialog.getByRole('button', { name: 'Semua rekening' }).click();
            await el('.home-ribbon').waitFor();
            await el('.home-date').click();
            const days = dialog.locator('[data-day]:not([data-outside]) button');
            await days.nth(0).click();
            await snap('staff-range-first', { dialog, start: days.nth(0) });
            await days.nth(6).click();
            await snap('staff-range', { dialog, apply: button('Terapkan periode') });
            await close();
            await tab('Kategori').click();
            const category = el('.home-category');
            await snap('staff-mid', { category, income: tab('Pemasukan') });
            await tab('Pemasukan').click();
            await snap('staff-mid-income', { category });
            await el('.home-due').click();
            await dialog.locator('span.font-mono').first().waitFor();
            await snap('staff-invoice', { dialog });
            await close();
            await tab('Aliran').click();
            await bottom();
            await snap('staff-bottom', { recent: el('.home-recent'), performance });
        } else if (role === 'fm') {
            await snap('fm-top', { create: el('.home-create'), queue: el('.home-invoices a'), formula: el('.home-calc') });
            await el('.home-create').click();
            await snap('fm-create', { dialog });
            await close();
            await el('.home-calc').click();
            await snap('fm-mid', { dialog });
            await close();
            await openAccounts();
            await snap('fm-accounts', { dialog, link: dialog.getByRole('link') });
            await close();
            await bottom();
            await snap('fm-bottom', { recent: button('Lihat semua'), report: performance.getByRole('link') });
        } else if (role === 'admin') {
            await snap('admin-top', { balance });
            await bottom();
            await snap('admin-bottom', { performance });
            await go('bank-accounts');
            const total = p.getByText('Ringkasan Total', { exact: true }).first().locator('..');
            await total.scrollIntoViewIfNeeded();
            await snap('admin-bank', { total: total.getByText('Total Saldo', { exact: true }).locator('../..') });
            await go('admin/permissions');
            const staff = p.getByText('staff', { exact: true }).first();
            await staff.click();
            const search = p.getByPlaceholder('Cari izin…');
            await search.fill('dashboard');
            const permission = p.getByText('Lihat ringkasan', { exact: true }).first();
            await permission.scrollIntoViewIfNeeded();
            await snap('admin-permissions', { staff, search, permission });
        }
        return shots;
    } finally {
        await context.close();
    }
}
