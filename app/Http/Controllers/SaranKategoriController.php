<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaranKategoriRequest;
use App\Services\Ai\AiGateway;
use App\Services\Ai\AiTidakTersedia;
use App\Services\Ai\ProfilBisnis;
use App\Services\Ai\SaranKategoriService;
use App\Services\Ai\UsulanKategori;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SaranKategoriController extends Controller
{
    public function __invoke(SaranKategoriRequest $request, SaranKategoriService $saran, AiGateway $ai, ProfilBisnis $bisnis): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $tahap = $data['tahap'] ?? null;
        if ($tahap === 'profil') {
            try {
                $bisnis->siapkan($user, $ai);
            } catch (AiTidakTersedia $e) {
                return response()->json(['galat' => $e->getMessage()]);
            }

            return response()->json(['lanjut' => 'ai']);
        }

        $hasil = $saran->sarankan(
            deskripsi: $data['description'],
            tipe: $data['transaction_type'],
            jumlah: (int) ($data['amount'] ?? 0),
            pengguna: $user,
            pakaiAi: $tahap !== 'riwayat',
            interaktif: $tahap === 'ai',
        );

        if ($tahap === 'riwayat' && ! $hasil['saran']) {
            try {
                if (! $user->can('use ai')) {
                    throw AiTidakTersedia::izin();
                }
                $hasil['lanjut'] = ProfilBisnis::perlu($ai->periksa($user)->ai_business, $user) ? 'profil' : 'ai';
            } catch (AiTidakTersedia $e) {
                $hasil['galat'] = $e->alasan === AiTidakTersedia::NONAKTIF_INSTALASI
                    ? __('Kunci API belum tersedia. Minta admin menambahkan kunci dan menyalakan AI di Profil perusahaan.')
                    : $e->getMessage();
            }
        }

        return response()->json($hasil);
    }

    public function terapkan(Request $request): JsonResponse
    {
        $data = $request->validate(['token' => ['required', 'string', 'max:4096']]);

        return response()->json(UsulanKategori::terapkan($request->user(), $data['token']));
    }
}
