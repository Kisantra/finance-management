# StatsCard

![Pratinjau StatsCard](../gambar/stats-card.png)

Kartu statistik dengan label berwarna dan nilai utama. Keterangan tampil di kanan bila ruang cukup. Panah pada label menandai kartu yang bisa dibuka.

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
| `valueClassName` | `string` | - | Token warna semantik untuk nilai utama, misalnya `text-ob-late` ketika sudah jatuh tempo. |
| `onClick` | `React.MouseEventHandler<HTMLButtonElement>` | - | Menjadikan label tombol dengan area klik seluruh kartu. Kosongkan bila tidak ada tindakan. |
| `href` | `string` | - | Tautan biasa untuk pindah perusahaan dengan muat ulang penuh. Gunakan salah satu dari `href` dan `onClick`. |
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

Untuk membuka daftar dari kartu, berikan `onClick` hanya jika tindakan tersedia. Fokus keyboard berada pada tombol label. Enter dan Spasi memicu tindakan yang sama dengan klik di bagian mana pun dari kartu. Pembaca layar mendapat nilai utama dan keterangan sebagai deskripsi tombol. Jika kartu membuka dialog, kembalikan fokus ke tombol pemicu ketika dialog ditutup.

```tsx
<StatsCard
    icon={<ClockAlert />}
    color={stats.overdue_count ? 'red' : 'indigo'}
    label={t('Perlu ditagih')}
    value={formatCurrency(stats.overdue_amount)}
    valueClassName={stats.overdue_count ? 'text-ob-late' : undefined}
    onClick={stats.overdue_count ? () => navigate({ status: 'overdue' }) : undefined}
/>
```

Untuk empat kartu, tempatkan `ob-stats-grid @5xl:grid-cols-4` di dalam induk `@container`. Baris mengikuti lebar ruang yang tersedia. Di bawah 32 rem, nominal panjang memicu satu kolom agar deretan digit tetap utuh. Di dalam dialog, gunakan `inModal` dan pilih ambang jumlah kolom sesuai lebar dialog. Kirim nominal sebagai string terformat supaya deteksi panjang tetap bekerja.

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
