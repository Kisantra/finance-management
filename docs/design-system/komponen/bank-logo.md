# BankLogo

![Pratinjau BankLogo](../gambar/bank-logo.png)

Menampilkan logo bank di atas tile putih berdasarkan nama bank yang diketik bebas, dan jatuh ke `fallback` bila bank tidak dikenali katalog.

## Impor

```tsx
import { BankLogo } from '@/components/shared/bank-logo';
import { BANKS, findBank, bankLogoUrl } from '@/lib/banks';
```

## Kapan dipakai

- Di samping nama bank/rekening (daftar rekening, pemilih bank, profil perusahaan) agar bank mudah dikenali sekilas.
- Jangan dipakai sebagai satu-satunya penanda bank: komponen ini dekoratif, nama bank harus tetap tertulis.

Menggantikan: `<img src="...logo-bank...">` manual.

## Props

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `bankName` | `string \| null \| undefined` | - (wajib) | Nama bank yang diketik bebas (`bank_accounts.bank_name`); dicocokkan lewat `findBank()` dari `@/lib/banks`. |
| `className` | `string` | - | Ukuran dan radius tile, mis. `h-9 w-9 rounded-xl`. Digabung dengan kelas dasar tile. |
| `fallback` | `React.ReactNode` | `null` | Ditampilkan bila nama bank tidak dikenali katalog atau berkas logonya gagal dimuat. |

Ekspor terkait di `@/lib/banks` (bukan di berkas komponen): `BANKS` (katalog), `findBank(nama)` (cari bank dari nama bebas), `bankLogoUrl(bank)` (URL berkas logo, `public/images/banks/{slug}.svg`).

## Contoh

Dari kode nyata (tile akun dengan cadangan ikon), `resources/js/pages/bank-accounts/components/account-sidebar.tsx:36`:

```tsx
return <BankLogo bankName={account.bank_name} className={className} fallback={fallback} />;
```

Minimal:

```tsx
<div className="flex items-center gap-3">
    <BankLogo bankName={t('Bank Contoh')} className="h-9 w-9 rounded-xl" />
    <span>{t('Bank Contoh')}</span>
</div>
```

## Varian & keadaan

- Dikenali: tile putih (`bg-white`, cincin `ring-black/10`) berisi gambar logo dengan padding 8%.
- Tidak dikenali / `bankName` kosong: merender `fallback` saja (tanpa tile). Bila `fallback` tidak diberikan, tidak ada yang tampil.
- Logo gagal dimuat (`onError`): komponen mengingat slug yang gagal dan beralih ke `fallback`.
- Tidak ada varian ukuran bawaan; ukuran dan radius sepenuhnya dari `className`.

## Catatan

- Aksesibilitas: tile `aria-hidden="true"` dan gambar `alt=""`; logo tidak dibacakan pembaca layar, jadi nama bank wajib tertulis di sebelahnya.
- Tile selalu putih di kedua tema karena logo resmi dirancang untuk latar terang.
- Multi bahasa: tidak ada teks sendiri; nama bank adalah data pengguna dan tidak diterjemahkan.
- Kasus bank kas (akun `cash`, bank "Tunai") tidak ada di katalog, sehingga memakai `fallback`.
