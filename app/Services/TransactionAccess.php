<?php

namespace App\Services;

use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Exists;

final class TransactionAccess implements Scope
{
    // null berarti semua rekening, [] berarti tanpa rekening. Jangan gunakan input request sebagai cache.
    public static function current(): array
    {
        $company = tenant()?->getTenantKey();
        $user = auth()->id();
        if (! $user || $company === null) {
            return [];
        }

        $key = "finance.access.$company.$user";
        $cache = request()->attributes;
        if (! $cache->has($key)) {
            $value = (new User)->getConnection()->table('company_user')
                ->where('company_id', $company)->where('user_id', $user)->value('transaction_access');
            $cache->set($key, $value === null ? [] : json_decode($value, true, flags: JSON_THROW_ON_ERROR));
        }

        return $cache->get($key);
    }

    public static function accounts(): ?array
    {
        return self::current()['accounts'] ?? null;
    }

    public static function ownOnly(): bool
    {
        return (bool) (self::current()['own_only'] ?? false);
    }

    public static function restricted(): bool
    {
        return self::accounts() !== null || self::ownOnly();
    }

    public static function accountRule(): Exists
    {
        $rule = Rule::exists('bank_accounts', 'id');

        return self::accounts() === null ? $rule : $rule->whereIn('id', self::accounts());
    }

    public function apply(Builder $builder, Model $model): void
    {
        $ids = self::accounts();
        if ($ids !== null) {
            $builder->whereIn($model->qualifyColumn($model instanceof BankAccount ? 'id' : 'bank_account_id'), $ids);
        }
    }

    // Mutasi transfer harus menjangkau kedua kaki atau ditolak seluruhnya.
    public static function checkTransfers(iterable $rows): void
    {
        if (! self::restricted()) {
            return;
        }

        $rows = collect($rows);
        $groups = $rows->pluck('transfer_group_id')->filter();
        $refs = $rows->pluck('reference_number')->filter(fn ($ref) => str_starts_with((string) $ref, 'TRF'));
        if ($groups->isEmpty() && $refs->isEmpty()) {
            return;
        }

        $legs = BankTransaction::where(fn ($q) => $q->whereIn('transfer_group_id', $groups)
            ->orWhereIn('reference_number', $refs));
        abort_if((clone $legs)->withoutGlobalScopes()->count() !== $legs->count(), 403);
    }
}
