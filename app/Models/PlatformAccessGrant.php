<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

class PlatformAccessGrant extends Model
{
    use CentralConnection;

    public const ADMIN = 'platform_admin';

    public const MODULE_OPERATOR = 'module_operator';

    public $timestamps = false;

    public $incrementing = false;
}
