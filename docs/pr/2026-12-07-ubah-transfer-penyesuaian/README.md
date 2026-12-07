# Ubah nominal transfer & penyesuaian saldo rekening — Arus Kas

Dua perubahan di menu **Arus Kas › Transfer & Penyesuaian**:

1. **Ubah Transfer** kini bisa mengubah **jumlah** dan **biaya admin**, bukan hanya tanggal & keterangan. Kedua kaki transfer diperbarui bersamaan: kaki masuk = jumlah, kaki keluar = jumlah + biaya admin. Rekening asal/tujuan tetap terkunci.
2. Tab baru **Penyesuaian** untuk mengoreksi saldo rekening yang berbeda dari rekening koran atau hitungan fisik kas. Pengguna mengetik **saldo seharusnya** per tanggal; aplikasi menampilkan saldo tercatat per tanggal itu dan selisihnya, lalu server menghitung ulang selisih sendiri. Penyesuaian bisa dicatat, dirinci, diubah, dan dihapus; **tidak masuk Laba Rugi**.

Tidak ada izin baru (memakai `view|create|edit|delete transfer`). Ada satu migrasi tenant (kategori sistem *Penyesuaian Saldo*, idempoten). Bukti pengujian: [`docs/qa/2026-12-07-ubah-transfer-penyesuaian`](../../qa/2026-12-07-ubah-transfer-penyesuaian/README.md). Dokumentasi modul: [`docs/module/cash-flow.md`](../../module/cash-flow.md).

Semua tangkapan layar memakai data contoh (rekening "Bank Contoh A/B").

---

## Sebelum → sesudah

**Sebelum** — detail transfer hanya menyediakan tanggal & deskripsi; tidak ada tab Penyesuaian.

![Sebelum: daftar transfer, tanpa tab Penyesuaian](screens/01-sebelum-transfer.webp)

![Sebelum: Ubah Transfer hanya tanggal & deskripsi](screens/02-sebelum-detail.webp)

**Sesudah** — tab **Transfer | Penyesuaian**; Ubah Transfer memuat jumlah & biaya admin (jurnal pratinjau ikut berubah saat diketik).

![Sesudah: tab Transfer dan Penyesuaian, jumlah sudah Rp 1.500.000](screens/03-sesudah-transfer.webp)

![Sesudah: Ubah Transfer dengan jumlah & biaya admin](screens/04-sesudah-detail.webp)

---

## Yang berubah

### 1. Ubah Transfer: jumlah & biaya admin

- Jumlah minimal Rp 1, biaya admin minimal Rp 0 (ditolak server dengan 422 bila kurang).
- Kaki masuk (rekening tujuan) = jumlah; kaki keluar (rekening sumber) = jumlah + biaya admin.
- Rekening tidak bisa diubah. Salah rekening: hapus transfer lalu catat ulang.

### 2. Tab Penyesuaian

![Tab Penyesuaian berisi dua penyesuaian](screens/05-tab-penyesuaian.webp)

| Catat penyesuaian | Rincian & ubah |
|---|---|
| ![Dialog Catat Penyesuaian Saldo](screens/06-dialog-catat.webp) | ![Rincian penyesuaian: saldo tercatat tidak menghitung baris itu sendiri](screens/07-rincian-ubah.webp) |

- Isi **rekening**, **tanggal**, **saldo seharusnya**, **keterangan** (wajib), lampiran (opsional). Dialog menampilkan **saldo tercatat per tanggal** dan **selisih** (menambah/mengurangi saldo) beserta jurnal pratinjau.
- Selisih 0 tidak bisa disimpan. Server selalu menghitung ulang selisih; jumlah/arah/kategori kiriman klien diabaikan.
- Saat **mengubah**, selisih dihitung tanpa baris penyesuaian itu sendiri. **Hapus** mengembalikan saldo seperti sebelum penyesuaian.
- Hasilnya satu baris transaksi berkategori sistem **Penyesuaian Saldo**; tampil juga di **Kas & Bank › Transaksi** dengan jurnalnya, dan tidak mengubah Laba Rugi.

![Kas & Bank: saldo Bank Contoh B dan baris penyesuaian](screens/08-kas-bank.webp)

### 3. Tiga bahasa

![Tab Penyesuaian dalam bahasa Mandarin](screens/09-mandarin.webp)

### 4. Perbaikan kecil hasil QA

Penghitung "Menampilkan N dari M hasil" di tab Penyesuaian sempat menulis `0` (memakai jumlah baris tab Transfer); sudah diperbaiki di `6191dc6`.
