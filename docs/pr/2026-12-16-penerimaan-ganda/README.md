# Periksa penerimaan sebelum menambah saldo

Pembayaran invoice dan pemasukan manual masing-masing menambah saldo. Sebelumnya, formulir menerima keduanya tanpa memberi tahu pengguna bahwa ada catatan serupa. Sekarang pengguna bisa memeriksa bukti bank sebelum menyimpan.

## Sebelum dan sesudah

Contoh di Chromium headless memakai perusahaan demo, rekening operasional, dan pembayaran Rp1.250.000. Gambar pertama memperlihatkan formulir sebelum perubahan antarmuka. Gambar kedua memperlihatkan hasil menekan tombol simpan ketika ada kecocokan.

| Alur | Sebelum | Sesudah |
| --- | --- | --- |
| Pembayaran pada invoice yang sama | ![Formulir pembayaran sebelum perubahan](sebelum-invoice.png) | ![Peringatan saat mencatat pembayaran lagi](sesudah-invoice.png) |
| Pemasukan manual setelah pembayaran invoice | ![Formulir pemasukan sebelum perubahan](sebelum-bank.png) | ![Peringatan sebelum kredit masuk ke saldo](sesudah-bank.png) |
| Ubah nominal di Arus Kas | ![Isian untuk mengubah nominal pemasukan](ubah-arus-kas.png) | ![Peringatan untuk perubahan pemasukan](konfirmasi-arus-kas.png) |

| Pembayaran pada ponsel | Kas & Bank pada ponsel |
| --- | --- |
| ![Peringatan pembayaran pada layar kecil](ponsel-invoice.png) | ![Peringatan pemasukan pada layar kecil](ponsel-bank.png) |

## Bukti pengujian

- Desktop 1366 x 900 dan ponsel 390 x 844. **Periksa kembali** mengembalikan pengguna ke nominal yang sama. **Simpan terpisah** berhasil di kedua alur. Jumlah kecocokan pada gambar berbeda karena pengujian dilakukan berurutan.
- Setelah konfirmasi, database contoh berisi dua pembayaran dan satu kredit manual untuk skenario tambah. Pengubahan pemasukan lain dari Rp450.000 menjadi Rp1.250.000 memerlukan konfirmasi dan tersimpan setelah disetujui. Halaman dimuat ulang untuk memeriksa hasil.
- Dua proses PHP menerima tiga pasang permintaan serentak pada rekening yang sama. Dua pasangan mengirim pembayaran dan kredit berselisih sehari, satu pasangan mengirim dua pembayaran pada invoice yang sama. Setiap pasangan menghasilkan satu simpan dan satu respons 422 berisi permintaan konfirmasi. Pemeriksaan database menemukan tiga catatan baru.
- Tes fitur memeriksa kedua arah, batas tanggal, prioritas hari yang sama, bukti yang belum boleh terunggah, kurs USD, perubahan data, token palsu atau basi, dan penerimaan terpisah yang sah.

## Jalur pencatatan

| Jalur | Perlakuan |
| --- | --- |
| `PaymentController` dan `BankTransactionController` | Tambah dan ubah pembayaran atau kredit manual diperiksa di server. Kas & Bank dan Arus Kas menggunakan endpoint yang sama. |
| Transfer internal dan penyesuaian saldo | Endpoint tersendiri memindahkan saldo antar akun atau merekonsiliasi saldo. Kaki transfer dan penyesuaian tidak dijadikan kandidat. |
| `LoanController` dan `ReceivableController` | Pencairan utang dan pelunasan piutang membentuk mutasi otomatis dari kontrak dan jadwalnya. Tidak ada konfirmasi tambahan saat membukukan transaksi sumber. Pokok dengan kategori sistem dikecualikan dari kandidat. Bunga yang merupakan pendapatan biasa dapat muncul sebagai kandidat saat input manual. |
| Permintaan dana, penggantian biaya, pelunasan utang, pencairan piutang | Menghasilkan debit, sehingga tidak diperlakukan sebagai penerimaan. |
| `DataPerusahaanSeeder` dan `ImporDataPerusahaan` | Impor awal noninteraktif memeriksa keadaan data, mengalokasikan baris arus kas ke invoice, dan mencocokkan total. Tidak menyisipkan dialog atau menyaring nominal yang kebetulan sama di arsip. |
| `InvoiceSeeder`, `BankTransactionSeeder`, `KasBankSeeder` | Mengisi contoh pengembangan, tanpa konfirmasi. |
| Invoice berulang dan aksi massal | Invoice berulang membuat tagihan. Aksi massal yang ditemukan menghapus atau mengubah klasifikasi. Tidak ditemukan jalur tambah penerimaan massal lain. |

Tidak ada perubahan skema, izin, saldo historis, atau rumus laporan. Pemeriksaan membandingkan nominal Rupiah yang sama dalam selisih maksimal tiga hari kalender. Kredit penuh yang tumpang tindih dengan pembayaran sebagian tidak terdeteksi. Rincian ada di [Kas & Bank](../../module/bank-accounts.md#konfirmasi-penerimaan-yang-mirip) dan [Invoice](../../module/invoices.md#konfirmasi-penerimaan-yang-mirip).
