<?php

namespace App\Services\Ai;

/**
 * Transport ke penyedia model. Satu-satunya tempat yang memanggil SDK; AiGateway (sakelar, kuota,
 * log, validasi) tidak tahu SDK sama sekali, sehingga tes cukup mengganti binding ini dengan
 * versi palsu (Tests\Fakes\KlienAiPalsu).
 */
interface KlienAi
{
    /**
     * Kirim satu permintaan Messages API dan kembalikan jawaban yang sudah dinormalisasi.
     *
     * `konteks` = data tetap perusahaan (mis. daftar kategori) yang jarang berubah: dikirim sebagai blok
     * sistem kedua ber-cache, setelah pengetahuan akuntansi. `lampiran` = gambar/PDF (base64) yang
     * dikirim sebelum teks pesan (mis. foto struk).
     *
     * @param  array{model: string, max_tokens: int, system: string, konteks: ?string, pesan: string, lampiran: list<array{media_type: string, data: string}>, skema: array<string, mixed>, effort: ?string}  $permintaan
     * @return array{teks: string, stop: ?string, model: string, input: int, output: int, cache_baca: int, cache_tulis: int}
     */
    public function kirim(array $permintaan): array;
}
