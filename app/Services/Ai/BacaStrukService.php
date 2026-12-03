<?php

namespace App\Services\Ai;

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Baca foto/PDF struk, nota, kuitansi, atau bukti transfer → isian formulir (tanggal, nominal,
 * penjual, keterangan; kategori bila formulirnya punya daftar kategori tetap, mis. reimbursement). Dipakai
 * formulir Reimbursement dan dialog Catat Pemasukan/Pengeluaran.
 *
 * Hanya membaca: berkasnya tidak disimpan di sini (lampiran tetap disimpan formulirnya saat Simpan),
 * dan hasilnya USULAN yang dipakai lewat tombol "Isi ke formulir". Nilai yang tidak terbaca = null;
 * nominal hanya diisi bila mata uangnya Rupiah (pembukuan Rupiah), tanggal hanya bila sah dan tidak
 * di masa depan.
 */
class BacaStrukService
{
    public const FITUR = 'baca-struk';

    private const JENIS = ['struk', 'nota', 'faktur', 'kuitansi', 'bukti_transfer', 'lainnya'];

    /** Formulir pemakai (BacaStrukRequest::UNTUK) → konteks untuk AI; tanpa `untuk` = pengeluaran. */
    private const FORMULIR = [
        'reimbursement' => 'pengajuan reimbursement (biaya kantor yang dibayar karyawan lebih dulu)',
        'pemasukan' => 'pencatatan pemasukan (uang masuk ke rekening perusahaan)',
        'pengeluaran' => 'pencatatan pengeluaran (uang keluar dari rekening perusahaan)',
    ];

    public function __construct(private readonly AiGateway $ai) {}

    /**
     * @param  array<string, string>  $kategori  pilihan kategori formulir pemakai (kode => label), mis.
     *                                           kategori reimbursement; kosong = tidak ikut dibaca
     * @param  string|null  $untuk  formulir pemakai (kunci FORMULIR), konteks bagi AI
     * @return array{hasil: array{terbaca: bool, jenis: string, tanggal: ?string, total: ?int, total_valas: ?float, mata_uang: ?string, penjual: ?string, keterangan: ?string, kategori: ?string, keyakinan: string, catatan: ?string}|null, galat: ?string}
     */
    public function baca(UploadedFile $berkas, ?User $pengguna = null, array $kategori = [], ?string $untuk = null): array
    {
        $properti = [
            'terbaca' => ['type' => 'boolean'],
            'jenis' => ['type' => 'string', 'enum' => self::JENIS],
            'tanggal' => ['type' => 'string'],
            'total' => ['type' => 'number'],
            'mata_uang' => ['type' => 'string'],
            'penjual' => ['type' => 'string'],
            'keterangan' => ['type' => 'string'],
            'keyakinan' => ['type' => 'string', 'enum' => ['tinggi', 'sedang', 'rendah']],
            'catatan' => ['type' => 'string'],
        ];
        $data = ['nama_berkas' => Str::limit($berkas->getClientOriginalName(), 120), 'hari_ini' => Carbon::today()->toDateString()];

        if ($kategori !== []) {
            $properti['kategori'] = ['type' => 'string', 'enum' => array_keys($kategori)];
            $data['kategori_pilihan'] = $kategori;
        }

        try {
            $jawab = $this->ai->json(
                self::FITUR,
                'Baca dokumen terlampir (foto/PDF struk, nota, faktur, kuitansi, atau bukti transfer) untuk mengisi formulir '
                .(self::FORMULIR[$untuk] ?? self::FORMULIR['pengeluaran']).'. '
                .'`tanggal` = tanggal transaksi format YYYY-MM-DD (kosong bila tidak terbaca). '
                .'`total` = jumlah akhir yang dibayar sebagai angka tanpa pemisah ribuan, desimal memakai titik bila mata uangnya bersen (mis. 45.5; 0 bila tidak terbaca); bila ada subtotal, pajak, dan total, ambil totalnya. '
                .'`mata_uang` = kode ISO, mis. IDR. `penjual` = nama toko/penerima (kosong bila tidak ada). '
                .'`keterangan` = ringkasan pembelian maksimal 60 karakter, mis. "Makan siang rapat di Resto Sederhana". '
                .($kategori !== [] ? '`kategori` = kode dari `kategori_pilihan` yang paling sesuai dengan isi dokumen. ' : '')
                .'`catatan` = satu-dua kalimat singkat tentang hal yang perlu diperiksa pengguna (mis. angka ditulis tangan, sebagian struk terpotong; bukan Rupiah = nominal Rupiah diisi pengguna sesuai mutasi rekening/kartu), kosong bila tidak ada. '
                .'`hari_ini` di data = tanggal hari ini sebagai pembanding. '
                .'Bila dokumen bukan struk/nota sama sekali atau tidak terbaca, isi `terbaca` false.',
                $data,
                [
                    'type' => 'object',
                    'properties' => $properti,
                    'required' => array_keys($properti),
                    'additionalProperties' => false,
                ],
                pengguna: $pengguna,
                lampiran: [[
                    'media_type' => $this->jenisMedia($berkas),
                    'data' => base64_encode((string) file_get_contents($berkas->getRealPath())),
                ]],
            );
        } catch (AiTidakTersedia $e) {
            return ['hasil' => null, 'galat' => $e->getMessage()];
        }

        return ['hasil' => $this->rapikan($jawab, $kategori), 'galat' => null];
    }

    /**
     * @param  array<string, mixed>  $j
     * @param  array<string, string>  $kategori
     * @return array{terbaca: bool, jenis: string, tanggal: ?string, total: ?int, total_valas: ?float, mata_uang: ?string, penjual: ?string, keterangan: ?string, kategori: ?string, keyakinan: string, catatan: ?string}
     */
    private function rapikan(array $j, array $kategori): array
    {
        $mataUang = strtoupper(trim((string) $j['mata_uang'])) ?: null;
        $rupiah = $mataUang === null || in_array($mataUang, ['IDR', 'RP'], true);
        $total = (float) $j['total'];

        return [
            'terbaca' => (bool) $j['terbaca'],
            'jenis' => in_array($j['jenis'], self::JENIS, true) ? $j['jenis'] : 'lainnya',
            'tanggal' => $this->tanggalSah((string) $j['tanggal']),
            // Pembukuan Rupiah: nominal valas hanya ditampilkan (total_valas), tidak diisikan ke formulir.
            'total' => $rupiah && $total > 0 ? (int) round($total) : null,
            'total_valas' => ! $rupiah && $total > 0 ? round($total, 2) : null,
            'mata_uang' => $rupiah ? 'IDR' : $mataUang,
            'penjual' => Str::limit(trim((string) $j['penjual']), 120) ?: null,
            'keterangan' => Str::limit(trim((string) $j['keterangan']), 120) ?: null,
            'kategori' => is_string($j['kategori'] ?? null) && array_key_exists($j['kategori'], $kategori) ? $j['kategori'] : null,
            'keyakinan' => (string) $j['keyakinan'],
            'catatan' => Str::limit(trim((string) $j['catatan']), 320) ?: null,
        ];
    }

    /** Tanggal Y-m-d yang sah dan tidak lebih dari besok (zona waktu bisa berbeda sehari). */
    private function tanggalSah(string $tanggal): ?string
    {
        if (! preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggal)) {
            return null;
        }

        try {
            $hari = Carbon::createFromFormat('Y-m-d', $tanggal)->startOfDay();
        } catch (\Throwable) {
            return null;
        }

        return $hari->format('Y-m-d') === $tanggal && $hari->lte(Carbon::tomorrow()) ? $tanggal : null;
    }

    /** Dari isi berkas (bukan ekstensi nama); validasi BacaStrukRequest sudah membatasi jenisnya. */
    private function jenisMedia(UploadedFile $berkas): string
    {
        $mime = (string) $berkas->getMimeType();

        return in_array($mime, ['application/pdf', 'image/png', 'image/jpeg'], true) ? $mime : 'image/jpeg';
    }
}
