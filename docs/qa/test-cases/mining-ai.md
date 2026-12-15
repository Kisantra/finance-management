# QA pengisian laporan pertambangan dengan AI

> Arsip pengujian 14 Desember 2026 pada tahap pengembangan Laporan Pertambangan. Hasil ini menggambarkan versi yang diuji saat itu. Lihat [peninjauan antarmuka akhir](mining-ux-review.md) untuk tampilan akhir pada PR #76.

14 Desember 2026 · Dua perusahaan contoh, MySQL 8.0, Chrome dan Vite. Transport penyedia AI diganti simulasi. Pengujian ini memeriksa alur aplikasi dan tidak menilai akurasi model langsung. [Bukti layar dan hasil](../report/Laporan-QA-Pertambangan-AI.pdf) · [Panduan](../../module/mining.md#usulan-ai)

| ID | Judul | Langkah awal | Harapan | Lapisan | Hasil aktual | Status |
|---|---|---|---|---|---|---|
| N01 | Usulan setelah login | Buka TW II 2026 langsung dari login | Bukti dan jumlah mencakup Januari sampai Juni. | FE+BE | Tiga usulan tampil tanpa centang. Lima transaksi bahan bakar menghasilkan arus keluar neto Rp5.500.000. Hanya tiga bukti terbaru ditampilkan. | Lulus |
| N02 | Simpan dan ekspor | Terapkan satu kategori lalu simpan | Hanya pemetaan yang dipilih masuk draf dan ekspor. | FE+BE | MySQL dan lembar 20c memuat Rp2.000.000 di E10 dan Rp3.500.000 di F10. I10 bernilai Rp5.500.000. Biaya pemeliharaan kosong. | Lulus |
| N03 | Nilai manual nol | Isi bahan bakar TW III dengan 0 | Isian manual didahulukan dan terlihat saat meninjau. | FE+BE | Dialog menyebut Triwulan III. Nilai otomatis Rp800.000 tetap tercatat di database, sedangkan matriks menampilkan nol. | Lulus |
| A01 | Gagal lalu coba lagi | Simulasikan respons 422 saat meminta usulan | Pesan kuota dapat dibaca dan permintaan bisa diulang. | FE+BE | Respons kuota ditampilkan. Percobaan berikutnya mencapai endpoint dan menampilkan satu usulan. Pengujian PHP memeriksa batas kuota di server. | Lulus |
| C01 | Koreksi di ponsel | Buka TW III pada layar 390 × 844 | Perubahan pos membutuhkan persetujuan ulang. | FE+BE | Centang dihapus saat pos diganti. Alasan dan keyakinan awal dibedakan dari pilihan manual. Membatalkan dialog menjaga draf tetap bersih. | Lulus |
| C02 | Periode kosong | Buka tahun tanpa transaksi | Tidak ada angka atau usulan rekaan. | FE+BE | Tampilan kosong sesuai respons server. Tidak ada permintaan model untuk periode kosong. | Lulus |
| C03 | Regresi lintas modul | Masuk, buka invoice, notifikasi dan perusahaan kedua | Konteks dan izin perusahaan tetap terpisah. | FE+BE | POST pratinjau invoice dengan input tidak valid mencapai validasi 422. Notifikasi memberi 200. Modul nonaktif memberi 404. HMR dan pemuatan ulang berjalan tanpa overlay. | Lulus |
| C04 | Sakelar AI | Bandingkan draf TW III dengan AI mati dan aktif | Hanya tombol AI mengikuti status AI perusahaan. | FE+BE | Pemetaan biasa tetap tersedia di kedua kondisi. | Lulus |

Regresi sesi pascalogin dapat diulang dengan `tests/browser/test_mining_ai.py` pada perusahaan QC lokal. Tetapkan `QC_EMAIL`, `QC_PASSWORD` dan `QC_MINING_EMPTY_URL` ke periode tanpa mutasi dengan AI aktif. Pengujian PHP di `tests/Feature/MiningAdvisorTest.php` mencakup akses, kuota, respons penyedia, token draf, arah kas, bukti, dan ketepatan nominal.
