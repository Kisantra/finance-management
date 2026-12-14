# Peta sumber Matriks 20a–20f

Gunakan peta ini untuk melihat isian yang dapat ditarik dari Finance Management (FM), yang perlu dipetakan, dan yang membutuhkan bukti tambahan. Petunjuk pengisian dan alur revisi ada di [Laporan Pertambangan](mining.md).

## Penanda sumber

| Penanda | Arti dan tindakan |
|---|---|
| `finance` · Otomatis dari FM | Nilai dari saldo Kas & Bank atau mutasi kategori yang sudah dipetakan. Periksa periode dan cakupan transaksi. Angka nol adalah nilai yang sah. |
| `unmapped` · Belum dipetakan | Pos realisasi dapat menerima kategori, tetapi belum punya pemetaan tersimpan. Petakan kategori yang sesuai atau masukkan nilai dengan bukti. |
| `unavailable` · Data FM belum tersedia | Jalur otomatis ada, tetapi sel belum menerima nilai. Periksa mutasi periode tersebut dan sinkronkan data, atau masukkan nilai jika ada bukti. |
| `manual` · Isian manual | Saat ini sel tidak memiliki jalur otomatis. Gunakan sumber pada tabel di bawah. |
| `override` · Pengganti manual | Pos saldo atau pos yang bisa dipetakan memakai angka manual sebagai nilai lengkap untuk periode itu. Hapus isian untuk kembali ke nilai otomatis bila tersedia. |
| `review` · Perlu verifikasi | Penanda untuk olahan lokal, di luar aplikasi utama. Contohnya saldo piutang dari tagihan dan pembayaran sampai tanggal tutup buku, perubahan saldo antara dua tanggal, atau pemilahan per mutasi jika satu kategori berisi transaksi untuk beberapa pos. Cocokkan hasil dengan bukti sebelum mengisi matriks. |

Rumus terkunci dan memiliki penanda tersendiri. Sumber menunjukkan asal nilai, sedangkan kelengkapan menunjukkan ada atau kosongnya nilai.

## Sumber per pos

Alamat berikut mengikuti workbook. Angka pada kolom **Pos** adalah nomor baris Excel. Rencana tahunan selalu ditampilkan. Realisasi triwulanan atau bulanan tampil sampai akhir triwulan pilihan.

| Matriks | Rencana | Realisasi | Total dan persentase | Catatan |
|---|---|---|---|---|
| 20a · Neraca | D | E:H | — | — |
| 20b · Laba Rugi | E | F:I | J:K | — |
| 20c · Harga Pokok Penjualan | D | E:H | I:J | — |
| 20d · Arus Kas | E | F:I | J:K | — |
| 20e · Investasi | D | E:P (Januari–Desember) | — | Q:R |
| 20f · Penerimaan Negara | D | E:H | I:J | — |

| Matriks | Pos | Sumber saat ini | Bukti pengisian dan peluang integrasi |
|---|---|---|---|
| 20a | 8 · Kas dan Bank | **Otomatis** pada `E8:H8`. `D8` manual. | `BankAccount::balanceRange()` mengambil saldo seluruh rekening perusahaan per akhir triwulan. Rencana memakai anggaran tahunan. |
| 20a | 9, 11, 25, 26, 33, 36 · Piutang dan utang tertentu | **Manual**. | FM punya sisa tagihan invoice, piutang pinjaman, pokok utang, pembayaran, dan jatuh tempo. Calon integrasi perlu saldo per tanggal tutup buku, riwayat status, dan pemisahan utang bank jangka pendek/panjang atau afiliasi. Bagian seperti biaya dibayar di muka pada pos 11 dan utang lain di luar pinjaman perlu buku pembantu. [Invoice](invoices.md) · [Piutang](receivables.md) · [Utang](loans.md) |
| 20a | 10, 12, 15–20, 27–30, 34–35, 37, 41–44 · Saldo lain | **Manual**. Gunakan tanda negatif pada amortisasi/depresiasi jika mengurangi aset. | Gunakan neraca saldo dan buku pembantu pajak, stok, aset, penggajian, kontrak, ekuitas, atau reklamasi. FM dapat memberi bukti parsial seperti pembayaran aset, setoran modal, PPN dan potongan PPh di invoice, tetapi saldo akhir memerlukan rekonsiliasi. |
| 20a | 13, 21–22, 31, 38–39, 45–47 | **Rumus**, kecuali rencana `D45` manual. | Pos 45 menarik akumulasi laba bersih 20b pos 31 sampai triwulan kolom tersebut. Pos lain menjumlahkan rincian aset, liabilitas, dan ekuitas. |
| 20b | 7–9 · Produksi, Penjualan, Harga Jual | **Manual** untuk rencana dan realisasi. | Produksi memerlukan catatan operator. FM punya kuantitas, satuan, dan harga satuan di item invoice sebagai calon sumber penjualan. Validasi item tambang dalam m³, cakupan penjualan, periode, potongan dan titipan terhadap dokumen penjualan/pengiriman sebelum menghitung volume atau harga bersih. [Invoice](invoices.md) |
| 20b | 14–17, 21–27, 30 · Beban operasi, hasil/beban lain, pajak penghasilan | **Bisa dipetakan** untuk realisasi. Rencana manual. | Mutasi biaya dan bunga dapat dipetakan bila kategorinya sesuai. Laba Rugi FM juga menghitung selisih kurs invoice USD, kandidat tambahan untuk pos 22 atau 26 yang belum ditarik ke matriks. Gunakan buku pembantu untuk penyesuaian tanpa kas dan transaksi di luar FM. [Laba Rugi](profit-loss.md) |
| 20b | 10–12, 18–19, 28–29, 31 · Pendapatan, HPP dan laba | **Rumus**. | Pendapatan = volume penjualan × harga jual. HPP dari 20c pos 21. Rumus laba mengikuti subtotal beban, hasil lain, dan pajak. Harga jual `J9` ditimbang dengan volume penjualan. |
| 20c | 8–13, 15–16 · Biaya tambang, depresiasi dan amortisasi | **Bisa dipetakan** untuk realisasi. Rencana manual. | Pemetaan memakai mutasi kas. Pengajuan Dana yang cair dan Reimbursement yang dibayar dapat tercakup bila mutasinya punya kategori yang dipetakan. Beban depresiasi dan amortisasi nonkas biasanya perlu jadwal aset. HPP invoice FM memakai `cogs_amount` dengan alokasi berbasis pembayaran, sehingga perlu rekonsiliasi sebelum dipakai sebagai HPP tambang. [Pengajuan Dana](fund-requests.md) · [Reimbursement](reimbursements.md) · [Laba Rugi](profit-loss.md) |
| 20c | 19–20 · Persediaan Awal/Akhir | **Manual** untuk rencana dan realisasi. | Gunakan register dan valuasi persediaan. Mutasi pembelian FM hanya bukti pendukung. |
| 20c | 14, 17–18, 21 · Subtotal dan HPP | **Rumus**. | HPP = biaya produksi + persediaan awal − persediaan akhir. `I21` menjumlahkan HPP triwulanan. `I19` memakai saldo awal TW I dan `I20` memakai saldo akhir triwulan pilihan. |
| 20d | 10–13, 15–24 · Penyesuaian dan perubahan modal kerja | **Manual** untuk rencana dan realisasi. | Perubahan piutang dapat diolah dari dua posisi piutang per tanggal. Gunakan neraca saldo dan buku pembantu untuk persediaan, pajak, utang usaha, akrual, dan penyesuaian nonkas. Masukkan nilai bertanda sesuai dampaknya pada kas. |
| 20d | 27–28, 31–32, 34–37 · Investasi dan pendanaan | **Manual** untuk rencana dan realisasi. | Mutasi berkategori aset, pokok utang, atau setoran modal dalam FM dapat mendukung pengisian. Gunakan rekonsiliasi untuk memisahkan aset atau pihak yang bercampur dalam satu kategori, perubahan nonkas, dan koreksi ekuitas. [Arus Kas](cash-flow.md) · [Utang](loans.md) |
| 20d | 8, 25, 29, 38–41 · Laba bersih, perubahan dan saldo kas | `F40` **otomatis**, `E40` **manual**, selebihnya **rumus**. | Pos 8 mengambil laba bersih 20b. `F40` memakai saldo sebelum 1 Januari, saldo awal triwulan berikutnya memakai saldo akhir sebelumnya, dan pos 41 menjumlahkan saldo awal dan perubahan kas. `J40` memakai saldo awal TW I dan `J41` memakai saldo akhir triwulan pilihan. Cocokkan saldo akhir dengan 20a pos 8. |
| 20e | 7–13, 15–16 · Jenis Investasi | **Bisa dipetakan** per bulan. `D7:D16` pada pos terkait serta `Q:R` manual. | Gunakan kategori pembayaran investasi yang spesifik untuk realisasi. Gunakan anggaran untuk rencana dan catatan proyek untuk Kendala Internal serta Hambatan Eksternal. |
| 20f | 8–15, 18–21 · Pajak dan Nonpajak | **Bisa dipetakan** untuk realisasi. Rencana manual. | Gunakan kategori setoran yang sesuai dan cocokkan dengan rekap pajak/nonpajak serta bukti bayar. PPN keluaran dan potongan PPh 23 pada invoice dapat membantu pengecekan. Tentukan pihak yang membayar dan cakupan tiap pos sebelum menggunakannya untuk angka penerimaan negara. [Invoice](invoices.md) · [Kategori transaksi](transaction-categories.md) |
| 20f | 16, 22–23 · Jumlah penerimaan | **Rumus**. | Jumlah Penerimaan Negara = Jumlah Pajak + Jumlah Nonpajak. |

Total realisasi umumnya menjumlahkan realisasi sampai triwulan pilihan. Persentase membagi total realisasi dengan rencana dan tetap kosong jika rencana kosong atau nol. Kas dan Bank menggunakan saldo awal rekening, pembayaran invoice, serta mutasi masuk dan keluar. Pemetaan menggunakan `bank_transactions` bertanggal 1 Januari sampai akhir triwulan pilihan, mengecualikan transfer, dan mengelompokkan mutasi berdasarkan bulan atau triwulan. Pos `b22`, `b23`, dan `b27` memakai kredit dikurangi debit. Pos pemetaan lainnya memakai debit dikurangi kredit. Satu kategori dapat dipetakan ke satu pos. [MiningMatrix](../../app/Services/Mining/MiningMatrix.php) · [MiningSources](../../app/Services/Mining/MiningSources.php) · [BankAccount](../../app/Models/BankAccount.php)

## Cek jumlah sel

Draf baru tanpa pemetaan dan isian pengguna, dengan contoh saldo otomatis Rp0. Hitungan mencakup rencana, realisasi sampai triwulan pilihan, dan catatan. Jumlah rumus ditampilkan terpisah dari jumlah input. `unavailable`, `override`, dan `review` masing-masing berjumlah nol pada skenario ini.

| Triwulan | `finance` | `unmapped` | `manual` | Jumlah input | Rumus |
|---|---:|---:|---:|---:|---:|
| I | 2 | 59 | 166 | 227 | 221 |
| II | 3 | 118 | 218 | 339 | 252 |
| III | 4 | 177 | 270 | 451 | 283 |
| IV | 5 | 236 | 322 | 563 | 314 |

Pemeriksaan memakai `MiningMatrix::build()`, `MiningSources::targets()`, dan `MiningSources::cellSources()` dengan saldo sintetis tanpa database. Setiap triwulan menambah 1 saldo, 59 sel yang dapat dipetakan (12 di 20b, 8 di 20c, 27 bulanan di 20e, 12 di 20f), dan 52 sel realisasi manual. Rencana serta catatan menyumbang 114 sel manual tetap. [MiningMatrix](../../app/Services/Mining/MiningMatrix.php) · [MiningSources](../../app/Services/Mining/MiningSources.php)

## Prioritas pengembangan

1. Rapikan pemetaan yang sudah tersedia untuk biaya, investasi, dan penerimaan negara. Jika kategori bercampur, pecah kategori untuk pencatatan berikutnya dan tinjau mutasi historis satu per satu sebelum memasukkan nilai lengkap per sel.
2. Tambahkan calon isian yang dapat direkonsiliasi dari FM. Mulai dengan piutang usaha pada tanggal tutup buku dan perubahannya, arus pokok serta setoran modal, lalu selisih kurs invoice. Periksa cakupan, tanggal, tanda, dan tumpang tindih dengan mutasi yang sudah dipetakan sebelum usulan diterapkan.
3. Sediakan jalur isian dari register operasional atau buku pembantu untuk volume produksi, penjualan yang belum tercatat terstruktur, stok, aset, akrual, anggaran, dan rekap pajak/nonpajak. Gunakan data contoh untuk pengembangan dan pengujian di repo publik.
