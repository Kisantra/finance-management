<?php

namespace Tests\Feature\Ai;

use App\Models\BankTransaction;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\TransactionCategory;
use App\Services\KesiapanDataService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * KesiapanDataService + perintah `keuangan:periksa-data` (hanya membaca).
 */
class KesiapanDataTest extends TestCase
{
    use RefreshDatabase;

    private Carbon $hariIni;

    protected function setUp(): void
    {
        parent::setUp();

        $this->hariIni = Carbon::parse('2026-12-03');
    }

    private function invoice(string $status, string $jatuhTempo, int $total): Invoice
    {
        return Invoice::factory()->create([
            'status' => $status,
            'due_date' => $jatuhTempo,
            'total_amount' => $total,
            'currency' => 'IDR',
        ]);
    }

    public function test_invoice_lewat_tempo_dikelompokkan_per_umur_dan_yang_tanpa_pembayaran_ditandai(): void
    {
        $this->invoice('sent', '2026-12-20', 1_000_000);                        // belum jatuh tempo
        $this->invoice('sent', '2026-11-20', 2_000_000);                        // 13 hari, tanpa pembayaran
        $sebagian = $this->invoice('partially_paid', '2026-09-01', 5_000_000);  // 93 hari
        Payment::factory()->create(['invoice_id' => $sebagian->id, 'amount' => 3_000_000]);
        $this->invoice('overdue', '2026-10-01', 4_000_000);                     // 63 hari, tanpa pembayaran
        $this->invoice('paid', '2026-01-01', 9_000_000);                        // lunas: tidak dihitung
        $this->invoice('draft', '2026-01-01', 9_000_000);                       // draft: tidak dihitung

        $h = app(KesiapanDataService::class)->periksa($this->hariIni);

        $this->assertSame(['jumlah' => 4, 'sisa' => 9_000_000], $h['invoice_belum_dibayar']);
        $this->assertSame(3, $h['lewat_tempo']['jumlah']);
        $this->assertSame(8_000_000, $h['lewat_tempo']['sisa']);
        $this->assertSame(2, $h['lewat_tempo']['tanpa_pembayaran']);
        $this->assertSame('2026-09-01', $h['lewat_tempo']['jatuh_tempo_tertua']);
        $this->assertSame([
            '1-30' => ['jumlah' => 1, 'sisa' => 2_000_000],
            '31-60' => ['jumlah' => 0, 'sisa' => 0],
            '61-90' => ['jumlah' => 1, 'sisa' => 4_000_000],
            '>90' => ['jumlah' => 1, 'sisa' => 2_000_000],
        ], $h['lewat_tempo']['umur']);
    }

    public function test_transaksi_belum_diklasifikasi_tanpa_kategori_dan_pengeluaran_tanpa_bukti(): void
    {
        $tanpaGrup = TransactionCategory::create(['type' => 'expense', 'label' => 'Lain-lain', 'pl_group' => null]);
        $opex = TransactionCategory::create(['type' => 'expense', 'label' => 'Listrik', 'pl_group' => 'opex']);
        $pendanaan = TransactionCategory::create(['type' => 'financing', 'label' => 'Setoran Modal', 'pl_group' => null]);

        BankTransaction::factory()->create(['category_id' => $tanpaGrup->id, 'transaction_type' => 'debit', 'amount' => 750_000]);
        BankTransaction::factory()->create(['category_id' => $opex->id, 'transaction_type' => 'debit', 'amount' => 600_000, 'attachment_path' => 'bukti/listrik.pdf']);
        BankTransaction::factory()->create(['category_id' => $opex->id, 'transaction_type' => 'debit', 'amount' => 400_000]);
        BankTransaction::factory()->create(['category_id' => $pendanaan->id, 'transaction_type' => 'credit', 'amount' => 50_000_000]);
        BankTransaction::factory()->create(['category_id' => null, 'transaction_type' => 'credit', 'amount' => 125_000]);

        $h = app(KesiapanDataService::class)->periksa($this->hariIni, minimalBukti: 500_000);

        // Pendanaan tanpa grup L/R itu benar (tidak pernah masuk Laba Rugi), jadi tidak dihitung.
        $this->assertSame(['jumlah' => 1, 'nominal' => 750_000], $h['belum_diklasifikasi']);
        $this->assertSame(['jumlah' => 1, 'nominal' => 125_000], $h['tanpa_kategori']);
        // 750 rb tanpa lampiran; 600 rb berlampiran; 400 rb di bawah batas.
        $this->assertSame(['jumlah' => 1, 'nominal' => 750_000, 'minimal' => 500_000], $h['pengeluaran_tanpa_bukti']);
    }

    public function test_perintah_menampilkan_laporan_per_perusahaan(): void
    {
        $this->invoice('sent', '2026-11-20', 2_000_000);

        $this->travelTo($this->hariIni);

        $this->artisan('keuangan:periksa-data', ['perusahaan' => [self::TEST_COMPANY]])
            ->expectsOutputToContain('Test Company')
            ->expectsOutputToContain('lewat tempo TANPA pembayaran')
            ->assertSuccessful();

        $this->artisan('keuangan:periksa-data', ['perusahaan' => ['tidak-ada']])
            ->expectsOutput('Tidak ada perusahaan yang cocok.')
            ->assertFailed();
    }
}
