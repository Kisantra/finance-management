<?php

namespace App\Services;

use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\Payment;
use App\Models\TransactionCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class PeriksaPenerimaan
{
    /** Panggil dalam transaksi yang sama dengan penyimpanan, sebelum mengubah lampiran. */
    public static function cek(FormRequest $request, int $rekening, int $jumlah, ?int $invoice = null, Payment|BankTransaction|null $lama = null): void
    {
        $kolom = $invoice ? 'payment_date' : 'transaction_date';
        $tanggal = $request->date($kolom)->toImmutable();
        $hari = $tanggal->toDateString();
        $token = $request->input('konfirmasi_penerimaan');

        // Kedua jalur mengunci baris yang sama sebelum membaca kandidat, termasuk saat tabel masih kosong.
        BankAccount::query()->lockForUpdate()->findOrFail($rekening);

        if ($lama && $lama->amount === $jumlah && (int) $lama->bank_account_id === $rekening
            && $lama->$kolom->toDateString() === $hari && $token === null) {
            return;
        }

        $rentang = [$tanggal->subDays(3)->toDateString(), $tanggal->addDays(3)->toDateString()];
        $filter = ['bank_account_id' => $rekening, 'amount' => $jumlah];
        $pembayaran = Payment::query()->where($filter)->whereBetween('payment_date', $rentang)
            ->when($invoice, fn ($q) => $q->where('invoice_id', $invoice))
            ->when($lama instanceof Payment, fn ($q) => $q->whereKeyNot($lama->id))
            ->get(['id', 'payment_date', 'invoice_id', 'reference_number', 'updated_at'])
            ->map(fn (Payment $p) => ['tanggal' => $p->payment_date->toDateString(), 'pembayaran' => true, ...$p->getRawOriginal()]);

        $kredit = BankTransaction::query()->where($filter)->whereBetween('transaction_date', $rentang)
            ->where('transaction_type', 'credit')->whereNull('transfer_group_id')
            ->whereDoesntHave('category', fn ($q) => $q->whereIn('type', ['transfer', 'adjustment'])
                ->orWhereIn('system_key', array_keys(TransactionCategory::POKOK_MODUL)))
            ->when($lama instanceof BankTransaction, fn ($q) => $q->whereKeyNot($lama->id))
            ->get(['id', 'transaction_date', 'category_id', 'description', 'reference_number', 'updated_at'])
            ->map(fn (BankTransaction $b) => ['tanggal' => $b->transaction_date->toDateString(), 'pembayaran' => false, ...$b->getRawOriginal()]);

        $kandidat = $pembayaran->concat($kredit)
            ->sortBy(fn ($baris) => [$baris['tanggal'] !== $hari, $baris['tanggal'], $baris['pembayaran'], $baris['id']])
            ->values();
        if ($kandidat->isEmpty()) {
            if ($token !== null) {
                throw ValidationException::withMessages([$kolom => __('Data penerimaan berubah. Periksa kembali lalu simpan ulang.')]);
            }

            return;
        }

        $kode = self::token($request, $kolom, $hari, $invoice, $lama, $filter, $kandidat);
        if (is_string($token) && hash_equals($kode, $token)) {
            return;
        }

        $contoh = $kandidat->unique(fn ($baris) => [$baris['pembayaran'], $baris['tanggal']])
            ->take(3)->map(function ($baris) {
                $tanggal = Carbon::parse($baris['tanggal'])->format('d/m/Y');

                return $baris['pembayaran']
                    ? __('pembayaran invoice pada :tanggal', ['tanggal' => $tanggal])
                    : __('kredit bank pada :tanggal', ['tanggal' => $tanggal]);
            });

        throw ValidationException::withMessages([
            'penerimaan' => __('Di rekening ini sudah ada :jumlah catatan senilai Rp :nominal, termasuk :contoh. Saldo bisa terhitung dua kali. Lanjutkan hanya jika uang ini belum tercatat.', [
                'jumlah' => $kandidat->count(), 'nominal' => number_format($jumlah, 0, ',', '.'), 'contoh' => $contoh->implode(', '),
            ]),
            'konfirmasi_penerimaan' => $kode,
        ]);
    }

    /** Data pribadi kandidat hanya masuk tanda tangan, tidak dikirim ke formulir. */
    private static function token(
        FormRequest $request,
        string $kolom,
        string $hari,
        ?int $invoice,
        Payment|BankTransaction|null $lama,
        array $filter,
        Collection $kandidat,
    ): string {
        $data = $request->safe()->except(['konfirmasi_penerimaan', 'attachment']);
        $data[$kolom] = $hari;
        foreach (['amount', 'bank_account_id', 'category_id', 'admin_fee'] as $kunci) {
            if (isset($data[$kunci])) {
                $data[$kunci] = (int) $data[$kunci];
            }
        }
        if ($file = $request->file('attachment')) {
            $data['attachment'] = [$file->getClientOriginalName(), hash_file('sha256', $file->path())];
        }
        $isi = [tenant('id'), $request->user()->id, $invoice, $lama?->getRawOriginal(), $filter, $data, $kandidat];

        return hash_hmac('sha256', json_encode($isi, JSON_THROW_ON_ERROR), app('encrypter')->getKey());
    }
}
