<?php

namespace App\Services\Ai;

use App\Models\CompanyProfile;
use App\Models\TransactionCategory as Kategori;
use App\Models\User;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Str;

class UsulanKategori
{
    public static function boleh(User $user): bool
    {
        return $user->can('view categories') && $user->can('manage categories') && $user->can('use ai');
    }

    public static function skema(string $jenis): array
    {
        return [
            'utama' => ['type' => 'string'],
            'subkategori' => ['type' => 'string'],
            'grup' => ['type' => 'string', 'enum' => ['', ...array_keys(Kategori::PL_GROUP_JENIS, $jenis)]],
        ];
    }

    private static function kunci(string $nama): string
    {
        return Str::of($nama)->lower()->replaceMatches('/[^\pL\pN]+/u', '')->value();
    }

    /** Cocokkan ulang juga saat disetujui, karena pengelola lain mungkin baru membuatnya. */
    private static function cocok(string $jenis, array $data): ?array
    {
        foreach (['utama', 'subkategori'] as $key) {
            if (! is_string($data[$key]) || mb_strlen($data[$key]) > 80 || ! self::kunci($data[$key])) {
                return null;
            }
            $data[$key] = Str::squish($data[$key]);
        }
        if (! is_string($data['grup']) || (Kategori::PL_GROUP_JENIS[$data['grup']] ?? null) !== $jenis
            || self::kunci($data['utama']) === self::kunci($data['subkategori'])) {
            return null;
        }
        $all = Kategori::whereType($jenis)->get();
        $utama = $all->first(fn ($k) => ! $k->parent_id && self::kunci($k->label) === self::kunci($data['utama']));
        if ($utama?->system_key) {
            return null;
        }
        $sub = $all->filter(fn ($k) => $k->parent_id && self::kunci($k->label) === self::kunci($data['subkategori']));
        $ada = $sub->firstWhere('parent_id', $utama?->id) ?? ($sub->count() === 1 ? $sub->first() : null);
        if ($ada?->system_key || (! $ada && $sub->isNotEmpty())) {
            return null;
        }

        return ['utama' => $utama?->label ?? $data['utama'], 'parent_id' => $utama?->id,
            'subkategori' => $data['subkategori'], 'grup' => $utama?->pl_group ?? $data['grup'], 'id' => $ada?->id];
    }

    public static function usulkan(User $user, string $tipe, array $data): ?array
    {
        $usulan = self::cocok($tipe === 'credit' ? 'income' : 'expense', $data);
        if ($usulan && ! $usulan['id']) {
            $usulan['token'] = Crypt::encryptString(json_encode([tenant('id'), $user->id, $tipe, time() + 900, $usulan], JSON_THROW_ON_ERROR));
        }

        return $usulan;
    }

    public static function terapkan(User $user, string $token): array
    {
        abort_unless(self::boleh($user) && AiGateway::aktifUntuk($user), 403);
        try {
            [$tenant, $pengguna, $tipe, $akhir, $data] = json_decode(Crypt::decryptString($token), true, flags: JSON_THROW_ON_ERROR);
        } catch (DecryptException|\JsonException) {
            abort(422);
        }
        abort_unless($tenant === tenant('id') && $pengguna === $user->id && time() <= $akhir, 403);
        $jenis = $tipe === 'credit' ? 'income' : 'expense';
        abort_unless($user->can('create '.$jenis), 403);

        return (new Kategori)->getConnection()->transaction(function () use ($jenis, $tipe, $data) {
            CompanyProfile::lockForUpdate()->firstOrFail();
            $baru = self::cocok($jenis, $data);
            abort_unless($baru && $baru['grup'] === $data['grup'] && (! $data['parent_id'] || $data['parent_id'] === $baru['parent_id']), 409);
            $id = $baru['id'];
            if (! $id) {
                $attrs = ['type' => $jenis, 'pl_group' => $baru['grup']];
                $parent = $baru['parent_id'] ?? Kategori::create($attrs + ['label' => $baru['utama']])->id;
                $id = Kategori::create($attrs + ['label' => $baru['subkategori'], 'parent_id' => $parent])->id;
            }
            $opsi = Kategori::opsiPemilih($tipe);
            abort_unless($opsi->contains('value', $id), 409);

            return ['id' => $id, 'opsi' => $opsi];
        });
    }
}
