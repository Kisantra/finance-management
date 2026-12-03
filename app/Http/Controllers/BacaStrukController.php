<?php

namespace App\Http\Controllers;

use App\Http\Requests\BacaStrukRequest;
use App\Models\Reimbursement;
use App\Services\Ai\BacaStrukService;
use App\Services\Ai\SaranKategoriService;
use Illuminate\Http\JsonResponse;

/**
 * POST /c/{company}/ai/baca-struk — baca foto/PDF struk untuk mengisi formulir (BacaStrukService).
 * Berkas tidak disimpan. Jawaban `{hasil: {...}|null, galat: string|null}`; `hasil.kategori` diisi
 * sesuai formulir pemakai (`untuk`):
 * - `reimbursement` → AI memilih dari kategori reimbursement di panggilan yang sama (label Indonesia
 *   untuk AI, apa pun bahasa tampilan);
 * - `pemasukan` / `pengeluaran` → id kategori transaksi dari SaranKategoriService atas keterangan struk
 *   (riwayat dulu, AI bila riwayat tidak cukup) — sama dengan saran kategori dialog Catat.
 */
class BacaStrukController extends Controller
{
    public function __invoke(BacaStrukRequest $request, BacaStrukService $struk, SaranKategoriService $saran): JsonResponse
    {
        $untuk = $request->input('untuk');
        $kategori = $untuk === 'reimbursement'
            ? withDocumentLocale(fn () => array_column(Reimbursement::categories(), 'label', 'value'))
            : [];

        $jawaban = $struk->baca($request->file('berkas'), $request->user(), $kategori, $untuk);
        $hasil = $jawaban['hasil'];

        if (in_array($untuk, ['pemasukan', 'pengeluaran'], true) && $hasil !== null && $hasil['terbaca'] && $hasil['keterangan'] !== null) {
            $jawaban['hasil']['kategori'] = $saran->sarankan(
                deskripsi: $hasil['keterangan'],
                tipe: $untuk === 'pemasukan' ? 'credit' : 'debit',
                jumlah: $hasil['total'] ?? 0,
                pengguna: $request->user(),
            )['saran']['kategori_id'] ?? null;
        }

        return response()->json($jawaban);
    }
}
