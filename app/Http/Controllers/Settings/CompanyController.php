<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\UpdateCompanyRequest;
use App\Models\AiRequest;
use App\Models\CompanyProfile;
use App\Models\Invoice;
use App\Services\Ai\AiGateway;
use App\Services\Ai\AiTidakTersedia;
use App\Services\Ai\ProfilBisnis;
use App\Services\CompanyInvoiceTemplate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class CompanyController extends Controller
{
    public function edit(): Response
    {
        $company = CompanyProfile::first();
        $business = $company?->ai_business;
        if ($business && ! ($business['manual'] ?? false) && ! ProfilBisnis::bolehOtomatis(request()->user())) {
            $business = null;
        }
        // '-' adalah isian sementara provisioning: tampilkan kosong supaya terlihat wajib diisi.
        $isian = fn (?string $nilai): string => trim((string) $nilai) === '-' ? '' : (string) $nilai;

        return Inertia::render('settings/company', [
            'missingFields' => $company ? $company->missingFields() : ['name', 'abbreviation', 'address', 'email', 'phone', 'finance_manager_name', 'finance_manager_position'],
            // Rujukan saat mengisi singkatan: kode di nomor terakhir yang sudah terkirim ke klien.
            'lastInvoiceNumber' => Invoice::query()->whereNotNull('invoice_number')->latest('id')->value('invoice_number'),
            // Sakelar Debit Note hanya untuk perusahaan yang punya template Debit Note.
            'debitNoteTemplate' => CompanyInvoiceTemplate::supportsDebitNote(),
            'ai' => [
                'provider' => ! AiGateway::kunciPerusahaan($company) && AiGateway::kunciServerAktif() && config('ai.provider') === 'anthropic' ? 'Anthropic' : 'OpenAI',
                'business' => $business['text'] ?? '',
                'manual' => $business['manual'] ?? false,
                'updated' => $business['date'] ?? null,
                'company_key' => AiGateway::kunciPerusahaan($company),
                'server_key' => AiGateway::kunciServerAktif(),
                ...AiRequest::ringkasanBulanIni(),
                'batas_usd' => (float) config('ai.batas_bulanan_usd'),
            ],
            // Dinamai companyProfile, BUKAN company. Prop bersama bernama
            // `company` dikirim HandleInertiaRequests dan berisi identitas
            // tenant ({slug, name, abbreviation}); prop halaman dengan nama
            // yang sama MENIMPANYA. Akibatnya activeCompanySlug jadi null,
            // lalu companyUrl() dan jaring pengaman installCompanyUrlPrefix()
            // mati bersamaan — setiap tautan dan form di halaman ini kehilangan
            // prefiks /c/{slug} dan menjawab 404/405. Ditemukan QC 2026-11-03.
            'companyProfile' => $company ? [
                'id' => $company->id,
                'name' => $isian($company->name),
                'abbreviation' => (string) $company->abbreviation,
                'address' => $isian($company->address),
                'email' => $isian($company->email),
                'phone' => $isian($company->phone),
                'is_pkp' => (bool) $company->is_pkp,
                'npwp' => $company->npwp,
                'ppn_rate' => $company->ppn_rate,
                'pph_enabled' => (bool) $company->pph_enabled,
                'pph_rate' => (float) ($company->pph_rate ?? Invoice::DEFAULT_PPH_RATE),
                'foreign_currency_enabled' => (bool) $company->foreign_currency_enabled,
                'debit_note_enabled' => (bool) $company->debit_note_enabled,
                'ai_enabled' => (bool) $company->ai_enabled,
                'finance_manager_name' => $isian($company->finance_manager_name),
                'finance_manager_position' => $isian($company->finance_manager_position),
                'signature_city' => (string) $company->signature_city,
                'bank_accounts' => $company->printableBankAccounts(),
                'logo_path' => $company->logo_path,
                'letter_head_path' => $company->letter_head_path,
                'signature_path' => $company->signature_path,
                'stamp_path' => $company->stamp_path,
                'logo_url' => $this->fileUrl($company->logo_path),
                'letter_head_url' => $this->fileUrl($company->letter_head_path),
                'signature_url' => $this->fileUrl($company->signature_path),
                'stamp_url' => $this->fileUrl($company->stamp_path),
            ] : null,
        ]);
    }

    public function saveOpenAiKey(Request $request): JsonResponse
    {
        abort_unless($request->isJson(), 415);
        $data = validator($request->json()->all(), [
            'openai_api_key' => ['required', 'string', 'min:20', 'max:512', 'regex:/^sk-[A-Za-z0-9_-]+$/D'],
        ])->validate();

        $company = CompanyProfile::firstOrFail();
        if (! AiGateway::kunciPerusahaan($company)) {
            $company->ai_enabled = false;
        }
        $company->openai_api_key = $data['openai_api_key'];
        $company->save();

        return response()->json(['saved' => true]);
    }

    public function testOpenAiKey(AiGateway $ai): JsonResponse
    {
        $profile = CompanyProfile::current();
        if (! AiGateway::kunciPerusahaan($profile) && (! AiGateway::kunciServerAktif() || config('ai.provider') !== 'openai')) {
            return response()->json(['ok' => false, 'reason' => __('Tambahkan kunci API OpenAI di Profil perusahaan sebelum menjalankan tes.')]);
        }

        $model = AiGateway::model('tes-openai', $profile);
        try {
            $ai->tesOpenAi();
        } catch (AiTidakTersedia $e) {
            return response()->json(['ok' => false, 'model' => $model, 'reason' => $e->getMessage()]);
        }

        return response()->json(['ok' => true, 'model' => $model]);
    }

    public function deleteOpenAiKey(): JsonResponse
    {
        $company = CompanyProfile::firstOrFail();
        if (filled($company->getRawOriginal('openai_api_key'))) {
            $company->openai_api_key = null;
            // Jangan beralih ke tagihan kunci server secara otomatis.
            $company->ai_enabled = false;
            $company->save();
        }

        return response()->json(['saved' => false]);
    }

    public function update(UpdateCompanyRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $company = CompanyProfile::firstOrNew();
        $belumLengkap = ! $company->exists || $company->missingFields() !== [];
        if ($request->boolean('edit_business')) {
            $text = trim($validated['business'] ?? '');
            $company->ai_business = $text === '' ? null : ['text' => $text, 'manual' => true, 'date' => now()->toDateString()];
        }
        $company->fill([
            'name' => $validated['name'],
            'abbreviation' => $validated['abbreviation'],
            'address' => $validated['address'],
            'email' => $validated['email'],
            'phone' => $validated['phone'],
            'is_pkp' => (bool) ($validated['is_pkp'] ?? false),
            'npwp' => $validated['npwp'] ?? null,
            'ppn_rate' => $validated['ppn_rate'],
            // Mematikan PPh 23 tidak mengubah invoice yang sudah dipotong; tarifnya tersimpan di tiap invoice.
            'pph_enabled' => (bool) ($validated['pph_enabled'] ?? false),
            'pph_rate' => $validated['pph_rate'] ?? $company->pph_rate ?? Invoice::DEFAULT_PPH_RATE,
            // Mematikan tagihan USD tidak mengubah invoice yang sudah ber-USD.
            'foreign_currency_enabled' => (bool) ($validated['foreign_currency_enabled'] ?? false),
            // Mematikan Debit Note hanya menyembunyikan pilihan jenis dokumen untuk dokumen baru; Debit Note
            // yang sudah ada tetap bisa dibuka & diubah.
            'debit_note_enabled' => (bool) ($validated['debit_note_enabled'] ?? false),
            'ai_enabled' => (bool) ($validated['ai_enabled'] ?? false) && AiGateway::adaKunci($company),
            'finance_manager_name' => $validated['finance_manager_name'],
            'finance_manager_position' => $validated['finance_manager_position'],
            'signature_city' => $validated['signature_city'] ?? null,
            // Rekening yang tercetak di invoice; urutan isian di layar = urutan cetak.
            'bank_accounts' => collect($validated['bank_accounts'] ?? [])
                ->map(fn (array $rekening): array => [
                    'bank' => $rekening['bank'],
                    'account_number' => $rekening['account_number'],
                    'account_name' => $rekening['account_name'],
                    'currency' => $rekening['currency'],
                    'branch' => ($rekening['branch'] ?? '') !== '' ? $rekening['branch'] : null,
                    'swift' => ($rekening['swift'] ?? '') !== '' ? strtoupper($rekening['swift']) : null,
                ])
                ->values()
                ->all() ?: null,
        ]);

        $ts = time();

        if ($request->hasFile('logo')) {
            $this->replaceFile($company, 'logo_path', $request->file('logo'), "logo-{$ts}");
        }
        if ($request->hasFile('letter_head')) {
            $this->replaceFile($company, 'letter_head_path', $request->file('letter_head'), "letter-head-{$ts}");
        }
        if ($request->hasFile('signature')) {
            $this->replaceFile($company, 'signature_path', $request->file('signature'), "pdf-signature-{$ts}");
        }
        if ($request->hasFile('stamp')) {
            $this->replaceFile($company, 'stamp_path', $request->file('stamp'), "stamp-{$ts}");
        }

        $company->save();

        // Satu identitas: nama & singkatan di pemilih/pengalih perusahaan (database pusat)
        // mengikuti profil, sumber yang sama dengan PDF dan nomor dokumen.
        tenant()?->update(['name' => $company->name, 'abbreviation' => $company->abbreviation]);

        if ($belumLengkap) {
            return redirect()->route('dashboard')->with('success', __('Profil perusahaan lengkap. Selamat bekerja.'));
        }

        return redirect()->back()->with('success', __('Profil perusahaan berhasil diperbarui.'));
    }

    public function deleteAsset(Request $request, string $asset): RedirectResponse
    {
        $validAssets = ['logo', 'letter_head', 'signature', 'stamp'];
        abort_unless(in_array($asset, $validAssets, true), 404);

        $company = CompanyProfile::first();
        if (! $company) {
            return redirect()->back();
        }

        $column = "{$asset}_path";
        $path = $company->{$column};

        if ($path && Storage::disk('public')->exists($path)) {
            Storage::disk('public')->delete($path);
        }

        $company->{$column} = null;
        $company->save();

        return redirect()->back()->with('success', __('File berhasil dihapus.'));
    }

    private function replaceFile(CompanyProfile $company, string $column, $file, string $baseName): void
    {
        if ($company->{$column} && Storage::disk('public')->exists($company->{$column})) {
            Storage::disk('public')->delete($company->{$column});
        }
        $ext = $file->getClientOriginalExtension() ?: 'png';
        $company->{$column} = $file->storeAs('images', "{$baseName}.{$ext}", 'public');
    }

    private function fileUrl(?string $path): ?string
    {
        if (! $path) {
            return null;
        }
        $url = asset('storage/'.$path);
        if (Storage::disk('public')->exists($path)) {
            $url .= '?v='.filemtime(storage_path('app/public/'.$path));
        }

        return $url;
    }
}
