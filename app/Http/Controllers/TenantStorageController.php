<?php

namespace App\Http\Controllers;

use App\Models\BankTransaction;
use App\Models\Payment;
use App\Services\TransactionAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use League\Flysystem\WhitespacePathNormalizer;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Melayani berkas milik perusahaan aktif.
 *
 * FilesystemTenancyBootstrapper memindahkan ROOT disk `public` ke
 * storage/tenant{slug}/app/public, tetapi tidak pernah mengubah URL bacanya —
 * sehingga Storage::url() menunjuk symlink public/storage milik DB pusat dan
 * semua lampiran 404/403. Route ini menutup celah itu sekaligus menaikkan
 * keamanannya: berkas hanya dapat diambil anggota perusahaan yang bersangkutan
 * (route berada di dalam grup auth + EnsureUserBelongsToCompany), bukan siapa
 * pun yang menebak URL seperti pada symlink publik.
 */
class TenantStorageController extends Controller
{
    /**
     * Parameter {company} tidak muncul di signature: InitializeTenancyByPath
     * sudah melepasnya dari route setelah dipakai mengenali perusahaan.
     */
    public function __invoke(Request $request, string $path): StreamedResponse
    {
        // Cegah path traversal keluar dari folder perusahaan.
        abort_if(str_contains($path, '..'), 404);

        if (TransactionAccess::restricted()) {
            $path = (new WhitespacePathNormalizer)->normalizePath($path);
            $folder = strtolower(explode('/', $path, 2)[0]);
            if (in_array($folder, ['bank-transactions', 'transaction-attachments'], true)) {
                abort_unless(BankTransaction::where('attachment_path', $path)->exists(), 404);
            } elseif ($folder === 'payments') {
                abort_unless(Payment::where('attachment_path', $path)->exists(), 404);
            }
        }

        $disk = Storage::disk('public');

        abort_unless($disk->exists($path), 404);

        return $disk->response($path);
    }
}
