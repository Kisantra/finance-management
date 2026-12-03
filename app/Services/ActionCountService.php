<?php

namespace App\Services;

use App\Models\FundRequest;
use App\Models\Reimbursement;
use App\Models\User;

/**
 * Hitungan pengajuan yang masih menunggu tindakan pengguna di perusahaan aktif: tinjau
 * (pending) plus bayar/cairkan (approved). Satu definisi untuk badge rel navigasi
 * (HandleInertiaRequests) dan kartu "Perlu tindakan Anda" di Semua perusahaan.
 */
class ActionCountService
{
    /** Izin yang membuat pengguna punya antrean tindakan. */
    public const IZIN = ['approve reimbursements', 'pay reimbursements', 'approve fund requests', 'disburse fund requests'];

    public function canAct(User $user): bool
    {
        foreach (self::IZIN as $izin) {
            if ($user->can($izin)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Permission-aware: pengguna yang tidak boleh meninjau/membayar tidak pernah melihat hitungannya.
     *
     * @return array{reimbursements: int, fund_requests: int}
     */
    public function forUser(User $user): array
    {
        $reimbursements = 0;
        if ($user->can('approve reimbursements')) {
            $reimbursements += Reimbursement::where('status', 'pending')->count();
        }
        if ($user->can('pay reimbursements')) {
            $reimbursements += Reimbursement::where('status', 'approved')->count();
        }

        $fundRequests = 0;
        if ($user->can('approve fund requests')) {
            $fundRequests += FundRequest::where('status', 'pending')->count();
        }
        if ($user->can('disburse fund requests')) {
            $fundRequests += FundRequest::where('status', 'approved')->count();
        }

        return [
            'reimbursements' => $reimbursements,
            'fund_requests' => $fundRequests,
        ];
    }
}
