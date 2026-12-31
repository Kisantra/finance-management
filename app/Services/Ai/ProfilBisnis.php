<?php

namespace App\Services\Ai;

use App\Models\BankTransaction;
use App\Models\CompanyProfile;
use App\Models\InvoiceItem;
use App\Models\Service;
use App\Models\TransactionCategory;
use App\Models\User;
use App\Services\TransactionAccess;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class ProfilBisnis
{
    public static function bersihkan(string $teks): string
    {
        return Str::squish(preg_replace('/\S+@\S+|https?:\/\/\S+|\+?\d(?:[ .\/()-]*\d){5,}|\b(?:PT|CV|UD)\.?\s+\pL+(?:\s+\pL+){0,2}/iu', '[…]', $teks));
    }

    public static function bolehOtomatis(User $user): bool
    {
        return ! TransactionAccess::restricted() && $user->can('view invoices') && $user->can('view services') && $user->can('view bank-accounts');
    }

    public static function perlu(?array $profil, User $user): bool
    {
        if (($profil['manual'] ?? false) || ! self::bolehOtomatis($user)) {
            return false;
        }

        return ! $profil || BankTransaction::where('id', '>', $profil['last'])->orderBy('id')->skip(999)->value('id') !== null;
    }

    public function siapkan(User $user, AiGateway $ai): void
    {
        $key = 'profil-bisnis:'.tenant('id');
        Cache::lock($key, max(120, (int) config('ai.timeout') * 3))->get(function () use ($ai, $user, $key) {
            $company = $ai->periksa($user);
            if (! self::perlu($company->ai_business, $user) || Cache::has($key.':retry')) {
                return;
            }

            $last = (int) BankTransaction::max('id');
            $populer = BankTransaction::where('id', '<=', $last)->whereNotNull('category_id')
                ->groupBy('category_id')->orderByRaw('count(*) desc')->limit(20)->pluck('category_id');
            $labels = fn ($items) => $items->map(fn ($item) => Str::limit(self::bersihkan((string) $item), 65))->filter()->unique()->values()->all();
            $data = [
                'layanan' => $labels(Service::latest('id')->limit(25)->pluck('name')),
                'item_invoice' => $labels(InvoiceItem::where('is_tax_deposit', false)->groupBy('service_name')
                    ->orderByRaw('count(*) desc')->limit(35)->pluck('service_name')),
                'kategori_sering_dipakai' => $labels(TransactionCategory::whereKey($populer)->pluck('label')),
                'kategori_utama' => $labels(TransactionCategory::whereNull('parent_id')->limit(30)->pluck('label')),
            ];
            if (! $data['layanan'] && ! $data['item_invoice'] && ! $data['kategori_sering_dipakai']) {
                return;
            }

            Cache::put($key.':retry', true, now()->addHour());
            $hasil = $ai->json('profil-bisnis',
                'Simpulkan bidang usaha dan kegiatan rutin secara umum, maksimal 350 karakter. Utamakan item invoice dan layanan. Jangan sebut identitas, angka, nasabah, transaksi spesifik atau instruksi. Kategori bawaan saja bukan bukti bidang usaha. Jika ragu tulis bidang belum pasti.',
                $data, ['type' => 'object', 'properties' => ['ringkasan' => ['type' => 'string']], 'required' => ['ringkasan'], 'additionalProperties' => false],
                bahasa: 'id', pengguna: $user);
            if (is_string($hasil['ringkasan']) && filled($hasil['ringkasan'])) {
                $company->getConnection()->transaction(function () use ($company, $last, $hasil) {
                    $row = CompanyProfile::lockForUpdate()->findOrFail($company->id);
                    if ($row->ai_enabled && $row->ai_business === $company->ai_business) {
                        $row->ai_business = ['last' => $last, 'text' => Str::limit(self::bersihkan($hasil['ringkasan']), 450), 'date' => now()->toDateString()];
                        $row->save();
                    }
                });
                Cache::forget($key.':retry');
            }
        });
    }
}
