# [Perusahaan] Update - Nonaktifkan, aktifkan kembali, dan hapus permanen perusahaan

### Deskripsi

**Konteks:** Halaman Administrasi › Perusahaan hanya bisa membuat dan mencoba ulang perusahaan. Perusahaan percobaan atau yang sudah tidak dipakai tidak bisa disingkirkan dari aplikasi (dialog pembuatan bahkan menulis "perusahaan belum bisa dihapus"). Kuota grup habis oleh perusahaan mati, dan perusahaan yang berhenti dipakai tetap muncul di semua pemilih.

PR ini menambah dua tingkat, keduanya dari menu **•••** di kartu perusahaan:

1. **Nonaktifkan / Aktifkan kembali** (bisa dibatalkan). Status baru `inactive`. Perusahaan nonaktif tidak bisa dibuka siapa pun dan hilang dari pemilih perusahaan, halaman Semua perusahaan, dan pengalih perusahaan. Data dan keanggotaan (akses & peran) TIDAK dihapus, jadi pulih saat diaktifkan kembali.
2. **Hapus permanen** (tidak bisa dibatalkan dari aplikasi). Hanya untuk perusahaan `inactive` atau `failed`. Admin mengetik nama perusahaan persis (divalidasi di server) setelah melihat ringkasan isinya.

**Tanpa perubahan struktur.** Tidak ada migrasi dan tidak ada permission baru: memakai izin `manage companies` dan kolom `companies.status` yang sudah ada.

---

## Ringkasan singkat

| | Sebelum | Sesudah |
|---|---|---|
| Menyingkirkan perusahaan | Tidak bisa | **Nonaktifkan** lalu **Hapus permanen** |
| Perusahaan tidak terpakai | Tetap di semua pemilih | Nonaktif: hilang dari pemilih, halaman grup, dan pengalih |
| Aktifkan lagi | - | **Aktifkan kembali**: migrasi database dijalankan dulu, status baru kembali `active` |
| Hapus | `DROP DATABASE` tidak pernah dipanggil dari UI | Cadangan lebih dulu; gagal cadangan = tidak ada yang dihapus |

---

## Hasil

Data contoh "Grup Contoh Rintis" di database QA khusus (nama perusahaan, anggota, dan angka **fiktif**).

### 1. Sebelum dan sesudah

| Sebelum: hanya Buka perusahaan / Coba ulang | Sesudah: menu **•••** di tiap kartu |
|---|---|
| ![Daftar perusahaan sebelum](screens/01-sebelum.webp) | ![Daftar perusahaan sesudah](screens/02-sesudah-daftar.webp) |

### 2. Nonaktifkan

| Menu perusahaan aktif | Dialog konfirmasi |
|---|---|
| ![Menu Nonaktifkan](screens/03-menu-aktif.webp) | ![Dialog Nonaktifkan](screens/04-dialog-nonaktifkan.webp) |

![Setelah dinonaktifkan: lencana Nonaktif dan keterangan](screens/05-setelah-nonaktif.webp)

- Hanya dari `active`. Perusahaan yang sedang dibuka tidak punya menu aksi (server juga menolak: 403).
- Keanggotaan tidak disentuh; `EnsureUserBelongsToCompany` menolak perusahaan non-aktif (403), `ChooseCompanyController`, halaman grup dan pengalih sudah menyaring `status = active`.

### 3. Aktifkan kembali

![Setelah diaktifkan kembali](screens/11-diaktifkan-kembali.webp)

- `central:deploy-migrate` **melewati** perusahaan non-aktif (`SKIPPED status: inactive`, lihat bukti di bawah), jadi database yang tertidur selama rilis bisa tertinggal skema. Karena itu **Aktifkan kembali menjalankan `tenants:migrate` untuk perusahaan itu lebih dulu**, baru status menjadi `active`.
- Migrasi gagal atau database hilang → status tetap `inactive` dengan pesan jelas; database yang hilang tidak dibuatkan baru.

### 4. Hapus permanen

| Menu perusahaan nonaktif | Dialog dengan ringkasan isi |
|---|---|
| ![Menu Aktifkan kembali / Hapus permanen](screens/06-menu-nonaktif.webp) | ![Dialog hapus: 24 invoice, 14 transaksi, 9 klien, 3 anggota](screens/07-dialog-hapus-berisi.webp) |

| Nama sudah diketik: tombol aktif | Perusahaan kosong ditandai |
|---|---|
| ![Nama terisi](screens/08-dialog-hapus-terisi.webp) | ![Perusahaan masih kosong](screens/09-dialog-hapus-kosong.webp) |

![Setelah dihapus: PT Baru Kosong hilang, kuota 4 dari 10](screens/10-setelah-dihapus.webp)

**Urutan aman** (`CompanyLifecycleService::destroy`):

1. **Cadangan** ke `storage/app/backups/hapus-{slug}-{waktu}/`: `{database}.sql.gz` (mysqldump yang sama dengan `central:backup`) dan `pusat-{slug}.json` (baris pusat yang akan dibersihkan). Berkas harus ada dan tidak kosong. Gagal → folder parsial dibuang dan **BATAL**.
2. **Bersihkan baris pusat** (satu transaksi): `company_user`, `model_has_roles`, `model_has_permissions`, `roles` khusus perusahaan, `app_notifications`, dan `feedbacks` yang ber-`company_id` perusahaan itu.
3. **Hapus perusahaan**: event `TenantDeleted` men-drop database lewat pipeline yang ada. Nama database selalu dari `$company->database()->getName()`.
4. **Folder unggahan** `storage/tenant{slug}` **dipindahkan** ke `…/unggahan/` di folder cadangan, tidak dihapus.
5. **Log**: siapa, kapan, perusahaan mana, lokasi cadangan (tanpa rahasia).

Kegagalan di tengah menyisakan data: cadangan gagal = tidak ada yang dihapus; pembersihan pusat gagal = database masih utuh; drop database gagal = database yatim yang utuh + cadangan.

![Cadangan gagal: penghapusan dibatalkan, tidak ada yang hilang](screens/12-cadangan-gagal-batal.webp)

Tangkapan di atas bukan rekayasa: server QA pertama dijalankan tanpa `mysqldump` di PATH. Penghapusan dibatalkan, perusahaan tetap ada, dan tidak ada folder cadangan sisa.

Isi folder cadangan `PT Baru Kosong` (hasil proses sungguhan):

```
hapus-pt-baru-kosong-2026-12-03_163955/
  kp_t_pt-baru-kosong.sql.gz     7.3 KB
  pusat-pt-baru-kosong.json      0.9 KB   (perusahaan, company_user 1, model_has_roles 1, ...)
```

---

## Penjaga

- Izin `manage companies`, dan perusahaan sasaran harus satu `organization_id` dengan pengguna (lain → 403, seperti Coba ulang).
- Tidak bisa menonaktifkan atau menghapus perusahaan yang sedang dibuka (`{company}` di URL) → 403.
- Nonaktifkan hanya dari `active`; aktifkan hanya dari `inactive`; hapus hanya dari `inactive`/`failed`.
- Nama konfirmasi divalidasi di server (`DestroyCompanyRequest`), bukan hanya di layar.

## Bukti

| Pemeriksaan | Hasil |
|---|---|
| `central:backup` mencadangkan perusahaan nonaktif (QA, mysqldump asli) | `kp_t_pt-mitra-percobaan` (status `inactive`) ikut: 4 OK, 1 dilewati (`failed` tanpa database) |
| `central:deploy-migrate` terhadap perusahaan nonaktif | `SKIPPED status: inactive` (alasan Aktifkan kembali memigrasi dulu) |
| Hapus permanen sungguhan (QA) | Database `kp_t_pt-baru-kosong` terdrop, baris `companies`/`company_user`/`model_has_roles` bersih, folder cadangan terisi |
| Tes | `CompanyControllerTest` (26), `HapusPerusahaanTest` (tenancy nyata: database benar-benar dibuat dan di-drop, folder unggahan benar-benar dipindahkan) |

## Dokumen yang diperbarui

`docs/module/admin-users-permissions.md`, baris modul Companies di `CLAUDE.md`, `video/users-permissions/guide.ts` (dua tugas baru, dua dampak, matriks izin, perhatian), glosarium i18n, kamus en & zh (halaman dan server).

## Hal yang sengaja tidak dikerjakan

- Tombol **pulihkan** dari cadangan: pemulihan manual oleh pengembang (langkahnya ada di dokumen modul).
- Membersihkan folder `hapus-*` lama otomatis: folder itu sengaja tidak cocok pola prune `central:backup`.
- Screenshot/video panduan (`video/users-permissions/screens`) belum diambil ulang; teks panduan sudah diperbarui.
