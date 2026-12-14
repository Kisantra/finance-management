# CurrencyInput

![Pratinjau CurrencyInput](../gambar/currency-input.png)

Input nominal uang berformat Indonesia (titik ribuan, koma desimal) yang menyimpan angka mentah dan menampilkan prefiks mata uang.

## Impor

```tsx
import { CurrencyInput } from '@/components/shared/currency-input';
```

## Kapan dipakai

- Semua input mata uang: Rupiah bulat (bawaan), harga satuan bersen (`decimals={2}`), nominal valas (`prefix="USD" decimals={2}`), tarif/kurs (`decimals={4}`).
- Jangan dipakai untuk angka bukan uang (jumlah, persen): pakai `Input`.

Menggantikan: `<Input type="number">` atau `Input` biasa untuk nominal.

## Props

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `value` | `number \| null` | - | Nilai angka. Nilai negatif, `null`, dan `undefined` tampil kosong. Nol ditampilkan jika `onClear` diberikan. |
| `onChange` | `(value: number) => void` | - | Menerima angka hasil ketikan. Jika `onClear` tidak diberikan, isian kosong menghasilkan `0`. |
| `onClear` | `() => void` | - | Jika diberikan, nol tetap tampil dan diteruskan ke `onChange`. Menghapus semua digit memanggil `onClear` agar kolom bisa kembali ke `null`. |
| `label` | `string` | - | Label di atas input, terhubung lewat `htmlFor`. |
| `hint` | `string` | - | Petunjuk di bawah input; disembunyikan saat ada `error`. |
| `error` | `string` | - | Pesan galat merah; tepi input dan prefiks memakai `ob-late`. |
| `placeholder` | `string` | `'0'` | Placeholder input. |
| `prefix` | `string` | `'Rp'` | Teks di tile kiri (mis. `USD`). |
| `decimals` | `number` | `0` | Digit desimal yang boleh diketik. `0` = bilangan bulat; `> 0` = koma sebagai desimal, titik sebagai ribuan. |
| `disabled` | `boolean` | - | Menonaktifkan input (prefiks ikut redup). |
| `className` | `string` | - | Kelas tambahan pada elemen `input` (bukan pembungkus). |
| `id` | `string` | `useId()` | Id input; dipakai untuk `label`. |

Komponen tidak meneruskan props `<input>` lain.

## Contoh

Dari kode nyata, `resources/js/pages/bank-accounts/components/transaction-form-dialog.tsx:242`:

```tsx
<CurrencyInput
    label={t('Jumlah *')}
    value={data.amount}
    onChange={(v) => setData('amount', v)}
    error={errors.amount}
/>
```

Harga satuan bersen: `resources/js/pages/invoices/create.tsx:1303` memakai `decimals={2}`.

Minimal:

```tsx
<CurrencyInput label={t('Nominal')} value={nominal} onChange={setNominal} />
<CurrencyInput label={t('Nominal USD')} prefix="USD" decimals={2} value={usd} onChange={setUsd} />
```

## Varian & keadaan

- `decimals={0}`: hanya digit; tampil `1.500.000`; `inputMode="numeric"`.
- `decimals > 0`: koma pertama = desimal dan dipertahankan selama mengetik (`44.116,` tetap tampil); `inputMode="decimal"`. Pecahan tampil minimal 2 desimal saat selesai (mis. `21.670,8` menjadi `21.670,80`; dengan `decimals={4}`, `0,825` tetap `0,825`) dan paling banyak `decimals`.
- Saat blur, teks dirapikan ke format penuh.
- `error` / `hint` / `disabled`: lihat props.
- Tanpa `onClear`, nilai `0` ditampilkan sebagai teks kosong (placeholder terlihat).

## Catatan

- Rupiah disimpan sebagai integer di DB; komponen mengirim angka mentah ke `onChange`, bukan teks berformat.
- Nilai dari luar yang berbeda dengan angka yang sedang diketik menggantikan tampilan; ketikan setengah jadi dibiarkan selama angkanya sama.
- Cincin fokus dipasang di pembungkus agar melingkari prefiks + input. Kelas `rounded-l-xl` pada prefiks dipakai `FIELD`/`FIELD_SM` di `pages/invoices/components/ob.tsx` untuk menyasarnya; jangan diganti.
- Aksesibilitas: label terhubung ke input lewat `id`; tanpa `label`, beri konteks lain (mis. judul kolom) karena komponen tidak menerima `aria-label`.
- Multi bahasa: komponen tidak punya teks tetap; `label`, `hint`, `error`, `placeholder` dari pemanggil harus lewat `t()`. Format angka selalu `id-ID` di semua bahasa.
- Nilai negatif tidak didukung.
