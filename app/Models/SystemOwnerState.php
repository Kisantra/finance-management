<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

class SystemOwnerState extends Model
{
    use CentralConnection;

    public const ID = 1;

    public $timestamps = false;

    protected $table = 'platform_access_state';

    protected $hidden = ['owner_claim_hash'];

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_user_id');
    }

    protected function casts(): array
    {
        return [
            'owner_user_id' => 'integer',
            'owner_assigned_at' => 'immutable_datetime',
            'owner_claim_expires_at' => 'immutable_datetime',
        ];
    }
}
