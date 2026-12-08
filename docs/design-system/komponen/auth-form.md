# PasswordInput

![Pratinjau PasswordInput](../gambar/password-input.png)

`PasswordInput` adalah `Input` katalog untuk kata sandi dengan tombol tampil/sembunyi, dan berkas yang sama memuat `AuthStatus`, `AuthIcon`, `AuthLink` untuk halaman autentikasi; ini komponen domain (bukan di folder ui/shared) yang dipakai di 3 sampai 4 berkas halaman per ekspor.

## Impor

```tsx
import { PasswordInput, AuthStatus, AuthIcon, AuthLink } from '@/components/auth/auth-form';
```

## Kapan dipakai

- `PasswordInput`: setiap isian kata sandi (masuk, atur ulang, konfirmasi).
- `AuthStatus`: pesan sukses dari server (tautan terkirim, kata sandi diganti).
- `AuthIcon`: ikon bulat di atas judul halaman tanpa formulir panjang (verifikasi email, konfirmasi kata sandi).
- `AuthLink`: tautan teks di halaman autentikasi.
- Jangan dipakai di halaman aplikasi setelah login.

Menggantikan: `<input type="password">` manual dan `<Link>` bergaya manual di halaman tamu.

## Props

`PasswordInput` (`React.forwardRef<HTMLInputElement, Omit<InputProps, 'type' | 'iconRight'>>`):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `label` | `string` | - | Label (dari `Input`). |
| `hint` | `string` | - | Petunjuk di bawah (dari `Input`). |
| `error` | `string` | - | Pesan galat (dari `Input`). |
| `icon` | `React.ReactNode` | - | Ikon kiri (dari `Input`). |
| (sisanya) | `React.InputHTMLAttributes<HTMLInputElement>` kecuali `type` | - | Diteruskan ke `<input>`; `type` diatur komponen (`password`/`text`), `iconRight` dipakai tombol mata. |

`AuthStatus` (`role="status"`):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `children` | `React.ReactNode` | - (wajib) | Isi pesan. |
| `className` | `string` | - | Kelas tambahan. |

`AuthIcon`:

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `children` | `React.ReactNode` | - (wajib) | Ikon (mis. dari lucide). |

`AuthLink` (`React.ComponentProps<typeof Link>` dari `@inertiajs/react`):

| Prop | Tipe | Bawaan | Arti |
|------|------|--------|------|
| `className` | `string` | - | Digabung dengan gaya tautan (warna `ob-act`, garis bawah saat hover, cincin fokus). |
| (sisanya) | `React.ComponentProps<typeof Link>` | - | Diteruskan ke `Link` Inertia (`href`, dst.). |

## Contoh

Pemakaian nyata: `resources/js/pages/auth/login.tsx:49` (`PasswordInput`), `resources/js/pages/auth/login.tsx:34` (`AuthStatus`), `resources/js/pages/auth/login.tsx:70` (`AuthLink`), `resources/js/pages/auth/verify-email.tsx:32` (`AuthIcon`).

Kutipan dari `resources/js/pages/auth/login.tsx:49-56`:

```tsx
<PasswordInput
    label={t('Kata sandi')}
    value={data.password}
    onChange={(e) => setData('password', e.target.value)}
    error={errors.password}
    autoComplete="current-password"
    required
/>
```

Contoh minimal:

```tsx
<AuthStatus className="mt-6">{t('Tautan verifikasi baru telah dikirimkan ke alamat email Anda.')}</AuthStatus>
<AuthLink href="/login">{t('Kembali ke halaman masuk')}</AuthLink>
```

## Varian & keadaan

- `PasswordInput`: dua keadaan, tersembunyi (`type="password"`, ikon `Eye`) dan terlihat (`type="text"`, ikon `EyeOff`); keadaan disimpan lokal per instans. Error, hint, label mengikuti `Input`.
- `AuthStatus`: satu nada sukses (`ob-pos`) dengan ikon centang.
- `AuthIcon`: lingkaran 44 px `bg-ob-inner`.
- `AuthLink`: cincin fokus `ob-act-fill` dengan offset `ob-card`.

## Catatan

- Aksesibilitas: tombol mata ber-`aria-label` yang berganti ("Tampilkan kata sandi" / "Sembunyikan kata sandi") dan bertipe `button` agar tidak mengirim form; ikon di `AuthStatus` dan `AuthIcon` `aria-hidden`.
- Jebakan layout: slot kanan `Input` selebar 16 px; tombol 32 px dipusatkan dengan `-m-2` dan `flex` (bukan `inline-flex`) supaya tidak turun 2 px dari garis dasar teks.
- Multi bahasa: hanya dua label tombol mata yang diterjemahkan di dalam komponen; selebihnya dari pemanggil.
- `PasswordInput` meneruskan `ref` ke `<input>`.
- Jumlah berkas pemakai (di luar `auth-form.tsx`): `PasswordInput` 3 berkas, `AuthStatus` 3 berkas, `AuthIcon` 2 berkas, `AuthLink` 4 berkas (termasuk `layouts/auth-layout.tsx`).
