# Slider

![Pratinjau Slider](../gambar/slider.png)

Input rentang (range) bergaya Obsidian dengan lintasan `ob-chip`, isi `ob-act-fill` sampai nilai, kenop putih, dan label nilai opsional di kanan.

## Impor

```tsx
import { Slider } from '@/components/ui/slider';
import type { SliderProps } from '@/components/ui/slider';
```

## Kapan dipakai

- Nilai numerik dalam rentang yang ketepatannya tidak kritis (opasitas, ukuran).
- Bila angka pasti harus diketik: pakai `Input` atau `CurrencyInput`.

Menggantikan: `<input type="range">` manual.

## Props

| Prop | Tipe | Bawaan | Arti |
|---|---|---|---|
| `value` | `number` | - | Nilai saat ini. |
| `onChange` | `(value: number) => void` | - | Dipanggil dengan angka (sudah dikonversi dari teks input). |
| `min` | `number` | `0` | Batas bawah. |
| `max` | `number` | `100` | Batas atas. |
| `step` | `number` | `1` | Kelipatan langkah. |
| `label` | `string` | - | Label di atas, terhubung ke input lewat `htmlFor`. |
| `suffix` | `string` | - | Bila diisi (termasuk `''`), menampilkan `{value}{suffix}` di kanan (lebar tetap `w-8`, rata kanan). |
| `className` | `string` | - | Pembungkus terluar. |
| `disabled` | `boolean` | - | Menonaktifkan input. |

## Contoh

Pemakaian nyata (`resources/js/pages/settings/pdf-templates/edit.tsx:2472`):

```tsx
<Slider
    value={(selected as Img).opacity ?? 100}
    onChange={(v) => update(selected.id, { opacity: v })}
    min={0}
    max={100}
    step={1}
    suffix="%"
/>
```

Minimal:

```tsx
const [opasitas, setOpasitas] = React.useState(80);

<Slider label={t('Opasitas')} value={opasitas} onChange={setOpasitas} suffix="%" />
```

## Varian & keadaan

- Satu bentuk; lintasan `h-1.5`, kenop 16 px.
- `disabled`: opasitas 50%, tidak bisa diklik.
- Tidak ada prop `error` atau `hint`.
- Persentase isi dihitung dari `min`/`max` dan dijepit 0 sampai 100 (bila `max <= min`, isi 0).

## Catatan

- Aksesibilitas: elemen asli `<input type="range">` (panah, Home/End, PageUp/PageDown dari browser) dengan cincin fokus `ob-act-fill`. Tanpa `label`, beri nama aksesibel dari konteks (mis. pembungkus berlabel).
- Multi bahasa: tidak ada teks bawaan; `label` dari pemanggil lewat `t()`. Teks `suffix` ditampilkan apa adanya.
- Jebakan: isi lintasan di WebKit digambar lewat latar dua warna yang berhenti tegas di variabel CSS `--slider-fill` (diset lewat `style`); Firefox memakai `::-moz-range-progress`.
- Jebakan: lebar label nilai tetap `w-8`, sehingga `suffix` panjang atau angka 4 digit bisa melebihi kotaknya.
