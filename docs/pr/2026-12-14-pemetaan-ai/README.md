# Isi dengan AI pada Laporan Pertambangan

> Catatan tampilan pada tahap pengembangan 14 Desember 2026. Untuk tampilan akhir di PR #76, lihat [hasil peninjauan antarmuka](../../qa/test-cases/mining-ux-review.md).

**Pemetaan kategori** tetap tersedia bagi penyusun laporan. Jika AI aktif dan izin terpenuhi, draf terbaru juga menampilkan **Isi dengan AI**. Tombol membuka dialog untuk memeriksa bukti dan memilih pemetaan. Semua gambar memakai data contoh dengan respons model simulasi.

| AI nonaktif | AI aktif |
|---|---|
| ![Pemetaan manual](screens/sebelum.png) | ![Tombol tambahan pada draf yang sama](screens/sesudah.png) |

## Pemeriksaan sebelum menyimpan

![Mutasi pendukung dan persetujuan per kategori](screens/usulan.png)

Koreksi pos di ponsel membatalkan centang sebelumnya. Label **Pilihan manual** membedakan hasil koreksi dari usulan awal.

<img src="screens/koreksi.png" width="320" alt="Koreksi tujuan pemetaan pada ponsel">

## Referensi

Dialog mengikuti [komponen Dialog](../../design-system/komponen/dialog.md), [Combobox](../../design-system/komponen/combobox.md), [Checkbox](../../design-system/komponen/checkbox.md) dan [pemetaan manual](../../../resources/js/pages/reports/mining/dialogs.tsx). Daftar tujuan berasal dari [MiningSources](../../../app/Services/Mining/MiningSources.php). [Panduan modul](../../module/mining.md#usulan-ai) menjelaskan sumber data dan batas perhitungan.

[Hasil uji](../../qa/test-cases/mining-ai.md) · [Bukti visual](../../qa/report/Laporan-QA-Pertambangan-AI.pdf)
