<?php

use App\Http\Controllers\Admin\PlatformAdminController;
use App\Http\Middleware\EnsurePlatformAdmin;
use Illuminate\Support\Facades\Route;

Route::prefix('platform/admins')->name('platform.admins.')->middleware(['auth', 'verified', EnsurePlatformAdmin::class])->group(function () {
    Route::get('/', [PlatformAdminController::class, 'index'])->name('index');
    Route::post('/', [PlatformAdminController::class, 'store'])->name('store');
    Route::delete('/{user}', [PlatformAdminController::class, 'destroy'])->whereNumber('user')->name('destroy');
});
