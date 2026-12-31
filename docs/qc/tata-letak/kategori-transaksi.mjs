// Jalankan cek-tata-letak.mjs dengan URL lokal dan akun QC dengan izin melihat kategori.
export default {
    path: '/c/' + (process.env.QC_COMPANY ?? 'demo') + '/transaction-categories',
    akar: '.category-page',
    async masuk(page, origin) {
        await page.goto(origin + '/login');
        await page.locator('input[type=email]').fill(process.env.QC_EMAIL);
        await page.locator('input[type=password]').fill(process.env.QC_PASSWORD);
        await page.getByRole('button', { name: 'Masuk', exact: true }).click();
        await page.waitForURL('**/c/**');
    },
    siap: (theme) => localStorage.setItem('theme', theme),
    isi: { daftar: {} },
    langkah: {
        async entri(page, width) {
            await page.locator('.category-page').waitFor();
            if (![390,1440].includes(width)) return false;
            await page.locator('.cat-add:visible').first().click();
            await page.getByRole('dialog').waitFor();
        },
    },
};
