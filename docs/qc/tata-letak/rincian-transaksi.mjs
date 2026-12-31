// Jalankan cek-tata-letak.mjs dengan URL lokal dan akun QC dengan izin mengubah pengeluaran dan minimal satu pengeluaran manual yang belum lengkap.
export default {
    path: '/c/' + (process.env.QC_COMPANY ?? 'demo') + '/cash-flow/expenses',
    akar: 'main',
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
        async rincian(page) {
            await page.locator('button[id^="split-"]:visible').first().click();
            await page.locator('.split-panel').waitFor();
        },
        async entri(page) {
            const add = page.getByRole('button', { name: 'Tambah rincian', exact: true });
            if (!await add.isVisible()) return false;
            await add.click();
            await page.getByPlaceholder('Ketik keperluan…').waitFor();
        },
    },
};
