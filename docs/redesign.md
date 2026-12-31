# Catatan redesign

## Bentuk yang sudah dipakai

| Halaman | Isinya sebenarnya | Bentuk |
| --- | --- | --- |
| Invoice Berulang (implementasi FigCraft) | Siklus penagihan per klien | Ringkasan berbentuk lembar tagihan, grafik tren, antrean Perlu dibuat, Draft, Invoice dan jadwal 12 bulan per klien |
| Template dan editor Invoice Berulang | Nilai jasa kontrak dan jadwal tagih | Lembar kontrak bulanan, tren jadwal, item responsif dan rincian laba yang bisa dibuka |
| Kategori Transaksi | Hubungan kategori utama dengan subkategori, pemakaian dan Grup Laba Rugi | Direktori dua panel dengan cabang dan batang pemakaian relatif. Pemilih kategori utama di ponsel. Asisten AI mencari kategori dari deskripsi atau mengusulkan kategori baru. |
| Ringkasan angka lintas modul | Nilai utama, keterangan, dan pintasan filter | Label berikon di atas nominal. Keterangan berada di kanan bila cukup ruang. Garis lengkung mengisi sisi kanan tanpa keterangan. Panah menandai kartu yang bisa dibuka. |
| Beranda (Ringkasan) | Saldo, pergerakan kas, tagihan dan tindakan harian | Dua kolom bertinggi mandiri. Diagram aliran proporsional, tren dan kategori di tempat yang sama. Antrean jatuh tempo memendek saat data sedikit. Kinerja memakai StatsCard. Di ponsel, transaksi dan kinerja dibuka sesuai kebutuhan. |

## Koreksi selera

| Yang diinginkan | Yang ditolak |
| --- | --- |
| Tinggi kartu mengikuti isi. Sisakan jarak tepi yang seimbang setelah baris terakhir. Sejajarkan keterangan nilai dengan bagian bawah grafik. | Ruang kosong lebar di bawah daftar pendek atau di bawah angka dan keterangannya. Jangan memanjangkan kartu untuk memenuhi layar. |
| Tampilan modern dengan ciri visual yang khas untuk modulnya. | Tampilan yang terlalu sederhana meskipun jarak dan susunannya sudah rapi. |
| Keterangan opsional menyatu dengan baris label. Posisi nilai utama sejajar pada kartu yang berdampingan. | Ruang khusus di bawah angka yang dibiarkan kosong saat tidak ada keterangan. |

## Arus Kas · Rincian transaksi

Saat transaksi dipilih, kartu statistik dan filter tab tetap tersedia di atas daftar. Daftar dan panel rincian berdampingan di desktop. Di layar sempit, panel tampil sendiri dengan tombol kembali. Diagram cincin menampilkan persentase yang sudah dirinci. Di sebelahnya tampil nominal teralokasi dan sisa. Nomor berwarna menghubungkan tiap bagian dengan persentasenya. Formulir menampilkan pemakaian nominal yang tersedia saat pengguna mengetik. Gunakan contoh Ops kantor dalam panduan Arus Kas untuk menguji keadaan sebagian dan lengkap.
