<?php

namespace App\Http\Controllers;

use App\Http\Requests\BulkDestroyBankTransactionRequest;
use App\Http\Requests\StoreAdjustmentRequest;
use App\Http\Requests\StoreBankTransactionRequest;
use App\Http\Requests\TransferBankTransactionRequest;
use App\Http\Requests\UpdateAdjustmentRequest;
use App\Http\Requests\UpdateBankTransactionRequest;
use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\Payment;
use App\Models\TransactionCategory;
use App\Services\JournalService;
use App\Services\PeriksaPenerimaan;
use App\Services\TransactionAccess;
use App\Services\TransactionSplits;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class BankTransactionController extends Controller
{
    /**
     * Kolom yang boleh dipakai mengurutkan daftar transaksi.
     *
     * @var list<string>
     */
    private const KOLOM_URUT = ['transaction_date', 'amount', 'description', 'transaction_type', 'created_at'];

    /**
     * Paginated transactions list for the selected account (JSON, called via Inertia router.reload).
     */
    public function indexTransactions(Request $request): JsonResponse
    {
        $accountId = $request->integer('account');
        abort_if($accountId && TransactionAccess::accounts() !== null && ! in_array($accountId, TransactionAccess::accounts(), true), 403);
        if (! $accountId) {
            return response()->json(['data' => [], 'total' => 0, 'current_page' => 1, 'last_page' => 1, 'per_page' => 15, 'from' => null, 'to' => null]);
        }

        $search = $request->input('search');
        $type = $request->input('transaction_type');
        $categoryId = $request->input('category_id');
        $month = $request->input('month');
        // `sort`/`direction` dulu diteruskan mentah ke orderBy(): nilai sembarang
        // menjatuhkan endpoint ke 500 beserta pesan SQL yang menyebut nama
        // database, dan `per_page` tanpa batas atas menarik seluruh riwayat
        // transaksi dalam satu permintaan.
        $perPage = max(1, min(100, (int) $request->input('per_page', 15)));
        $sort = in_array($request->input('sort'), self::KOLOM_URUT, true)
            ? $request->input('sort')
            : 'transaction_date';
        $direction = $request->input('direction') === 'asc' ? 'asc' : 'desc';

        $query = BankTransaction::with(['category.parent', 'bankAccount'])
            ->where('bank_account_id', $accountId)
            ->when($search, fn ($q) => $q->where(function ($qq) use ($search) {
                $qq->where('description', 'like', "%{$search}%")
                    ->orWhere('reference_number', 'like', "%{$search}%");
            }))
            ->when($type, fn ($q) => $q->where('transaction_type', $type))
            ->when($categoryId, fn ($q) => $q->matchingCategories([$categoryId]))
            ->when($month, fn ($q) => $q
                ->whereYear('transaction_date', substr((string) $month, 0, 4))
                ->whereMonth('transaction_date', substr((string) $month, 5, 2))
            )
            ->orderBy($sort, $direction);

        $paginator = $query->paginate($perPage);

        // Pokok utang/piutang (hanya-lihat): satu query untuk seluruh halaman.
        $baris = $paginator->getCollection()->values();
        $tautan = BankTransaction::moduleLinks($baris->map(fn (BankTransaction $t): object => (object) [
            'category_system_key' => $t->category?->system_key,
            'reference_number' => $t->reference_number,
            'description' => $t->description,
        ]));
        // Jurnal tampilan (hanya-lihat di rincian): nama pihak & pasangan transfer dicari sekali per halaman.
        $jurnal = JournalService::forTransactions($baris->map(fn (BankTransaction $t): object => JournalService::rowOf($t)));

        return response()->json([
            'data' => $baris->map(fn (BankTransaction $t, int $i) => [
                'id' => $t->id,
                'description' => $t->description,
                'transaction_type' => $t->transaction_type,
                'transaction_date' => $t->transaction_date->toDateString(),
                'amount' => $t->amount,
                'reference_number' => $t->reference_number,
                'category' => $t->category ? [
                    'id' => $t->category->id,
                    'label' => $t->category->label,
                    'parent_label' => $t->category->parent?->label,
                    'type' => $t->category->type,
                ] : null,
                'managed_by' => $tautan[$i] ?? null,
                'journal' => $jurnal[$i],
                'attachment_url' => $t->attachment_path ? Storage::disk('public')->url($t->attachment_path) : null,
                'attachment_name' => $t->attachment_name,
            ])->all(),
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'from' => $paginator->firstItem(),
            'to' => $paginator->lastItem(),
        ]);
    }

    /**
     * Paginated payments list for the selected account.
     */
    public function indexPayments(Request $request): JsonResponse
    {
        $accountId = $request->integer('account');
        abort_if($accountId && TransactionAccess::accounts() !== null && ! in_array($accountId, TransactionAccess::accounts(), true), 403);
        if (! $accountId) {
            return response()->json(['data' => [], 'total' => 0, 'current_page' => 1, 'last_page' => 1, 'per_page' => 15, 'from' => null, 'to' => null]);
        }

        $search = $request->input('search');
        $method = $request->input('payment_method');
        $invoiceStatus = $request->input('invoice_status');
        $month = $request->input('month');
        $perPage = (int) $request->input('per_page', 15);
        $sort = $request->input('sort', 'payment_date');
        $direction = $request->input('direction', 'desc');

        $query = Payment::query()
            ->join('invoices', 'payments.invoice_id', '=', 'invoices.id')
            ->join('clients', 'invoices.billed_to_id', '=', 'clients.id')
            ->select([
                'payments.*',
                'invoices.invoice_number',
                'invoices.status as invoice_status',
                'clients.name as client_name',
                'clients.type as client_type',
            ])
            ->where('payments.bank_account_id', $accountId)
            ->when($search, fn ($q) => $q->where(function ($qq) use ($search) {
                $qq->where('invoices.invoice_number', 'like', "%{$search}%")
                    ->orWhere('clients.name', 'like', "%{$search}%")
                    ->orWhere('payments.reference_number', 'like', "%{$search}%");
            }))
            ->when($method, fn ($q) => $q->where('payments.payment_method', $method))
            ->when($invoiceStatus, fn ($q) => $q->where('invoices.status', $invoiceStatus))
            ->when($month, fn ($q) => $q
                ->whereYear('payments.payment_date', substr((string) $month, 0, 4))
                ->whereMonth('payments.payment_date', substr((string) $month, 5, 2))
            );

        match ($sort) {
            'invoice_number' => $query->orderBy('invoices.invoice_number', $direction),
            'client_name' => $query->orderBy('clients.name', $direction),
            'amount', 'payment_method', 'payment_date' => $query->orderBy("payments.{$sort}", $direction),
            default => $query->orderBy('payments.payment_date', $direction),
        };

        $paginator = $query->paginate($perPage);

        // Jurnal tampilan pembayaran invoice ("titipan dulu"): dua query untuk seluruh halaman.
        $akun = BankAccount::find($accountId);
        $baris = $paginator->getCollection()->values();
        $jurnal = JournalService::forPayments($baris->map(fn (Payment $p): object => (object) [
            'id' => $p->id,
            'invoice_id' => $p->invoice_id,
            'amount' => $p->amount,
            'account_name' => $akun?->account_name,
            'bank_name' => $akun?->bank_name,
            'account_type' => $akun?->type,
        ]));

        return response()->json([
            'data' => $baris->map(fn (Payment $p, int $i) => [
                'id' => $p->id,
                'journal' => $jurnal[$i],
                'payment_date' => $p->payment_date,
                'amount' => (int) $p->amount,
                'payment_method' => $p->payment_method,
                'reference_number' => $p->reference_number,
                'invoice_number' => $p->invoice_number,
                'invoice_status' => $p->invoice_status,
                'client_name' => $p->client_name,
                'client_type' => $p->client_type,
                'attachment_url' => $p->attachment_path ? Storage::disk('public')->url($p->attachment_path) : null,
                'attachment_name' => $p->attachment_name,
            ])->all(),
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'from' => $paginator->firstItem(),
            'to' => $paginator->lastItem(),
        ]);
    }

    /**
     * Create a transaction (income or expense).
     */
    public function store(StoreBankTransactionRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $data = [
            'bank_account_id' => $validated['bank_account_id'],
            'category_id' => $validated['category_id'],
            'category_corrected' => isset($validated['suggested_category_id']) && (int) $validated['suggested_category_id'] !== (int) $validated['category_id'],
            'amount' => $validated['amount'],
            'transaction_date' => $validated['transaction_date'],
            'transaction_type' => $validated['transaction_type'],
            'description' => $validated['description'],
            'reference_number' => $validated['reference_number'] ?? null,
        ];

        DB::transaction(function () use ($request, $data, $validated) {
            if ($data['transaction_type'] === 'credit') {
                PeriksaPenerimaan::cek($request, $data['bank_account_id'], $data['amount']);
            }

            $parent = BankTransaction::create($data);
            if (! empty($validated['splits'])) {
                TransactionSplits::saveParts($parent, $validated['splits']);
            }
            if ($request->hasFile('attachment')) {
                $file = $request->file('attachment');
                $path = $file->store('transaction-attachments', 'public');
                $parent['attachment_path'] = $path;
                $parent['attachment_name'] = $file->getClientOriginalName();
                $parent->save();
            }
        });

        $pesan = $validated['transaction_type'] === 'credit'
            ? __('Pemasukan berhasil dicatat.')
            : __('Pengeluaran berhasil dicatat.');

        return redirect()->back()->with('success', $pesan);
    }

    /**
     * Semua kaki dari satu transfer, termasuk transaksi ini sendiri; null bila bukan transfer.
     *
     * Pasangan ditentukan `transfer_group_id` (ULID). `reference_number` hanya dipakai sebagai
     * cadangan untuk baris warisan yang belum sempat dibackfill — dan itu memang masih ambigu
     * bila dua transfer lama lahir di detik yang sama.
     *
     * @return Builder<BankTransaction>|null
     */
    private function kakiTransfer(BankTransaction $bankTransaction)
    {
        TransactionAccess::checkTransfers([$bankTransaction]);
        if ($bankTransaction->transfer_group_id !== null) {
            return BankTransaction::where('transfer_group_id', $bankTransaction->transfer_group_id);
        }

        if (! $bankTransaction->reference_number || ! str_starts_with($bankTransaction->reference_number, 'TRF')) {
            return null;
        }

        /*
         * Cadangan untuk transfer LAMA, dari sebelum transfer_group_id ada.
         *
         * Awalan "TRF" saja TIDAK cukup menandai kaki transfer: Nomor Referensi
         * adalah teks bebas yang diketik pengguna. QC 2026-11-03 membuktikan
         * akibatnya — tiga biaya kantor biasa yang kebetulan diberi referensi
         * berawalan "TRF" ikut terhapus semuanya saat satu dihapus.
         *
         * Jadi pasangan hanya diakui bila bentuknya memang bentuk transfer, dan
         * syaratnya sengaja ketat: TEPAT dua baris, satu kredit satu debit,
         * nominal sama, tanggal sama. Tiga biaya debit tidak lolos; transfer lama
         * yang asli lolos. Kalau ragu, JANGAN pasangkan — menebak di sini berarti
         * menghapus baris yang bukan pasangannya, dan itu tidak bisa dibatalkan.
         */
        $sekelompok = BankTransaction::where('reference_number', $bankTransaction->reference_number)
            ->whereNull('transfer_group_id');

        $baris = (clone $sekelompok)->get(['transaction_type', 'amount', 'transaction_date']);

        $berbentukTransfer = $baris->count() === 2
            && $baris->pluck('transaction_type')->sort()->values()->all() === ['credit', 'debit']
            && $baris->pluck('amount')->unique()->count() === 1
            && $baris->pluck('transaction_date')->map(
                fn ($t) => $t instanceof \DateTimeInterface ? $t->format('Y-m-d') : (string) $t
            )->unique()->count() === 1;

        return $berbentukTransfer ? $sekelompok : null;
    }

    /**
     * Update a transaction. Kaki transfer: tanggal, keterangan, jumlah dan biaya admin diubah pada
     * KEDUA kaki sekaligus (rekening asal/tujuan tetap).
     */
    public function update(UpdateBankTransactionRequest $request, BankTransaction $bankTransaction): RedirectResponse
    {
        $kaki = $this->kakiTransfer($bankTransaction);

        $validated = $request->validated();

        if ($kaki !== null) {
            $this->perbaruiTransfer($kaki->get(), $validated, $request->user()->id);

            return redirect()->back()->with('success', __('Transaksi berhasil diperbarui'));
        }

        $data = [
            'transaction_date' => $validated['transaction_date'],
            'description' => $validated['description'],
            'amount' => $validated['amount'] ?? $bankTransaction->amount,
            'category_id' => $validated['category_id'] ?? $bankTransaction->category_id,
            'reference_number' => $validated['reference_number'] ?? null,
        ];

        DB::transaction(function () use ($request, $data, $bankTransaction) {
            $bankTransaction = BankTransaction::query()->lockForUpdate()->findOrFail($bankTransaction->id);
            $allocated = (int) $bankTransaction->splits()->sum('amount');
            if ($allocated) {
                $bankTransaction->reference_number = $data['reference_number'];
                TransactionSplits::checkParent($bankTransaction, $allocated, (int) $data['category_id'], (int) $data['amount']);
            }
            if ($bankTransaction->transaction_type === 'credit') {
                PeriksaPenerimaan::cek($request, $bankTransaction->bank_account_id, $data['amount'], lama: $bankTransaction);
            }

            if ($request->boolean('remove_attachment')) {
                if ($bankTransaction->attachment_path) {
                    Storage::disk('public')->delete($bankTransaction->attachment_path);
                }
                $data['attachment_path'] = null;
                $data['attachment_name'] = null;
            } elseif ($request->hasFile('attachment')) {
                if ($bankTransaction->attachment_path) {
                    Storage::disk('public')->delete($bankTransaction->attachment_path);
                }
                $file = $request->file('attachment');
                $data['attachment_path'] = $file->store('transaction-attachments', 'public');
                $data['attachment_name'] = $file->getClientOriginalName();
            }

            if ((int) $data['category_id'] !== (int) $bankTransaction->category_id) {
                $data['category_corrected'] = true;
            }
            $bankTransaction->update($data);
        });

        return redirect()->back()->with('success', __('Transaksi berhasil diperbarui'));
    }

    /**
     * Ubah satu transfer: tanggal & keterangan di kedua kaki (pola deskripsi sama dengan transfer()),
     * dan bila jumlah/biaya admin berubah, nominal kedua kaki — kaki masuk (tujuan) = jumlah, kaki
     * keluar (asal) = jumlah + biaya admin. Nominal hanya bisa diubah bila pasangannya lengkap
     * (tepat satu kaki keluar + satu kaki masuk); tanpa itu 422, sementara tanggal & keterangan
     * tetap boleh. Model disimpan satu per satu supaya `updated_by` terisi (MencatatPengguna).
     *
     * @param  Collection<int, BankTransaction>  $kaki
     * @param  array<string, mixed>  $validated
     */
    private function perbaruiTransfer(Collection $kaki, array $validated, int $penggunaId): void
    {
        $masuk = $kaki->firstWhere('transaction_type', 'credit');
        $keluar = $kaki->firstWhere('transaction_type', 'debit');
        $lengkap = $kaki->count() === 2 && $masuk !== null && $keluar !== null;

        $jumlah = isset($validated['amount']) ? (int) $validated['amount'] : null;
        $biayaAdmin = $lengkap
            ? (int) ($validated['admin_fee'] ?? max(0, $keluar->amount - $masuk->amount))
            : (int) ($validated['admin_fee'] ?? 0);

        $nominalBerubah = $jumlah !== null && ($lengkap
            ? $masuk->amount !== $jumlah || $keluar->amount !== $jumlah + $biayaAdmin
            : $biayaAdmin > 0 || $kaki->doesntContain(fn (BankTransaction $k): bool => $k->amount === $jumlah));

        if ($nominalBerubah && ! $lengkap) {
            throw ValidationException::withMessages([
                'amount' => __('Jumlah transfer tidak bisa diubah karena pasangan transfernya tidak lengkap. Hapus lalu catat ulang transfernya.'),
            ]);
        }

        $inti = preg_replace('/^(Transfer masuk|Transfer \+ Admin Fee) - /u', '', (string) $validated['description']);

        DB::transaction(function () use ($kaki, $validated, $inti, $nominalBerubah, $jumlah, $biayaAdmin): void {
            foreach ($kaki as $leg) {
                $leg->transaction_date = $validated['transaction_date'];
                $leg->description = ($leg->transaction_type === 'credit' ? 'Transfer masuk - ' : 'Transfer + Admin Fee - ').$inti;

                if ($nominalBerubah) {
                    $leg->amount = $leg->transaction_type === 'credit' ? $jumlah : $jumlah + $biayaAdmin;
                }

                $leg->save();
            }
        });
    }

    /**
     * Delete a transaction. Handles transfer pairs (TRF reference).
     */
    public function destroy(BankTransaction $bankTransaction): RedirectResponse
    {
        // Pokok utang/piutang dicatat & dikelola modul Utang/Piutang: hanya-lihat di sini.
        $kunci = $bankTransaction->moduleLockMessage();
        abort_if($kunci !== null, 403, (string) $kunci);

        Gate::authorize($bankTransaction->abilityFor('delete'));

        $kaki = $this->kakiTransfer($bankTransaction);

        if ($kaki !== null) {
            // Kaki pasangan ikut dihapus. Iterasi, bukan mass-delete — hook `deleting`
            // yang membuang berkas lampiran tidak berjalan pada mass-delete.
            foreach ($kaki->get() as $trx) {
                $trx->delete();
            }
        } else {
            $bankTransaction->delete();
        }

        return redirect()->back()->with('success', __('Transaksi berhasil dihapus.'));
    }

    /**
     * Bulk-delete transactions. Handles transfer pairs.
     */
    public function bulkDestroy(BulkDestroyBankTransactionRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $transactions = BankTransaction::whereIn('id', $validated['ids'])->get();

        abort_if($transactions->count() !== count(array_unique($validated['ids'])), 403);
        TransactionAccess::checkTransfers($transactions);

        $isKakiWarisan = fn ($t) => $t->transfer_group_id === null
            && $t->reference_number
            && str_starts_with($t->reference_number, 'TRF');

        $groupIds = $transactions->pluck('transfer_group_id')->filter()->unique()->values()->all();

        // Iterasi, BUKAN mass-delete: hook `deleting` yang membuang berkas lampiran
        // tidak berjalan pada mass-delete, sehingga berkasnya jadi yatim di disk.
        if (! empty($groupIds)) {
            foreach (BankTransaction::whereIn('transfer_group_id', $groupIds)->get() as $trx) {
                $trx->delete();
            }
        }

        $refsWarisan = $transactions->filter($isKakiWarisan)
            ->pluck('reference_number')
            ->unique()
            ->values()
            ->all();

        if (! empty($refsWarisan)) {
            foreach (BankTransaction::whereIn('reference_number', $refsWarisan)->whereNull('transfer_group_id')->get() as $trx) {
                $trx->delete();
            }
        }

        $nonTransferIds = $transactions
            ->filter(fn ($t) => $t->transfer_group_id === null && ! $isKakiWarisan($t))
            ->pluck('id')
            ->all();

        if (! empty($nonTransferIds)) {
            foreach (BankTransaction::whereIn('id', $nonTransferIds)->get() as $trx) {
                $trx->delete();
            }
        }

        return redirect()->back()->with('success', __(':count transaksi berhasil dihapus', ['count' => count($validated['ids'])]));
    }

    /**
     * Transfer between two accounts. Creates a debit + credit pair sharing a TRF reference.
     */
    public function transfer(TransferBankTransactionRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        // ULID adalah penanda pasangan yang sesungguhnya; `reference_number` tinggal label
        // yang dibaca manusia, dan tidak lagi dipakai untuk mencocokkan kaki transfer.
        $groupId = (string) Str::ulid();
        $refNumber = 'TRF'.Carbon::parse($validated['transfer_date'])->format('Ymd').'-'.substr($groupId, -6);
        $totalDebit = $validated['amount'] + $validated['admin_fee'];

        $attachmentPath = null;
        $attachmentName = null;
        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $attachmentPath = $file->store('bank-transactions', 'public');
            $attachmentName = $file->getClientOriginalName();
        }

        DB::transaction(function () use ($validated, $totalDebit, $refNumber, $groupId, $attachmentPath, $attachmentName) {
            BankTransaction::create([
                'bank_account_id' => $validated['from_account_id'],
                'category_id' => $validated['category_id'],
                'amount' => $totalDebit,
                'transaction_date' => $validated['transfer_date'],
                'transaction_type' => 'debit',
                'description' => 'Transfer + Admin Fee - '.$validated['description'],
                'reference_number' => $refNumber,
                'transfer_group_id' => $groupId,
                'attachment_path' => $attachmentPath,
                'attachment_name' => $attachmentName,
            ]);

            BankTransaction::create([
                'bank_account_id' => $validated['to_account_id'],
                'category_id' => $validated['category_id'],
                'amount' => $validated['amount'],
                'transaction_date' => $validated['transfer_date'],
                'transaction_type' => 'credit',
                'description' => 'Transfer masuk - '.$validated['description'],
                'reference_number' => $refNumber,
                'transfer_group_id' => $groupId,
                'attachment_path' => $attachmentPath,
                'attachment_name' => $attachmentName,
            ]);
        });

        return redirect()->back()->with('success', __('Transfer berhasil dicatat.'));
    }

    /**
     * Catat penyesuaian saldo: pengguna mengisi saldo SEHARUSNYA per tanggal (menurut rekening
     * koran / hitung fisik kas); server menghitung ulang selisihnya dari saldo tercatat per tanggal
     * itu dan menyimpan satu baris berkategori Penyesuaian Saldo — kredit bila saldo kurang dari
     * seharusnya, debit bila berlebih. Selisih kiriman klien tidak dipakai. Tidak masuk Laba Rugi.
     */
    public function storeAdjustment(StoreAdjustmentRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $selisih = $this->selisihPenyesuaian(
            (int) $validated['bank_account_id'],
            $validated['adjustment_date'],
            (int) $validated['expected_balance'],
        );

        $data = [
            'bank_account_id' => $validated['bank_account_id'],
            'category_id' => TransactionCategory::penyesuaianSaldo()->id,
            'amount' => abs($selisih),
            'transaction_date' => $validated['adjustment_date'],
            'transaction_type' => $selisih > 0 ? 'credit' : 'debit',
            'description' => $validated['description'],
        ];

        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $data['attachment_path'] = $file->store('bank-transactions', 'public');
            $data['attachment_name'] = $file->getClientOriginalName();
        }

        BankTransaction::create($data);

        return redirect()->back()->with('success', __('Penyesuaian saldo berhasil dicatat.'));
    }

    /**
     * Ubah penyesuaian saldo: selisih dihitung ulang dari saldo seharusnya baru, TANPA menghitung
     * baris penyesuaian ini sendiri. Rekening & kategori tetap (penyesuaian lama berkategori buatan
     * pengguna tetap memakai kategorinya).
     */
    public function updateAdjustment(UpdateAdjustmentRequest $request, BankTransaction $bankTransaction): RedirectResponse
    {
        $validated = $request->validated();

        $selisih = $this->selisihPenyesuaian(
            $bankTransaction->bank_account_id,
            $validated['adjustment_date'],
            (int) $validated['expected_balance'],
            $bankTransaction->id,
        );

        $data = [
            'amount' => abs($selisih),
            'transaction_type' => $selisih > 0 ? 'credit' : 'debit',
            'transaction_date' => $validated['adjustment_date'],
            'description' => $validated['description'],
        ];

        if ($request->boolean('remove_attachment') || $request->hasFile('attachment')) {
            if ($bankTransaction->attachment_path) {
                Storage::disk('public')->delete($bankTransaction->attachment_path);
            }
            $data['attachment_path'] = null;
            $data['attachment_name'] = null;
        }

        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $data['attachment_path'] = $file->store('bank-transactions', 'public');
            $data['attachment_name'] = $file->getClientOriginalName();
        }

        $bankTransaction->update($data);

        return redirect()->back()->with('success', __('Penyesuaian saldo berhasil diperbarui.'));
    }

    /**
     * Selisih penyesuaian = saldo seharusnya − saldo tercatat per akhir tanggal itu
     * (BankAccount::balanceAsOf, satu rumus saldo). Selisih nol ditolak 422.
     */
    private function selisihPenyesuaian(int $rekeningId, string $tanggal, int $saldoSeharusnya, ?int $kecualikanTransaksiId = null): int
    {
        $tanggal = Carbon::parse($tanggal)->toDateString();
        $selisih = $saldoSeharusnya - BankAccount::balanceAsOf($rekeningId, $tanggal, $kecualikanTransaksiId);

        if ($selisih === 0) {
            throw ValidationException::withMessages([
                'expected_balance' => __('Saldo seharusnya sama dengan saldo tercatat, jadi tidak ada selisih untuk disesuaikan.'),
            ]);
        }

        return $selisih;
    }
}
