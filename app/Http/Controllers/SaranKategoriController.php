<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaranKategoriRequest;
use App\Services\Ai\SaranKategoriService;
use Illuminate\Http\JsonResponse;

/**
 * POST /c/{company}/bank-transactions/saran-kategori — saran kategori untuk dialog Catat
 * (lihat SaranKategoriService). Hanya membaca dan mengusulkan; tidak menyimpan apa pun.
 * Jawaban: `{saran: {...}|null, galat: string|null}` — galat sudah diterjemahkan (AI tidak bisa
 * dihubungi, kuota habis); saran dari riwayat tetap dikirim walau AI mati.
 */
class SaranKategoriController extends Controller
{
    public function __invoke(SaranKategoriRequest $request, SaranKategoriService $saran): JsonResponse
    {
        $data = $request->validated();

        return response()->json($saran->sarankan(
            deskripsi: $data['description'],
            tipe: $data['transaction_type'],
            jumlah: (int) ($data['amount'] ?? 0),
            pengguna: $request->user(),
        ));
    }
}
