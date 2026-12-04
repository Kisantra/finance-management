<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Application Name
    |--------------------------------------------------------------------------
    |
    | This value is the name of your application, which will be used when the
    | framework needs to place the application's name in a notification or
    | other UI elements where an application name needs to be displayed.
    |
    */

    'name' => env('APP_NAME', 'Laravel'),

    /*
    |--------------------------------------------------------------------------
    | Application Environment
    |--------------------------------------------------------------------------
    |
    | This value determines the "environment" your application is currently
    | running in. This may determine how you prefer to configure various
    | services the application utilizes. Set this in your ".env" file.
    |
    */

    'env' => env('APP_ENV', 'production'),

    /*
    |--------------------------------------------------------------------------
    | Application Debug Mode
    |--------------------------------------------------------------------------
    |
    | When your application is in debug mode, detailed error messages with
    | stack traces will be shown on every error that occurs within your
    | application. If disabled, a simple generic error page is shown.
    |
    */

    'debug' => (bool) env('APP_DEBUG', false),

    /*
    |--------------------------------------------------------------------------
    | Halaman Error Custom Saat Debug
    |--------------------------------------------------------------------------
    |
    | Halaman error custom (halaman Inertia `error`) biasanya hanya aktif saat
    | APP_DEBUG=false, supaya developer tetap mendapat stack trace Laravel.
    | Nyalakan ini untuk melihat halaman custom di lokal tanpa mematikan debug.
    | Jangan dinyalakan di produksi — di sana debug memang sudah mati.
    |
    */

    'error_page_in_debug' => (bool) env('ERROR_PAGE_IN_DEBUG', false),

    /*
    |--------------------------------------------------------------------------
    | Application URL
    |--------------------------------------------------------------------------
    |
    | This URL is used by the console to properly generate URLs when using
    | the Artisan command line tool. You should set this to the root of
    | the application so that it's available within Artisan commands.
    |
    */

    'url' => env('APP_URL', 'http://localhost'),

    /*
    |--------------------------------------------------------------------------
    | Application Timezone
    |--------------------------------------------------------------------------
    |
    | Here you may specify the default timezone for your application, which
    | will be used by the PHP date and date-time functions. The timezone
    | is set to "UTC" by default as it is suitable for most use cases.
    |
    */

    'timezone' => 'Asia/Makassar',

    /*
    |--------------------------------------------------------------------------
    | Application Locale Configuration
    |--------------------------------------------------------------------------
    |
    | The application locale determines the default locale that will be used
    | by Laravel's translation / localization methods. This option can be
    | set to any locale for which you plan to have translation strings.
    |
    */

    /*
    | Sengaja dipatok 'id', TIDAK dari .env (APP_LOCALE/APP_FALLBACK_LOCALE diabaikan):
    | - locale: bahasa bawaan tamu/sesi baru, konsol, antrean, dan alat MCP (teks untuk Claude tetap
    |   Indonesia). Bahasa per request ditentukan App\Http\Middleware\SetLocale.
    | - fallback_locale: kunci terjemahan = teks Indonesia (K1), jadi terjemahan zh/en yang belum ada
    |   harus jatuh ke Indonesia — fallback 'en' membuat layar Mandarin menampilkan teks Inggris.
    */
    'locale' => 'id',

    'fallback_locale' => 'id',

    /*
    | Bahasa tampilan yang bisa dipilih pengguna (pemilih bahasa, POST /language). Penentunya
    | hanya App\Http\Middleware\SetLocale. Dokumen (PDF/Excel) selalu 'id' (middleware
    | locale.dokumen / withDocumentLocale()). Konvensi: .claude/CLAUDE.md › "Multi Bahasa".
    */
    'available_locales' => ['id', 'en', 'zh'],

    'faker_locale' => env('APP_FAKER_LOCALE', 'en_US'),

    /*
    |--------------------------------------------------------------------------
    | Encryption Key
    |--------------------------------------------------------------------------
    |
    | This key is utilized by Laravel's encryption services and should be set
    | to a random, 32 character string to ensure that all encrypted values
    | are secure. You should do this prior to deploying the application.
    |
    */

    'cipher' => 'AES-256-CBC',

    'key' => env('APP_KEY'),

    'previous_keys' => [
        ...array_filter(
            explode(',', env('APP_PREVIOUS_KEYS', ''))
        ),
    ],

    /*
    |--------------------------------------------------------------------------
    | Maintenance Mode Driver
    |--------------------------------------------------------------------------
    |
    | These configuration options determine the driver used to determine and
    | manage Laravel's "maintenance mode" status. The "cache" driver will
    | allow maintenance mode to be controlled across multiple machines.
    |
    | Supported drivers: "file", "cache"
    |
    */

    'maintenance' => [
        'driver' => env('APP_MAINTENANCE_DRIVER', 'file'),
        'store' => env('APP_MAINTENANCE_STORE', 'database'),
    ],

];
