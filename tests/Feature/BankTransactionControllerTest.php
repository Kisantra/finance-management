<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\TransactionCategory;
use App\Models\User;
use App\Services\ProfitLossService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class BankTransactionControllerTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected BankAccount $account;

    protected TransactionCategory $category;

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $permissions = [
            'view bank-accounts',
            'view income', 'create income', 'edit income', 'delete income',
            'view expense', 'create expense', 'edit expense', 'delete expense',
            'view transfer', 'create transfer', 'edit transfer', 'delete transfer',
        ];
        foreach ($permissions as $perm) {
            Permission::firstOrCreate(['name' => $perm]);
        }

        $adminRole = Role::firstOrCreate(['name' => 'admin']);
        $adminRole->syncPermissions($permissions);

        $this->admin = User::factory()->create();
        $this->admin->assignRole('admin');

        $this->account = BankAccount::factory()->create(['initial_balance' => 0]);
        $this->category = TransactionCategory::create(['type' => 'income', 'label' => 'Pendapatan']);
    }

    public function test_rincian_bertahap_tidak_menggandakan_saldo_dan_jurnal(): void
    {
        $this->actingAs($this->admin);
        $base = TransactionCategory::create(['label' => 'Umum', 'type' => 'expense', 'pl_group' => 'opex']);
        $category = TransactionCategory::create(['label' => 'Kertas', 'type' => 'expense', 'pl_group' => 'cogs']);
        $part = ['amount' => 3500000, 'category_id' => $category->id, 'description' => 'Kertas warna'];
        $data = ['transaction_date' => '2026-12-01', 'transaction_type' => 'debit', 'bank_account_id' => $this->account->id,
            'description' => 'Ops kantor', 'category_id' => $base->id, 'amount' => 5000000];
        $this->postJson('/bank-transactions', $data + ['splits' => [$part, $part]])->assertUnprocessable();
        $this->assertDatabaseCount('bank_transactions', 0);
        $this->post('/bank-transactions', $data + ['splits' => [$part]])->assertSessionHasNoErrors();
        $tx = BankTransaction::sole();
        $url = '/bank-transactions/'.$tx->id.'/splits';
        $this->assertSame(-5000000, (int) $this->account->refresh()->balance);
        $this->assertSame(3500000, $tx->splits()->sole()->amount);
        $this->get('/cash-flow/expenses?unfinished=1&search=warna')->assertInertia(fn ($page) => $page
            ->where('rows.0.splits.0.description', 'Kertas warna')->where('stats.total_amount', 5000000));
        $this->get('/cash-flow/all?categories='.$category->id)->assertInertia(fn ($page) => $page->has('rows', 1)->has('rows.0.journal', 3));
        $report = fn () => app(ProfitLossService::class)->generate(Carbon::parse('2026-12-01'), Carbon::parse('2026-12-31'));
        $pl = $report();
        $this->assertSame(1500000, $pl['opex']['total']);
        $this->assertSame(3500000, $pl['cogs']['total']);
        $this->postJson($url, $part)->assertUnprocessable();
        $this->putJson('/bank-transactions/'.$tx->id, array_replace($data, ['amount' => 3000000]))->assertUnprocessable();
        $part['amount'] = 1500000;
        $this->postJson($url, array_replace($part, ['category_id' => $this->category->id]))->assertUnprocessable();
        $this->postJson($url, $part)->assertNoContent();
        $this->get('/cash-flow/expenses?unfinished=1')->assertInertia(fn ($page) => $page->has('rows', 0));
        $this->get('/cash-flow/expenses?categories='.$base->id)->assertInertia(fn ($page) => $page->has('rows', 0));
        $this->assertSame(0, $report()['opex']['total']);
        $this->assertSame(5000000, $report()['cogs']['total']);
        $this->assertSame($base->id, $tx->refresh()->category_id);
        $id = $tx->splits()->latest('id')->first()->id;
        $this->postJson($url.'/'.$id, array_replace($part, ['amount' => 1000000]))->assertNoContent();
        $this->assertSame(500000, $report()['opex']['total']);
        $this->deleteJson($url.'/'.$id)->assertNoContent();
        $this->getJson($url.'/history')->assertJsonCount(4, 'events');
        $this->assertDatabaseCount('bank_transactions', 1);
        $this->assertSame(-5000000, (int) $this->account->refresh()->balance);
        $tx->delete();
        $this->assertDatabaseCount('bank_transaction_splits', 0);
    }

    public function test_rincian_pemasukan_dibatasi_izin_dan_transaksi_asal(): void
    {
        $this->actingAs($this->admin);
        $data = ['transaction_date' => '2026-12-01', 'transaction_type' => 'credit', 'bank_account_id' => $this->account->id,
            'description' => 'Jasa', 'category_id' => $this->category->id, 'amount' => 1000000];
        $a = BankTransaction::create($data);
        $b = BankTransaction::create($data);
        $url = '/bank-transactions/'.$a->id.'/splits';
        $part = ['description' => 'Desain', 'amount' => 250000, 'category_id' => $this->category->id];
        Storage::fake('local');
        $this->post($url, $part + ['attachment' => UploadedFile::fake()->create('bukti.pdf', 10, 'application/pdf')])->assertNoContent();
        $id = $a->splits()->sole()->id;
        $this->get($url.'/'.$id.'/attachment')->assertDownload('bukti.pdf');
        $this->get('/bank-transactions/'.$b->id.'/splits/'.$id.'/attachment')->assertNotFound();
        $this->actingAs(User::factory()->create())->getJson($url.'/'.$id.'/attachment')->assertForbidden();
        $this->getJson($url.'/history')->assertForbidden();
        $this->actingAs($this->admin);
        $this->deleteJson('/bank-transactions/'.$b->id.'/splits/'.$id)->assertNotFound();
        $this->get('/cash-flow/income?unfinished=1')->assertInertia(fn ($page) => $page->has('rows', 1)->where('rows.0.splits.0.amount', 250000));
        $reader = User::factory()->create();
        $reader->givePermissionTo('view income');
        $this->actingAs($reader)->postJson($url, $part)->assertForbidden();
        $this->deleteJson($url.'/'.$id)->assertForbidden();
        $this->assertDatabaseCount('bank_transaction_splits', 1);
    }

    public function test_store_credit_transaction_increases_balance(): void
    {
        $initial = $this->account->balance;

        $this->actingAs($this->admin)->post('/bank-transactions', [
            'bank_account_id' => $this->account->id,
            'category_id' => $this->category->id,
            'amount' => 1000000,
            'transaction_date' => '2026-03-10',
            'transaction_type' => 'credit',
            'description' => 'Penerimaan pembayaran klien',
        ]);

        $this->assertDatabaseHas('bank_transactions', [
            'bank_account_id' => $this->account->id,
            'amount' => 1000000,
            'transaction_type' => 'credit',
        ]);

        $this->assertSame($initial + 1000000, $this->account->fresh()->balance);
    }

    public function test_store_debit_transaction_decreases_balance(): void
    {
        $creditCat = TransactionCategory::create(['type' => 'expense', 'label' => 'Pengeluaran']);
        $this->account->transactions()->create([
            'category_id' => $creditCat->id,
            'amount' => 2000000,
            'transaction_date' => '2026-03-01',
            'transaction_type' => 'credit',
            'description' => 'Saldo awal',
        ]);

        $balanceBefore = $this->account->fresh()->balance;

        $this->actingAs($this->admin)->post('/bank-transactions', [
            'bank_account_id' => $this->account->id,
            'category_id' => $creditCat->id,
            'amount' => 500000,
            'transaction_date' => '2026-03-10',
            'transaction_type' => 'debit',
            'description' => 'Biaya operasional',
        ]);

        $this->assertSame($balanceBefore - 500000, $this->account->fresh()->balance);
    }

    public function test_store_is_forbidden_without_feature_permission(): void
    {
        $noPermUser = User::factory()->create();

        $this->actingAs($noPermUser)->post('/bank-transactions', [
            'bank_account_id' => $this->account->id,
            'category_id' => $this->category->id,
            'amount' => 100000,
            'transaction_date' => '2026-03-10',
            'transaction_type' => 'credit',
            'description' => 'Unauthorized',
        ])->assertForbidden();

        $this->assertDatabaseMissing('bank_transactions', ['description' => 'Unauthorized']);
    }

    public function test_store_validates_required_fields(): void
    {
        $this->actingAs($this->admin)
            ->postJson('/bank-transactions', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['bank_account_id', 'category_id', 'amount', 'transaction_date', 'transaction_type', 'description']);
    }

    public function test_destroy_deletes_transaction(): void
    {
        $tx = BankTransaction::factory()->create([
            'bank_account_id' => $this->account->id,
            'transaction_type' => 'credit',
        ]);

        $this->actingAs($this->admin)->delete("/bank-transactions/{$tx->id}");

        $this->assertDatabaseMissing('bank_transactions', ['id' => $tx->id]);
    }

    /**
     * Nomor Referensi adalah teks bebas. Awalan "TRF" di dalamnya BUKAN tanda
     * bahwa baris itu kaki transfer.
     *
     * Cadangan pemasangan untuk transfer lama (sebelum transfer_group_id ada)
     * dulu memasangkan apa pun yang referensinya berawalan "TRF". QC 2026-11-03
     * membuktikan akibatnya: tiga biaya kantor biasa yang kebetulan diberi
     * referensi seperti itu TERHAPUS SEMUA saat salah satunya dihapus.
     *
     * Tiga baris debit bernominal berbeda jelas bukan transfer — sepasang
     * transfer selalu tepat dua baris, satu kredit satu debit, nominal dan
     * tanggal sama.
     */
    public function test_menghapus_biaya_biasa_berawalan_tr_f_tidak_menyeret_baris_lain(): void
    {
        $biaya = collect([250_000, 310_000, 480_000])->map(fn (int $nominal) => BankTransaction::factory()->create([
            'bank_account_id' => $this->account->id,
            'transaction_type' => 'debit',
            'amount' => $nominal,
            'transaction_date' => '2026-03-10',
            'reference_number' => 'TRF-KANTOR-2026',
        ]));

        $this->actingAs($this->admin)->delete("/bank-transactions/{$biaya[0]->id}");

        $this->assertDatabaseMissing('bank_transactions', ['id' => $biaya[0]->id]);

        foreach ([$biaya[1], $biaya[2]] as $selamat) {
            // assertNotNull, bukan assertDatabaseHas: argumen ketiga
            // assertDatabaseHas adalah nama KONEKSI, bukan pesan kegagalan.
            $this->assertNotNull(
                BankTransaction::find($selamat->id),
                'Biaya lain dengan Nomor Referensi yang sama ikut terhapus. Awalan "TRF" pada '
                .'teks bebas bukan penanda kaki transfer.'
            );
        }
    }

    public function test_transfer_creates_debit_and_credit_pair(): void
    {
        $fromAccount = BankAccount::factory()->create(['initial_balance' => 0]);
        $toAccount = BankAccount::factory()->create(['initial_balance' => 0]);
        $transferCat = TransactionCategory::create(['type' => 'transfer', 'label' => 'Transfer Internal']);

        $fromAccount->transactions()->create([
            'category_id' => $transferCat->id,
            'amount' => 5000000,
            'transaction_date' => '2026-03-01',
            'transaction_type' => 'credit',
            'description' => 'Saldo awal from',
        ]);

        $fromBefore = $fromAccount->fresh()->balance;
        $toBefore = $toAccount->fresh()->balance;

        $this->actingAs($this->admin)->post('/bank-transactions/transfer', [
            'from_account_id' => $fromAccount->id,
            'to_account_id' => $toAccount->id,
            'category_id' => $transferCat->id,
            'amount' => 1000000,
            'admin_fee' => 10000,
            'description' => 'Transfer ke kas',
            'transfer_date' => '2026-03-10',
        ]);

        $this->assertSame($fromBefore - 1010000, $fromAccount->fresh()->balance);
        $this->assertSame($toBefore + 1000000, $toAccount->fresh()->balance);

        $this->assertDatabaseHas('bank_transactions', [
            'bank_account_id' => $fromAccount->id,
            'amount' => 1010000,
            'transaction_type' => 'debit',
        ]);

        $this->assertDatabaseHas('bank_transactions', [
            'bank_account_id' => $toAccount->id,
            'amount' => 1000000,
            'transaction_type' => 'credit',
        ]);
    }

    public function test_transfer_requires_different_accounts(): void
    {
        $cat = TransactionCategory::create(['type' => 'transfer', 'label' => 'TRF']);

        $this->actingAs($this->admin)
            ->postJson('/bank-transactions/transfer', [
                'from_account_id' => $this->account->id,
                'to_account_id' => $this->account->id,
                'category_id' => $cat->id,
                'amount' => 100000,
                'admin_fee' => 0,
                'description' => 'Same account transfer',
                'transfer_date' => '2026-03-10',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('from_account_id');
    }

    /**
     * Dua transfer yang dibuat dalam detik yang sama dulu berbagi `reference_number`
     * ('TRF'.time() beresolusi detik), sehingga menghapus salah satunya ikut menghapus
     * kedua kaki transfer yang lain dan menggeser saldo tanpa jejak.
     */
    public function test_menghapus_transfer_tidak_menyentuh_transfer_lain_di_detik_yang_sama(): void
    {
        [$a, $b, $c, $d] = BankAccount::factory()->count(4)->create(['initial_balance' => 10000000]);
        $cat = TransactionCategory::create(['type' => 'transfer', 'label' => 'Transfer Internal']);

        $kirim = fn (BankAccount $dari, BankAccount $ke, int $nominal) => $this->actingAs($this->admin)
            ->post('/bank-transactions/transfer', [
                'from_account_id' => $dari->id,
                'to_account_id' => $ke->id,
                'category_id' => $cat->id,
                'amount' => $nominal,
                'admin_fee' => 0,
                'description' => 'Transfer '.$nominal,
                'transfer_date' => '2026-03-10',
            ]);

        $kirim($a, $b, 1000000);
        $kirim($c, $d, 7000000);

        $pertama = BankTransaction::where('bank_account_id', $a->id)->sole();
        $kedua = BankTransaction::where('bank_account_id', $c->id)->sole();

        // Paksa tabrakan nomor referensi, persis seperti yang dihasilkan 'TRF'.time()
        // ketika dua transfer dibuat dalam detik yang sama.
        BankTransaction::query()->update(['reference_number' => 'TRF1772000000']);

        $this->assertNotSame($pertama->transfer_group_id, $kedua->transfer_group_id);

        $saldoC = $c->fresh()->balance;
        $saldoD = $d->fresh()->balance;

        $this->actingAs($this->admin)->delete('/bank-transactions/'.$pertama->id);

        $this->assertDatabaseMissing('bank_transactions', ['transfer_group_id' => $pertama->transfer_group_id]);
        $this->assertSame(2, BankTransaction::where('transfer_group_id', $kedua->transfer_group_id)->count());
        $this->assertSame($saldoC, $c->fresh()->balance);
        $this->assertSame($saldoD, $d->fresh()->balance);
    }

    public function test_transfer_memberi_transfer_group_id_unik_pada_kedua_kaki(): void
    {
        [$dari, $ke] = BankAccount::factory()->count(2)->create(['initial_balance' => 5000000]);
        $cat = TransactionCategory::create(['type' => 'transfer', 'label' => 'Transfer Internal']);

        $this->actingAs($this->admin)->post('/bank-transactions/transfer', [
            'from_account_id' => $dari->id,
            'to_account_id' => $ke->id,
            'category_id' => $cat->id,
            'amount' => 1000000,
            'admin_fee' => 10000,
            'description' => 'Transfer ke kas',
            'transfer_date' => '2026-03-10',
        ]);

        $kaki = BankTransaction::all();

        $this->assertCount(2, $kaki);
        $this->assertNotNull($kaki[0]->transfer_group_id);
        $this->assertSame($kaki[0]->transfer_group_id, $kaki[1]->transfer_group_id);
        $this->assertSame(26, strlen($kaki[0]->transfer_group_id));
    }

    public function test_update_via_method_spoofing_saves_category_and_attachment(): void
    {
        Storage::fake('public');

        $tx = BankTransaction::factory()->create([
            'bank_account_id' => $this->account->id,
            'category_id' => $this->category->id,
            'transaction_type' => 'debit',
            'transaction_date' => '2026-07-01',
            'description' => 'Sebelum diubah',
            'amount' => 100000,
        ]);

        $newCategory = TransactionCategory::create(['type' => 'expense', 'label' => 'Beban Maintenance']);

        $this->actingAs($this->admin)->post("/bank-transactions/{$tx->id}", [
            '_method' => 'put',
            'amount' => 673000,
            'transaction_date' => '2026-07-08',
            'description' => 'Belanja bahan wastafel',
            'category_id' => $newCategory->id,
            'attachment' => UploadedFile::fake()->image('clipboard-1783657398686.jpeg'),
        ])->assertRedirect();

        $tx->refresh();

        $this->assertSame($newCategory->id, $tx->category_id);
        $this->assertSame(673000, $tx->amount);
        $this->assertSame('2026-07-08', $tx->transaction_date->toDateString());
        $this->assertSame('Belanja bahan wastafel', $tx->description);
        $this->assertSame('clipboard-1783657398686.jpeg', $tx->attachment_name);
        Storage::disk('public')->assertExists($tx->attachment_path);
    }

    public function test_update_requires_transaction_date_not_date(): void
    {
        $tx = BankTransaction::factory()->create([
            'bank_account_id' => $this->account->id,
            'transaction_type' => 'debit',
        ]);

        $this->actingAs($this->admin)
            ->putJson("/bank-transactions/{$tx->id}", [
                'date' => '2026-07-08',
                'description' => 'Pakai key date yang salah',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['transaction_date']);
    }

    public function test_bulk_destroy_deletes_multiple_transactions(): void
    {
        $tx1 = BankTransaction::factory()->create(['bank_account_id' => $this->account->id]);
        $tx2 = BankTransaction::factory()->create(['bank_account_id' => $this->account->id]);
        $tx3 = BankTransaction::factory()->create(['bank_account_id' => $this->account->id]);

        $this->actingAs($this->admin)->post('/bank-transactions/bulk-delete', [
            'ids' => [$tx1->id, $tx2->id],
        ]);

        $this->assertDatabaseMissing('bank_transactions', ['id' => $tx1->id]);
        $this->assertDatabaseMissing('bank_transactions', ['id' => $tx2->id]);
        $this->assertDatabaseHas('bank_transactions', ['id' => $tx3->id]);
    }
}
