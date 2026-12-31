<?php

namespace App\Services\Ai;

use Illuminate\Http\Client\HttpClientException;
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
        $umum = __('Layanan AI sedang tidak dapat dihubungi. Coba lagi beberapa saat lagi.');
        $pesan = $sebab instanceof HttpClientException ? match ($sebab->getMessage()) {
            'Kunci OpenAI tidak dapat dibaca' => __('Kunci OpenAI tidak dapat dibaca. Minta admin menyimpan ulang kunci.'),
            'OpenAI DNS' => __('Server tidak dapat menemukan alamat api.openai.com. Periksa DNS server.'),
            'OpenAI connect' => __('Server tidak dapat membuka koneksi ke OpenAI. Periksa firewall dan akses HTTPS keluar.'),
            'OpenAI timeout' => __('Waktu tunggu OpenAI habis. Coba lagi atau periksa batas waktu server.'),
            'OpenAI TLS' => __('Koneksi TLS ke OpenAI bermasalah. Periksa sertifikat CA dan waktu server.'),
            'Koneksi OpenAI gagal' => __('Server aplikasi gagal terhubung ke OpenAI. Periksa koneksi server dan batas waktu permintaan.'),
            'OpenAI HTTP 401' => __('OpenAI menolak autentikasi (401). Periksa kunci API dan akses proyek.'),
            'OpenAI HTTP 403 models' => __('OpenAI menolak akses daftar model (403). Izinkan pembacaan model pada kunci proyek.'),
            'OpenAI HTTP 403' => __('OpenAI menolak akses (403). Periksa izin dan batasan akses proyek.'),
            'OpenAI HTTP 429 insufficient_quota' => __('Kuota API OpenAI habis (429). Minta admin memeriksa saldo dan batas penggunaan API.'),
            'OpenAI HTTP 429' => __('OpenAI mengembalikan HTTP 429 tanpa alasan spesifik. Periksa kuota API dan batas laju permintaan.'),
            'OpenAI HTTP 429 rate_limit_exceeded' => __('OpenAI membatasi permintaan (429). Tunggu sebentar sebelum mencoba lagi.'),
            'OpenAI HTTP 404 model_not_found' => __('Model OpenAI tidak tersedia untuk proyek ini. Periksa akses model.'),
            'OpenAI HTTP 400' => __('OpenAI menolak format permintaan (400). Laporkan ke pengelola aplikasi.'),
            'OpenAI HTTP 500', 'OpenAI HTTP 502', 'OpenAI HTTP 503', 'OpenAI HTTP 504' => __('OpenAI mengalami gangguan. Coba lagi beberapa saat lagi.').' (HTTP '.$sebab->getCode().')',
            default => $sebab->getCode() > 0 ? __('OpenAI mengembalikan HTTP :status. Periksa status layanan dan konfigurasi API.', ['status' => $sebab->getCode()]) : $umum,
        } : $umum;

        return new self(self::LAYANAN_GAGAL, $pesan, $sebab);
    }

    public static function jawaban(?string $stop = null): self
    {
        return new self(self::JAWABAN_TIDAK_VALID, match ($stop) {
            'refusal' => __('OpenAI menolak permintaan tes. Periksa kebijakan proyek OpenAI.'),
            'incomplete' => __('OpenAI tidak memberikan jawaban tes yang lengkap. Coba lagi atau periksa batas token.'),
            'end_turn' => __('OpenAI tidak memberikan jawaban sesuai format tes. Periksa dukungan model untuk keluaran terstruktur.'),
            default => __('Jawaban AI tidak dapat dipakai. Coba lagi.'),
        });
    }
}
