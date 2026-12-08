# DatePicker

![Pratinjau DatePicker](../gambar/date-picker.png)

Pemilih tanggal dalam popover dengan tiga mode: satu tanggal, rentang tanggal (dengan tombol Terapkan), dan bulan ("YYYY-MM").

## Impor

```tsx
import { DatePicker } from '@/components/ui/date-picker';
import type {
    DatePickerProps,
    DatePickerSingleProps,
    DatePickerRangeProps,
    DatePickerMonthProps,
} from '@/components/ui/date-picker';
```

## Kapan dipakai

- Setiap input tanggal, rentang tanggal filter, atau filter bulan.
- Nilai `Date` yang dipakai adalah waktu lokal; ubah ke teks `YYYY-MM-DD` dengan helper lokal (bukan `toISOString()`) saat mengirim ke server.

Menggantikan: `<input type="date">` (dan `<input type="month">`).

## Props

Props bersama (`BaseProps`) berlaku di ketiga mode:

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `label` | `string` | - | Label di atas (terhubung ke tombol pemicu). |
| `hint` | `string` | - | Teks bantu; disembunyikan saat ada `error`. |
| `error` | `string` | - | Pesan galat; border jadi `ob-late`. |
| `placeholder` | `string` | `t('Pilih tanggal...')` | Teks pemicu saat kosong (di mode rentang: untuk tanggal awal). |
| `disabled` | `boolean` | - | Menonaktifkan pemicu. |
| `clearable` | `boolean` | `true` | Tombol X (label aria `t('Hapus tanggal')`) saat ada nilai. |
| `className` | `string` | - | Pembungkus terluar. |
| `minDate` | `Date` | - | Hari sebelum tanggal ini dinonaktifkan (mode single/range saja). |
| `maxDate` | `Date` | - | Hari sesudah tanggal ini dinonaktifkan (mode single/range saja). |
| `fromYear` | `number` | tahun ini - 10 | Batas bawah daftar tahun; di mode `month` juga batas navigasi tahun. |
| `toYear` | `number` | tahun ini + 5 | Batas atas daftar tahun; di mode `month` juga batas navigasi tahun. |

`DatePickerSingleProps` (`mode` tidak diisi atau `'single'`):

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `mode` | `'single'` | `'single'` | Satu tanggal; memilih hari menutup panel. |
| `value` | `Date \| null` | - | Tanggal terpilih; `Invalid Date` diperlakukan sebagai kosong. |
| `onChange` | `(date: Date \| null) => void` | - | Dipanggil saat memilih atau menghapus. |

`DatePickerRangeProps`:

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `mode` | `'range'` | - | Rentang tanggal. |
| `value` | `{ from: Date \| null; to: Date \| null }` | - | Rentang terpilih. |
| `onChange` | `(range: { from: Date \| null; to: Date \| null }) => void` | - | Hanya dipanggil saat tombol Terapkan ditekan atau saat dihapus (`{from: null, to: null}`). |
| `placeholderTo` | `string` | `t('Tanggal akhir...')` | Teks untuk sisi akhir bila baru tanggal awal terisi. |

`DatePickerMonthProps`:

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `mode` | `'month'` | - | Pilih bulan dalam grid 3x4 dengan navigasi tahun. |
| `value` | `string \| null` | - | Teks `"YYYY-MM"`, mis. `"2026-05"`. |
| `onChange` | `(month: string \| null) => void` | - | Dipanggil dengan `"YYYY-MM"` atau `null`; memilih bulan menutup panel. |

`DatePickerProps` = gabungan ketiga tipe di atas.

## Contoh

Pemakaian nyata, rentang (`resources/js/pages/cash-flow/all.tsx:246`):

```tsx
<DatePicker
    mode="range"
    label={t('Rentang Tanggal')}
    value={{ from: parseIso(filters.date_from), to: parseIso(filters.date_to) }}
    onChange={(r) => apply({ date_from: isoOrNull(r.from), date_to: isoOrNull(r.to), page: 1 })}
    placeholder={t('Pilih rentang')}
    clearable
/>
```

Mode bulan dipakai di `resources/js/pages/invoices/index.tsx:381`; mode single di `resources/js/pages/bank-accounts/components/transaction-form-dialog.tsx:262`.

Minimal:

```tsx
const [tanggal, setTanggal] = React.useState<Date | null>(null);

<DatePicker label={t('Tanggal Transaksi')} value={tanggal} onChange={setTanggal} clearable={false} />
```

## Varian & keadaan

- Tiga mode: `single`, `range`, `month`.
- `error`: border `ob-late`. `disabled`: opasitas 50%. Panel terbuka: border `ob-act-fill` setengah transparan.
- Hari ini ditandai tepi biru + titik kecil; hari terpilih berlatar `ob-act-fill`; hari dalam rentang berlatar `ob-act-fill` transparan; hari di luar bulan redup; hari nonaktif (`minDate`/`maxDate`) berkurang opasitasnya.
- Mode rentang: pilihan disimpan sebagai draf dan baru dikirim lewat Terapkan (nonaktif sampai kedua ujung terisi); Batal menutup tanpa menyimpan; klik di luar panel tidak menutupnya. Ringkasan draf tampil di kaki panel ("Pilih tanggal awal" bila kosong).
- Kosong: pemicu menampilkan `placeholder` berwarna `ob-ink-3`.
- Header kalender memuat dropdown bulan dan tahun serta tombol bulan sebelumnya/berikutnya.

## Catatan

- Membungkus `react-day-picker` (v10; gaya bawaannya diimpor `react-day-picker/style.css`) di dalam `Popover` Radix; navigasi bawaan disembunyikan (`hideNavigation`) dan diganti caption buatan sendiri. Props lain milik `DayPicker` tidak diteruskan.
- Multi bahasa: nama bulan/hari, label aria pustaka, dan format tanggal mengikuti bahasa aktif lewat `dateLocale()` dan `polaTanggal()`; teks "Bulan sebelumnya/berikutnya", "Tahun sebelumnya/berikutnya", "Hapus tanggal", "Batal", "Terapkan", "Pilih tanggal awal", "Tanggal akhir...", "Pilih tanggal..." lewat `t()`. `label`/`placeholder` dari pemanggil harus lewat `t()`.
- Aksesibilitas: tombol X adalah `<span role="button">` yang hanya merespons Enter (bukan Spasi).
- Jebakan: `fromYear`/`toYear` hanya membatasi daftar tahun di header, bukan hari yang bisa dipilih; pakai `minDate`/`maxDate` untuk membatasi hari. Keduanya tidak berlaku di mode `month`.
- Jebakan: handler `onChange` dibaca ulang tiap render, jadi aman memakai closure terbaru (komentar di kode: menghindari `onChange` basi yang menghapus filter lain saat clear).
- Jebakan: membuat `Date` dari `YYYY-MM-DD` perlu `new Date(teks + 'T00:00:00')` agar tidak bergeser zona waktu.
