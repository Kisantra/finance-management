<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Satu panggilan ke penyedia AI dari perusahaan ini (dicatat AiGateway). Isi permintaan/jawaban
 * tidak disimpan. `user_id` = id pengguna PUSAT tanpa relasi Eloquent (cari namanya di pusat lewat
 * whereIn).
 */
class AiRequest extends Model
{
    public const STATUS_OK = 'ok';

    public const STATUS_GAGAL = 'gagal';

    protected $fillable = [
        'fitur',
        'model',
        'status',
        'input_tokens',
        'output_tokens',
        'cache_baca_tokens',
        'cache_tulis_tokens',
        'biaya_mikro_usd',
        'durasi_ms',
        'galat',
        'user_id',
    ];

    protected function casts(): array
    {
        return [
            'input_tokens' => 'integer',
            'output_tokens' => 'integer',
            'cache_baca_tokens' => 'integer',
            'cache_tulis_tokens' => 'integer',
            'biaya_mikro_usd' => 'integer',
            'durasi_ms' => 'integer',
        ];
    }

    /** Perkiraan biaya bulan kalender berjalan, dalam mikro-USD. */
    public static function biayaBulanIni(?Carbon $sekarang = null): int
    {
        $sekarang ??= Carbon::now();

        return (int) static::query()
            ->where('created_at', '>=', $sekarang->copy()->startOfMonth())
            ->sum('biaya_mikro_usd');
    }

    /**
     * Ringkasan pemakaian bulan berjalan untuk halaman pengaturan.
     *
     * @return array{permintaan: int, biaya_usd: float}
     */
    public static function ringkasanBulanIni(?Carbon $sekarang = null): array
    {
        $sekarang ??= Carbon::now();
        $baris = static::query()
            ->where('created_at', '>=', $sekarang->copy()->startOfMonth())
            ->selectRaw('COUNT(*) as permintaan, COALESCE(SUM(biaya_mikro_usd), 0) as biaya')
            ->first();

        return [
            'permintaan' => (int) $baris->permintaan,
            'biaya_usd' => round(((int) $baris->biaya) / 1_000_000, 4),
        ];
    }
}
