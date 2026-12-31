<?php

namespace App\Models;

use App\Services\JournalService;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;

class TransactionCategory extends Model
{
    use HasFactory;

    /**
     * Valid Profit & Loss groups a category can map to.
     * Only meaningful for type=income / type=expense; financing & transfer
     * are excluded from the P&L by their type.
     *
     * @var list<string>
     */
    public const PL_GROUPS = ['revenue', 'cogs', 'opex', 'other_income', 'other_expense', 'tax'];

    /** Jenis kategori yang sah untuk tiap grup L/R (cermin PL_GROUP_CONFIG di resources/js/lib/pl-groups.ts). */
    public const PL_GROUP_JENIS = [
        'revenue' => 'income',
        'other_income' => 'income',
        'cogs' => 'expense',
        'opex' => 'expense',
        'other_expense' => 'expense',
        'tax' => 'expense',
    ];

    /**
     * Kategori sistem POKOK utang/piutang → modul yang mencatatnya dan arah transaksinya.
     * Transaksi berkategori ini hanya-lihat di Arus Kas dan Kas & Bank (dikelola modulnya).
     * Bunga (EXP-INTEREST / REV-INTEREST) sengaja tidak di sini: ia beban/pendapatan biasa.
     *
     * @var array<string, array{module: 'loans'|'receivables', direction: 'credit'|'debit'}>
     */
    public const POKOK_MODUL = [
        'FIN-LOAN-IN' => ['module' => 'loans', 'direction' => 'credit'],
        'FIN-LOAN-OUT' => ['module' => 'loans', 'direction' => 'debit'],
        'FIN-RCV-OUT' => ['module' => 'receivables', 'direction' => 'debit'],
        'FIN-RCV-IN' => ['module' => 'receivables', 'direction' => 'credit'],
    ];

    /**
     * Kategori sistem penyesuaian saldo (koreksi saldo rekening menurut rekening koran / hitung fisik
     * kas): bertipe `adjustment`, tanpa grup L/R, hanya dipakai menu Transfer & Penyesuaian.
     */
    public const ADJUSTMENT_KEY = 'ADJ-BALANCE';

    public const ADJUSTMENT_LABEL = 'Penyesuaian Saldo';

    protected $fillable = [
        'type',
        'pl_group',
        'label',
        'parent_id',
    ];

    /**
     * Lookup kategori sistem berdasarkan system_key (mis. FIN-LOAN-IN).
     * system_key sengaja di luar $fillable agar tidak bisa diubah lewat form.
     */
    public static function findSystem(string $key): ?self
    {
        return static::where('system_key', $key)->first();
    }

    /**
     * Kategori sistem Penyesuaian Saldo; dibuat bila belum ada (perusahaan yang migrasinya belum
     * sempat membuatnya, atau data lama tanpa kategori sama sekali).
     */
    public static function penyesuaianSaldo(): self
    {
        return static::findSystem(self::ADJUSTMENT_KEY)
            ?? static::query()->forceCreate([
                'type' => 'adjustment',
                'label' => self::ADJUSTMENT_LABEL,
                'system_key' => self::ADJUSTMENT_KEY,
            ]);
    }

    public function isSystem(): bool
    {
        return $this->system_key !== null;
    }

    /**
     * Parent category relationship (using ID instead of code)
     */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(TransactionCategory::class, 'parent_id');
    }

    /**
     * Children categories relationship
     */
    public function children(): HasMany
    {
        return $this->hasMany(TransactionCategory::class, 'parent_id')
            ->orderBy('label');
    }

    /**
     * Bank transactions relationship
     */
    public function transactions(): HasMany
    {
        return $this->hasMany(BankTransaction::class, 'category_id');
    }

    public function splitTransactions(): HasMany
    {
        return $this->hasMany(BankTransactionSplit::class, 'category_id')
            ->whereIn('bank_transaction_id', BankTransaction::query()->select('bank_transactions.id'));
    }

    /**
     * Reimbursements relationship
     */
    public function reimbursements(): HasMany
    {
        return $this->hasMany(Reimbursement::class, 'category_id');
    }

    /**
     * Fund request items relationship
     */
    public function fundRequestItems(): HasMany
    {
        return $this->hasMany(FundRequestItem::class, 'category_id');
    }

    /**
     * Options for category pickers: parents are disabled group headers,
     * only child categories are selectable.
     *
     * Opsi yang bisa dipilih membawa `journal_account`: akun lawan di pratinjau jurnal
     * (JournalService::counterAccount), agar klien tidak menebak aturannya sendiri.
     *
     * @return array<int,array{label:string, value:int, disabled?:bool, journal_account?:string}>
     */
    public static function selectOptions(string $type): array
    {
        $options = [];
        $parents = self::whereNull('parent_id')
            ->where('type', $type)
            ->with('children')
            ->orderBy('label')
            ->get();

        foreach ($parents as $parent) {
            // Tipe disaring pada anak juga. Sebelumnya hanya induk yang disaring,
            // sehingga anak bertipe `income` tetap muncul di daftar pengeluaran
            // hanya karena induknya bertipe `expense` — pintu masuk untuk
            // transaksi yang tipenya tidak cocok dengan arahnya.
            $anak = $parent->children->where('type', $type);

            if ($anak->isEmpty()) {
                continue;
            }

            $options[] = ['label' => $parent->label, 'value' => $parent->id, 'disabled' => true];

            foreach ($anak as $child) {
                $options[] = ['label' => '↳ '.$child->label, 'value' => $child->id, 'journal_account' => JournalService::counterAccountFor($child)];
            }
        }

        return $options;
    }

    /**
     * Opsi pemilih kategori untuk Combobox (`/api/transaction-categories`): induk sebagai judul grup
     * (disabled), anak bisa dipilih. `credit`/`debit` = dialog Catat Pemasukan/Pengeluaran (ditambah
     * grup Pendanaan, selalu terakhir); tanpa `type` = filter tab transaksi Kas & Bank (juga pokok
     * utang/piutang). Saran kategori AI memilih dari opsi yang sama (SaranKategoriService).
     *
     * @return Collection<int, array<string, mixed>>
     */
    public static function opsiPemilih(?string $type): Collection
    {
        $categoryTypes = match ($type) {
            // Penyesuaian tidak ditawarkan di formulir Pemasukan/Pengeluaran: dicatat di menu
            // Transfer & Penyesuaian (saldo seharusnya per tanggal), dan server menolaknya di sini.
            'credit' => ['income', 'transfer'],
            'debit' => ['expense', 'transfer'],
            'income' => ['income'],
            'expense' => ['expense'],
            'adjustment' => ['adjustment'],
            'transfer' => ['transfer'],
            default => ['income', 'expense', 'adjustment', 'transfer'],
        };

        $options = self::whereNull('parent_id')
            ->whereIn('type', $categoryTypes)
            ->with('children')
            ->orderBy('type')
            ->orderBy('label')
            ->get()
            ->flatMap(function (self $parent): array {
                $items = [];
                $items[] = ['label' => $parent->label, 'value' => $parent->id, 'disabled' => true,
                    'can_add_child' => ! $parent->isSystem() && in_array($parent->type, ['expense', 'income'], true)];
                foreach ($parent->children as $child) {
                    // journal_account: akun lawan di pratinjau jurnal dialog Catat (JournalService).
                    $items[] = ['label' => '↳ '.$child->label, 'value' => $child->id, 'journal_account' => JournalService::counterAccountFor($child)];
                }

                return $items;
            })
            ->values();

        // Grup Pendanaan selalu TERAKHIR: dialog Catat Pemasukan/Pengeluaran (credit/debit) hanya
        // sub non-sistem; tanpa `type` (filter tab transaksi Kas & Bank) juga pokok utang/piutang.
        return match ($type) {
            'credit', 'debit' => $options->concat(self::financingOptions())->values(),
            null, '' => $options->concat(self::financingOptions(true))->values(),
            default => $options,
        };
    }

    /**
     * Grup L/R yang diwarisi subkategori baru dari induknya: hanya untuk pemasukan/pengeluaran, dan
     * hanya bila induknya sejenis dan sudah punya grup. Subkategori tanpa grup tidak masuk total Laba
     * Rugi; dulu setiap "+ Tambah" di dialog Catat menghasilkan kategori seperti itu.
     */
    public static function grupWarisan(?int $parentId, string $type): ?string
    {
        if ($parentId === null || ! in_array($type, ['income', 'expense'], true)) {
            return null;
        }

        $induk = self::query()->find($parentId, ['id', 'type', 'pl_group']);

        return $induk?->type === $type ? $induk->pl_group : null;
    }

    /**
     * Grup Pendanaan untuk pemilih kategori: induk `financing` non-sistem sebagai judul non-aktif +
     * sub non-sistemnya yang bisa dipilih. Setiap opsi bertanda `financing` agar klien memasang judul
     * bagian "Pendanaan · tidak masuk Laba Rugi" dan penanda di pemicu. Pendanaan tidak punya arah
     * tetap (setoran modal masuk, prive keluar, restitusi PPN masuk), jadi grup ini sama untuk
     * pemasukan dan pengeluaran.
     *
     * $denganPokokModul menambahkan kategori pokok utang/piutang (FIN-*) di bawah judul
     * "Dari Utang & Piutang" (value -1) — HANYA untuk filter daftar, tidak untuk formulir: transaksinya
     * dibuat modul Utang/Piutang. $arah (credit/debit) menyaring kategori pokok itu menurut arahnya.
     *
     * @return list<array{label: string, value: int, disabled?: bool, financing: true, journal_account?: string}>
     */
    public static function financingOptions(bool $denganPokokModul = false, ?string $arah = null): array
    {
        $options = [];
        $parents = self::whereNull('parent_id')
            ->where('type', 'financing')
            ->whereNull('system_key')
            ->with('children')
            ->orderBy('label')
            ->get();

        foreach ($parents as $parent) {
            $anak = $parent->children->where('type', 'financing')->whereNull('system_key');

            if ($anak->isEmpty()) {
                continue;
            }

            $options[] = ['label' => $parent->label, 'value' => $parent->id, 'disabled' => true, 'financing' => true];

            foreach ($anak as $child) {
                $options[] = ['label' => '↳ '.$child->label, 'value' => $child->id, 'financing' => true, 'journal_account' => JournalService::counterAccountFor($child)];
            }
        }

        if ($denganPokokModul) {
            $pokok = self::whereIn('system_key', array_keys(self::POKOK_MODUL))
                ->orderBy('label')
                ->get()
                ->filter(fn (self $kategori): bool => $arah === null
                    || self::POKOK_MODUL[$kategori->system_key]['direction'] === $arah);

            if ($pokok->isNotEmpty()) {
                $options[] = ['label' => __('Dari Utang & Piutang'), 'value' => -1, 'disabled' => true, 'financing' => true];

                foreach ($pokok as $kategori) {
                    $options[] = ['label' => '↳ '.$kategori->label, 'value' => $kategori->id, 'financing' => true];
                }
            }
        }

        return $options;
    }

    /**
     * Opsi kategori untuk mencatat/mengubah transaksi satu arah: kategori sejenis (`income` untuk
     * masuk, `expense` untuk keluar) lalu grup Pendanaan di urutan terakhir.
     *
     * @return list<array{label: string, value: int, disabled?: bool, financing?: true}>
     */
    public static function transactionOptions(string $type): array
    {
        return [...self::selectOptions($type), ...self::financingOptions()];
    }

    /** Modul yang mencatat transaksi berkategori ini ('loans'/'receivables'), atau null. */
    public function managingModule(): ?string
    {
        return self::POKOK_MODUL[(string) $this->system_key]['module'] ?? null;
    }

    /**
     * Scope: Get only parent categories (no parent_id)
     */
    public function scopeParents($query)
    {
        return $query->whereNull('parent_id')->orderBy('label');
    }

    /**
     * Scope: Filter by type (income/expense)
     */
    public function scopeOfType($query, string $type)
    {
        return $query->where('type', $type);
    }

    /**
     * Check if this is a parent category
     */
    public function isParent(): bool
    {
        return is_null($this->parent_id);
    }

    /**
     * Get full category path (e.g., "Parent → Child")
     */
    public function getFullPathAttribute(): string
    {
        if ($this->isParent()) {
            return $this->label;
        }

        if ($this->relationLoaded('parent') && $this->parent) {
            return $this->parent->label.' → '.$this->label;
        }

        return $this->label;
    }
}
