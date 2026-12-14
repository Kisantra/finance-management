# Tabs

![Pratinjau Tabs](../gambar/tabs.png)

Tab navigasi bergaya pil (segmen dengan thumb yang meregang) atau garis bawah, plus `TabsPanel` untuk isi tiap tab.

## Impor

```tsx
import { Tabs, TabsPanel } from '@/components/ui/tabs';
import type { TabItem } from '@/components/ui/tabs';
```

## Kapan dipakai

- Berpindah antar tampilan/bagian dalam satu halaman (Template / Bulanan / Analitik) atau antar sub-halaman yang saling terkait (menu Pemasukan & Pengeluaran).
- Pilihan nilai formulir bergaya kartu: pakai `SegmentedControl`.

Menggantikan: tab HTML buatan sendiri.

## Props

`Tabs`:

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `items` | `TabItem[]` | - | Daftar tab. |
| `value` | `string` | - | Nilai tab aktif. Bila tidak ada di `items`, tab pertama yang disorot. |
| `onChange` | `(value: string) => void` | - | Dipanggil dengan nilai tab yang diklik. |
| `className` | `string` | - | Diterapkan ke wadah tab. |
| `variant` | `'pill' \| 'underline'` | `'pill'` | Gaya pil segmen atau garis bawah. |
| `fullWidth` | `boolean` | `false` | Hanya varian pil: bentangkan ke lebar penuh dengan tab sama lebar. |
| `id` | `string` | - | Awalan id tab; isi bersama `tabsId` di `TabsPanel` agar `aria-controls`/`aria-labelledby` terhubung. |
| `aria-label` | `string` | - | Nama aksesibel daftar tab. |
| `storageKey` | `string` | - | Dideklarasikan di tipe tetapi tidak dipakai kode (tidak ada penyimpanan tab). |

`TabItem`:

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `value` | `string` | - | Nilai tab (juga `key`). |
| `label` | `string` | - | Teks tab. |
| `caption` | `string` | - | Keterangan opsional di bawah label untuk varian garis bawah. Dibacakan sebagai deskripsi tab. |
| `icon` | `React.ReactNode` | - | Ikon di depan label (dibungkus 16 px). |
| `badge` | `number \| string` | - | Lencana kecil di samping label; nilai `0` juga ditampilkan (hanya `undefined` yang menyembunyikan). |

`TabsPanel`:

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `value` | `string` | - | Nilai tab pemilik panel ini. |
| `activeValue` | `string` | - | Nilai tab aktif saat ini. |
| `children` | `React.ReactNode` | - | Isi panel. |
| `className` | `string` | - | Kelas pembungkus (dengan `ob-fade-in`). |
| `tabsId` | `string` | - | Sama dengan `id` pada `Tabs` pemilik panel. |

`TabsPanel` mengembalikan `null` bila `value !== activeValue`, jadi isi tab tak aktif tidak dirender.

## Contoh

Pemakaian nyata (`resources/js/pages/recurring-invoices/index.tsx:1201`):

```tsx
<Tabs
    items={[
        { value: 'templates', label: t('Template'), icon: <Repeat2 className="h-4 w-4" /> },
        { value: 'monthly', label: t('Bulanan'), icon: <Calendar className="h-4 w-4" /> },
        { value: 'analytics', label: t('Analitik'), icon: <BarChart3 className="h-4 w-4" /> },
    ]}
    value={activeTab}
    onChange={setActiveTab}
/>
```

Tab sebagai navigasi antar halaman: `resources/js/pages/cash-flow/components/cash-flow-tabs.tsx:30`. Belum ada halaman yang memakai `TabsPanel`.

Minimal:

```tsx
const [tab, setTab] = React.useState('ringkasan');

<Tabs items={[{ value: 'ringkasan', label: t('Ringkasan') }, { value: 'rincian', label: t('Rincian'), badge: 3 }]} value={tab} onChange={setTab} />
<TabsPanel value="ringkasan" activeValue={tab}>{t('Isi ringkasan')}</TabsPanel>
<TabsPanel value="rincian" activeValue={tab}>{t('Isi rincian')}</TabsPanel>
```

## Varian & keadaan

- `pill` (bawaan): trek `rounded-full` berlatar `ob-rail` dengan cincin dalam `ob-line`; thumb `bg-ob-invert` bergeser ke tab aktif dan meregang searah gerak; teks aktif `text-ob-invert-ink`. Tinggi tab 36 px.
- `underline`: garis bawah `ob-line` dengan garis aktif `bg-ob-ink` setebal 2 px yang bergeser serupa.
- `fullWidth` (pil saja): `flex w-full`, tab `flex-1`.
- `badge`: lencana `bg-ob-chip`; saat tab pil aktif memakai `bg-ob-invert-ink/15`.
- Ukuran thumb diukur ulang saat `items`/`badge` berubah dan lewat `ResizeObserver`; gerak diredam bila `prefers-reduced-motion`.
- Tab belum terukur: indikator tersembunyi (`opacity-0`) sampai pengukuran pertama.
- Tidak ada keadaan disabled per tab.

## Catatan

- Aksesibilitas: wadah `role="tablist"`, tombol `role="tab"` dengan `aria-selected` dan roving `tabIndex` (hanya tab aktif di urutan Tab); panah Kiri/Kanan (melingkar), Home, End memilih sekaligus memfokuskan tab. Props opsional `id` (awalan) pada `Tabs` dan `tabsId` pada `TabsPanel` (nilai sama) menghubungkan `aria-controls`/`aria-labelledby`; `aria-label` pada `Tabs` memberi nama daftar tab. `TabsPanel` ber-`role="tabpanel"`.
- Multi bahasa: tidak ada teks bawaan; `label` tiap tab wajib `t()` (gunakan `tk()` untuk daftar di level modul lalu `t(label)` saat render, seperti di `cash-flow-tabs.tsx`).
- Jebakan: di layar sempit bungkus `Tabs` dalam wadah `overflow-x-auto` (dilakukan `cash-flow-tabs.tsx`), karena wadah pil `inline-flex` tidak menggulir sendiri.
- Jebakan: `value` yang tidak cocok dengan item apa pun menyorot tab pertama, bukan tidak ada yang aktif.
