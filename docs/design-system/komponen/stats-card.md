# StatsCard

![Pratinjau StatsCard](../gambar/stats-card.png)

Kartu statistik dengan label berwarna dan nilai utama. Keterangan opsional tampil di kanan jika ruang cukup.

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
| `icon` | `React.ReactNode` | - (wajib) | Ikon (SVG diberi ukuran 16 px di samping label). |
| `color` | `'blue' \| 'green' \| 'purple' \| 'red' \| 'emerald' \| 'yellow' \| 'orange' \| 'indigo'` | `'blue'` | Menentukan warna ikon, label, latar label, dan ornamen. |
| `className` | `string` (opsional) | - | Kelas tambahan pada kartu. |
| `inModal` | `boolean` | `false` | `true` = kartu-dalam (`rounded-2xl bg-ob-inner p-4`) untuk dipakai di dalam dialog. |
| `hint` | `React.ReactNode` (opsional) | - | Keterangan di kanan atau di bawah label pada kartu sempit. Abaikan bila tidak ada informasi tambahan. |
| `hintValue` | `React.ReactNode` (opsional) | - | Nilai pendukung yang sudah diformat. Hanya tampil bersama keterangan. |

## Contoh

Contoh baris dengan dan tanpa keterangan di Arus Kas

```tsx
<div className="grid gap-5 md:grid-cols-2">
    <StatsCard
        label={t('Total masuk')}
        value={formatCurrency(stats.total_in)}
        icon={<ArrowDownLeft />}
        color="green"
        hint={t('Termasuk pendanaan')}
        hintValue={formatCurrency(stats.financing_in)}
    />
    <StatsCard label={t('Total keluar')} value={formatCurrency(stats.total_out)} icon={<ArrowUpRight />} color="orange" />
</div>
```

Gunakan `inModal` untuk kartu di dalam dialog. Keterangan dan nilai pendukung berada di kanan atas, sejajar dengan label. Pada lebar isi di bawah 16 rem atau saat label terlalu panjang, keterangan turun ke baris berikutnya. Nilai utama selalu memakai lebar penuh. Kartu tanpa keterangan menampilkan garis lengkung dekoratif di tepi kanan. Biarkan grid meregangkan kartu dalam baris yang sama. Jangan menetapkan tinggi tetap atau mengisi keterangan kosong dengan tanda pengganti.

Contoh minimal:

```tsx
<StatsCard label={t('Total masuk')} value={formatCurrency(2500000)} icon={<ArrowDownLeft />} color="green" />
```

## Varian & keadaan

Pemetaan warna label dan ikon (satu hue satu makna):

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
