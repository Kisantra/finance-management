<?php

/*
|--------------------------------------------------------------------------
| Fitur AI
|--------------------------------------------------------------------------
|
| AI_ENABLED dan AI_PROVIDER hanya mengatur kunci bersama di server.
| Kunci OpenAI perusahaan didahulukan. Aktivasi dilakukan di Profil
| perusahaan (company_profiles.ai_enabled) dan pengguna butuh izin `use ai`.
| Lihat docs/module/ai.md.
|
*/

$provider = env('AI_PROVIDER', 'anthropic');
$openaiModel = 'gpt-5-mini';
$model = $provider === 'openai' ? $openaiModel : env('AI_MODEL', 'claude-opus-5-5');

return [

    'enabled' => (bool) env('AI_ENABLED', false),

    'provider' => $provider,
    'openai_model' => $openaiModel,
    'api_key' => match ($provider) {
        'openai' => env('OPENAI_API_KEY'),
        'anthropic' => env('ANTHROPIC_API_KEY'),
        default => null,
    },

    // Model bawaan semua fitur; fitur bisa menimpanya di 'fitur' di bawah.
    'model' => $model,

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
        'tes-openai' => [
            'effort' => 'low',
            'max_tokens' => 512,
        ],
        'saran-kategori' => [
            'model' => $provider === 'openai' ? $model : env('AI_SARAN_KATEGORI_MODEL', $model),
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
            'model' => $provider === 'openai' ? $model : env('AI_BACA_STRUK_MODEL', $model),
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
        // https://developers.openai.com/api/docs/models/gpt-5-mini
        'gpt-5-mini' => ['input' => 0.25, 'output' => 2.00, 'cache_baca' => 0.025, 'cache_tulis' => 0],
        'claude-opus-5-5' => ['input' => 4.00, 'output' => 20.00, 'cache_baca' => 0.20, 'cache_tulis' => 5.00],
        'claude-sonnet-5-5' => ['input' => 2.00, 'output' => 10.00, 'cache_baca' => 0.20, 'cache_tulis' => 2.50],
        'claude-haiku-5-5' => ['input' => 0.10, 'output' => 0.50, 'cache_baca' => 0.01, 'cache_tulis' => 0.125],
    ],

];
