# Test Case — Ubah nominal transfer & penyesuaian saldo (Arus Kas)

Sumber teknis: [`docs/module/cash-flow.md`](../../../module/cash-flow.md) (bagian *Penyesuaian saldo* dan Transfer), [`docs/module/bank-accounts.md`](../../../module/bank-accounts.md), [`docs/module/profit-loss.md`](../../../module/profit-loss.md).
Cara baca tabel & kolom **Lapisan**: [`docs/qa/README.md`](../../README.md). Lingkungan, data awal, dan pemulihan: [`README.md`](../README.md).

**Prasyarat**: lingkungan pengembangan pengguna (bukan production), kode cabang `fitur/ubah-transfer-penyesuaian`, migrasi tenant `tenants:migrate --tenants=utama` sudah jalan. Perusahaan `/c/utama` dengan dua rekening contoh **Bank Contoh A** (saldo awal Rp 10.000.000) dan **Bank Contoh B** (Rp 5.000.000), kategori sub "Pindah Dana Contoh" di bawah Transfer Internal. Akun sementara: admin QA dan staff QA (tanpa izin transfer). Viewport 1280×900. Semua tanggal 7 Des 2026 (hari uji).

Kondisi awal DB sampel: transfer #14/#15 dibuat lewat layar (Rp 1.000.000 + admin Rp 2.500) di kode `main` untuk tangkapan "sebelum".


## A. Kondisi Normal

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan | Hasil Aktual | Status |
|---|---|---|---|---|---|---|
| N01 | Ubah nominal & biaya admin transfer: kedua kaki dan saldo ikut berubah | Admin → Arus Kas › Transfer & Penyesuaian → klik baris transfer Bank Contoh A → Bank Contoh B (Rp 1.000.000 + admin Rp 2.500) → **Ubah Transfer**: Jumlah 1.500.000, Biaya Admin 5.000 → **Simpan Perubahan** | Dialog memuat Jumlah & Biaya Admin; jurnal pratinjau ikut berubah (1.505.000); toast "Transaksi berhasil diperbarui"; daftar menampilkan Rp 1.500.000 + admin 5.000; DB: kaki keluar (rek. A) debit 1.505.000, kaki masuk (rek. B) credit 1.500.000, `transfer_group_id` sama | FE+BE | Sesuai. Kolom Jumlah Transfer & Biaya Admin tersedia (sebelum fitur hanya tanggal & deskripsi). Jurnal pratinjau: Bank Contoh B debit 1.500.000, Biaya Admin Transfer 5.000, Bank Contoh A kredit 1.505.000. Toast "Transaksi berhasil diperbarui". DB: #14 (rek. 4) debit **1.505.000**, #15 (rek. 5) credit **1.500.000**, grup `01M97MPXW2FMAVKVJ21NY8RN71` sama. Saldo (Kas & Bank): Bank Contoh A 10.000.000 − 1.505.000 = 8.495.000 (terlihat sebagai "saldo tercatat" di N03), Bank Contoh B 5.000.000 + 1.500.000 = 6.500.000 (terlihat di A01). | Pass |
| N02 | Catat penyesuaian menambah saldo (saldo seharusnya > saldo tercatat) | Tab **Penyesuaian** → **Catat Penyesuaian** → Rekening Bank Contoh B, tanggal hari ini, Saldo seharusnya 7.000.000, Keterangan "Penyesuaian contoh: selisih rekening koran Bank Contoh B" → **Simpan Penyesuaian** | Dialog menampilkan saldo tercatat Rp 6.500.000 dan selisih +Rp 500.000 (menambah saldo) + jurnal pratinjau; setelah simpan satu baris "Menambah saldo" Rp 500.000 berkategori Penyesuaian Saldo; DB: credit 500.000, kategori sistem `adjustment`; saldo B = 7.000.000 | FE+BE | Percobaan 1: fungsi sesuai (dialog, selisih, simpan, DB credit 500.000 kategori #30), tetapi penghitung hasil di bawah filter menulis **"Menampilkan 0 dari 1 hasil"** padahal satu baris tampil (BUG-01). Setelah perbaikan (`6191dc6`): "Menampilkan 2 dari 2 hasil". DB: #16 rek. 5 credit 500.000, kategori 30 "Penyesuaian Saldo", `created_by` = pengguna QA. Saldo Bank Contoh B di Kas & Bank: Rp 7.000.000. | Pass (percobaan ke-2) |
| N03 | Catat penyesuaian mengurangi saldo (saldo seharusnya < saldo tercatat) | Tab Penyesuaian → Catat Penyesuaian → Bank Contoh A, saldo seharusnya 8.000.000, keterangan "Penyesuaian contoh: biaya bank belum dicatat Bank Contoh A" → Simpan | Saldo tercatat Rp 8.495.000, selisih −Rp 495.000 (mengurangi saldo); baris "Mengurangi saldo" Rp 495.000; DB: debit 495.000 kategori `adjustment`; saldo A = 8.000.000 | FE+BE | Sesuai. Dialog: "Saldo tercatat per 07 Des 2026 Rp 8.495.000", "− Rp 495.000 Mengurangi saldo". Toast "Penyesuaian saldo berhasil dicatat." DB: #17 rek. 4 debit **495.000**, kategori 30. Kartu tab: Total Mengurangi Saldo Rp 495.000. Catatan: tangkapan layar N03-1 memperlihatkan toast lama "Deskripsi wajib diisi." yang masih menggantung dari uji A02 (toast tidak otomatis menutup di browser headless), bukan galat di langkah ini. | Pass |
| N04 | Ubah penyesuaian: selisih dihitung ulang tanpa baris itu sendiri | Klik baris penyesuaian Bank Contoh A → ubah Saldo seharusnya jadi 8.100.000 → Simpan Perubahan | Saldo tercatat tetap Rp 8.495.000 (tidak menghitung penyesuaian itu sendiri); selisih menjadi −Rp 395.000; DB: debit 395.000, tidak ada baris baru | FE+BE | Sesuai. Rincian memperlihatkan "Saldo tercatat per 07 Des 2026 Rp 8.495.000, selisih − Rp 495.000" untuk nilai lama (bukti pengecualian baris sendiri: tanpa pengecualian saldo tercatat akan 8.000.000). Setelah 8.100.000: "− Rp 395.000 Mengurangi saldo". Toast "Penyesuaian saldo berhasil diperbarui." DB: #17 amount **395.000**, jumlah baris penyesuaian tetap 2. Rekening tidak bisa diubah (catatan di dialog). | Pass |
| N05 | Hapus penyesuaian mengembalikan saldo | Buat penyesuaian contoh Bank Contoh B +100.000 (lewat permintaan di A05), buka barisnya → **Hapus** → konfirmasi **Hapus** | Dialog konfirmasi "Saldo rekening kembali seperti sebelum penyesuaian ini"; baris hilang; DB: baris terhapus; saldo B kembali 7.000.000 | FE+BE | Sesuai. Dialog "Hapus penyesuaian saldo?" muncul; toast "Penyesuaian saldo berhasil dihapus."; DB: #18 tidak ada lagi; sisa #14–#17. Catatan: baris yang dihapus dibuat lewat permintaan rakitan A05 (untuk menghemat data), lalu dihapus lewat layar. | Pass |

## B. Kondisi Tidak Normal / Edge Case

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan | Hasil Aktual | Status |
|---|---|---|---|---|---|---|
| A01 | Selisih 0 tidak bisa disimpan | Catat Penyesuaian → Bank Contoh B, saldo seharusnya 6.500.000 (= saldo tercatat saat itu), keterangan terisi; (BE) `POST /bank-transactions/adjustment` dengan `expected_balance` = saldo tercatat | UI: "Tidak ada selisih" dan tombol Simpan Penyesuaian nonaktif; server: 422 dengan pesan terbaca; tidak ada baris tercipta | FE+BE | Sesuai. UI: kotak "Saldo tercatat Rp 6.500.000 · Selisih **Tidak ada selisih**", tombol Simpan nonaktif (Playwright: elemen `disabled`). Server (permintaan langsung, sesi admin): 422 `expected_balance: "Saldo seharusnya sama dengan saldo tercatat, jadi tidak ada selisih untuk disesuaikan."`. DB: tidak ada baris baru. | Pass |
| A02 | Keterangan kosong ditolak | Catat Penyesuaian → Bank Contoh B, saldo 7.000.000, keterangan dikosongkan → Simpan; (BE) POST tanpa `description` | Penolakan dengan pesan di bawah kolom; tidak tersimpan | FE+BE | Sesuai. Server menolak (422) dan UI menampilkan toast + pesan merah di bawah kolom Keterangan. BE: 422 `description: "Deskripsi wajib diisi."`. DB tidak berubah. Temuan UX-01: pesan memakai kata "Deskripsi" padahal labelnya "Keterangan / alasan"; pesan merah baru hilang saat submit berikutnya meski kolom sudah diisi. *Sesudah QA:* nama isian di pesan diperbaiki menjadi "Keterangan" (tes `test_pesan_keterangan_kosong_memakai_nama_isian_formulir`; belum diuji ulang di peramban). | Pass |
| A03 | Jumlah transfer 0 / negatif & biaya admin negatif ditolak | Ubah Transfer → Jumlah 0 → Simpan; (BE) `PUT /bank-transactions/15` dengan amount 0, amount −5, admin_fee −1 | Penolakan "Nominal minimal 1."; transfer tidak berubah | FE+BE | Sesuai. UI: toast & pesan "Nominal minimal 1." di bawah kolom, jurnal pratinjau "—". BE: amount 0 → 422 "Nominal minimal 1."; amount −5 → 422 sama; admin_fee −1 → 422 "Biaya admin minimal 0."; PUT penyesuaian lewat endpoint transaksi umum (#16) → 422 "Penyesuaian saldo diubah lewat menu Transfer & Penyesuaian.". DB: #14 1.505.000 / #15 1.500.000 tidak berubah. | Pass |
| A04 | Pengguna tanpa izin transfer tidak bisa mengakses/mengubah penyesuaian | Login peran staff (tanpa izin `*transfer`) → buka `/cash-flow/transfers?tab=adjustments`; dari sesi itu: POST adjustment, PUT adjustment #16, DELETE #16, GET adjustment-balance, PUT transfer #15 | Halaman 403; semua permintaan 403; data tidak berubah | FE+BE | Sesuai. Halaman: **403 Akses ditolak**. POST/PUT/DELETE/GET: 403 "This action is unauthorized."; PUT ubah transfer #15: 403 "Tindakan ini tidak diizinkan.". DB: #14–#17 tidak berubah. Keterbatasan: hanya diuji peran tanpa izin sama sekali; kombinasi "hanya `view transfer`" (tombol tersembunyi) tidak diuji. | Pass |
| A05 | Payload rakitan: selisih/jumlah/arah/kategori dari klien diabaikan | `POST /bank-transactions/adjustment` (sesi admin) `expected_balance` 7.100.000 + `amount` 999999999 + `transaction_type` debit + `category_id` 1 | 200; baris tercipta dengan jumlah hasil hitung server (100.000, credit, kategori Penyesuaian Saldo) | BE | Sesuai (dijalankan lewat HTTP; formulir tidak pernah mengirim kolom ini sehingga tidak terjangkau dari layar). Respons 200; DB: #18 rek. 5 **credit 100.000** kategori 30; `amount` 999999999, `debit`, dan kategori 1 diabaikan. Baris ini dihapus lewat layar di N05. | Pass |

## C. Alur Berantai (Lintas Modul)

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan | Hasil Aktual | Status |
|---|---|---|---|---|---|---|
| C01 | Penyesuaian & ubah transfer tidak mengubah Laba Rugi | Laporan › Laba Rugi 1 Jan–7 Des 2026: bandingkan seluruh isi halaman sebelum (setelah transfer dibuat, penyesuaian belum ada) dan sesudah dua penyesuaian + ubah transfer | Semua angka identik; tidak ada kategori penyesuaian di panel "Perlu Diklasifikasi" | FE+BE | Sesuai. Teks halaman identik: Pendapatan Rp 9.000.000, HPP Rp 3.100.000, Laba Kotor 5.900.000, Beban Bunga (187.500), **Laba Bersih Rp 5.712.500**, Perlu Diklasifikasi 5 kategori Rp 14.000.000 — sebelum dan sesudah. Tangkapan layar hanya memuat isi laporan (bagian kop dengan nama & alamat perusahaan dipotong karena repositori publik); perbandingan sebelum/sesudah dilakukan pada teks halaman. | Pass |
| C02 | Penyesuaian tampil di Kas & Bank › Transaksi dengan saldo & jurnal benar | Keuangan › Kas & Bank → Bank Contoh B → tab Transaksi → klik baris "Penyesuaian contoh…" | Saldo kartu rekening = 7.000.000; baris Penyesuaian Saldo +Rp 500.000; rincian memuat jurnal Bank Contoh B debit / Penyesuaian Saldo kredit 500.000 | FE+BE | Sesuai. Daftar akun: Bank Contoh A Rp 8.100.000, Bank Contoh B Rp 7.000.000 (sesuai hitungan N01–N04). Transaksi B: transfer masuk +1.500.000 dan Penyesuaian Saldo +500.000. Rincian: "Rincian Pemasukan ID #16", jurnal debit Bank Contoh B 500.000 / kredit Penyesuaian Saldo 500.000. Catatan UX-02: judul rincian penyesuaian tertulis "Rincian Pemasukan". *Sesudah QA:* diperbaiki menjadi "Rincian Penyesuaian Saldo" (diperiksa lewat cek tipe & pemindai bahasa; belum diuji ulang di peramban). | Pass |
| C03 | Tab Penyesuaian & dialog dalam bahasa 中文 tanpa sisa teks Indonesia | Pemilih bahasa → 中文 → buka `/cash-flow/transfers?tab=adjustments`, dialog Catat Penyesuaian, detail transfer; kembalikan ke Indonesia | Seluruh antarmuka Mandarin; hanya data pengguna (keterangan, nama rekening) yang tetap apa adanya | FE | Sesuai. Judul "转账与调整", tab "转账 / 调整", kartu, filter, dialog ("记录余额调整", "应有余额", "会计分录 预览"), detail transfer ("编辑转账", "手续费") semua Mandarin. Satu-satunya teks Indonesia adalah data contoh (keterangan penyesuaian, nama rekening). Bahasa dikembalikan ke Indonesia. Catatan: "显示 0 条，共 2 条" muncul di sini karena BUG-01 (sebelum perbaikan). | Pass |

<!-- qa-evidence:start -->

# Bukti visual langkah per langkah

Screenshot diambil per langkah, bukan hanya hasil akhirnya, supaya alurnya
bisa ditelusuri ulang oleh orang lain. Test case yang kondisinya tidak bisa
dicapai dari layar dijalankan lewat API/DB dan ditandai eksplisit — tidak
dibuatkan screenshot seolah-olah ada alur UI-nya.


## N01 · Ubah nominal & biaya admin transfer: kedua kaki dan saldo ikut berubah — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Detail transfer sebelum diubah (Rp 1.000.000, admin Rp 2.500): kolom **Jumlah Transfer** dan **Biaya Admin** sekarang bisa diisi; rekening terkunci (catatan di bawah form). | <img src="../evidence/ubah-transfer-penyesuaian/N01-1.jpg" width="200"> |
| 2 | Jumlah 1.500.000, admin 5.000: **jurnal pratinjau** ikut menghitung 1.505.000 sebelum disimpan. | <img src="../evidence/ubah-transfer-penyesuaian/N01-2.jpg" width="200"> |
| 3 | Setelah simpan: toast sukses; daftar menampilkan Jumlah Rp 1.500.000, Total Keluar Rp 1.505.000 (+ admin 5.000). | <img src="../evidence/ubah-transfer-penyesuaian/N01-3.jpg" width="200"> |

## N02 · Catat penyesuaian menambah saldo (saldo seharusnya > saldo tercatat) — Pass (percobaan ke-2)

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Tab **Penyesuaian** masih kosong: tiga kartu Rp 0, keadaan kosong menjelaskan kegunaannya. | <img src="../evidence/ubah-transfer-penyesuaian/N02-1.jpg" width="200"> |
| 2 | Dialog **Catat Penyesuaian Saldo**: rekening, tanggal, saldo seharusnya, keterangan wajib, lampiran, jurnal pratinjau. | <img src="../evidence/ubah-transfer-penyesuaian/N02-2.jpg" width="200"> |
| 3 | Setelah simpan (kode sebelum perbaikan): baris **Menambah saldo Rp 500.000** muncul, tetapi teks hasil keliru **"Menampilkan 0 dari 1 hasil"** (BUG-01). | <img src="../evidence/ubah-transfer-penyesuaian/N02-3.jpg" width="200"> |
| 4 | Setelah perbaikan BUG-01: "Menampilkan **2 dari 2** hasil" (daftar sudah berisi dua penyesuaian dari N02 & N03). | <img src="../evidence/ubah-transfer-penyesuaian/N02-4.jpg" width="200"> |

## N03 · Catat penyesuaian mengurangi saldo (saldo seharusnya < saldo tercatat) — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Bank Contoh A: saldo tercatat Rp 8.495.000 (hasil N01), saldo seharusnya 8.000.000 → **selisih − Rp 495.000, mengurangi saldo**. | <img src="../evidence/ubah-transfer-penyesuaian/N03-1.jpg" width="200"> |
| 2 | Setelah simpan: toast sukses dan baris **Mengurangi saldo Rp 495.000**; kartu Total Mengurangi Saldo terisi. | <img src="../evidence/ubah-transfer-penyesuaian/N03-2.jpg" width="200"> |

## N04 · Ubah penyesuaian: selisih dihitung ulang tanpa baris itu sendiri — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Rincian penyesuaian: rekening terkunci, saldo seharusnya 8.000.000, saldo tercatat **8.495.000** (tidak ikut menghitung penyesuaian ini). | <img src="../evidence/ubah-transfer-penyesuaian/N04-1.jpg" width="200"> |
| 2 | Saldo seharusnya diganti 8.100.000 → selisih **− Rp 395.000** dihitung ulang langsung. | <img src="../evidence/ubah-transfer-penyesuaian/N04-2.jpg" width="200"> |
| 3 | Setelah simpan: toast "berhasil diperbarui"; kartu Total Mengurangi Saldo Rp 395.000. | <img src="../evidence/ubah-transfer-penyesuaian/N04-3.jpg" width="200"> |

## N05 · Hapus penyesuaian mengembalikan saldo — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Klik **Hapus** di rincian → dialog konfirmasi menjelaskan akibatnya pada saldo. | <img src="../evidence/ubah-transfer-penyesuaian/N05-1.jpg" width="200"> |
| 2 | Setelah konfirmasi: toast "berhasil dihapus"; daftar kembali dua penyesuaian (kartu Rp 500.000 / Rp 395.000). | <img src="../evidence/ubah-transfer-penyesuaian/N05-2.jpg" width="200"> |

## A01 · Selisih 0 tidak bisa disimpan — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Saldo seharusnya = saldo tercatat (Rp 6.500.000): selisih **Tidak ada selisih**, tombol simpan nonaktif. | <img src="../evidence/ubah-transfer-penyesuaian/A01-1.jpg" width="200"> |

## A02 · Keterangan kosong ditolak — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Keterangan kosong → toast & pesan "Deskripsi wajib diisi." di bawah kolom; selisih + Rp 500.000 dan jurnal pratinjau tetap tampil. | <img src="../evidence/ubah-transfer-penyesuaian/A02-1.jpg" width="200"> |

## A03 · Jumlah transfer 0 / negatif & biaya admin negatif ditolak — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Jumlah 0 → toast & kolom merah **"Nominal minimal 1."**, jurnal pratinjau kosong (—). | <img src="../evidence/ubah-transfer-penyesuaian/A03-1.jpg" width="200"> |

## A04 · Pengguna tanpa izin transfer tidak bisa mengakses/mengubah penyesuaian — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Staff membuka tab Penyesuaian → halaman 403 "Akses ditolak" (kode 403). | <img src="../evidence/ubah-transfer-penyesuaian/A04-1.jpg" width="200"> |

## A05 · Payload rakitan: selisih/jumlah/arah/kategori dari klien diabaikan — Pass

_Tanpa langkah UI — Server menghitung ulang selisih sendiri._


## C01 · Penyesuaian & ubah transfer tidak mengubah Laba Rugi — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Laba Rugi 1 Jan–7 Des 2026 **sesudah** dua penyesuaian dan ubah transfer: Laba Bersih Rp 5.712.500, sama dengan teks halaman sebelum penyesuaian (kop perusahaan dipotong). | <img src="../evidence/ubah-transfer-penyesuaian/C01-1.jpg" width="200"> |

## C02 · Penyesuaian tampil di Kas & Bank › Transaksi dengan saldo & jurnal benar — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Bank Contoh B di Kas & Bank: baris transfer masuk Rp 1.500.000 dan **Penyesuaian Saldo Rp 500.000** pada kategori sistem (tangkapan dipotong ke data contoh). | <img src="../evidence/ubah-transfer-penyesuaian/C02-1.jpg" width="200"> |
| 2 | Klik baris penyesuaian: rincian + jurnal **Bank Contoh B 500.000 debit / Penyesuaian Saldo 500.000 kredit**. | <img src="../evidence/ubah-transfer-penyesuaian/C02-2.jpg" width="200"> |

## C03 · Tab Penyesuaian & dialog dalam bahasa 中文 tanpa sisa teks Indonesia — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Tab Penyesuaian dalam bahasa Mandarin (kartu, filter, tabel, arah "增加余额/减少余额"). | <img src="../evidence/ubah-transfer-penyesuaian/C03-1.jpg" width="200"> |
| 2 | Dialog **记录余额调整**: label, bantuan, jurnal ("会计分录 · 预览") Mandarin. | <img src="../evidence/ubah-transfer-penyesuaian/C03-2.jpg" width="200"> |
| 3 | Detail transfer: "编辑转账", "转账金额", "手续费", jurnal Mandarin. | <img src="../evidence/ubah-transfer-penyesuaian/C03-3.jpg" width="200"> |

<!-- qa-evidence:end -->
