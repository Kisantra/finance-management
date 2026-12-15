# Fitur perusahaan dan Akses platform

Administrator Platform dapat mengelola fitur tambahan untuk setiap perusahaan, melihat riwayat perubahan, serta memberikan dan mencabut akses Platform Admin. Laporan Pertambangan dapat diaktifkan per perusahaan. Akses pengguna ke laporan mengikuti keanggotaan dan izin di perusahaan tersebut.

## Tampilan awal

Perbandingan menunjukkan iterasi awal dan akhir di lingkungan pratinjau dengan dua perusahaan contoh. Pada iterasi akhir, daftar menampilkan organisasi, singkatan, status perusahaan, jumlah fitur aktif, dan tombol **Atur fitur**. Pencarian menerima nama, singkatan, atau organisasi.

| Layar | Iterasi awal | Iterasi akhir |
|---|---|---|
| Desktop | [Keadaan awal](screens/01-sebelum-desktop.webp) | [Daftar perusahaan](screens/02-sesudah-desktop.webp) |
| HP | [Keadaan awal](screens/03-sebelum-ponsel.webp) | [Daftar perusahaan](screens/04-sesudah-ponsel.webp) |

## Alur setelah memilih perusahaan

- Status fitur tampil di samping sakelar. Menonaktifkan fitur meminta konfirmasi dan mempertahankan data laporan. [Desktop](screens/05-fitur-desktop.webp) · [HP dalam tema gelap](screens/06-fitur-ponsel-gelap.webp)
- **Akses platform** menampilkan pemegang akses, perlindungan administrator aktif terakhir, serta dialog untuk memberikan akses kepada akun aktif. [Daftar akses](screens/07-akses-platform.webp) · [Dialog pemberian akses di HP](screens/08-berikan-akses-ponsel.webp)

Seluruh tangkapan memakai data contoh. Alamat login generik pada daftar akses disamarkan. [Hasil QA](../../qa/test-cases/company-features.md) · [Laporan PDF](../../qa/report/Laporan-QA-company-features.pdf)
