<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class MiningReport extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'manual' => 'array',
        'mapping' => 'array',
        'automatic' => 'array',
        'matrix' => 'array',
        'year' => 'integer',
        'quarter' => 'integer',
        'revision' => 'integer',
    ];

    public function scopeForPeriod(Builder $query, int $year, int $quarter): Builder
    {
        return $query->where('year', $year)->where('quarter', $quarter)->orderByDesc('revision');
    }
}
