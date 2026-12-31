<?php

use App\Http\Controllers\Admin\CompanyFeatureController;
use App\Http\Controllers\Admin\PermissionController;
use App\Http\Controllers\Admin\RoleController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\BacaStrukController;
use App\Http\Controllers\BankAccountController;
use App\Http\Controllers\BankTransactionController;
use App\Http\Controllers\CashFlowController;
use App\Http\Controllers\CashFlowExportController;
use App\Http\Controllers\ChooseCompanyController;
use App\Http\Controllers\ClientController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\FeedbackController;
use App\Http\Controllers\FundRequestController;
use App\Http\Controllers\GroupOverviewController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\LanguageController;
use App\Http\Controllers\LoanController;
use App\Http\Controllers\MiningReportController;
use App\Http\Controllers\MiningTransactionController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\Platform\SystemOwnershipController;
use App\Http\Controllers\ProfitLossReportController;
use App\Http\Controllers\ReceivableController;
use App\Http\Controllers\RecurringInvoiceController;
use App\Http\Controllers\ReimbursementController;
use App\Http\Controllers\SaranGrupLrController;
use App\Http\Controllers\SaranKategoriController;
use App\Http\Controllers\ServiceController;
use App\Http\Controllers\Settings\CompanyController;
use App\Http\Controllers\Settings\CustomFontController;
use App\Http\Controllers\Settings\InvoiceSettingsController;
use App\Http\Controllers\Settings\KoneksiClaudeController;
use App\Http\Controllers\Settings\PasswordController as SettingsPasswordController;
use App\Http\Controllers\Settings\PdfTemplateController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\SetupController;
use App\Http\Controllers\TemplateBuilderController;
use App\Http\Controllers\TenantStorageController;
use App\Http\Controllers\TransactionCategoryController;
use App\Http\Controllers\TransactionSplitController;
use App\Http\Middleware\EnsureCompanyModuleEnabled;
use App\Http\Middleware\EnsureCompanyProfileComplete;
use App\Http\Middleware\EnsurePlatformAdmin;
use App\Http\Middleware\EnsureUserBelongsToCompany;
use App\Http\Middleware\SetCompanyUrlDefaults;
use App\Http\Middleware\SetPermissionsTeam;
use App\Models\BankAccount;
use App\Models\Client;
use App\Models\Invoice;
use App\Models\PdfTemplate;
use App\Models\TransactionCategory;
use App\Services\BuilderInvoicePrinter;
use App\Services\CompanyInvoiceTemplate;
use App\Services\FundRequestExportService;
use App\Services\InvoiceNumberService;
use App\Services\InvoicePrintService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Stancl\Tenancy\Middleware\InitializeTenancyByPath;

// ============================================================================
// PUBLIC ROUTES
// ============================================================================

Route::redirect('/', '/choose-company')->name('home');

// Panduan (dokumentasi + video tutorial per modul; isi di resources/video/<modul>/guide.ts) sengaja publik:
// calon pengguna mempelajari sistem sebelum punya akun. Isinya data contoh, bukan data perusahaan.
Route::get('/panduan/{slug?}', fn (?string $slug = null) => Inertia::render('guide/index', ['slug' => $slug]))
    ->where('slug', '[a-z0-9-]+')
    ->name('guide');

// ============================================================================
// CENTRAL ROUTES (tanpa konteks perusahaan)
// ============================================================================

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/choose-company', ChooseCompanyController::class)->name('choose-company');
    // Semua perusahaan (lensa grup): ringkasan lintas perusahaan untuk anggota ≥ 2 perusahaan.
    Route::get('/grup', GroupOverviewController::class)->name('group');
});

Route::prefix('platform')->name('platform.')->middleware(['auth', 'verified', EnsurePlatformAdmin::class])->group(function () {
    Route::get('/features', [CompanyFeatureController::class, 'index'])->name('features.index');
    Route::put('/companies/{targetCompany}/features/{feature}', [CompanyFeatureController::class, 'update'])->name('features.update');
});

require __DIR__.'/platform-admins.php';

Route::prefix('platform/claim')->name('platform.claim.')->group(function () {
    Route::get('/', [SystemOwnershipController::class, 'showClaim'])->name('show');
    Route::post('/stage', [SystemOwnershipController::class, 'stageClaim'])
        ->middleware('throttle:10,1,owner-claim-stage')->name('stage');
    Route::get('/continue', [SystemOwnershipController::class, 'continueClaim'])
        ->middleware('auth')->name('continue');
    Route::post('/switch-account', [SystemOwnershipController::class, 'switchClaimAccount'])
        ->middleware(['auth', 'throttle:10,1,owner-claim-switch'])->name('switch-account');
    Route::post('/', [SystemOwnershipController::class, 'claim'])
        ->middleware(['auth', 'throttle:5,1,owner-claim'])->name('store');
});

Route::prefix('platform/ownership')->name('platform.ownership.')->middleware(['auth', 'verified'])->group(function () {
    Route::get('/', [SystemOwnershipController::class, 'index'])->name('index');
    Route::get('/candidates', [SystemOwnershipController::class, 'candidates'])
        ->middleware('throttle:60,1,owner-candidate-search')->name('candidates');
    Route::post('/transfer', [SystemOwnershipController::class, 'transfer'])
        ->middleware('throttle:5,1,owner-transfer')->name('transfer');
});

// Walkthrough pemasangan baru: aktif hanya selama berkas token dari `deploy.sh` (mode
// instalasi) ada. Membuat akun admin + perusahaan pertama, lalu diarahkan ke profil.
Route::get('/setup', [SetupController::class, 'show'])->name('setup');
Route::post('/setup', [SetupController::class, 'store'])->name('setup.store');
Route::post('/setup/unlock', [SetupController::class, 'unlock'])->middleware('throttle:12,1,setup-unlock')->name('setup.unlock');
Route::get('/setup/{token}', [SetupController::class, 'unlockLegacy'])->where('token', '[a-f0-9]{32}')->middleware('throttle:12,1,setup-unlock');

// ============================================================================
// AUTHENTICATED ROUTES — konteks perusahaan aktif (/c/{company}/...)
// Urutan middleware group: tenancy path → cek keanggotaan → team Spatie → URL defaults
// → profil perusahaan wajib lengkap (butuh team untuk cek izin, URL defaults untuk redirect)
// ============================================================================

$companyMiddleware = [
    'auth',
    'verified',
    InitializeTenancyByPath::class,
    EnsureUserBelongsToCompany::class,
    SetPermissionsTeam::class,
    SetCompanyUrlDefaults::class,
    EnsureCompanyProfileComplete::class,
];

Route::prefix('c/{company}')->middleware($companyMiddleware)->group(function () {

    // Opsi pemilih kategori (dialog Catat, filter) — satu sumber dengan saran kategori AI.
    Route::get('/api/transaction-categories', fn (Request $request) => TransactionCategory::opsiPemilih($request->input('type')))
        ->middleware('can:view categories')
        ->name('api.transaction-categories');

    Route::get('/api/bank-accounts', function () {
        return BankAccount::orderBy('bank_name')
            ->orderBy('account_name')
            ->get()
            ->map(fn ($account) => [
                'label' => $account->account_name.' ('.$account->bank_name.')',
                'value' => $account->id,
                // Nama rekening di pratinjau jurnal pembayaran invoice (BankAccount::journalNameFor).
                'journal_name' => $account->journalName(),
            ]);
    })->middleware('can:view bank-accounts')->name('api.bank-accounts');

    Route::get('/api/clients', function () {
        return Client::orderBy('name')
            ->get(['id', 'name'])
            ->map(fn ($client) => [
                'label' => $client->name,
                'value' => $client->id,
            ]);
    })->middleware('can:view clients')->name('api.clients');

    // Urutan nomor invoice bergantung pada BULAN TANGGAL INVOICE, bukan bulan
    // hari ini. Halaman Buat Invoice dulu menerima satu angka yang dihitung dari
    // now(), lalu menyusun preview dengan bulan romawi dari tanggal yang dipilih
    // pengguna — untuk invoice bertanggal September pada hari kerja Agustus,
    // preview menampilkan urutan Agustus dengan label September.
    Route::get('/api/invoices/next-sequence', function (Request $request) {
        $tanggal = $request->query('date');
        $tanggal = $tanggal ? Carbon::parse($tanggal) : Carbon::now();

        // Invoice::getMaxSequenceFromDb() TIDAK PERNAH ADA — endpoint ini selalu
        // melempar BadMethodCallException (HTTP 500) sejak ditulis, dan tidak
        // ketahuan karena belum ada pemanggilnya di frontend. nextSequence()
        // sudah menambahkan satu sendiri dan sudah memakai periode reset dari
        // pengaturan, jadi JANGAN tambahkan "+ 1" lagi di sini.
        return ['sequence' => app(InvoiceNumberService::class)->nextSequence($tanggal)];
    })->middleware('can:create invoices')->name('api.invoices.next-sequence');
});

Route::prefix('c/{company}')->middleware($companyMiddleware)->group(function () {

    // ------------------------------------------------------------------------
    // BERKAS PERUSAHAAN (lampiran, logo, tanda tangan, stempel)
    // Storage per-tenant: root disk `public` ada di storage/tenant{slug}/app/public,
    // jadi symlink public/storage (milik DB pusat) tidak bisa melayaninya.
    // ------------------------------------------------------------------------
    Route::get('/storage/{path}', TenantStorageController::class)
        ->where('path', '.*')
        ->name('tenant.storage');

    // ------------------------------------------------------------------------
    // DASHBOARD
    // ------------------------------------------------------------------------
    Route::get('/dashboard', DashboardController::class)->name('dashboard');

    // ponytail: redirect sandbox GET to new module; keep save/pdf routes for test backward-compat.
    //
    // `can:manage pdf templates` WAJIB, sama seperti grup settings/pdf-templates
    // yang sah (lihat bawah). Tanpa itu, dua route ini adalah pintu belakang:
    // QC 2026-11-03 membuktikan staff yang dijawab 403 di /settings/pdf-templates
    // tetap bisa MENIMPA template PDF bawaan perusahaan lewat sini — namanya
    // berubah jadi "Sandbox", kop suratnya hilang, dan is_default tetap 1,
    // sehingga setiap invoice berikutnya tercetak dengan template rusak itu.
    // TemplateBuilderController sendiri tidak punya pemeriksaan izin apa pun.
    Route::get('/template-builder-test', fn () => redirect()->route('settings.pdf-templates.index'))->name('template-builder-test');
    Route::middleware('can:manage pdf templates')->group(function () {
        Route::post('/template-builder-test', [TemplateBuilderController::class, 'save'])->name('template-builder-test.save');
        Route::get('/template-builder-test/pdf', [TemplateBuilderController::class, 'pdf'])->middleware('locale.dokumen')->name('template-builder-test.pdf');
    });

    // ------------------------------------------------------------------------
    // CLIENTS & SERVICES
    // ------------------------------------------------------------------------
    Route::middleware('can:view clients')->group(function () {
        Route::get('/clients', [ClientController::class, 'index'])->name('clients');
        Route::post('/clients', [ClientController::class, 'store'])->middleware('can:create clients')->name('clients.store');
        Route::put('/clients/{client}', [ClientController::class, 'update'])->middleware('can:edit clients')->name('clients.update');
        Route::delete('/clients/{client}', [ClientController::class, 'destroy'])->middleware('can:delete clients')->name('clients.destroy');
    });

    Route::middleware('can:view services')->group(function () {
        Route::get('/services', [ServiceController::class, 'index'])->name('services');
        Route::post('/services', [ServiceController::class, 'store'])->middleware('can:create services')->name('services.store');
        Route::put('/services/{service}', [ServiceController::class, 'update'])->middleware('can:edit services')->name('services.update');
        Route::delete('/services/{service}', [ServiceController::class, 'destroy'])->middleware('can:delete services')->name('services.destroy');
    });

    // ------------------------------------------------------------------------
    // FINANCE - INVOICES
    // ------------------------------------------------------------------------
    Route::prefix('invoices')->name('invoices.')->middleware('can:view invoices')->group(function () {
        Route::get('/', [InvoiceController::class, 'index'])->name('index');
        Route::get('/create', [InvoiceController::class, 'create'])->middleware('can:create invoices')->name('create');
        // Dokumen (rekap Excel/PDF, pratinjau PDF editor) selalu Bahasa Indonesia: middleware locale.dokumen.
        Route::get('/export/excel', [InvoiceController::class, 'exportExcel'])->middleware('locale.dokumen')->name('export.excel');
        Route::get('/export/pdf', [InvoiceController::class, 'exportPdf'])->middleware('locale.dokumen')->name('export.pdf');
        Route::post('/', [InvoiceController::class, 'store'])->middleware('can:create invoices')->name('store');
        Route::post('/preview', [InvoiceController::class, 'preview'])->middleware('locale.dokumen')->name('preview');
        Route::get('/next-number', [InvoiceController::class, 'nextNumber'])->name('next-number');
        Route::get('/{invoice}', [InvoiceController::class, 'show'])->whereNumber('invoice')->name('show');
        Route::get('/{invoice}/data', [InvoiceController::class, 'data'])->name('data');
        Route::get('/{invoice}/edit', [InvoiceController::class, 'edit'])->middleware('can:edit invoices')->name('edit');
        Route::put('/{invoice}', [InvoiceController::class, 'update'])->middleware('can:edit invoices')->name('update');
        Route::delete('/{invoice}', [InvoiceController::class, 'destroy'])->middleware('can:delete invoices')->name('destroy');
        // Menerbitkan nomor resmi dan mencabutnya kembali bukan aksi baca.
        // Sebelumnya keduanya hanya terlindung `can:view invoices`, sehingga
        // pemegang hak baca saja bisa mengirim invoice bernomor ke klien lalu
        // menarik nomornya lagi.
        Route::post('/{invoice}/send', [InvoiceController::class, 'send'])->middleware('can:edit invoices')->name('send');
        Route::post('/{invoice}/rollback', [InvoiceController::class, 'rollback'])->middleware('can:edit invoices')->name('rollback');
        Route::put('/{invoice}/number', [InvoiceController::class, 'updateNumber'])->middleware('can:edit invoices')->name('number.update');
        Route::post('/{invoice}/payments', [PaymentController::class, 'store'])->middleware('can:create invoices')->name('payments.store');
    });

    Route::prefix('payments')->name('payments.')->middleware('can:edit invoices')->group(function () {
        Route::post('/{payment}', [PaymentController::class, 'update'])->name('update');
        Route::delete('/{payment}', [PaymentController::class, 'destroy'])->name('destroy');
    });

    // Invoice PDF Operations — dokumen, selalu Bahasa Indonesia (locale.dokumen).
    // `signature=0` / `stamp=0` = cetak tanpa gambar tanda tangan / stempel (template Blade; template
    // builder memasang gambarnya sendiri). Tanpa parameter keduanya ikut, seperti sebelumnya.
    Route::prefix('invoice')->name('invoice.')->middleware('locale.dokumen')->group(function () {
        Route::get('/{invoice}/download', function (Invoice $invoice, Request $request) {
            $dpAmount = $request->query('dp_amount') ? (int) $request->query('dp_amount') : null;
            $pelunasanAmount = $request->query('pelunasan_amount') ? (int) $request->query('pelunasan_amount') : null;
            $template = $request->query('template', CompanyInvoiceTemplate::defaultTemplate());

            // Builder template: template=builder:{id}
            if (str_starts_with((string) $template, 'builder:')) {
                $templateId = (int) substr((string) $template, 8);
                $pdfTemplate = PdfTemplate::findOrFail($templateId);
                $printer = new BuilderInvoicePrinter;
                $pdf = $printer->render($pdfTemplate, $invoice, $dpAmount, $pelunasanAmount);
                $filename = $printer->filename($invoice, $dpAmount, $pelunasanAmount);
            } else {
                abort_unless(in_array($template, CompanyInvoiceTemplate::allowed(), true), 404, __('Template PDF tidak dikenal.'));
                $service = new InvoicePrintService;
                $pdf = $service->generateSingleInvoicePdf($invoice, $dpAmount, $pelunasanAmount, $template, $request->boolean('signature', true), $request->boolean('stamp', true));
                $invoiceType = $dpAmount ? 'DP-' : ($pelunasanAmount ? 'Pelunasan-' : '');
                $filename = $invoiceType.($invoice->isDebitNote() ? 'Debit-Note-' : 'Invoice-').str_replace(['/', '\\', ':', '*', '?', '"', '<', '>', '|'], '-', $invoice->invoice_number).'.pdf';
            }

            return response()->streamDownload(function () use ($pdf) {
                echo $pdf->output();
            }, $filename, [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            ]);
        })->middleware('can:view invoices')->name('download');

        Route::get('/{invoice}/preview', function (Invoice $invoice, Request $request) {
            $dpAmount = $request->query('dp_amount') ? (int) $request->query('dp_amount') : null;
            $pelunasanAmount = $request->query('pelunasan_amount') ? (int) $request->query('pelunasan_amount') : null;
            $template = $request->query('template', CompanyInvoiceTemplate::defaultTemplate());

            // Builder template: template=builder:{id}
            if (str_starts_with((string) $template, 'builder:')) {
                $templateId = (int) substr((string) $template, 8);
                $pdfTemplate = PdfTemplate::findOrFail($templateId);
                $printer = new BuilderInvoicePrinter;
                $pdf = $printer->render($pdfTemplate, $invoice, $dpAmount, $pelunasanAmount);
            } else {
                abort_unless(in_array($template, CompanyInvoiceTemplate::allowed(), true), 404, __('Template PDF tidak dikenal.'));
                $service = new InvoicePrintService;
                $pdf = $service->generateSingleInvoicePdf($invoice, $dpAmount, $pelunasanAmount, $template, $request->boolean('signature', true), $request->boolean('stamp', true));
            }

            return response($pdf->output(), 200, [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'inline',
            ]);
        })->middleware('can:view invoices')->name('preview');
    });

    // ------------------------------------------------------------------------
    // FINANCE - RECURRING INVOICES
    // ------------------------------------------------------------------------
    Route::prefix('recurring-invoices')->name('recurring-invoices.')->group(function () {
        Route::get('/', [RecurringInvoiceController::class, 'index'])
            ->middleware('can:view recurring-invoices')
            ->name('index');

        // Templates
        Route::get('/templates/create', [RecurringInvoiceController::class, 'createTemplate'])
            ->middleware('can:create recurring-invoices')
            ->name('templates.create');
        Route::get('/templates/{template}/edit', [RecurringInvoiceController::class, 'editTemplate'])
            ->middleware('can:edit recurring-invoices')
            ->name('templates.edit');
        Route::post('/templates', [RecurringInvoiceController::class, 'storeTemplate'])
            ->middleware('can:create recurring-invoices')
            ->name('templates.store');
        Route::put('/templates/{template}', [RecurringInvoiceController::class, 'updateTemplate'])
            ->middleware('can:edit recurring-invoices')
            ->name('templates.update');
        Route::delete('/templates/{template}', [RecurringInvoiceController::class, 'destroyTemplate'])
            ->middleware('can:edit recurring-invoices')
            ->name('templates.destroy');
        Route::post('/templates/{template}/restore', [RecurringInvoiceController::class, 'restoreTemplate'])
            ->middleware('can:edit recurring-invoices')
            ->name('templates.restore');

        // Monthly invoices
        Route::post('/monthly/generate', [RecurringInvoiceController::class, 'generateMonthly'])
            ->middleware('can:create recurring-invoices')
            ->name('monthly.generate');
        Route::post('/monthly', [RecurringInvoiceController::class, 'storeMonthly'])
            ->middleware('can:create recurring-invoices')
            ->name('monthly.store');
        Route::put('/monthly/{invoice}', [RecurringInvoiceController::class, 'updateMonthly'])
            ->middleware('can:edit recurring-invoices')
            ->name('monthly.update');
        Route::delete('/monthly/{invoice}', [RecurringInvoiceController::class, 'destroyMonthly'])
            ->middleware('can:edit recurring-invoices')
            ->name('monthly.destroy');
        Route::post('/monthly/{invoice}/publish', [RecurringInvoiceController::class, 'publishMonthly'])
            ->middleware('can:edit recurring-invoices')
            ->name('monthly.publish');
        Route::post('/monthly/bulk-destroy', [RecurringInvoiceController::class, 'bulkDestroyMonthly'])
            ->middleware('can:edit recurring-invoices')
            ->name('monthly.bulk-destroy');
        Route::post('/monthly/bulk-publish', [RecurringInvoiceController::class, 'bulkPublishMonthly'])
            ->middleware('can:edit recurring-invoices')
            ->name('monthly.bulk-publish');
    });

    // ------------------------------------------------------------------------
    // FINANCE - BANK & CASH FLOW
    // ------------------------------------------------------------------------
    Route::middleware('can:view bank-accounts')->group(function () {
        Route::get('/bank-accounts', [BankAccountController::class, 'index'])->name('bank-accounts.index');
        Route::post('/bank-accounts', [BankAccountController::class, 'store'])
            ->middleware('can:create bank-accounts')
            ->name('bank-accounts.store');
        Route::put('/bank-accounts/{bankAccount}', [BankAccountController::class, 'update'])
            ->middleware('can:edit bank-accounts')
            ->name('bank-accounts.update');
        Route::delete('/bank-accounts/{bankAccount}', [BankAccountController::class, 'destroy'])
            ->middleware('can:delete bank-accounts')
            ->name('bank-accounts.destroy');

        // Transactions for the selected account (JSON endpoints)
        Route::get('/bank-accounts/transactions', [BankTransactionController::class, 'indexTransactions'])
            ->name('bank-accounts.transactions');
        Route::get('/bank-accounts/payments', [BankTransactionController::class, 'indexPayments'])
            ->name('bank-accounts.payments');

    });

    // Income/expense/transfer are authorized inside the FormRequests/controller
    // based on the transaction's feature (credit=income, debit=expense, TRF=transfer),
    // since these endpoints are shared across all three cash-flow features and
    // must stay reachable for users with cash-flow permissions but no bank-accounts access.
    Route::post('/bank-transactions', [BankTransactionController::class, 'store'])
        ->name('bank-transactions.store');
    Route::prefix('/bank-transactions/{bankTransaction}/splits')->group(function () {
        Route::post('/', [TransactionSplitController::class, 'change'])->name('splits.store');
        Route::post('/{split}', [TransactionSplitController::class, 'change'])->whereNumber('split')->name('splits.update');
        Route::delete('/{split}', [TransactionSplitController::class, 'destroy'])->whereNumber('split')->name('splits.destroy');
        Route::get('/{split}/attachment', [TransactionSplitController::class, 'attachment'])->whereNumber('split')->name('splits.attachment');
        Route::get('/history', [TransactionSplitController::class, 'history'])->name('splits.history');
    });
    Route::put('/bank-transactions/{bankTransaction}', [BankTransactionController::class, 'update'])
        ->name('bank-transactions.update');
    Route::delete('/bank-transactions/{bankTransaction}', [BankTransactionController::class, 'destroy'])
        ->name('bank-transactions.destroy');
    Route::post('/bank-transactions/bulk-delete', [BankTransactionController::class, 'bulkDestroy'])
        ->name('bank-transactions.bulk-destroy');
    Route::post('/bank-transactions/transfer', [BankTransactionController::class, 'transfer'])
        ->name('bank-transactions.transfer');
    // Penyesuaian saldo (koreksi saldo rekening): izin menu Transfer & Penyesuaian, dicek di FormRequest.
    Route::post('/bank-transactions/adjustment', [BankTransactionController::class, 'storeAdjustment'])
        ->name('bank-transactions.store-adjustment');
    Route::put('/bank-transactions/{bankTransaction}/adjustment', [BankTransactionController::class, 'updateAdjustment'])
        ->name('bank-transactions.update-adjustment');
    // Saran kategori dialog Catat (riwayat dulu, lalu AI). Izin di SaranKategoriRequest; dibatasi
    // 30/menit per pengguna karena langkah AI-nya berbiaya.
    // Baca foto/PDF struk untuk mengisi formulir (Reimbursement, Catat). Izin di BacaStrukRequest;
    // dibatasi karena tiap baca memanggil AI.
    Route::post('/ai/baca-struk', BacaStrukController::class)
        ->middleware('throttle:20,1')
        ->name('ai.baca-struk');

    Route::post('/bank-transactions/saran-kategori/terapkan', [SaranKategoriController::class, 'terapkan'])
        ->middleware(['can:view categories', 'can:manage categories', 'throttle:30,1'])
        ->name('bank-transactions.terapkan-kategori');

    Route::post('/bank-transactions/saran-kategori', SaranKategoriController::class)
        ->middleware('throttle:30,1')
        ->name('bank-transactions.saran-kategori');

    Route::get('/bank-account/export/pdf', [CashFlowExportController::class, 'exportPdf'])
        ->middleware(['can:view bank-accounts', 'locale.dokumen'])
        ->name('bank-account.export.pdf');

    Route::get('/bank-account/export/pdf/preview', [CashFlowExportController::class, 'previewPdf'])
        ->middleware(['can:view bank-accounts', 'locale.dokumen'])
        ->name('bank-account.export.pdf.preview');

    Route::prefix('cash-flow')->name('cash-flow.')->group(function () {
        // Redirect to the first tab the user is allowed to see. Tab "Semua" (pemasukan +
        // pengeluaran) hanya untuk yang boleh melihat keduanya.
        Route::get('/', function () {
            $user = request()->user();
            if ($user?->can('view income') && $user->can('view expense')) {
                return redirect()->route('cash-flow.all');
            }
            if ($user?->can('view income')) {
                return redirect()->route('cash-flow.income');
            }
            if ($user?->can('view expense')) {
                return redirect()->route('cash-flow.expenses');
            }
            if ($user?->can('view transfer')) {
                return redirect()->route('cash-flow.transfers');
            }
            abort(403);
        })->name('index');
        Route::get('/all', [CashFlowController::class, 'all'])->middleware(['can:view income', 'can:view expense'])->name('all');
        Route::get('/all/export/excel', [CashFlowController::class, 'exportAll'])->middleware(['can:view income', 'can:view expense', 'locale.dokumen'])->name('all.export');
        Route::get('/income', [CashFlowController::class, 'income'])->middleware('can:view income')->name('income');
        Route::get('/expenses', [CashFlowController::class, 'expenses'])->middleware('can:view expense')->name('expenses');
        Route::get('/transfers', [CashFlowController::class, 'transfers'])->middleware('can:view transfer')->name('transfers');
        // Saldo tercatat satu rekening per tanggal (formulir penyesuaian saldo).
        Route::get('/adjustment-balance', [CashFlowController::class, 'adjustmentBalance'])->middleware('can:view transfer')->name('adjustment-balance');
        // Bulk delete is authorized per-feature inside the controller.
        Route::post('/bulk-delete', [CashFlowController::class, 'bulkDestroy'])->name('bulk-destroy');

        // Cash-flow statement export is an account-level report (same controller as the
        // bank-account export above), so it stays gated by bank-account access.
        Route::get('/export/pdf', [CashFlowExportController::class, 'exportPdf'])
            ->middleware(['can:view bank-accounts', 'locale.dokumen'])->name('export.pdf');
        Route::get('/export/pdf/preview', [CashFlowExportController::class, 'previewPdf'])
            ->middleware(['can:view bank-accounts', 'locale.dokumen'])->name('export.pdf.preview');
    });

    // ------------------------------------------------------------------------
    // CATEGORIES
    // ------------------------------------------------------------------------
    Route::middleware('can:view categories')->group(function () {
        Route::get('/transaction-categories', [TransactionCategoryController::class, 'index'])->name('transaction-categories.index');
        Route::post('/transaction-categories', [TransactionCategoryController::class, 'store'])->middleware('can:manage categories')->name('transaction-categories.store');
        Route::post('/transaction-categories/template', [TransactionCategoryController::class, 'applyTemplate'])->middleware('can:manage categories')->name('transaction-categories.template');
        Route::put('/transaction-categories/{transactionCategory}', [TransactionCategoryController::class, 'update'])->middleware('can:manage categories')->name('transaction-categories.update');
        Route::patch('/transaction-categories/{transactionCategory}/pl-group', [TransactionCategoryController::class, 'updatePlGroup'])->middleware('can:manage categories')->name('transaction-categories.pl-group');
        // Rapikan grup L/R sekaligus (dialog Laba Rugi): saran (riwayat induk lalu AI, berbiaya → dibatasi) & terapkan.
        Route::post('/transaction-categories/saran-grup-lr', SaranGrupLrController::class)->middleware(['can:manage categories', 'throttle:10,1'])->name('transaction-categories.saran-grup-lr');
        Route::post('/transaction-categories/terapkan-grup-lr', [TransactionCategoryController::class, 'terapkanGrupLr'])->middleware('can:manage categories')->name('transaction-categories.terapkan-grup-lr');
        Route::delete('/transaction-categories/{transactionCategory}', [TransactionCategoryController::class, 'destroy'])->middleware('can:manage categories')->name('transaction-categories.destroy');
    });

    // ------------------------------------------------------------------------
    // REIMBURSEMENTS
    // ------------------------------------------------------------------------
    Route::middleware('can:view reimbursements')->group(function () {
        Route::get('/reimbursements', [ReimbursementController::class, 'index'])->name('reimbursements.index');
        Route::get('/reimbursements/create', [ReimbursementController::class, 'create'])->middleware('can:create reimbursements')->name('reimbursements.create');
        Route::post('/reimbursements', [ReimbursementController::class, 'store'])->middleware('can:create reimbursements')->name('reimbursements.store');
        Route::get('/reimbursements/{reimbursement}/data', [ReimbursementController::class, 'data'])->whereNumber('reimbursement')->name('reimbursements.data');
        Route::get('/reimbursements/{reimbursement}/edit', [ReimbursementController::class, 'edit'])->middleware('can:edit reimbursements')->name('reimbursements.edit');
        Route::put('/reimbursements/{reimbursement}', [ReimbursementController::class, 'update'])->middleware('can:edit reimbursements')->name('reimbursements.update');
        Route::delete('/reimbursements/{reimbursement}', [ReimbursementController::class, 'destroy'])->middleware('can:delete reimbursements')->name('reimbursements.destroy');
        Route::post('/reimbursements/{reimbursement}/submit', [ReimbursementController::class, 'submit'])->name('reimbursements.submit');
        Route::post('/reimbursements/{reimbursement}/review', [ReimbursementController::class, 'review'])->middleware('can:approve reimbursements')->name('reimbursements.review');
        Route::post('/reimbursements/{reimbursement}/pay', [ReimbursementController::class, 'pay'])->middleware('can:pay reimbursements')->name('reimbursements.pay');
    });

    // ------------------------------------------------------------------------
    // FUND REQUESTS
    // ------------------------------------------------------------------------
    Route::middleware('can:view fund requests')->group(function () {
        Route::get('/fund-requests', [FundRequestController::class, 'index'])->name('fund-requests.index');
        Route::get('/fund-requests/create', [FundRequestController::class, 'create'])->middleware('can:create fund requests')->name('fund-requests.create');
        Route::post('/fund-requests', [FundRequestController::class, 'store'])->middleware('can:create fund requests')->name('fund-requests.store');
        Route::get('/fund-requests/{fundRequest}/edit', [FundRequestController::class, 'edit'])->middleware('can:edit fund requests')->name('fund-requests.edit');
        Route::put('/fund-requests/{fundRequest}', [FundRequestController::class, 'update'])->middleware('can:edit fund requests')->name('fund-requests.update');
        Route::delete('/fund-requests/{fundRequest}', [FundRequestController::class, 'destroy'])->middleware('can:delete fund requests')->name('fund-requests.destroy');
        Route::post('/fund-requests/{fundRequest}/submit', [FundRequestController::class, 'submit'])->name('fund-requests.submit');
        Route::post('/fund-requests/{fundRequest}/review', [FundRequestController::class, 'review'])->middleware('can:approve fund requests')->name('fund-requests.review');
        Route::post('/fund-requests/{fundRequest}/disburse', [FundRequestController::class, 'disburse'])->middleware('can:disburse fund requests')->name('fund-requests.disburse');
    });

    Route::get('/fund-requests/export/pdf', function (Request $request) {
        $filters = [
            'month' => $request->query('month'),
            'status' => $request->query('status'),
            'priority' => $request->query('priority'),
            'user_id' => $request->query('user_id') ? (int) $request->query('user_id') : null,
            'search' => $request->query('search'),
        ];
        // Sama dengan FundRequestController::index(): tanpa izin menyetujui, hanya pengajuan
        // sendiri. Tanpa ini staf (punya `view fund requests`) mengekspor milik semua orang.
        if (! $request->user()->can('approve fund requests')) {
            $filters['user_id'] = $request->user()->id;
        }
        $showRequestor = (bool) $request->query('show_requestor', false);

        $pdf = app(FundRequestExportService::class)->generate($filters, $showRequestor);

        $month = $filters['month'] ?? 'all';
        $filename = 'Rekap-Pengajuan-Dana-'.$month.'.pdf';

        return response()->streamDownload(function () use ($pdf) {
            echo $pdf->output();
        }, $filename, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
        ]);
    })->middleware(['can:view fund requests', 'locale.dokumen'])->name('fund-requests.export.pdf');

    Route::get('/fund-requests/export/pdf/preview', function (Request $request) {
        $filters = [
            'month' => $request->query('month'),
            'status' => $request->query('status'),
            'priority' => $request->query('priority'),
            'user_id' => $request->query('user_id') ? (int) $request->query('user_id') : null,
            'search' => $request->query('search'),
        ];
        // Aturan visibilitas yang sama dengan rute unduh di atas.
        if (! $request->user()->can('approve fund requests')) {
            $filters['user_id'] = $request->user()->id;
        }
        $showRequestor = (bool) $request->query('show_requestor', false);

        $pdf = app(FundRequestExportService::class)->generate($filters, $showRequestor);

        return response($pdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline',
        ]);
    })->middleware(['can:view fund requests', 'locale.dokumen'])->name('fund-requests.export.pdf.preview');

    // ------------------------------------------------------------------------
    // FEEDBACKS
    // ------------------------------------------------------------------------
    Route::middleware('can:view feedbacks')->group(function () {
        Route::get('/feedbacks', [FeedbackController::class, 'index'])->name('feedbacks.index');
        Route::post('/feedbacks', [FeedbackController::class, 'store'])
            ->middleware('can:create feedbacks')
            ->name('feedbacks.store');
        Route::put('/feedbacks/{feedback}', [FeedbackController::class, 'update'])
            ->middleware('can:edit feedbacks')
            ->name('feedbacks.update');
        Route::delete('/feedbacks/{feedback}', [FeedbackController::class, 'destroy'])
            ->middleware('can:delete feedbacks')
            ->name('feedbacks.destroy');
        Route::post('/feedbacks/{feedback}/respond', [FeedbackController::class, 'respond'])
            ->middleware('can:respond feedbacks')
            ->name('feedbacks.respond');
        Route::post('/feedbacks/{feedback}/status', [FeedbackController::class, 'changeStatus'])
            ->middleware('can:manage feedbacks')
            ->name('feedbacks.status');
    });

    // ------------------------------------------------------------------------
    // REPORTS
    // ------------------------------------------------------------------------
    Route::prefix('reports/mining')->name('reports.mining.')->middleware(['can:view mining reports', EnsureCompanyModuleEnabled::class.':mining'])->group(function () {
        Route::get('/', [MiningReportController::class, 'index'])->name('index');
        Route::post('/', [MiningReportController::class, 'update'])->name('update');
        Route::post('/suggestions', [MiningReportController::class, 'suggestions'])
            ->middleware(['can:edit mining reports', 'can:view bank-accounts', 'can:use ai', 'throttle:10,1'])
            ->name('suggestions');
        Route::get('/transactions', [MiningTransactionController::class, 'index'])
            ->middleware(['can:edit mining reports', 'can:view bank-accounts'])
            ->name('transactions');
        Route::get('/transaction-contributors', [MiningTransactionController::class, 'contributors'])
            ->middleware('can:view bank-accounts')
            ->name('transaction-contributors');
        Route::post('/transaction-suggestions', [MiningTransactionController::class, 'suggestions'])
            ->middleware(['can:edit mining reports', 'can:view bank-accounts', 'can:use ai', 'throttle:10,1,mining-transaction-suggestions'])
            ->name('transaction-suggestions');
        Route::get('/export', [MiningReportController::class, 'export'])->middleware('locale.dokumen')->name('export');
    });

    Route::middleware('can:view profit-loss')->group(function () {
        Route::get('/reports/profit-loss', [ProfitLossReportController::class, 'index'])->name('reports.profit-loss');
        Route::get('/reports/profit-loss/pdf', [ProfitLossReportController::class, 'downloadPdf'])->middleware('locale.dokumen')->name('reports.profit-loss.pdf');
    });

    // ------------------------------------------------------------------------
    // NOTIFICATIONS
    // ------------------------------------------------------------------------
    Route::prefix('notifications')->name('notifications.')->group(function () {
        Route::get('/', [NotificationController::class, 'index'])->name('index');
        Route::post('/{notification}/read', [NotificationController::class, 'markAsRead'])->name('read');
        Route::post('/mark-all-read', [NotificationController::class, 'markAllAsRead'])->name('mark-all-read');
    });

    // ------------------------------------------------------------------------
    // DEBT & RECEIVABLES
    // ------------------------------------------------------------------------
    Route::middleware('can:view loans')->group(function () {
        Route::get('/loans', [LoanController::class, 'index'])->name('loans.index');
        Route::post('/loans', [LoanController::class, 'store'])->middleware('can:create loans')->name('loans.store');
        Route::put('/loans/{loan}', [LoanController::class, 'update'])->middleware('can:edit loans')->name('loans.update');
        Route::delete('/loans/{loan}', [LoanController::class, 'destroy'])->middleware('can:delete loans')->name('loans.destroy');
        Route::post('/loans/{loan}/pay', [LoanController::class, 'pay'])->middleware('can:pay loans')->name('loans.pay');
        // Jadwal dihitung saat panel detail dibuka, bukan ikut di payload daftar:
        // penyusunannya menjumlahkan pembayaran per pinjaman, jadi menaruhnya di
        // daftar berarti 2 query dikali jumlah baris.
        Route::get('/loans/{loan}/schedule', [LoanController::class, 'schedule'])->name('loans.schedule');
    });

    Route::middleware('can:view receivables')->group(function () {
        Route::get('/receivables', [ReceivableController::class, 'index'])->name('receivables.index');
        Route::post('/receivables', [ReceivableController::class, 'store'])->middleware('can:create receivables')->name('receivables.store');
        Route::put('/receivables/{receivable}', [ReceivableController::class, 'update'])->middleware('can:edit receivables')->name('receivables.update');
        Route::delete('/receivables/{receivable}', [ReceivableController::class, 'destroy'])->middleware('can:delete receivables')->name('receivables.destroy');
        Route::post('/receivables/{receivable}/submit', [ReceivableController::class, 'submit'])->name('receivables.submit');
        Route::get('/receivables/{receivable}/schedule', [ReceivableController::class, 'schedule'])->name('receivables.schedule');
        Route::post('/receivables/{receivable}/approve', [ReceivableController::class, 'approve'])->middleware('can:approve receivables')->name('receivables.approve');
        Route::post('/receivables/{receivable}/pay', [ReceivableController::class, 'pay'])->middleware('can:pay receivables')->name('receivables.pay');
    });

    // ------------------------------------------------------------------------
    // ADMINISTRATION - PERMISSIONS & ROLES
    // ------------------------------------------------------------------------
    Route::prefix('admin')->name('admin.')->group(function () {
        Route::middleware('can:view permissions')->group(function () {
            Route::get('/permissions', [PermissionController::class, 'index'])->name('permissions.index');
            Route::post('/permissions/toggle', [PermissionController::class, 'togglePermission'])
                ->middleware('can:manage permissions')
                ->name('permissions.toggle');
            Route::post('/permissions/sync-module', [PermissionController::class, 'syncModule'])
                ->middleware('can:manage permissions')
                ->name('permissions.sync-module');
            Route::post('/permissions/sync-all', [PermissionController::class, 'syncAll'])
                ->middleware('can:manage permissions')
                ->name('permissions.sync-all');
            Route::delete('/permissions/{permission}', [PermissionController::class, 'destroy'])
                ->middleware('can:manage permissions')
                ->name('permissions.destroy');

            Route::post('/roles', [RoleController::class, 'store'])
                ->middleware('can:manage permissions')
                ->name('roles.store');
            Route::put('/roles/{role}', [RoleController::class, 'update'])
                ->middleware('can:manage permissions')
                ->name('roles.update');
            Route::delete('/roles/{role}', [RoleController::class, 'destroy'])
                ->middleware('can:manage permissions')
                ->name('roles.destroy');
        });

        // ------------------------------------------------------------------------
        // ADMINISTRATION - USERS
        // ------------------------------------------------------------------------
        Route::middleware('can:manage users')->group(function () {
            Route::get('/users', [UserController::class, 'index'])->name('users.index');
            Route::post('/users', [UserController::class, 'store'])->name('users.store');
            Route::put('/users/{user}', [UserController::class, 'update'])->name('users.update');
            Route::delete('/users/{user}', [UserController::class, 'destroy'])->name('users.destroy');
            Route::post('/users/bulk-delete', [UserController::class, 'bulkDestroy'])->name('users.bulk-destroy');
        });

        Route::middleware('can:manage companies')->group(function () {
            Route::get('/companies', [App\Http\Controllers\Admin\CompanyController::class, 'index'])->name('companies.index');
            Route::post('/companies', [App\Http\Controllers\Admin\CompanyController::class, 'store'])->name('companies.store');
            Route::post('/companies/{targetCompany}/retry', [App\Http\Controllers\Admin\CompanyController::class, 'retry'])->name('companies.retry');
            Route::post('/companies/{targetCompany}/deactivate', [App\Http\Controllers\Admin\CompanyController::class, 'deactivate'])->name('companies.deactivate');
            Route::post('/companies/{targetCompany}/activate', [App\Http\Controllers\Admin\CompanyController::class, 'activate'])->name('companies.activate');
            Route::put('/companies/{targetCompany}/features/{feature}', [CompanyFeatureController::class, 'updateLegacy'])->name('companies.features.update');
            Route::post('/companies/{targetCompany}/mining', [CompanyFeatureController::class, 'updateLegacyMining'])->name('companies.mining');
            Route::get('/companies/{targetCompany}/summary', [App\Http\Controllers\Admin\CompanyController::class, 'summary'])->name('companies.summary');
            Route::delete('/companies/{targetCompany}', [App\Http\Controllers\Admin\CompanyController::class, 'destroy'])->name('companies.destroy');
        });
    });

    // Legacy redirect to support old "admin.users" route name from sidebar
    Route::get('/permissions', fn () => redirect()->route('admin.permissions.index'));

    // ------------------------------------------------------------------------
    // SETTINGS
    // ------------------------------------------------------------------------
    Route::prefix('settings')->name('settings.')->group(function () {
        // JANGAN pakai Route::redirect di sini: ia menulis path LITERAL, dan di
        // dalam grup ber-prefix /c/{company} target itu tidak ikut mendapat
        // prefix sehingga /c/{slug}/settings melempar ke /settings/profile yang
        // 404. Route::inertia aman — ia tidak menulis path tujuan.
        Route::inertia('/', 'settings/index')->name('index');

        Route::get('/profile', [ProfileController::class, 'edit'])->name('profile');
        Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
        Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

        Route::get('/password', [SettingsPasswordController::class, 'edit'])->name('password');
        Route::put('/password', [SettingsPasswordController::class, 'update'])->name('password.update');

        // Koneksi Claude: tanpa gate izin karena hanya menyentuh token OAuth milik user yang
        // login, sehingga sambungan tetap bisa dicabut walau izin `use claude` sudah dilepas.
        Route::get('/claude', [KoneksiClaudeController::class, 'index'])->name('claude');
        Route::delete('/claude/{client}', [KoneksiClaudeController::class, 'destroy'])->name('claude.revoke');

        // Profil perusahaan — digate permission: identitasnya (nama, NPWP, PKP,
        // logo, tanda tangan) tampil di setiap PDF invoice dan singkatannya
        // menggerakkan penomoran dokumen. Sebelumnya terbuka untuk SEMUA user
        // login, sehingga staff pun bisa menimpanya.
        Route::middleware('can:manage company profile')->group(function () {
            Route::get('/company', [CompanyController::class, 'edit'])->name('company');
            Route::post('/company', [CompanyController::class, 'update'])->name('company.update');
            Route::get('/company/openai-models', [CompanyController::class, 'openAiModels'])->middleware(['can:use ai', 'throttle:15,1,openai-models'])->name('company.openai-models');
            Route::post('/company/openai-key/test', [CompanyController::class, 'testOpenAiKey'])->middleware(['can:use ai', 'throttle:5,1'])->name('company.openai-key.test');
            Route::put('/company/openai-key', [CompanyController::class, 'saveOpenAiKey'])->name('company.openai-key.save');
            Route::delete('/company/openai-key', [CompanyController::class, 'deleteOpenAiKey'])->name('company.openai-key.delete');
            Route::delete('/company/assets/{asset}', [CompanyController::class, 'deleteAsset'])->name('company.delete-asset');
        });

        Route::middleware('can:manage invoice settings')->group(function () {
            Route::get('/invoice-numbering', [InvoiceSettingsController::class, 'edit'])->name('invoice-numbering');
            Route::put('/invoice-numbering', [InvoiceSettingsController::class, 'update'])->name('invoice-numbering.update');
            Route::post('/invoice-numbering/review', [InvoiceSettingsController::class, 'review'])->name('invoice-numbering.review');
            Route::put('/invoice-numbering/due-days', [InvoiceSettingsController::class, 'updateDueDays'])->name('invoice-numbering.due-days');
        });

        // PDF Template Builder — gated by permission
        Route::prefix('pdf-templates')->name('pdf-templates.')->middleware('can:manage pdf templates')->group(function () {
            Route::get('/', [PdfTemplateController::class, 'index'])->name('index');
            Route::post('/', [PdfTemplateController::class, 'store'])->name('store');
            Route::put('/{pdfTemplate}', [PdfTemplateController::class, 'update'])->name('update');
            Route::delete('/{pdfTemplate}', [PdfTemplateController::class, 'destroy'])->name('destroy');
            Route::post('/{pdfTemplate}/duplicate', [PdfTemplateController::class, 'duplicate'])->name('duplicate');
            Route::post('/{pdfTemplate}/set-default', [PdfTemplateController::class, 'setDefault'])->name('set-default');
            Route::get('/{pdfTemplate}/edit', [PdfTemplateController::class, 'edit'])->name('edit');
            Route::post('/{pdfTemplate}/save', [PdfTemplateController::class, 'save'])->name('save');
            Route::get('/{pdfTemplate}/pdf', [PdfTemplateController::class, 'pdf'])->middleware('locale.dokumen')->name('pdf');
            Route::get('/{pdfTemplate}/pdf/{invoice}', [PdfTemplateController::class, 'pdf'])->middleware('locale.dokumen')->name('pdf.invoice');

            // Custom font library (global — shared across all templates)
            Route::get('/custom-fonts', [CustomFontController::class, 'index'])->name('custom-fonts.index');
            Route::post('/custom-fonts', [CustomFontController::class, 'store'])->name('custom-fonts.store');
            Route::delete('/custom-fonts/{customFont}', [CustomFontController::class, 'destroy'])->name('custom-fonts.destroy');
        });
    });

    // ------------------------------------------------------------------------
    // API ENDPOINTS
    // ------------------------------------------------------------------------

});

// Pemilih bahasa (header aplikasi + halaman tamu). Central: berlaku untuk tamu maupun pengguna login,
// dibalas muat ulang penuh. Penentu bahasa per request: App\Http\Middleware\SetLocale.
Route::post('/language', LanguageController::class)->name('language.switch');

require __DIR__.'/auth.php';

// URL yang tidak cocok dengan rute mana pun gagal SEBELUM middleware `web` berjalan,
// sehingga halaman error tidak tahu siapa yang login (pengguna tampil sebagai tamu
// dan tombol "Laporkan ke Tim IT" hilang). Fallback membuatnya tetap lewat `web`.
// Alamat dari masa satu-perusahaan (bookmark /invoices, /dashboard) diarahkan ke perusahaan
// pengguna: tanpa ini setiap bookmark staf menjadi 404 sesudah server lama dikonversi.
Route::fallback(function (Request $request) {
    $modulPerusahaan = collect(Route::getRoutes()->getRoutes())
        ->map(fn ($route) => $route->uri())
        ->filter(fn (string $uri) => str_starts_with($uri, 'c/{company}/'))
        ->map(fn (string $uri) => explode('/', $uri)[2]);

    abort_unless($modulPerusahaan->contains(strtok($request->path(), '/')), 404);

    if (! $request->user()) {
        return redirect()->guest('/login');
    }

    $perusahaan = $request->user()->companies()->pluck('companies.id');
    $query = $request->getQueryString();

    return redirect($perusahaan->count() === 1
        ? '/c/'.$perusahaan->first().'/'.$request->path().($query ? '?'.$query : '')
        : '/choose-company');
});
