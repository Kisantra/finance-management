<?php

/*
|--------------------------------------------------------------------------
| Fitur AI (Claude API)
|--------------------------------------------------------------------------
|
| Sakelar tingkat INSTALASI: dikendalikan penyedia aplikasi lewat .env, bukan
| oleh perusahaan pemakai. Perusahaan menyalakan AI-nya sendiri di Profil
| perusahaan (company_profiles.ai_enabled) dan pengguna butuh izin `use ai`.
| Lihat docs/module/ai.md.
|
*/

return [

    'enabled' => (bool) env('AI_ENABLED', false),

    'api_key' => env('ANTHROPIC_API_KEY'),

    // Model bawaan semua fitur; fitur bisa menimpanya di 'fitur' di bawah.
    'model' => env('AI_MODEL', 'claude-opus-5-5'),

    'max_tokens' => (int) env('AI_MAX_TOKENS', 16000),

    // Detik per permintaan HTTP ke API (SDK mencoba ulang 2× untuk 429/5xx).
    'timeout' => (float) env('AI_TIMEOUT', 90),

    // Batas biaya per perusahaan per bulan kalender, dalam USD. 0 = tanpa batas.
    'batas_bulanan_usd' => (float) env('AI_BATAS_BULANAN_USD', 10),

    /*
    | Penimpaan per fitur: model, effort (low/medium/high/xhigh/max), max_tokens.
    | Saran kategori = klasifikasi singkat: effort rendah. Modelnya bisa diganti lewat .env setelah
    | diukur dengan `php artisan ai:uji-kategori` (mis. AI_SARAN_KATEGORI_MODEL=claude-haiku-5-5).
    */
    'fitur' => [
        'saran-kategori' => [
            'model' => env('AI_SARAN_KATEGORI_MODEL', env('AI_MODEL', 'claude-opus-5-5')),
            'effort' => 'low',
            'max_tokens' => 4096,
        ],
        'mining-mapping' => [
            'effort' => 'low',
            'max_tokens' => 4096,
        ],
        'mining-transaction-classification' => [
            'effort' => 'low',
            'max_tokens' => 4096,
        ],
        // Membaca foto/PDF struk: penglihatan, jawaban pendek.
        'baca-struk' => [
            'model' => env('AI_BACA_STRUK_MODEL', env('AI_MODEL', 'claude-opus-5-5')),
            'effort' => 'low',
            'max_tokens' => 4096,
        ],
    ],

    /*
    | Harga USD per 1 juta token, untuk mencatat perkiraan biaya di ai_requests dan
    | menghitung kuota. Sumber: harga resmi Anthropic (Oktober 2026). Perbarui bila
    | harga berubah; model yang tidak terdaftar memakai harga 'claude-opus-5-5'.
    | cache_tulis = 1,25× input (cache 5 menit).
    */
    'harga' => [
        'claude-opus-5-5' => ['input' => 4.00, 'output' => 20.00, 'cache_baca' => 0.20, 'cache_tulis' => 5.00],
        'claude-sonnet-5-5' => ['input' => 2.00, 'output' => 10.00, 'cache_baca' => 0.20, 'cache_tulis' => 2.50],
        'claude-haiku-5-5' => ['input' => 0.10, 'output' => 0.50, 'cache_baca' => 0.01, 'cache_tulis' => 0.125],
    ],

];
