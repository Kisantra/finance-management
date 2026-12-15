<?php

namespace App\Models;

use App\Services\SystemOwnerService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Laravel\Passport\Contracts\OAuthenticatable;
use Laravel\Passport\HasApiTokens;
use Spatie\Permission\PermissionRegistrar;
use Spatie\Permission\Traits\HasRoles;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

class User extends Authenticatable implements OAuthenticatable
{
    use CentralConnection, HasApiTokens, HasFactory, HasRoles, Notifiable {
        hasPermissionTo as hasAssignedPermissionTo;
        getAllPermissions as getAssignedPermissions;
    }

    /**
     * Semua role & permission ber-guard `web`. Tanpa ini Spatie mengikuti guard aktif:
     * di /mcp/keuangan middleware auth:api menjadikan `api` bawaan, Spatie mencari izin
     * ber-guard `api`, dan setiap cek izin koneksi Claude bernilai false.
     *
     * @var string
     */
    protected $guard_name = 'web';

    protected $fillable = [
        'name',
        'email',
        'password',
        'phone_number',
        'status',
        'locale',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function companies(): BelongsToMany
    {
        return $this->belongsToMany(Company::class, 'company_user')->withTimestamps();
    }

    /** @return Builder<Company> */
    public function accessibleCompanies(): Builder
    {
        return Company::query()->where('status', 'active')
            ->when(! $this->isSystemOwner(), fn (Builder $query) => $query
                ->whereHas('members', fn (Builder $members) => $members->whereKey($this->getKey())));
    }

    public function canAccessCompany(Company $company): bool
    {
        return $company->isActive()
            && ($this->isSystemOwner() || $this->companies()->whereKey($company->getKey())->exists());
    }

    public function isSystemOwner(): bool
    {
        return app(SystemOwnerService::class)->isOwner($this);
    }

    public function companyAdministrationOrganizationId(): ?int
    {
        return $this->isSystemOwner() ? tenant()?->organization_id : $this->organization_id;
    }

    public function platformAccessGrants(): HasMany
    {
        return $this->hasMany(PlatformAccessGrant::class);
    }

    public function hasProtectedPlatformAccess(): bool
    {
        return $this->exists && (app(SystemOwnerService::class)->ownerId() === $this->getKey()
            || $this->platformAccessGrants()->exists());
    }

    public function isPlatformAdmin(): bool
    {
        return $this->isActive() && ($this->isSystemOwner()
            || $this->platformAccessGrants()->where('role', PlatformAccessGrant::ADMIN)->exists());
    }

    public function isModuleOperator(): bool
    {
        return $this->isActive() && $this->platformAccessGrants()->where('role', PlatformAccessGrant::MODULE_OPERATOR)->exists();
    }

    public function hasPermissionTo($permission, $guardName = null): bool
    {
        $guardName ??= $this->getDefaultGuardName();

        if ($guardName === $this->guard_name && $this->hasOwnerPermissionsInCurrentTeam()) {
            // Spatie memeriksa nama/ID agar izin terdaftar saja yang diberikan. Ability
            // lain tetap diteruskan ke Gate atau policy oleh Spatie.
            return $this->filterPermission($permission, $guardName)->guard_name === $guardName;
        }

        return $this->hasAssignedPermissionTo($permission, $guardName);
    }

    public function getAllPermissions(): Collection
    {
        return $this->hasOwnerPermissionsInCurrentTeam()
            ? app(PermissionRegistrar::class)->getPermissions(['guard_name' => $this->guard_name])->values()
            : $this->getAssignedPermissions();
    }

    private function hasOwnerPermissionsInCurrentTeam(): bool
    {
        $teamId = getPermissionsTeamId();

        if ($teamId === null || ! $this->isSystemOwner()) {
            return false;
        }

        $company = tenant();

        // Lensa grup dan pemilih OAuth dapat memeriksa tim perusahaan lain dari konteks aktif.
        return $company?->getTenantKey() === $teamId
            ? $company->isActive()
            : Company::query()->whereKey($teamId)->where('status', 'active')->exists();
    }

    /**
     * Pengguna yang menjadi anggota perusahaan aktif.
     *
     * `users` dan `company_user` hidup di database CENTRAL, jadi isolasi
     * tingkat koneksi TIDAK melindunginya: tanpa cakupan ini `User::query()`
     * mengembalikan seluruh pengguna semua perusahaan. Itu bukan sekadar
     * kebocoran baca — route-model binding memakai tabel yang sama, sehingga
     * admin PT A dapat mengubah dan MENGHAPUS pengguna PT B.
     *
     * GAGAL-TERTUTUP di luar konteks perusahaan. Mengembalikan query terbuka
     * saat `tenant()` null akan membuat kebocoran yang sama muncul kembali di
     * setiap pemanggil baru yang lupa konteksnya; lebih baik tidak
     * mengembalikan siapa pun dan ketahuan segera.
     */
    public function scopeMemberOfCurrentCompany($query)
    {
        $slug = tenant()?->getTenantKey();

        if ($slug === null) {
            return $query->whereRaw('1 = 0');
        }

        return $query->whereHas('companies', fn ($q) => $q->whereKey($slug));
    }

    public function receivables(): MorphMany
    {
        return $this->morphMany(Receivable::class, 'debtor');
    }

    public function initials(): string
    {
        return Str::of($this->name)
            ->explode(' ')
            ->map(fn (string $name) => Str::of($name)->substr(0, 1))
            ->implode('');
    }

    public function isActive(): bool
    {
        return $this->status === 'active';
    }
}
