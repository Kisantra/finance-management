# JournalBox

![Pratinjau JournalBox](../gambar/journal-box.png)

Kotak "Jurnal" yang menampilkan baris debit/kredit hasil turunan dari rekening dan kategori, sebagai tabel semantik rata kanan, baik jurnal tersimpan dari server maupun pratinjau dari isian formulir.

## Impor

```tsx
import { JournalBox, JOURNAL_CAPTION } from '@/components/shared/journal-box';
import {
    cashJournal,
    transferJournal,
    paymentJournal,
    splitCashJournal,
    JOURNAL_ACCOUNTS,
    type JournalLine,
} from '@/lib/journal';
```

## Kapan dipakai

Wajib di mana pun jurnal transaksi/pembayaran tampil (dialog Catat pemasukan/pengeluaran, rincian, ubah, Transfer, Penyesuaian, Catat pembayaran invoice, rincian Kas & Bank). Jurnal tersimpan WAJIB datang dari server (`JournalService`); pratinjau formulir dibentuk lewat cermin klien di `@/lib/journal`. Tampilan saja: tidak disimpan, bukan buku besar.

Menggantikan: tabel jurnal debit/kredit manual.

## Props

`JournalBox`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `lines` | `JournalLine[] \| null \| undefined` | - (wajib) | Baris jurnal; kosong/null menampilkan `placeholder`. |
| `mode` | `'saved' \| 'preview'` | `'saved'` | `preview` = dihitung dari formulir, ditandai Badge "Pratinjau"; `saved` = dari server. |
| `placeholder` | `string` | `t('Jurnal tampil setelah kategori dipilih.')` | Teks pengganti tabel selama jurnal belum bisa dibentuk. |
| `caption` | `string` | `t(JOURNAL_CAPTION)` ("Jurnal otomatis dari rekening & kategori · belum buku besar") | Keterangan di bawah judul. |
| `className` | `string` (opsional) | - | Kelas tambahan pada `<section>`. |

Tipe `JournalLine` (`@/lib/journal`):

| Bidang | Tipe | Arti |
|--------|------|------|
| `account` | `string` | Nama akun. |
| `side` | `'debit' \| 'credit'` | Sisi jurnal. |
| `amount` | `number \| null` | Rupiah penuh; `null` = belum diketahui (tampil "—"). |

Ekspor tambahan:

| Ekspor | Tanda tangan / tipe | Arti |
|--------|---------------------|------|
| `JOURNAL_CAPTION` | `string` (kunci `tk(...)`) | Keterangan bawaan; tampilkan dengan `t(JOURNAL_CAPTION)`. |
| `cashJournal` | `(direction: 'credit' \| 'debit', account: string, amount: number, counter: string) => JournalLine[]` | Pratinjau pemasukan (`credit`: debit rekening, kredit akun lawan) atau pengeluaran (`debit`: sebaliknya). Jumlah 0 menghasilkan `amount: null`. |
| `transferJournal` | `(from: string, to: string, amount: number, adminFee: number) => JournalLine[]` | Pratinjau transfer antar rekening. |
| `paymentJournal` | `(account: string, amount: number, before: number, taxDeposit: number, ppn: number, depositAccount = JOURNAL_ACCOUNTS.taxDeposit, pph = 0, total = 0, settled: number \| null = null) => JournalLine[]` | Pratinjau pembayaran invoice: debit rekening (+ PPh 23 Dibayar di Muka bila klien memotong), kredit hasil alokasi kumulatif (titipan pajak, PPN, pendapatan); tagihan USD menambah baris Selisih Kurs lewat `settled`. |
| `splitCashJournal` | `(lines: JournalLine[], direction: 'credit' \| 'debit') => { account: string; counter: string } \| null` | Jurnal kas tersimpan (tepat satu debit + satu kredit) menjadi nama rekening & akun lawan; `null` bila bentuknya lain. |
| `JOURNAL_ACCOUNTS` | objek kunci terjemahan nama akun sistem | Nama akun sistem (`ppnOutput`, `taxDeposit`, `talangan`, `invoiceRevenue`, `pphPrepaid`, `exchangeDifference`, `transferFee`, `adjustment`); teks Indonesianya harus sama dengan `JournalService` (PHP). |

## Contoh

Pemakaian nyata, `resources/js/pages/bank-accounts/components/transfer-dialog.tsx:256`:

```tsx
<JournalBox
    mode="preview"
    lines={journal}
    caption={t('Jurnal otomatis dari rekening asal & tujuan · belum buku besar')}
    placeholder={t('Pilih rekening sumber dan tujuan untuk melihat jurnalnya.')}
/>
```

Pemakaian lain: `resources/js/pages/bank-accounts/components/transaction-form-dialog.tsx:310`.

Contoh minimal:

```tsx
const lines = cashJournal('credit', 'Kas Besar', 1500000, 'Pendapatan Jasa');

<JournalBox mode="preview" lines={lines} placeholder={t('Pilih kategori untuk melihat jurnalnya.')} />
```

## Varian & keadaan

- Kosong: `lines` null/`[]` menampilkan kotak bergaris putus berisi `placeholder`.
- Pratinjau: Badge outline "Pratinjau" di samping judul dan `<caption>` sr-only yang menyebut pratinjau.
- Baris `credit` menjorok (`pl-5`); debit dulu, lalu kredit (urutan dari `lines`).
- Baris Jumlah (tfoot) hanya tampil bila semua `amount` bukan `null`; menjumlahkan debit dan kredit.
- `amount: null` ditampilkan "—" berwarna redup.
- Nominal memakai `Intl.NumberFormat('id-ID')` tanpa "Rp" (satuan ada di kepala kolom: "Debit (Rp)", "Kredit (Rp)").

## Catatan

- Aksesibilitas: `<section aria-label>` "Jurnal", tabel dengan `<caption className="sr-only">`, `th scope="col"`/`scope="row"`.
- Multi bahasa: judul, kepala kolom, caption, placeholder bawaan, dan "Pratinjau" lewat `t()`. Nama akun sistem diterjemahkan saat baris dibentuk (`tk` di `JOURNAL_ACCOUNTS`); nama rekening dan kategori adalah data. Rupiah tetap format `id-ID` di semua bahasa. Jurnal tersimpan menerjemahkan nama akun sistem di server.
- Cermin klien harus sama dengan PHP: ubah `app/Services/JournalService.php` dulu, lalu samakan `@/lib/journal`. Fungsi di sana tidak boleh menebak aturan sendiri.
- Dokumen domain: `docs/module/cash-flow.md` bagian Jurnal.
