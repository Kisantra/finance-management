# Test Case — Pintasan "Simpan sebagai layanan baru" & "Buat klien baru" per baris (editor invoice)

Sumber teknis: [`docs/module/invoices.md`](../../../module/invoices.md) (editor, pintasan klien/layanan), [`docs/module/services.md`](../../../module/services.md).
Cara baca tabel & kolom **Lapisan**: [`docs/qa/README.md`](../../README.md). Lingkungan, data awal, dan pemulihan: [`README.md`](../README.md).

**Prasyarat**: lingkungan pengembangan pengguna (bukan production), kode cabang `fitur/pintasan-klien-layanan` (`307be6d`, lalu `c122d91` setelah BUG-01), tanpa migrasi baru. Perusahaan `/c/utama` dengan layanan contoh "Contoh Jasa Konsultasi" (Perizinan, Rp 1.500.000) & "Contoh Jasa Pembukuan" (Administrasi Perpajakan, Rp 2.000.000), klien contoh "Contoh Klien Satu/Dua/Tiga" (plus 5 klien bawaan seeder). Akun sementara: QA Admin, QA Staf (peran staff), QA Tanpa Klien, QA Buat Tanpa Lihat (dua peran sementara). Viewport 1280×900 (390×844 untuk N10). Semua tanggal 7 Des 2026.

## A. Kondisi Normal

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan | Hasil Aktual | Status |
|---|---|---|---|---|---|---|
| N01 | Simpan layanan baru dari teks cari popover katalog | Admin QA → Invoice › Buat → klik 🔍 katalog baris 1 → ketik "Contoh Jasa Legalitas" (tidak ada di katalog) → **Simpan sebagai layanan baru** → pilih Kategori Perizinan (Harga biarkan 0) → **Simpan layanan** | Baris pintasan tampil di bawah daftar dengan teks cari di bawah judul; dialog "Layanan baru" berisi Nama = teks cari; setelah simpan dialog tertutup, toast sukses, baris 1 terisi nama; DB: baris `services` baru | FE+BE | Sesuai. Popover memuat "Simpan sebagai layanan baru" + "“Contoh Jasa Legalitas”". Dialog: Nama terisi teks cari, Harga Rp 0. Setelah simpan: toast "Layanan Contoh Jasa Legalitas ditambahkan dan diisikan ke baris ini.", baris 1 terisi nama (harga tetap 0 karena harga awal = harga baris). DB `tenant_utama.services` #3 "Contoh Jasa Legalitas", Perizinan, price 0. | Pass |
| N02 | Simpan layanan baru dari nama baris (cari kosong) dengan harga awal dibulatkan | Tambah baris 2 → nama "Contoh Jasa Audit", harga 2.500.000,6 → buka katalog baris 2 (cari kosong) → **Simpan sebagai layanan baru** → Kategori Administrasi Perpajakan → Simpan layanan | Dialog: Nama = nama baris, Harga = 2.500.001 (dibulatkan dari 2.500.000,60); setelah simpan baris 2 terisi nama + harga katalog; DB: services price 2500001 | FE+BE | Sesuai. Dialog berisi nama "Contoh Jasa Audit" dan harga 2.500.001 (nilai input diperiksa lewat DOM). Setelah simpan baris 2: harga satuan 2.500.001, subtotal Rp 2.500.001. DB `services` #4 Contoh Jasa Audit, Administrasi Perpajakan, 2500001. | Pass |
| N03 | Layanan baru masuk katalog & saran baris lain tanpa muat ulang; invoice draft tersimpan | Tambah baris 3 → buka katalog baris 3 → periksa daftar + `<datalist>` semua baris → ketik nama persis "Contoh Jasa Audit" (harga otomatis) → klien Contoh Klien Satu, baris 1 harga 100.000 → **Simpan draft** | Katalog & datalist semua baris memuat Legalitas & Audit tanpa reload; baris 3 mengambil harga katalog; draft tersimpan; DB: `invoices` draft + 3 `invoice_items` sesuai baris | FE+BE | Sesuai. Katalog baris 3: Audit Rp 2.500.001, Konsultasi, Legalitas Rp 0, Pembukuan. Setiap `<datalist>` layanan memuat 4 nama (termasuk 2 baru). Baris 3 otomatis berharga 2.500.001. DB: invoice #5 `draft`, total_amount 5.100.002; `invoice_items` #6 Legalitas 100.000, #7 & #8 Audit 2.500.001. Rincian draft tampil di daftar invoice. | Pass |
| N04 | Mode "Tagih ke beberapa klien": buat klien baru dari pemilih klien baris | Invoice baru → klien kepala Contoh Klien Satu → aktifkan "Tagih ke beberapa klien" → 2 baris → baris 1 pilih Contoh Klien Dua → pemilih klien baris 2 → **+ Buat klien baru** → nama "Contoh Klien Baru Baris Dua" → Simpan klien → Simpan draft | Pemilih klien baris memuat "Buat klien baru"; klien baru terpilih di baris 2; klien kepala & baris 1 tidak berubah; DB: baris item 2 `client_id` = klien baru, kepala `billed_to_id` tetap | FE+BE | Sesuai. Opsi "Buat klien baru" ada di akhir daftar pemilih baris (perlu digulir). Setelah simpan: toast "Klien Contoh Klien Baru Baris Dua ditambahkan dan dipilih."; kepala tetap Contoh Klien Satu; baris 1 tetap Contoh Klien Dua; baris 2 = klien baru. DB: klien #9 baru; `invoice_items` #9 client_id 7 (Dua), #10 client_id 9 (baru); invoice #6 `billed_to_id` 6 (Satu). | Pass |
| N05 | Regresi: pintasan "Buat klien baru" di klien kepala invoice tetap bekerja | Invoice baru (mode biasa) → pemilih Klien → **+ Buat klien baru** → "Contoh Klien Baru Kepala" → Simpan klien | Klien baru terpilih sebagai klien kepala invoice; tersimpan di DB | FE+BE | Sesuai. Toast sukses; pemilih Klien menampilkan "Contoh Klien Baru Kepala". DB: `clients` #10 "Contoh Klien Baru Kepala". | Pass |
| N06 | Pintasan juga ada di halaman Ubah Invoice (draft) | Buka `/invoices/5/edit` (draft N03) → klik 🔍 katalog baris 1 | Baris "Simpan sebagai layanan baru" tampil (prop `serviceTypes` diteruskan oleh halaman edit) | FE | Sesuai. Popover memuat baris pintasan (jumlah elemen = 1). Daftar katalog sudah memuat layanan yang dibuat lewat pintasan. | Pass |
| N07 | Regresi: Master Data › Layanan › Tambah Layanan masih redirect + toast (jalur non-JSON) | Master Data › Layanan → **Tambah Layanan** → "Contoh Jasa Master Data", Digital Marketing, 750.000 → Simpan | Kunjungan Inertia (bukan fetch JSON): dialog menutup, toast "Layanan berhasil ditambahkan.", daftar memuat baris baru | FE+BE | Sesuai. Permintaan terekam: `POST /c/utama/services` berpenanda Inertia; toast sesuai; dialog tertutup; baris baru tampil (Total Layanan 7 saat itu). DB `services` #7. | Pass |
| N08 | Tampilan bahasa Inggris: popover, dialog Layanan baru, pemilih klien & dialog Klien baru | Pemilih bahasa → English → Create Invoice → katalog baris (cari tanpa hasil) → dialog → pemilih klien baris (mode banyak klien) → dialog klien | Semua teks pintasan berbahasa Inggris; hanya data pengguna tetap apa adanya | FE | Sesuai. "Save as new service", "New service", "Service Name *", "Category *" (opsi Licensing/Tax Administration/Digital Marketing/Digital Systems), "Price *", "Cancel/Save service", "Create new client", "New client", "Client Name *", "Address", "Save client". Tidak ada teks Indonesia selain data contoh. | Pass |
| N09 | Tampilan bahasa Mandarin (中文) untuk pintasan yang sama | Pemilih bahasa → 中文 → ulangi alur N08 | Semua teks pintasan Mandarin; tanpa sisa teks Indonesia selain data | FE | Sesuai. "另存为新服务项目", "新建服务项目", "服务项目名称 *", "类别 *" (证照办理/税务办理/数字营销/数字系统), "价格 *", "取消/保存服务项目", "新建客户", "客户名称 *", "保存客户". Bahasa dikembalikan ke Indonesia di akhir. | Pass |
| N10 | Tampilan lebar 390 px (ponsel): popover & dialog muat layar | Viewport 390×844 → Buat Invoice → katalog baris → dialog Layanan baru; mode banyak klien → pemilih klien baris → dialog Klien baru | Tidak ada gulir horizontal; dialog menempel ke lebar layar tanpa terpotong; tombol terjangkau | FE | Sesuai. `scrollWidth` dokumen = 390 = lebar jendela; dialog pada x 0–390. Popover katalog, pemilih klien (dengan "+ Buat klien baru") dan kedua dialog terbaca penuh. | Pass |

## B. Kondisi Tidak Normal / Edge Case

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan | Hasil Aktual | Status |
|---|---|---|---|---|---|---|
| A01 | Kategori kosong: tombol Simpan layanan nonaktif | Buka dialog Layanan baru dengan Nama terisi, Kategori dibiarkan "Pilih Kategori" | Tombol Simpan layanan nonaktif; tidak ada permintaan | FE | Sesuai. Tombol berstatus `disabled` (dicek Playwright) dan tampak pudar; menjadi aktif setelah kategori dipilih (N01). | Pass |
| A02 | Validasi server 422 ditampilkan di isian; payload tak sah ditolak server | (BE) `POST /services` JSON `{name:"", type:"Salah", price:-1}` dari sesi admin; (FE) permintaan POST dialog dijawab tiruan 422 `errors.name` lewat penyadap jaringan Playwright → Simpan layanan | Server 422 dengan galat per isian; dialog menampilkan pesan di bawah isian Nama dan tetap terbuka | FE+BE | Sesuai. BE: 422 `name: "Nama wajib diisi."`, `type: "Jenis yang dipilih tidak valid."`, `price: "Harga minimal 0."`. FE: pesan merah tiruan muncul tepat di bawah Nama; dialog tetap terbuka; tidak ada toast ganda. **Keterbatasan:** respons 422 pada sisi FE adalah tiruan (formulir tidak bisa mengirim nama/kategori tak sah), jadi yang dibuktikan adalah penanganan respons, bukan galat server nyata. Konsol: 2 galat "Failed to load resource 422" — keduanya dari permintaan 422 yang disengaja. | Pass |
| A03 | Enter di dialog hanya menyimpan layanan, TIDAK ikut menyimpan invoice | Invoice terisi (klien + baris "Contoh Jasa Enter" 50.000) → dialog Layanan baru → Enter di Nama **tanpa** kategori → pilih kategori → Enter lagi; rekam semua permintaan non-GET | Enter tanpa kategori tidak melakukan apa pun; Enter dengan kategori hanya `POST /services`; tidak ada `POST /invoices`; jumlah invoice di DB tidak berubah | FE+BE | Sesuai. Tanpa kategori: dialog tetap terbuka, tidak ada permintaan baru. Dengan kategori: tepat satu `POST /c/utama/services` (selain pratinjau otomatis `POST …/invoices/preview`), URL tetap `/invoices/create`, toast sukses. DB: layanan #5 "Contoh Jasa Enter" 50.000; `invoices` tetap 6 (tidak bertambah). | Pass |
| A04 | Batal tidak membuat apa pun dan tidak mengubah baris | Dialog Layanan baru dengan nama + kategori terisi → **Batal** | Dialog menutup; tidak ada `POST /services`; nama baris tidak berubah; DB tidak berubah | FE+BE | Sesuai. Setelah Batal: dialog 0, permintaan non-GET hanya pratinjau, nama baris tetap. DB: tidak ada layanan baru dari percobaan ini (hanya #5 dari A03). | Pass |
| A05 | Pengguna tanpa `create services` (peran staff) tidak melihat baris layanan; baris klien tetap ada | Login "QA Staf" (peran staff: `create clients` ya, `create services` tidak) → Buat Invoice → katalog; pemilih klien kepala; mode banyak klien → pemilih klien baris | Popover katalog tanpa "Simpan sebagai layanan baru"; "Buat klien baru" ada di pemilih kepala & baris | FE+BE | Sesuai. Pintasan layanan: 0 elemen; "Buat klien baru": 1 di pemilih kepala dan 1 di pemilih baris. | Pass |
| A06 | Pengguna tanpa `create clients` tidak melihat baris klien; baris layanan tetap ada | Login "QA Tanpa Klien" (peran sementara: `create services`+`view services`, `view clients`, tanpa `create clients`) → pemilih kepala, pemilih baris, katalog | Tidak ada "Buat klien baru" di kepala/baris; "Simpan sebagai layanan baru" ada | FE+BE | Sesuai. "Buat klien baru": 0 di pemilih kepala dan 0 di pemilih baris; pintasan layanan: 1. Tangkapan A06-1 memperlihatkan awal daftar; ketiadaan opsi dipastikan lewat DOM (jumlah elemen 0). | Pass |
| A07 | API tanpa izin ditolak: `POST /services` JSON (staff) dan `POST /clients` JSON (tanpa create clients) → 403 | Dari sesi staff: `fetch POST /c/utama/services` JSON; dari sesi QA Tanpa Klien: `POST /c/utama/clients` JSON | 403 pada keduanya; tidak ada data tercipta | BE | Sesuai (HTTP; formulir menyembunyikan tombolnya sehingga tidak terjangkau dari layar). Keduanya 403 "This action is unauthorized."; DB tidak bertambah. Catatan: pada lingkungan dev (`APP_DEBUG`) badan 403 memuat jejak yang berisi path berkas lokal, tidak dibawa ke bukti. | Pass |
| A08 | Nama layanan duplikat lewat pintasan diterima (perilaku Master Data yang sama) | `POST /services` JSON dengan nama yang sudah ada ("Contoh Jasa Audit", harga 10) dari sesi admin | Sama dengan Master Data: tidak ada aturan unik pada nama → 201 | BE | Sesuai dengan perilaku yang ada (OBS-01): 201, dua layanan bernama sama dengan harga berbeda (tampak di daftar Master Data pada N07-2). Tidak dianggap cacat fitur ini, dicatat untuk keputusan pemilik. Tidak dapat dilakukan dari layar tanpa langkah yang sama dengan N02 (BE dipilih agar tidak menambah data). | Pass |
| A09 | Izin `create services` TANPA `view services`: pintasan tidak boleh tampil (BUG-01) | Login pengguna sementara dengan peran `create services` + `create invoices` tetapi tanpa `view services` → katalog baris → Simpan sebagai layanan baru → kategori → Simpan layanan | Pintasan tidak tampil (rute `POST /services` ada di grup `can:view services`, jadi pasti 403) | FE+BE | Percobaan 1 GAGAL (BUG-01): baris pintasan tampil, dialog terbuka, Simpan menghasilkan toast "This action is unauthorized." dan dialog tetap terbuka. Setelah perbaikan `c122d91` (syarat `can('create services') && can('view services')`, sama dengan pintasan klien): pintasan 0 elemen untuk pengguna itu; admin tetap melihatnya (1). | Pass (percobaan ke-2) |

## C. Alur Berantai (Lintas Modul)

| ID | Skenario | Langkah | Hasil Diharapkan | Lapisan | Hasil Aktual | Status |
|---|---|---|---|---|---|---|
| C01 | Layanan dari editor invoice → Master Data › Layanan → invoice draft | Layanan dibuat lewat pintasan (N01–N03) → buka Master Data › Layanan → bandingkan dengan DB → buka draft yang memakainya | Layanan hasil pintasan tampil di Master Data dengan kategori & harga yang sama; draft invoice memakai nama & harga yang sama | FE+BE | Sesuai. Master Data memuat Contoh Jasa Audit (Rp 2.500.001, Administrasi Perpajakan) dan Legalitas; draft #5 memuat `invoice_items` bernama/berharga sama dengan katalog. | Pass |

<!-- qa-evidence:start -->

# Bukti visual langkah per langkah

Screenshot diambil per langkah, bukan hanya hasil akhirnya, supaya alurnya
bisa ditelusuri ulang oleh orang lain. Test case yang kondisinya tidak bisa
dicapai dari layar dijalankan lewat API/DB dan ditandai eksplisit — tidak
dibuatkan screenshot seolah-olah ada alur UI-nya.


## N01 · Simpan layanan baru dari teks cari popover katalog — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Popover katalog baris 1 dengan teks cari tanpa hasil: muncul **Simpan sebagai layanan baru** dan teks cari di bawahnya. | <img src="../evidence/pintasan-klien-layanan/N01-1.jpg" width="200"> |
| 2 | Dialog **Layanan baru**: Nama terisi teks cari, Kategori Perizinan dipilih, tombol Simpan aktif. | <img src="../evidence/pintasan-klien-layanan/N01-3.jpg" width="200"> |
| 3 | Setelah simpan: baris 1 terisi "Contoh Jasa Legalitas", dialog tertutup. | <img src="../evidence/pintasan-klien-layanan/N01-4.jpg" width="200"> |

## N02 · Simpan layanan baru dari nama baris (cari kosong) dengan harga awal dibulatkan — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Baris 2: nama "Contoh Jasa Audit", harga 2.500.000,60; popover katalog (cari kosong) menampilkan baris pintasan tanpa teks cari. | <img src="../evidence/pintasan-klien-layanan/N02-1.jpg" width="200"> |
| 2 | Dialog **Layanan baru**: Nama dari baris, Harga **2.500.001** (dibulatkan). | <img src="../evidence/pintasan-klien-layanan/N02-2.jpg" width="200"> |
| 3 | Setelah simpan baris 2 terisi harga katalog Rp 2.500.001. | <img src="../evidence/pintasan-klien-layanan/N02-3.jpg" width="200"> |

## N03 · Layanan baru masuk katalog & saran baris lain tanpa muat ulang; invoice draft tersimpan — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Katalog baris 3 sudah memuat Contoh Jasa Audit (baru) dan Legalitas tanpa memuat ulang halaman. | <img src="../evidence/pintasan-klien-layanan/N03-1.jpg" width="200"> |
| 2 | Tiga baris sebelum disimpan: Legalitas 100.000, Audit 2.500.001, Audit (dari nama persis) 2.500.001. | <img src="../evidence/pintasan-klien-layanan/N03-2.jpg" width="200"> |
| 3 | Draft tersimpan: rincian invoice menampilkan ketiga baris dan total Rp 5.100.002 (tangkapan dipotong ke panel rincian). | <img src="../evidence/pintasan-klien-layanan/N03-3.jpg" width="200"> |

## N04 · Mode "Tagih ke beberapa klien": buat klien baru dari pemilih klien baris — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Pemilih klien baris 2 (daftar sudah digulir): di akhir daftar ada **+ Buat klien baru**; baris 1 sudah Contoh Klien Dua. | <img src="../evidence/pintasan-klien-layanan/N04-1.jpg" width="200"> |
| 2 | Dialog **Klien baru** terbuka dari pemilih baris (satu dialog yang sama dengan kepala invoice). | <img src="../evidence/pintasan-klien-layanan/N04-2.jpg" width="200"> |
| 3 | Setelah simpan: baris 2 = Contoh Klien Baru Baris Dua, baris 1 tetap Contoh Klien Dua. | <img src="../evidence/pintasan-klien-layanan/N04-3.jpg" width="200"> |

## N05 · Regresi: pintasan "Buat klien baru" di klien kepala invoice tetap bekerja — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Pemilih klien kepala: opsi **+ Buat klien baru** di akhir daftar. | <img src="../evidence/pintasan-klien-layanan/N05-1.jpg" width="200"> |
| 2 | Setelah simpan: klien kepala = Contoh Klien Baru Kepala. | <img src="../evidence/pintasan-klien-layanan/N05-2.jpg" width="200"> |

## N06 · Pintasan juga ada di halaman Ubah Invoice (draft) — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Halaman Ubah Invoice: popover katalog memuat pintasan dan layanan hasil N01/N02. | <img src="../evidence/pintasan-klien-layanan/N06-1.jpg" width="200"> |

## N07 · Regresi: Master Data › Layanan › Tambah Layanan masih redirect + toast (jalur non-JSON) — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Dialog Tambah Layanan di Master Data berisi nama, Digital Marketing, Rp 750.000. | <img src="../evidence/pintasan-klien-layanan/N07-1.jpg" width="200"> |
| 2 | Setelah simpan: toast, daftar memuat layanan baru bersama layanan hasil pintasan. | <img src="../evidence/pintasan-klien-layanan/N07-2.jpg" width="200"> |

## N08 · Tampilan bahasa Inggris: popover, dialog Layanan baru, pemilih klien & dialog Klien baru — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Popover katalog: "Service not found" + "Save as new service". | <img src="../evidence/pintasan-klien-layanan/N08-1.jpg" width="200"> |
| 2 | Dialog **New service** dengan kategori berbahasa Inggris. | <img src="../evidence/pintasan-klien-layanan/N08-2.jpg" width="200"> |
| 3 | Pemilih klien baris: **Create new client**. | <img src="../evidence/pintasan-klien-layanan/N08-3.jpg" width="200"> |
| 4 | Dialog **New client**. | <img src="../evidence/pintasan-klien-layanan/N08-4.jpg" width="200"> |

## N09 · Tampilan bahasa Mandarin (中文) untuk pintasan yang sama — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Popover katalog Mandarin: "未找到服务项目" + "另存为新服务项目". | <img src="../evidence/pintasan-klien-layanan/N09-1.jpg" width="200"> |
| 2 | Dialog **新建服务项目**. | <img src="../evidence/pintasan-klien-layanan/N09-2.jpg" width="200"> |
| 3 | Pemilih klien baris: **新建客户**. | <img src="../evidence/pintasan-klien-layanan/N09-3.jpg" width="200"> |
| 4 | Dialog **新建客户**. | <img src="../evidence/pintasan-klien-layanan/N09-4.jpg" width="200"> |

## N10 · Tampilan lebar 390 px (ponsel): popover & dialog muat layar — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | 390 px: popover katalog baris dengan pintasan. | <img src="../evidence/pintasan-klien-layanan/N10-1.jpg" width="200"> |
| 2 | 390 px: dialog Layanan baru (lebar penuh). | <img src="../evidence/pintasan-klien-layanan/N10-2.jpg" width="200"> |
| 3 | 390 px: pemilih klien baris dengan **+ Buat klien baru**. | <img src="../evidence/pintasan-klien-layanan/N10-3.jpg" width="200"> |
| 4 | 390 px: dialog Klien baru. | <img src="../evidence/pintasan-klien-layanan/N10-4.jpg" width="200"> |

## A01 · Kategori kosong: tombol Simpan layanan nonaktif — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Dialog dengan nama terisi, kategori kosong: **Simpan layanan** nonaktif. | <img src="../evidence/pintasan-klien-layanan/A01-1.jpg" width="200"> |

## A02 · Validasi server 422 ditampilkan di isian; payload tak sah ditolak server — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Respons 422 (tiruan) untuk Nama: pesan merah di bawah isian, dialog tetap terbuka. | <img src="../evidence/pintasan-klien-layanan/A02-1.jpg" width="200"> |

## A03 · Enter di dialog hanya menyimpan layanan, TIDAK ikut menyimpan invoice — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Dialog terisi lengkap, siap di-Enter. | <img src="../evidence/pintasan-klien-layanan/A03-1.jpg" width="200"> |
| 2 | Setelah Enter: toast layanan; masih di halaman Buat Invoice, invoice belum disimpan. | <img src="../evidence/pintasan-klien-layanan/A03-2.jpg" width="200"> |

## A04 · Batal tidak membuat apa pun dan tidak mengubah baris — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Dialog terisi sebelum Batal. | <img src="../evidence/pintasan-klien-layanan/A04-1.jpg" width="200"> |
| 2 | Setelah Batal: dialog tertutup, nama baris tidak berubah. | <img src="../evidence/pintasan-klien-layanan/A04-2.jpg" width="200"> |

## A05 · Pengguna tanpa `create services` (peran staff) tidak melihat baris layanan; baris klien tetap ada — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Staff: popover katalog tanpa baris pintasan. | <img src="../evidence/pintasan-klien-layanan/A05-1.jpg" width="200"> |
| 2 | Staff: pemilih klien baris tetap memuat **+ Buat klien baru**. | <img src="../evidence/pintasan-klien-layanan/A05-2.jpg" width="200"> |

## A06 · Pengguna tanpa `create clients` tidak melihat baris klien; baris layanan tetap ada — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Pemilih klien kepala tanpa izin buat klien (awal daftar). | <img src="../evidence/pintasan-klien-layanan/A06-1.jpg" width="200"> |
| 2 | Pemilih klien baris: akhir daftar tanpa pintasan. | <img src="../evidence/pintasan-klien-layanan/A06-2.jpg" width="200"> |
| 3 | Katalog baris: pintasan layanan tetap ada. | <img src="../evidence/pintasan-klien-layanan/A06-3.jpg" width="200"> |

## A07 · API tanpa izin ditolak: `POST /services` JSON (staff) dan `POST /clients` JSON (tanpa create clients) → 403 — Pass

_Tanpa langkah UI — Server menegakkan izin, bukan hanya UI._


## A08 · Nama layanan duplikat lewat pintasan diterima (perilaku Master Data yang sama) — Pass

_Tanpa langkah UI — Observasi OBS-01; tidak diubah._


## A09 · Izin `create services` TANPA `view services`: pintasan tidak boleh tampil (BUG-01) — Pass (percobaan ke-2)

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Percobaan 1 (sebelum perbaikan): pengguna tanpa `view services` melihat dialog dan Simpan ditolak "This action is unauthorized." (dialog masih terbuka). | <img src="../evidence/pintasan-klien-layanan/A09-1.jpg" width="200"> |
| 2 | Percobaan 2 (sesudah perbaikan): popover katalog tanpa baris pintasan untuk pengguna yang sama. | <img src="../evidence/pintasan-klien-layanan/A09-2.jpg" width="200"> |

## C01 · Layanan dari editor invoice → Master Data › Layanan → invoice draft — Pass

| # | Langkah & yang terlihat | Layar |
|---|---|---|
| 1 | Master Data › Layanan memuat layanan hasil pintasan (kategori & harga sama), berdampingan dengan layanan yang ditambah lewat Master Data. | <img src="../evidence/pintasan-klien-layanan/C01-1.jpg" width="200"> |
| 2 | Draft invoice yang memakai layanan itu: nama & harga sama dengan katalog. | <img src="../evidence/pintasan-klien-layanan/C01-2.jpg" width="200"> |

<!-- qa-evidence:end -->
