# CashFlowChart

![Pratinjau CashFlowChart](../gambar/cash-flow-chart.png)

`CashFlowChart` adalah grafik batang arus kas Obsidian (pemasukan solid, pengeluaran bergaris) tanpa pustaka grafik, dengan `CashFlowChartSkeleton` untuk keadaan memuat dan `compactRupiah` untuk angka ringkas; ini komponen domain (bukan di folder ui/shared) yang dipakai di 3 berkas (`CashFlowChart` dan `CashFlowChartSkeleton` di 1 berkas, `compactRupiah` di 3 berkas).

## Impor

```tsx
import { CashFlowChart, CashFlowChartSkeleton, compactRupiah, type CashFlowSeries } from '@/components/dashboard/cash-flow-chart';
```

## Kapan dipakai

- `CashFlowChart`: ringkasan pemasukan vs pengeluaran per bucket waktu (6 bulanan sampai 31 harian) di dashboard.
- `CashFlowChartSkeleton`: placeholder saat data grafik dimuat.
- `compactRupiah`: angka ringkas untuk sumbu, label donat, atau selisih bersih ("1,2 jt", "800 rb", "2 M").
- Jangan dipakai untuk grafik dengan seri selain pemasukan/pengeluaran; pakai `react-apexcharts` atau `react-chartjs-2` untuk itu.

Menggantikan: grafik batang manual dengan `<div>` berukuran tetap.

## Props

`CashFlowChart` (`CashFlowChartProps extends CashFlowSeries`):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `labels` | `string[]` | - (wajib) | Label tiap bucket (periode), urut waktu; elemen terakhir dianggap bucket "sekarang". |
| `income` | `number[]` | - (wajib) | Pemasukan per bucket (rupiah bulat), sejajar dengan `labels`. |
| `expenses` | `number[]` | - (wajib) | Pengeluaran per bucket, sejajar dengan `labels`. |
| `height` | `number` | `200` | Tinggi area batang dalam px. |
| `className` | `string` | - | Kelas tambahan untuk pembungkus grid. |

`CashFlowChartSkeleton`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `height` | `number` | `200` | Tinggi area dalam px. |
| `className` | `string` | - | Kelas tambahan. |

`compactRupiah(value: number): string`:

| Parameter | Tipe | Bawaan | Arti |
|-----------|------|--------|------|
| `value` | `number` | - (wajib) | Nilai rupiah; satuan: `>= 1e9` "M", `>= 1e6` "jt", `>= 1e3` "rb", selain itu angka biasa. |

Tipe `CashFlowSeries`: `{ labels: string[]; income: number[]; expenses: number[] }`.

## Contoh

Pemakaian nyata: `resources/js/pages/dashboard.tsx:354` (grafik), `resources/js/pages/dashboard.tsx:352` (skeleton), `resources/js/pages/dashboard.tsx:382` dan `resources/js/pages/dashboard.tsx:435` (`compactRupiah`).

```tsx
<CashFlowChart labels={cashFlowChart.labels} income={cashFlowChart.income} expenses={cashFlowChart.expenses} />
```

Contoh minimal:

```tsx
{loading ? (
    <CashFlowChartSkeleton />
) : (
    <CashFlowChart labels={['Jul', 'Agu', 'Sep']} income={[4_000_000, 5_500_000, 3_200_000]} expenses={[2_000_000, 3_100_000, 2_800_000]} />
)}
<span>{compactRupiah(1_200_000)}</span>
```

## Varian & keadaan

- Ukuran adaptif menurut jumlah bucket `n`: lebar batang 26 (n <= 6), 14 (<= 12), 8 (<= 24), 6 px (selebihnya); label sumbu X tiap 1, 2, 3, atau 5 bucket (selalu menampilkan label terakhir).
- Bucket terakhir memakai warna `--ob-bar-now` (lebih terang), bucket lain `--ob-bar-past`; pengeluaran memakai pola `ob-hatch`.
- Sumbu Y: tiga langkah "bulat" (1, 2, 2.5, 5 x 10^n) dengan ruang tooltip 15%; bila semua nol, batas atas 3.000.000.
- Hover/fokus pada sebuah bucket memunculkan tooltip terang (pemasukan `+`, pengeluaran `-`).
- Skeleton: enam pasang batang `animate-pulse`, `aria-busy="true"`.

## Catatan

- Aksesibilitas: area grafik `aria-hidden`; tiap bucket fokusable (`tabIndex={0}`) dengan `aria-label` berkalimat lengkap; ada tabel `sr-only` (dengan `caption`) berisi semua angka untuk pembaca layar. Tabel dibungkus `div.sr-only` karena `.sr-only` pada `<table>` tidak bisa memaksa lebar 1 px dan menggeser halaman di ponsel.
- Multi bahasa: angka tetap format `id-ID`; hanya satuan ringkas `compactRupiah` ("M", "jt", "rb") dan label ARIA/caption/judul tabel yang diterjemahkan lewat `t()`. `labels` dari pemanggil harus sudah diformat/diterjemahkan.
- Jebakan: `income[i]` dan `expenses[i]` harus selalu ada untuk setiap `labels[i]`; panjang array yang tidak sejajar menyebabkan galat saat render.
- Jebakan: `compactRupiah` memakai `Math.abs` untuk memilih satuan tetapi mempertahankan tanda angka; tambahkan awalan `Rp` sendiri (pola di `pages/dashboard.tsx:382`).
- Jumlah berkas pemakai (di luar `cash-flow-chart.tsx`): `CashFlowChart` 1 berkas, `CashFlowChartSkeleton` 1 berkas, `compactRupiah` 3 berkas.
