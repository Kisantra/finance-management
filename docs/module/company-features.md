# Kelola Fitur Perusahaan

Administrator Platform dan [Pemilik Sistem](admin-users-permissions.md#pemilik-sistem) dapat membuka **Fitur perusahaan** di `/platform/features`, memilih perusahaan dari daftar lintas organisasi, dan mengubah status setiap modul opsional. Halaman ini membaca nama organisasi, identitas perusahaan, status, dan konfigurasi fitur dari database pusat. Akses ke halaman dan data operasional di `/c/{company}` berlaku untuk anggota perusahaan aktif dan Pemilik Sistem. Jika akun dengan grant Platform Admin membuka perusahaan di luar keanggotaan aktifnya, halaman **Akses ditolak** menyediakan tombol **Ke Fitur perusahaan**.

## Akses dan penggunaan

1. Masuk dengan akun Platform Admin yang aktif. Dari lingkungan perusahaan, buka **Administrasi › Platform Admin › Fitur perusahaan**. Akun tanpa keanggotaan langsung masuk ke panel pusat. Administrator yang juga mengelola perusahaan dapat membuka **Administrasi › Perusahaan › Kelola fitur** untuk memilih perusahaan tertentu.
2. Pilih perusahaan berdasarkan nama, singkatan, atau organisasi. Perusahaan aktif dapat diubah melalui sakelar fitur.
3. Periksa **Perubahan terbaru** untuk melihat fitur, status, pelaku, dan waktu perubahan. Pengaturan ditulis ke `companies.data.enabled_modules`. Audit perubahan disimpan di `platform_audit_events` pada transaksi database pusat yang sama.
4. Operator lama yang dimigrasikan dari `MODULE_OPERATOR_IDS` masih dapat menggunakan **Administrasi › Perusahaan** bila berizin `manage companies` dan perusahaan tujuan aktif dalam organisasinya. Administrator perusahaan biasa tetap mengatur peran dan izin anggota melalui Spatie sesuai tim perusahaan.

## Registry dan izin modul

`config/modules.php` mendefinisikan kunci, nama, deskripsi, kategori, dependensi, izin terkait, dan nilai bawaan setiap modul opsional. Saat ini hanya [Laporan Pertambangan](mining.md) yang terdaftar dan nilai bawaannya mati. Nilai eksplisit lama di `companies.data.enabled_modules` tetap berlaku. Modul dengan prasyarat baru bisa dinyalakan saat semua dependensinya aktif. Matikan modul yang masih bergantung dahulu sebelum mematikan prasyaratnya.

Status fitur dan izin pengguna diperiksa secara terpisah. Sidebar menyaring kunci modul dari `enabledModules` dan izin pengguna. Grup HTTP modul memakai `EnsureCompanyModuleEnabled`, sehingga halaman, endpoint JSON, mutasi, dan ekspor mengikuti status fitur. Matriks Izin & Peran hanya menampilkan izin milik modul aktif. Mematikan modul mempertahankan data tenant serta pemberian izin yang sudah tersimpan.

| Rute | Fungsi |
|---|---|
| `GET /platform/features?company={slug}` | Katalog, daftar perusahaan pusat, serta sepuluh aktivitas terbaru untuk perusahaan pilihan. Filter `company` opsional. |
| `PUT /platform/companies/{targetCompany}/features/{feature}` | Perubahan Administrator Platform dengan body `{ enabled: boolean }`. |
| `PUT /c/{company}/admin/companies/{targetCompany}/features/{feature}` | Perubahan oleh operator lama dalam organisasi yang sama. |
| `POST /c/{company}/admin/companies/{targetCompany}/mining` | Rute kompatibilitas untuk sakelar pertambangan operator lama. |

CLI pusat tetap mendukung `central:module {company} {module} {state=show}`. Nilai `on` dan `off` memakai aturan dependensi dan audit yang sama. Perintah CLI tercatat sebagai sumber tanpa ID pengguna aplikasi. Mengirim ulang status yang sudah tersimpan tidak membuat entri audit ganda.
