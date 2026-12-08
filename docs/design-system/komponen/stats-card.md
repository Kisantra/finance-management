# StatsCard

![Pratinjau StatsCard](../gambar/stats-card.png)

Kartu statistik horizontal (label, angka besar, keterangan kecil opsional, ikon bernada di kanan) untuk ringkasan di halaman utama maupun di dalam dialog.

## Impor

```tsx
import { StatsCard } from '@/components/shared/stats-card';
```

## Kapan dipakai

Baris ringkasan angka di atas daftar (biasanya `grid` 3-4 kolom), atau di dalam modal dengan `inModal`. Jangan dipakai untuk grafik atau tabel.

Menggantikan: div kartu angka manual.

## Props

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `label` | `string` | - (wajib) | Teks label di atas angka. |
| `value` | `React.ReactNode` | - (wajib) | Angka/nilai (sudah diformat, mis. `formatCurrency(...)`). |
| `icon` | `React.ReactNode` | - (wajib) | Ikon (SVG diberi ukuran 16 px otomatis). |
| `color` | `'blue' \| 'green' \| 'purple' \| 'red' \| 'emerald' \| 'yellow' \| 'orange' \| 'indigo'` | `'blue'` | Mewarnai ikon saja. |
| `className` | `string` (opsional) | - | Kelas tambahan pada kartu. |
| `inModal` | `boolean` | `false` | `true` = kartu-dalam (`rounded-2xl bg-ob-inner p-4`) untuk dipakai di dalam dialog. |
| `hint` | `React.ReactNode` (opsional) | - | Keterangan kecil di bawah angka. |

## Contoh

Pemakaian nyata, `resources/js/pages/cash-flow/all.tsx:221`:

```tsx
<StatsCard
    label={t('Total masuk')}
    value={formatCurrency(stats.total_in)}
    icon={<ArrowDownLeft />}
    color="green"
    hint={t('Termasuk pendanaan {{amount}}', { amount: formatCurrency(stats.financing_in) })}
/>
```

Di dalam dialog: `resources/js/pages/transaction-categories/components/template-dialog.tsx:295` memakai `inModal`.

Contoh minimal:

```tsx
<StatsCard label={t('Total masuk')} value={formatCurrency(2500000)} icon={<ArrowDownLeft />} color="green" />
```

## Varian & keadaan

Pemetaan warna ikon (satu hue satu makna):

| `color` | Token ikon |
|---------|-----------|
| `blue` | `text-ob-act` |
| `green`, `emerald` | `text-ob-pos` |
| `red` | `text-ob-late` |
| `orange` | `text-ob-neg` |
| `yellow` | `text-ob-wait` |
| `purple`, `indigo` | `text-ob-ink-2` (netral) |

- Kartu biasa: `rounded-3xl bg-ob-card`; `inModal`: `rounded-2xl bg-ob-inner`.
- Angka memakai `tabular-nums`. Tidak ada keadaan memuat/kosong; pemanggil memberi `value` yang sesuai.

## Catatan

- Aksesibilitas: ikon dibungkus `<span>` dekoratif tanpa label; makna ada di `label`. Jangan menaruh informasi hanya pada warna ikon.
- Multi bahasa: komponen tidak menerjemahkan; kirim `label` dan `hint` lewat `t()`. Angka rupiah diformat `formatCurrency` (`id-ID`) di semua bahasa.
- Nilai `color` di luar peta jatuh ke `text-ob-ink-2`.
