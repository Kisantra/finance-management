// Jalankan pada server lokal dengan akun QC yang memiliki data transaksi.
export default {
    path: '/c/' + (process.env.QC_COMPANY ?? 'demo') + '/dashboard',
    akar: '.home',
    async masuk(page, origin) {
        await page.goto(origin + '/login');
        await page.locator('input[type=email]').fill(process.env.QC_EMAIL);
        await page.locator('input[type=password]').fill(process.env.QC_PASSWORD);
        await page.getByRole('button', { name: 'Masuk', exact: true }).click();
        await page.waitForURL('**/c/**');
    },
    siap: (theme) => localStorage.setItem('theme', theme),
    isi: { beranda: {} },
    langkah: {
        async tren(page) {
            const button = page.getByRole('radio', { name: 'Tren', exact: true });
            if (!await button.isVisible()) return false;
            await button.click();
        },
        async mingguan(page) {
            const week = page.getByRole('radio', { name: 'Mingguan', exact: true });
            if (!await week.isVisible()) return false;
            await week.click();
            await page.locator('.home-trend tbody tr').nth(11).waitFor({ state: 'attached' });
            const ticks = page.locator('.home-trend div.grid[aria-hidden=true] > span:visible');
            await ticks.first().waitFor();
            const overlap = await ticks.evaluateAll(labels => labels.some((label, i) =>
                i > 0 && labels[i - 1].getBoundingClientRect().right > label.getBoundingClientRect().left,
            ));
            if (overlap) throw new Error('Tanggal pada sumbu tren mingguan bertumpuk');
        },
        async kategori(page) {
            const flow = page.getByRole('radio', { name: 'Aliran', exact: true });
            if (!await flow.isVisible()) return false;
            await flow.click();
            await page.locator('.home-cash[aria-busy="false"]').waitFor();
            const tab = page.getByRole('radio', { name: 'Kategori', exact: true });
            if (await tab.isVisible()) await tab.click();
            else await page.getByRole('button', { name: 'Kategori', exact: true }).click();
        },
    },
};
