// Gunakan server dan akun QC lokal. QC_MODUL dapat diisi loans, receivables,
// reimbursements, fund-requests atau bank-accounts untuk memeriksa daftar lain.
const modulePath = process.env.QC_MODUL ?? 'invoices';

export default {
    path: '/c/' + (process.env.QC_COMPANY ?? 'demo') + '/' + modulePath,
    akar: 'main :has(> [class~="@container/stat"])',
    async masuk(page, origin) {
        await page.goto(origin + '/login');
        await page.locator('input[type=email]').fill(process.env.QC_EMAIL);
        await page.locator('input[type=password]').fill(process.env.QC_PASSWORD);
        await page.getByRole('button', { name: 'Masuk', exact: true }).click();
        await page.waitForURL('**/c/**');
    },
    siap: (theme) => localStorage.setItem('theme', theme),
    isi: { ringkasan: {} },
};
