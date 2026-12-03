<?php

namespace App\Http\Controllers;

use App\Services\Ai\SaranGrupLrService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * POST /c/{company}/transaction-categories/saran-grup-lr — saran grup L/R untuk kategori yang belum
 * diklasifikasi (SaranGrupLrService). Hanya mengusulkan. Jawaban `{baris: [...], galat: string|null}`;
 * saran "ikut induk" tetap dikirim walau AI mati atau gagal.
 */
class SaranGrupLrController extends Controller
{
    public function __invoke(Request $request, SaranGrupLrService $saran): JsonResponse
    {
        return response()->json($saran->sarankan($request->user()));
    }
}
