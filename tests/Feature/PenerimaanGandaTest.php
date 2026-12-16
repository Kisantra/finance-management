<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\TransactionCategory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Permission;
use Tests\TestCase;

class PenerimaanGandaTest extends TestCase
{
    use RefreshDatabase;

    private BankAccount $akun;

    private Invoice $invoice;

    private array $bayar;

    private array $kredit;

    private string $url;

    protected function setUp(): void
    {
        parent::setUp();
        $user = User::factory()->create();
        foreach (['view invoices', 'create invoices', 'edit invoices', 'create income', 'edit income', 'create expense'] as $izin) {
            $user->givePermissionTo(Permission::firstOrCreate(['name' => $izin]));
        }
        $this->actingAs($user);
        $this->akun = BankAccount::factory()->create(['initial_balance' => 0]);
        $this->invoice = Invoice::factory()->sent()->create(['total_amount' => 10000000]);
        $this->url = "/invoices/{$this->invoice->id}/payments";
        $this->bayar = [
            'payment_date' => '2026-04-30', 'payment_method' => 'bank_transfer',
            'amount' => 1000000, 'bank_account_id' => $this->akun->id,
        ];
        $this->kredit = [
            'transaction_date' => '2026-04-29', 'transaction_type' => 'credit',
            'amount' => 1000000, 'bank_account_id' => $this->akun->id,
            'category_id' => TransactionCategory::create(['type' => 'income', 'label' => 'Pendapatan'])->id,
            'description' => 'Setoran contoh',
        ];
    }

    public function test_pembayaran_mencegah_kredit_sehari_sebelumnya_sebelum_unggah(): void
    {
        Storage::fake('public');
        $this->postJson($this->url, $this->bayar)->assertOk();
        $this->post('/bank-transactions', $this->kredit + ['attachment' => UploadedFile::fake()->create('bukti.pdf')])
            ->assertSessionHasErrors(['penerimaan', 'konfirmasi_penerimaan']);
        $this->assertDatabaseCount('bank_transactions', 0);
        $this->assertSame([], Storage::disk('public')->allFiles());
        $this->assertEquals(1000000, $this->akun->fresh()->balance);
    }

    public function test_kredit_mencegah_pembayaran_dan_token_basi_atau_palsu_ditolak(): void
    {
        $this->post('/bank-transactions', $this->kredit)->assertSessionHasNoErrors();
        $token = $this->postJson($this->url, $this->bayar)->assertUnprocessable()
            ->assertJsonValidationErrors('penerimaan')->json('errors.konfirmasi_penerimaan.0');
        $konfirmasi = $this->bayar + ['konfirmasi_penerimaan' => $token];
        $this->postJson($this->url, $this->bayar + ['konfirmasi_penerimaan' => '1'])->assertUnprocessable();
        $this->postJson($this->url, $konfirmasi + ['reference_number' => 'LAIN'])->assertUnprocessable();
        BankTransaction::create(array_merge($this->kredit, ['transaction_date' => '2026-04-30']));
        $baru = $this->postJson($this->url, $konfirmasi)->assertUnprocessable();
        $this->assertMatchesRegularExpression('~30/04/2026.*29/04/2026~', $baru->json('errors.penerimaan.0'));
        $this->assertDatabaseCount('payments', 0);
        $this->postJson($this->url, $this->bayar + ['konfirmasi_penerimaan' => $baru->json('errors.konfirmasi_penerimaan.0')])->assertOk();
        $this->assertEquals(3000000, $this->akun->fresh()->balance);
    }

    public function test_pembayaran_ulang_perlu_konfirmasi_dan_token_tidak_bisa_dipakai_ulang(): void
    {
        $this->postJson($this->url, $this->bayar)->assertOk();
        $token = $this->postJson($this->url, $this->bayar)->assertUnprocessable()->json('errors.konfirmasi_penerimaan.0');
        $data = $this->bayar + ['konfirmasi_penerimaan' => $token];
        $this->postJson($this->url, $data)->assertOk();
        $this->postJson($this->url, $data)->assertUnprocessable();
        $this->assertDatabaseCount('payments', 2);
        $this->postJson('/payments/'.Payment::first()->id, $this->bayar + ['reference_number' => 'Koreksi'])->assertOk();
    }

    public function test_dua_kredit_berbeda_dengan_rekening_tanggal_dan_nominal_sama(): void
    {
        $this->post('/bank-transactions', $this->kredit)->assertSessionHasNoErrors();
        $this->post('/bank-transactions', $this->kredit)->assertSessionHasErrors('penerimaan');
        $token = session('errors')->first('konfirmasi_penerimaan');
        $this->post('/bank-transactions', $this->kredit + ['konfirmasi_penerimaan' => $token])->assertSessionHasNoErrors();
        $this->assertEquals(2000000, $this->akun->fresh()->balance);
    }

    public function test_dp_terbagi_dan_satu_transfer_untuk_beberapa_invoice(): void
    {
        $lain = Invoice::factory()->sent()->create(['total_amount' => 1000000]);
        $this->postJson($this->url, $this->bayar)->assertOk();
        $this->postJson("/invoices/{$lain->id}/payments", $this->bayar)->assertOk();
        $this->post('/bank-transactions', array_merge($this->kredit, ['amount' => 500000, 'transaction_date' => '2026-04-30']))->assertSessionHasNoErrors();
        $this->assertEquals(2500000, $this->akun->fresh()->balance);
    }

    public function test_batas_tiga_hari_dan_ubah_penerimaan(): void
    {
        $this->postJson($this->url, $this->bayar)->assertOk();
        foreach (['2026-04-27', '2026-05-03'] as $tanggal) {
            $this->postJson('/bank-transactions', array_merge($this->kredit, ['transaction_date' => $tanggal]))
                ->assertJsonValidationErrors('penerimaan');
        }
        $this->post('/bank-transactions', array_merge($this->kredit, ['transaction_date' => '2026-05-04']))->assertSessionHasNoErrors();
        $this->putJson('/bank-transactions/'.BankTransaction::first()->id, $this->kredit)->assertJsonValidationErrors('penerimaan');
        $this->postJson('/payments/'.Payment::first()->id, array_merge($this->bayar, ['payment_date' => '2026-05-01']))
            ->assertJsonValidationErrors('penerimaan');
    }

    public function test_kandidat_dihapus_membatalkan_konfirmasi(): void
    {
        $kredit = BankTransaction::create($this->kredit);
        $token = $this->postJson($this->url, $this->bayar)->assertUnprocessable()->json('errors.konfirmasi_penerimaan.0');
        $kredit->delete();
        $this->postJson($this->url, $this->bayar + ['konfirmasi_penerimaan' => $token])
            ->assertJsonValidationErrors('payment_date');
        $this->assertDatabaseCount('payments', 0);
        $this->postJson($this->url, $this->bayar)->assertOk();
    }

    public function test_rekening_lain_debit_transfer_dan_penyesuaian_tidak_memicu_peringatan(): void
    {
        BankTransaction::create(array_merge($this->kredit, ['bank_account_id' => BankAccount::factory()->create()->id]));
        BankTransaction::create(array_merge($this->kredit, ['transaction_type' => 'debit']));
        foreach (['transfer', 'adjustment'] as $jenis) {
            $kategori = TransactionCategory::create(['type' => $jenis, 'label' => $jenis]);
            BankTransaction::create(array_merge($this->kredit, ['category_id' => $kategori->id]));
        }
        $this->postJson($this->url, $this->bayar)->assertOk();
    }

    public function test_kurs_saat_diterima_menentukan_nominal_pembanding(): void
    {
        $this->invoice->update(['currency' => 'USD', 'total_foreign' => 500, 'exchange_rate' => 16500]);
        BankTransaction::create($this->kredit);
        $data = $this->bayar;
        unset($data['amount']);
        $data['foreign_amount'] = '62.50';
        $data['exchange_rate'] = '16000';
        $this->postJson($this->url, $data)->assertJsonValidationErrors('penerimaan');
    }
}
