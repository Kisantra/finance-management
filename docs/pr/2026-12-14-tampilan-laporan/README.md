# Laporan pertambangan di laptop dan ponsel

> Catatan tampilan pada tahap pengembangan 14 Desember 2026. Untuk tampilan akhir di PR #76, lihat [hasil peninjauan antarmuka](../../qa/test-cases/mining-ux-review.md).

Pada draf contoh Triwulan II 2026, seluruh kolom Laba Rugi sampai Persentase Realisasi muat di layar 1366 × 900. Panel kanan dapat ditutup untuk memperlebar tabel. Lembar Investasi tetap dapat digulir ke samping.

| Sebelum | Sesudah |
|---|---|
| ![Tiga kartu dan pemilih periode mendahului tabel](screens/before.png) | ![Tabel dan ringkasan tampil berdampingan](screens/desktop.png) |

## Acuan tampilan

Contoh laporan laba rugi yang diberikan pengguna memperlihatkan tabel berjenjang di kiri, angka rata kanan, subtotal yang tegas, dan panel analisis di kanan. Implementasi mengikuti [panduan visual proyek](../../../DESIGN.md) dan [katalog komponen](../../design-system/README.md). Garis bawah menandai tab aktif. Kenaikan biaya dan kenaikan pendapatan sama-sama diberi penanda arah tanpa penilaian baik atau buruk.

Angka pada panel berasal dari [matriks revisi yang dibuka](../../../app/Services/Mining/MiningMatrix.php). Ringkasan menampilkan selisih antartriwulan bila kedua nilai tersedia. Kolom realisasi di web berakhir pada triwulan terpilih, sedangkan format Excel tetap lengkap.

## Meninjau bukti

Klik **Isi dengan AI** pada draf berizin untuk memeriksa mutasi di samping tabel. Tangkapan layar memakai transaksi contoh dan simulasi respons AI.

![Bukti dan persetujuan untuk satu kategori](screens/ai.png)

Pada layar sempit, **Ringkasan** dan **Isi dengan AI** membuka dialog dari atas tabel. Uraian tetap terlihat saat tabel digulir ke kanan.

<img src="screens/mobile.png" width="320" alt="Laba Rugi pada layar ponsel">

[Panduan](../../module/mining.md#membaca-matriks) · [Kasus uji](../../qa/test-cases/mining-ui.md) · [Bukti visual](../../qa/report/Laporan-QA-UI-Pertambangan.pdf)

Pengujian pada tahap ini juga mencakup [kelengkapan isian](../../qa/test-cases/mining-coverage.md), [sumber data](../../qa/test-cases/mining-sources.md), dan [keterbacaan matriks](../../qa/test-cases/mining-spacing.md).
