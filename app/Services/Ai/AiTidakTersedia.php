<?php

namespace App\Services\Ai;

use RuntimeException;

/**
 * Permintaan AI tidak bisa dilayani. `alasan` untuk kode (mis. menyembunyikan tombol), pesannya
 * sudah diterjemahkan untuk ditampilkan ke pengguna apa adanya.
 */
final class AiTidakTersedia extends RuntimeException
{
    public const NONAKTIF_INSTALASI = 'nonaktif_instalasi';

    public const NONAKTIF_PERUSAHAAN = 'nonaktif_perusahaan';

    public const TANPA_IZIN = 'tanpa_izin';

    public const KUOTA_HABIS = 'kuota_habis';

    public const LAYANAN_GAGAL = 'layanan_gagal';

    public const JAWABAN_TIDAK_VALID = 'jawaban_tidak_valid';

    private function __construct(public readonly string $alasan, string $pesan, ?\Throwable $sebab = null)
    {
        parent::__construct($pesan, 0, $sebab);
    }

    public static function instalasi(): self
    {
        return new self(self::NONAKTIF_INSTALASI, __('Fitur AI belum diaktifkan di aplikasi ini.'));
    }

    public static function perusahaan(): self
    {
        return new self(self::NONAKTIF_PERUSAHAAN, __('Fitur AI belum dinyalakan untuk perusahaan ini. Admin bisa menyalakannya di Profil perusahaan.'));
    }

    public static function izin(): self
    {
        return new self(self::TANPA_IZIN, __('Peran Anda tidak punya izin memakai fitur AI.'));
    }

    public static function kuota(): self
    {
        return new self(self::KUOTA_HABIS, __('Kuota AI perusahaan ini untuk bulan ini sudah habis. Coba lagi bulan depan atau hubungi admin.'));
    }

    public static function layanan(\Throwable $sebab): self
    {
        return new self(self::LAYANAN_GAGAL, __('Layanan AI sedang tidak dapat dihubungi. Coba lagi beberapa saat lagi.'), $sebab);
    }

    public static function jawaban(): self
    {
        return new self(self::JAWABAN_TIDAK_VALID, __('Jawaban AI tidak dapat dipakai. Coba lagi.'));
    }
}
