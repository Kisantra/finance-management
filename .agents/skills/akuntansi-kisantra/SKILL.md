---
name: akuntansi-kisantra
description: Aturan akuntansi & pajak aplikasi Finance Management (basis kas, Laba Rugi per pl_group, Pendanaan, titipan pajak klien, talangan/Debit Note, PPN, PPh 23 & bukti potong, tagihan USD, utang/piutang). Gunakan saat mengerjakan atau meninjau apa pun yang menyentuh angka keuangan — Laba Rugi, Arus Kas, Kas & Bank, invoice/pembayaran, kategori transaksi, jurnal — dan saat menulis prompt atau fitur AI (AiGateway).
---

# Akuntansi Kisantra

Satu sumber pengetahuan untuk dua pemakai:

1. **Agen yang bekerja di repo ini** — baca berkas di bawah sebelum mengubah perhitungan keuangan.
2. **Fitur AI di aplikasi** — `App\Services\Ai\AiGateway::pengetahuan()` mengirim isi berkas yang sama sebagai
   prompt sistem (ber-cache) ke Claude API.

**Isi pengetahuannya:** [`resources/ai/pengetahuan-akuntansi.md`](../../../resources/ai/pengetahuan-akuntansi.md).
Ubah aturan di sana, bukan di sini, supaya keduanya selalu sama.

## Sebelum mengubah perhitungan keuangan

- Kebijakan Laba Rugi (FINAL): `docs/design/laba-rugi.md`; implementasi: `docs/module/profit-loss.md`.
- Invoice, PPN, PPh 23, Debit Note, tagihan USD: `docs/module/invoices.md`.
- Pendanaan & jurnal tampilan: `docs/module/cash-flow.md`.
- Fitur AI (pola, sakelar, kuota, log): `docs/module/ai.md`.
- Tes adalah spesifikasi: `tests/Feature/ProfitLossServiceTest.php`, `PendanaanTest.php`, `JurnalTest.php`,
  `InvoicePphTest.php`, `DebitNoteTest.php`, `TagihanUsdTest.php`.

## Jebakan yang paling sering

- Satu rumus per konsep: alokasi pembayaran lewat `Invoice::allocatePayments()` ("titipan dulu"), transfer antar
  akun sendiri lewat `BankTransaction::internalTransferTotal()`. Jangan menulis ulang rumusnya.
- PPN bukan pendapatan; PPh 23 bukan pengurang pendapatan; titipan & talangan bukan pendapatan maupun beban.
- `financing` dan `transfer` tidak pernah masuk Laba Rugi.
- Belum ada neraca: jangan menambah rasio neraca ke laporan atau prompt AI.
- Bila mengubah aturan di atas, perbarui `resources/ai/pengetahuan-akuntansi.md` di commit yang sama.
