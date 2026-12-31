<?php

namespace Tests\Feature;

use App\Exports\InvoiceRecapExport;
use App\Http\Controllers\ServiceController;
use App\Models\Client;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payment;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Maatwebsite\Excel\Facades\Excel;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class InvoiceControllerTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $viewer;

    protected Client $client;

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $permissions = ['view invoices', 'create invoices', 'edit invoices', 'delete invoices'];
        foreach ($permissions as $perm) {
            Permission::firstOrCreate(['name' => $perm]);
        }

        $adminRole = Role::firstOrCreate(['name' => 'admin']);
        $adminRole->syncPermissions($permissions);

        $viewerRole = Role::firstOrCreate(['name' => 'viewer']);
        $viewerRole->syncPermissions(['view invoices']);

        $this->admin = User::factory()->create();
        $this->admin->assignRole('admin');

        $this->viewer = User::factory()->create();
        $this->viewer->assignRole('viewer');

        $this->client = Client::factory()->create();
    }

    public function test_index_requires_authentication(): void
    {
        $this->get('/invoices')->assertRedirect('/login');
    }

    /**
     * GERBANG. Endpoint ini memanggil Invoice::getMaxSequenceFromDb() — metode
     * yang TIDAK PERNAH ADA di codebase — sehingga ia menjawab 500 sejak baris
     * itu ditulis. Tidak ketahuan karena belum ada pemanggilnya di frontend
     * (satu-satunya rujukan adalah berkas route Wayfinder yang dibuat otomatis).
     * Route yang selalu 500 tetap mengisi log error produksi dan akan meledak di
     * wajah orang pertama yang memakainya.
     *
     * nextSequence() sudah menambahkan satu sendiri — kalau suatu saat ada yang
     * menambahkan "+ 1" lagi di route-nya, angka di bawah yang akan menangkapnya.
     */
    public function test_endpoint_next_sequence_mengembalikan_urutan_berikutnya(): void
    {
        Invoice::factory()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => Carbon::parse('2026-03-10'),
            'invoice_number' => 'INV/04/KSN/03.26',
            'invoice_sequence' => 4,
        ]);

        $this->actingAs($this->admin)
            ->getJson('/api/invoices/next-sequence?date=2026-03-20')
            ->assertOk()
            ->assertExactJson(['sequence' => 5]);
    }

    public function test_endpoint_next_sequence_butuh_izin_create_invoices(): void
    {
        $this->actingAs($this->viewer)
            ->getJson('/api/invoices/next-sequence')
            ->assertForbidden();
    }

    public function test_index_requires_view_invoices_permission(): void
    {
        $noPermUser = User::factory()->create();
        $this->actingAs($noPermUser)->get('/invoices')->assertForbidden();
    }

    public function test_index_renders_for_authorized_user(): void
    {
        $this->actingAs($this->admin)->get('/invoices')->assertOk();
    }

    public function test_create_page_renders(): void
    {
        $this->actingAs($this->admin)->get('/invoices/create')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('serviceTypes', ServiceController::TYPES));
    }

    public function test_create_page_requires_create_invoices_permission(): void
    {
        $this->actingAs($this->viewer)->get('/invoices/create')->assertForbidden();
    }

    public function test_index_reports_total_outstanding(): void
    {
        // sent invoice 1,000,000 with a 400,000 payment → 600,000 outstanding
        $invoice = Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => now()->startOfMonth()->toDateString(),
            'total_amount' => 1_000_000,
        ]);
        Payment::factory()->create([
            'invoice_id' => $invoice->id,
            'amount' => 400_000,
        ]);

        // paid invoice should NOT count toward outstanding
        Invoice::factory()->paid()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => now()->startOfMonth()->toDateString(),
            'total_amount' => 500_000,
        ]);

        // Default filter is the current month, so put both invoices there.
        $this->actingAs($this->admin)
            ->get('/invoices')
            ->assertInertia(fn ($page) => $page->where('stats.total_outstanding', 600_000));
    }

    public function test_total_paid_follows_period_and_excludes_draft(): void
    {
        // Paid invoice in January with two payments.
        $jan = Invoice::factory()->paid()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => '2026-01-10',
            'total_amount' => 1_000_000,
        ]);
        Payment::factory()->create(['invoice_id' => $jan->id, 'amount' => 600_000, 'payment_date' => '2026-02-01']);
        Payment::factory()->create(['invoice_id' => $jan->id, 'amount' => 400_000, 'payment_date' => '2026-03-01']);

        // March invoice with a payment — must NOT count when filtering January.
        $mar = Invoice::factory()->paid()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => '2026-03-15',
            'total_amount' => 500_000,
        ]);
        Payment::factory()->create(['invoice_id' => $mar->id, 'amount' => 500_000, 'payment_date' => '2026-03-20']);

        // Draft invoice with a payment in January — excluded.
        $draft = Invoice::factory()->draft()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => '2026-01-12',
            'total_amount' => 9_000_000,
        ]);
        Payment::factory()->create(['invoice_id' => $draft->id, 'amount' => 9_000_000, 'payment_date' => '2026-01-15']);

        // January filter → only the January invoice's payments (1jt), regardless
        // of when paid; the March invoice and the draft are excluded.
        $this->actingAs($this->admin)
            ->get('/invoices?month=2026-01')
            ->assertInertia(fn ($page) => $page->where('stats.total_paid', 1_000_000));
    }

    public function test_total_outstanding_respects_period_filter(): void
    {
        // Unpaid invoice in January only.
        Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => '2026-01-15',
            'total_amount' => 1_000_000,
        ]);

        // January → counted; March → 0.
        $this->actingAs($this->admin)
            ->get('/invoices?month=2026-01')
            ->assertInertia(fn ($page) => $page->where('stats.total_outstanding', 1_000_000));

        $this->actingAs($this->admin)
            ->get('/invoices?month=2026-03')
            ->assertInertia(fn ($page) => $page->where('stats.total_outstanding', 0));
    }

    public function test_status_tab_counts_respect_active_period(): void
    {
        Invoice::factory()->paid()->create(['billed_to_id' => $this->client->id, 'issue_date' => '2026-01-10', 'total_amount' => 1_000_000]);
        Invoice::factory()->paid()->create(['billed_to_id' => $this->client->id, 'issue_date' => '2026-01-20', 'total_amount' => 1_000_000]);
        Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id, 'issue_date' => '2026-03-05', 'total_amount' => 2_000_000]);

        // January → 2 paid, 0 sent.
        $this->actingAs($this->admin)
            ->get('/invoices?month=2026-01')
            ->assertInertia(fn ($page) => $page
                ->where('stats.paid_count', 2)
                ->where('stats.sent_count', 0)
            );

        // All periods → 2 paid, 1 sent.
        $this->actingAs($this->admin)
            ->get('/invoices?month=')
            ->assertInertia(fn ($page) => $page
                ->where('stats.paid_count', 2)
                ->where('stats.sent_count', 1)
            );
    }

    public function test_export_excel_downloads_spreadsheet(): void
    {
        Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id, 'total_amount' => 1_000_000]);

        $response = $this->actingAs($this->admin)->get('/invoices/export/excel?period_mode=range');

        $response->assertOk();
        $this->assertStringContainsString('rekap-invoice-', $response->headers->get('content-disposition') ?? '');
    }

    public function test_export_pdf_downloads_pdf(): void
    {
        Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id, 'total_amount' => 1_000_000]);

        $response = $this->actingAs($this->admin)->get('/invoices/export/pdf?period_mode=range');

        $response->assertOk();
        $response->assertHeader('content-type', 'application/pdf');
    }

    public function test_export_requires_view_invoices_permission(): void
    {
        $noPermUser = User::factory()->create();
        $this->actingAs($noPermUser)->get('/invoices/export/excel')->assertForbidden();
        $this->actingAs($noPermUser)->get('/invoices/export/pdf')->assertForbidden();
    }

    public function test_export_includes_all_invoices_when_month_is_empty(): void
    {
        // "Semua" period: month='' must NOT fall back to the current-month default,
        // otherwise the export is empty while the listing shows everything.
        Invoice::factory()->paid()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => now()->subMonths(3)->toDateString(),
            'total_amount' => 1_000_000,
        ]);
        Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => now()->subMonths(2)->toDateString(),
            'total_amount' => 2_000_000,
        ]);

        $this->travelTo(Carbon::parse('2026-05-01 10:00:00'));
        Excel::fake();

        $this->actingAs($this->admin)
            ->get('/invoices/export/excel?period_mode=month&month=')
            ->assertOk();

        Excel::assertDownloaded(
            'rekap-invoice-20260501-100000.xlsx',
            fn (InvoiceRecapExport $export) => str_contains(
                collect($export->array())->flatten()->implode('|'),
                'TOTAL (2 invoice)'
            )
        );
    }

    public function test_export_excludes_draft_and_cancelled_from_omzet(): void
    {
        $this->travelTo(Carbon::parse('2026-05-01 10:00:00'));

        // Only this realised invoice should count.
        Invoice::factory()->paid()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => '2026-05-10',
            'total_amount' => 5_000_000,
        ]);
        // Draft + cancelled in the same period must be excluded.
        Invoice::factory()->draft()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => '2026-05-11',
            'total_amount' => 9_000_000,
        ]);
        Invoice::factory()->create([
            'billed_to_id' => $this->client->id,
            'status' => 'cancelled',
            'issue_date' => '2026-05-12',
            'total_amount' => 7_000_000,
        ]);

        Excel::fake();

        $this->actingAs($this->admin)
            ->get('/invoices/export/excel?month=2026-05')
            ->assertOk();

        Excel::assertDownloaded(
            'rekap-invoice-20260501-100000.xlsx',
            function (InvoiceRecapExport $export) {
                $flat = collect($export->array())->flatten()->implode('|');

                // 1 invoice, omzet 5jt (draft 9jt + cancelled 7jt excluded).
                return str_contains($flat, 'TOTAL (1 invoice)')
                    && ! str_contains($flat, '9000000')
                    && ! str_contains($flat, '7000000');
            }
        );
    }

    public function test_export_includes_hpp_profit_and_pph_final(): void
    {
        $this->travelTo(Carbon::parse('2026-05-01 10:00:00'));

        $invoice = Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => '2026-05-10',
            'total_amount' => 10_000_000,
        ]);
        InvoiceItem::factory()->create([
            'invoice_id' => $invoice->id,
            'quantity' => 1,
            'unit_price' => 10_000_000,
            'amount' => 10_000_000,
            'cogs_amount' => 6_000_000,
        ]);

        Excel::fake();

        $this->actingAs($this->admin)
            ->get('/invoices/export/excel?month=2026-05')
            ->assertOk();

        Excel::assertDownloaded(
            'rekap-invoice-20260501-100000.xlsx',
            function (InvoiceRecapExport $export) {
                $flat = collect($export->array())->flatten();

                // Omzet 10jt, HPP 6jt, Profit 4jt (10−6), PPh Final 50rb (0,5% × 10jt).
                return $flat->contains(10_000_000)
                    && $flat->contains(6_000_000)
                    && $flat->contains(4_000_000)
                    && $flat->contains(50_000);
            }
        );
    }

    public function test_date_range_overrides_month_in_export(): void
    {
        $this->travelTo(Carbon::parse('2026-05-01 10:00:00'));

        Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'invoice_number' => 'INV/MAR/KSN',
            'issue_date' => '2026-03-10',
            'total_amount' => 1_000_000,
        ]);
        Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'invoice_number' => 'INV/MAY/KSN',
            'issue_date' => '2026-05-10',
            'total_amount' => 2_000_000,
        ]);

        Excel::fake();

        // month=May is set, but a March range is also set → the range must win.
        $this->actingAs($this->admin)
            ->get('/invoices/export/excel?month=2026-05&date_from=2026-03-01&date_to=2026-03-31')
            ->assertOk();

        Excel::assertDownloaded(
            'rekap-invoice-20260501-100000.xlsx',
            function (InvoiceRecapExport $export) {
                $flat = collect($export->array())->flatten()->implode('|');

                return str_contains($flat, 'INV/MAR/KSN')
                    && ! str_contains($flat, 'INV/MAY/KSN');
            }
        );
    }

    public function test_export_excel_respects_active_filters(): void
    {
        // Freeze time so the timestamped filename is deterministic.
        $this->travelTo(Carbon::parse('2026-05-01 10:00:00'));

        Invoice::factory()->paid()->create([
            'billed_to_id' => $this->client->id,
            'invoice_number' => 'INV/PAID/KSN/05.26',
            'issue_date' => '2026-05-10',
            'total_amount' => 1_000_000,
        ]);
        Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'invoice_number' => 'INV/SENT/KSN/05.26',
            'issue_date' => '2026-05-12',
            'total_amount' => 2_000_000,
        ]);

        Excel::fake();

        $this->actingAs($this->admin)
            ->get('/invoices/export/excel?period_mode=range&status=paid')
            ->assertOk();

        Excel::assertDownloaded(
            'rekap-invoice-20260501-100000.xlsx',
            function (InvoiceRecapExport $export) {
                $flat = collect($export->array())->flatten()->implode('|');

                // The paid invoice is included; the sent one is filtered out.
                return str_contains($flat, 'INV/PAID/KSN/05.26')
                    && ! str_contains($flat, 'INV/SENT/KSN/05.26');
            }
        );
    }

    public function test_store_creates_draft_invoice(): void
    {
        $this->actingAs($this->admin)->post('/invoices', [
            'client_id' => $this->client->id,
            'issue_date' => '2026-03-01',
            'due_date' => '2026-03-31',
            'items' => [
                [
                    'service_name' => 'Jasa Konsultasi',
                    'quantity' => 1,
                    'unit' => 'pcs',
                    'unit_price' => 1000000,
                    'cogs_amount' => 0,
                    'is_tax_deposit' => false,
                ],
            ],
        ]);

        $this->assertDatabaseHas('invoices', [
            'billed_to_id' => $this->client->id,
            'status' => 'draft',
            'total_amount' => 1000000,
        ]);
    }

    public function test_store_validation_messages_are_in_indonesian(): void
    {
        $this->actingAs($this->admin)
            ->post('/invoices', ['issue_date' => '2026-03-01', 'due_date' => '2026-03-31', 'items' => [['service_name' => '', 'quantity' => 1, 'unit_price' => 0]]])
            ->assertSessionHasErrors([
                'client_id' => 'Klien wajib dipilih.',
                'items.0.service_name' => 'Nama layanan baris 1 wajib diisi.',
            ]);
    }

    public function test_detail_data_is_self_contained_for_the_global_modal(): void
    {
        $invoice = Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'invoice_number' => '001/INV/SPI-XX/III/2026',
            'issue_date' => '2026-03-01',
        ]);

        $this->actingAs($this->admin)->getJson("/invoices/{$invoice->id}/data")
            ->assertOk()
            ->assertJsonPath('rollbackable', true)
            ->assertJsonPath('custom_templates', []);
    }

    public function test_drawer_actions_answer_json_instead_of_redirecting(): void
    {
        $draft = Invoice::factory()->draft()->create(['billed_to_id' => $this->client->id, 'issue_date' => '2026-03-01']);

        $this->actingAs($this->admin)
            ->postJson("/invoices/{$draft->id}/send", ['invoice_number' => '001/INV/SPI-XX/III/2026'])
            ->assertOk()
            ->assertJsonPath('message', 'Invoice diterbitkan: 001/INV/SPI-XX/III/2026');

        $this->actingAs($this->admin)->postJson("/invoices/{$draft->id}/send", ['invoice_number' => '002/INV/SPI-XX/III/2026'])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Hanya invoice draft yang dapat diterbitkan.');

        $this->actingAs($this->admin)->postJson("/invoices/{$draft->id}/rollback")->assertOk();
        $this->assertSame('draft', $draft->fresh()->status);

        $this->actingAs($this->admin)->deleteJson("/invoices/{$draft->id}")->assertOk();
        $this->assertDatabaseMissing('invoices', ['id' => $draft->id]);
    }

    public function test_delete_with_payments_is_refused_as_json(): void
    {
        $invoice = Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id]);
        Payment::factory()->create(['invoice_id' => $invoice->id, 'amount' => 1000]);

        $this->actingAs($this->admin)->deleteJson("/invoices/{$invoice->id}")->assertUnprocessable();
        $this->assertDatabaseHas('invoices', ['id' => $invoice->id]);
    }

    public function test_send_rejects_a_number_already_used(): void
    {
        Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id, 'invoice_number' => '001/INV/SPI-XX/III/2026']);
        $draft = Invoice::factory()->draft()->create(['billed_to_id' => $this->client->id]);

        $this->actingAs($this->admin)
            ->post("/invoices/{$draft->id}/send", ['invoice_number' => '001/INV/SPI-XX/III/2026'])
            ->assertSessionHasErrors(['invoice_number' => 'Nomor ini sudah dipakai invoice lain.']);

        $this->assertSame('draft', $draft->fresh()->status);
    }

    public function test_store_redirects_to_the_new_invoice_detail(): void
    {
        $response = $this->actingAs($this->admin)->post('/invoices', $this->invoicePayload());

        $invoice = Invoice::latest('id')->first();
        $response->assertRedirect($this->prefixCompanyUri("/invoices/{$invoice->id}"));
        $this->assertNull($invoice->invoice_number);
    }

    public function test_store_with_publish_assigns_number_and_sends(): void
    {
        $this->actingAs($this->admin)->post('/invoices', [...$this->invoicePayload(), 'publish' => true]);

        $invoice = Invoice::latest('id')->first();
        $this->assertSame('sent', $invoice->status);
        $this->assertStringStartsWith('001/INV/', $invoice->invoice_number);
        $this->assertStringEndsWith('/III/2026', $invoice->invoice_number);
    }

    public function test_update_with_publish_only_publishes_drafts(): void
    {
        $sent = Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'invoice_number' => '005/INV/SPI-XX/III/2026',
        ]);

        $this->actingAs($this->admin)->put("/invoices/{$sent->id}", [...$this->invoicePayload(), 'publish' => true]);

        $this->assertSame('005/INV/SPI-XX/III/2026', $sent->fresh()->invoice_number);
    }

    public function test_dialog_terbitkan_terisi_nomor_yang_sama_dengan_nomor_otomatis(): void
    {
        $saran = $this->actingAs($this->admin)
            ->getJson('/invoices/next-number?client_id='.$this->client->id.'&issue_date=2026-03-01')
            ->assertOk()
            ->json('number');

        $this->assertStringStartsWith('001/INV/', $saran);
        $this->assertStringEndsWith('/III/2026', $saran);

        $this->actingAs($this->admin)->post('/invoices', [...$this->invoicePayload(), 'publish' => true]);
        $this->assertSame($saran, Invoice::latest('id')->first()->invoice_number, 'Dialog yang tidak diubah harus menghasilkan nomor otomatis yang sama.');

        $this->actingAs($this->admin)->getJson('/invoices/next-number')->assertJsonValidationErrors(['client_id', 'issue_date']);
    }

    public function test_simpan_dan_terbitkan_memakai_nomor_dari_dialog(): void
    {
        $this->actingAs($this->admin)
            ->post('/invoices', [...$this->invoicePayload(), 'publish' => true, 'invoice_number' => '017/INV/SPI-XX/III/2026'])
            ->assertSessionHasNoErrors();

        $invoice = Invoice::latest('id')->first();
        $this->assertSame('sent', $invoice->status);
        $this->assertSame('017/INV/SPI-XX/III/2026', $invoice->invoice_number);

        $draft = Invoice::factory()->draft()->create(['billed_to_id' => $this->client->id]);
        $this->actingAs($this->admin)
            ->put("/invoices/{$draft->id}", [...$this->invoicePayload(), 'publish' => true, 'invoice_number' => 'INV-MANUAL-01'])
            ->assertSessionHasNoErrors();

        $this->assertSame('INV-MANUAL-01', $draft->fresh()->invoice_number);
    }

    public function test_nomor_dari_dialog_yang_sudah_dipakai_ditolak_tanpa_membuat_invoice(): void
    {
        Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id, 'invoice_number' => '017/INV/SPI-XX/III/2026']);
        $sebelum = Invoice::count();

        $this->actingAs($this->admin)
            ->post('/invoices', [...$this->invoicePayload(), 'publish' => true, 'invoice_number' => '017/INV/SPI-XX/III/2026'])
            ->assertSessionHasErrors(['invoice_number' => 'Nomor ini sudah dipakai invoice lain.']);

        $this->assertSame($sebelum, Invoice::count());
    }

    /** Memilih nomor sendiri setara "Kirim invoice" di drawer, yang butuh `edit invoices`. */
    public function test_tanpa_izin_edit_invoices_nomor_dari_dialog_diabaikan(): void
    {
        $pembuat = User::factory()->create();
        $pembuat->givePermissionTo(['view invoices', 'create invoices']);

        $this->actingAs($pembuat)->post('/invoices', [...$this->invoicePayload(), 'publish' => true, 'invoice_number' => 'PILIHAN-SENDIRI']);

        $this->assertStringStartsWith('001/INV/', Invoice::latest('id')->first()->invoice_number);
    }

    public function test_show_renders_the_list_with_the_invoice_selected(): void
    {
        $invoice = Invoice::factory()->draft()->create(['billed_to_id' => $this->client->id]);

        $this->actingAs($this->admin)->get("/invoices/{$invoice->id}")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('invoices/index')
                ->where('selectedInvoiceId', $invoice->id)
                ->has('invoices.data')
            );
    }

    public function test_show_for_missing_invoice_still_renders_the_list(): void
    {
        $this->actingAs($this->admin)->get('/invoices/999999')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('selectedInvoiceId', 999999));

        $this->actingAs($this->admin)->getJson('/invoices/999999/data')->assertNotFound();
    }

    public function test_preview_returns_a_pdf_of_unsaved_data(): void
    {
        $response = $this->actingAs($this->admin)->post('/invoices/preview', [
            ...$this->invoicePayload(),
            'highlight' => 0,
            'items' => [
                ['service_name' => 'Website company profile', 'quantity' => '2', 'unit' => 'paket', 'unit_price' => 1_500_000],
                ['service_name' => 'Titipan PPh 23', 'quantity' => '1', 'unit_price' => 60_000, 'is_tax_deposit' => true],
            ],
        ]);

        $response->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF-', $response->getContent());
        $this->assertStringStartsWith('001/INV/', $response->headers->get('X-Invoice-Number'));
        $this->assertDatabaseCount('invoices', 0);
    }

    public function test_preview_tolerates_an_incomplete_form(): void
    {
        $this->actingAs($this->admin)->post('/invoices/preview', [
            'items' => [['service_name' => '', 'quantity' => '', 'unit_price' => null]],
        ])->assertOk()->assertHeader('X-Invoice-Number', '');
    }

    public function test_preview_pdf_is_identical_to_the_downloaded_pdf(): void
    {
        $invoice = Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'invoice_number' => '001/INV/SPI-XX/III/2026',
            'issue_date' => '2026-03-01',
            'due_date' => '2026-03-31',
            'subtotal' => 1_000_000,
            'discount_amount' => 0,
            'discount_type' => 'fixed',
            'discount_value' => 0,
            'total_amount' => 1_000_000,
        ]);
        InvoiceItem::factory()->create([
            'invoice_id' => $invoice->id,
            'client_id' => $this->client->id,
            'service_name' => 'Jasa Konsultasi',
            'quantity' => 1,
            'unit' => 'pcs',
            'unit_price' => 1_000_000,
            'amount' => 1_000_000,
            'cogs_amount' => 0,
            'is_tax_deposit' => false,
        ]);

        $downloaded = $this->actingAs($this->admin)->get("/invoice/{$invoice->id}/download")->assertOk()->streamedContent();
        $preview = $this->actingAs($this->admin)->post('/invoices/preview', [
            ...$this->invoicePayload(),
            'invoice_id' => $invoice->id,
        ])->assertOk()->getContent();

        $this->assertSame($this->withoutTimestamps($downloaded), $this->withoutTimestamps($preview));
    }

    /** Stempel waktu & /ID acak berbeda di tiap render; sisanya harus identik byte demi byte. */
    private function withoutTimestamps(string $pdf): string
    {
        return preg_replace(['/\/(CreationDate|ModDate) \(D:[^)]*\)/', '/\/ID\[<[0-9a-f]+><[0-9a-f]+>\]/'], '', $pdf);
    }

    /**
     * @return array<string, mixed>
     */
    private function invoicePayload(): array
    {
        return [
            'client_id' => $this->client->id,
            'issue_date' => '2026-03-01',
            'due_date' => '2026-03-31',
            'items' => [
                ['service_name' => 'Jasa Konsultasi', 'quantity' => 1, 'unit' => 'pcs', 'unit_price' => 1_000_000, 'cogs_amount' => 0, 'is_tax_deposit' => false],
            ],
        ];
    }

    public function test_store_requires_create_invoices_permission(): void
    {
        $this->actingAs($this->viewer)->post('/invoices', [
            'client_id' => $this->client->id,
            'issue_date' => '2026-03-01',
            'due_date' => '2026-03-31',
            'items' => [['service_name' => 'Test', 'quantity' => 1, 'unit_price' => 1000]],
        ])->assertForbidden();
    }

    public function test_edit_page_renders(): void
    {
        $invoice = Invoice::factory()->draft()->create(['billed_to_id' => $this->client->id]);

        $this->actingAs($this->admin)->get("/invoices/{$invoice->id}/edit")->assertOk();
    }

    public function test_destroy_deletes_invoice(): void
    {
        $invoice = Invoice::factory()->draft()->create(['billed_to_id' => $this->client->id]);

        $this->actingAs($this->admin)->delete("/invoices/{$invoice->id}");

        $this->assertDatabaseMissing('invoices', ['id' => $invoice->id]);
    }

    public function test_destroy_requires_delete_invoices_permission(): void
    {
        $invoice = Invoice::factory()->draft()->create(['billed_to_id' => $this->client->id]);

        $this->actingAs($this->viewer)->delete("/invoices/{$invoice->id}")->assertForbidden();
        $this->assertDatabaseHas('invoices', ['id' => $invoice->id]);
    }

    public function test_send_changes_status_to_sent(): void
    {
        $invoice = Invoice::factory()->draft()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => '2026-03-01',
        ]);

        $this->actingAs($this->admin)->post("/invoices/{$invoice->id}/send", [
            'invoice_number' => '001/INV/SPI-XX/III/2026',
        ]);

        $this->assertDatabaseHas('invoices', [
            'id' => $invoice->id,
            'status' => 'sent',
            'invoice_number' => '001/INV/SPI-XX/III/2026',
        ]);
    }

    public function test_send_rejects_non_draft_invoice(): void
    {
        $invoice = Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id]);

        $response = $this->actingAs($this->admin)->post("/invoices/{$invoice->id}/send", [
            'invoice_number' => '002/INV/SPI-XX/III/2026',
        ]);

        $response->assertSessionHas('error');
        $this->assertDatabaseHas('invoices', ['id' => $invoice->id, 'status' => 'sent']);
    }

    public function test_rollback_returns_sent_invoice_to_draft(): void
    {
        $invoice = Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'invoice_number' => '001/INV/SPI-XX/III/2026',
            'issue_date' => '2026-03-01',
        ]);

        $this->actingAs($this->admin)->post("/invoices/{$invoice->id}/rollback");

        $this->assertDatabaseHas('invoices', [
            'id' => $invoice->id,
            'status' => 'draft',
            'invoice_number' => null,
        ]);
    }

    public function test_send_requires_edit_invoices_permission(): void
    {
        $invoice = Invoice::factory()->draft()->create(['billed_to_id' => $this->client->id, 'invoice_number' => null]);

        $this->actingAs($this->viewer)
            ->post("/invoices/{$invoice->id}/send", ['invoice_number' => '001/INV/SPI-XX/III/2026'])
            ->assertForbidden();

        $this->assertDatabaseHas('invoices', ['id' => $invoice->id, 'status' => 'draft', 'invoice_number' => null]);
    }

    public function test_rollback_requires_edit_invoices_permission(): void
    {
        $invoice = Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'invoice_number' => '001/INV/SPI-XX/III/2026',
            'issue_date' => '2026-03-01',
        ]);

        $this->actingAs($this->viewer)->post("/invoices/{$invoice->id}/rollback")->assertForbidden();

        $this->assertDatabaseHas('invoices', ['id' => $invoice->id, 'status' => 'sent']);
    }

    public function test_show_exposes_generated_number_for_draft(): void
    {
        $invoice = Invoice::factory()->draft()->create([
            'billed_to_id' => $this->client->id,
            'issue_date' => '2026-03-01',
        ]);

        $response = $this->actingAs($this->admin)->getJson("/invoices/{$invoice->id}/data");

        $response->assertOk()
            ->assertJsonPath('next_invoice_number', Invoice::generateInvoiceNumber($invoice->issue_date, $this->client->id));
        $this->assertStringStartsWith('001/INV/', $response->json('next_invoice_number'));
    }

    public function test_show_has_no_generated_number_for_sent_invoice(): void
    {
        $invoice = Invoice::factory()->sent()->create([
            'billed_to_id' => $this->client->id,
            'invoice_number' => '001/INV/SPI-XX/III/2026',
        ]);

        $this->actingAs($this->admin)->getJson("/invoices/{$invoice->id}/data")
            ->assertOk()
            ->assertJsonPath('next_invoice_number', null);
    }

    public function test_destroy_refuses_invoice_with_payments(): void
    {
        $invoice = Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id]);
        Payment::factory()->create(['invoice_id' => $invoice->id, 'amount' => 1000]);

        $this->actingAs($this->admin)->delete("/invoices/{$invoice->id}")->assertSessionHas('error');

        $this->assertDatabaseHas('invoices', ['id' => $invoice->id]);
        $this->assertDatabaseCount('payments', 1);
    }

    public function test_index_sends_calendar_dates_without_timezone_shift(): void
    {
        Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id, 'issue_date' => '2026-09-22', 'due_date' => '2026-10-06']);

        $this->actingAs($this->admin)
            ->get('/invoices?month=2026-09')
            ->assertInertia(fn ($page) => $page
                ->where('invoices.data.0.issue_date', '2026-09-22')
                ->where('invoices.data.0.due_date', '2026-10-06')
            );
    }

    public function test_dashboard_unpaid_link_includes_partial_invoices_across_months(): void
    {
        foreach (['sent', 'partially_paid', 'draft', 'paid'] as $i => $status) {
            Invoice::factory()->create(['billed_to_id' => $this->client->id, 'status' => $status, 'issue_date' => '2026-0'.($i + 1).'-01']);
        }

        $this->actingAs($this->admin)->get('/invoices?status=unpaid&month=&sort=due_date&direction=asc')
            ->assertInertia(fn ($page) => $page->has('invoices.data', 2)
                ->where('filters.status', 'unpaid')
                ->where('stats.outstanding_count', 2)
            );
    }

    public function test_overdue_filter_spans_months_and_reports_remaining(): void
    {
        Carbon::setTestNow('2026-09-25');
        $late = Invoice::factory()->sent()->create(['status' => 'partially_paid', 'billed_to_id' => $this->client->id, 'issue_date' => '2026-07-01', 'due_date' => '2026-07-31', 'total_amount' => 4_000_000]);
        Payment::factory()->create(['invoice_id' => $late->id, 'amount' => 1_500_000]);
        Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id, 'issue_date' => '2026-09-01', 'due_date' => '2026-09-20', 'total_amount' => 2_000_000]);
        Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id, 'issue_date' => '2026-09-01', 'due_date' => '2026-10-20', 'total_amount' => 9_000_000]);
        Invoice::factory()->paid()->create(['billed_to_id' => $this->client->id, 'issue_date' => '2026-09-01', 'due_date' => '2026-09-02', 'total_amount' => 7_000_000]);

        $this->actingAs($this->admin)
            ->get('/invoices?month=2026-09&status=overdue')
            ->assertInertia(fn ($page) => $page
                ->has('invoices.data', 2)
                ->where('stats.overdue_count', 2)
                ->where('stats.overdue_amount', 4_500_000)
            );

        Carbon::setTestNow();
    }

    public function test_export_follows_the_overdue_filter_across_months(): void
    {
        $this->travelTo(Carbon::parse('2026-09-25 10:00:00'));
        Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id, 'invoice_number' => 'LATE-FEB', 'issue_date' => '2026-02-01', 'due_date' => '2026-02-15', 'total_amount' => 4_000_000]);
        Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id, 'invoice_number' => 'SEP-OPEN', 'issue_date' => '2026-09-01', 'due_date' => '2026-10-20', 'total_amount' => 9_000_000]);
        Invoice::factory()->paid()->create(['billed_to_id' => $this->client->id, 'invoice_number' => 'SEP-PAID', 'issue_date' => '2026-09-01', 'due_date' => '2026-09-02', 'total_amount' => 7_000_000]);

        Excel::fake();

        $this->actingAs($this->admin)->get('/invoices/export/excel?month=2026-09&status=overdue')->assertOk();

        Excel::assertDownloaded('rekap-invoice-20260925-100000.xlsx', function (InvoiceRecapExport $export) {
            $flat = collect($export->array())->flatten()->implode('|');

            // Sama dengan daftar: hanya yang lewat jatuh tempo, dari bulan mana pun.
            return str_contains($flat, 'LATE-FEB')
                && ! str_contains($flat, 'SEP-OPEN')
                && ! str_contains($flat, 'SEP-PAID')
                && str_contains($flat, 'Perlu ditagih');
        });
    }

    public function test_stats_follow_status_tab_but_tab_counts_do_not(): void
    {
        Invoice::factory()->paid()->create(['billed_to_id' => $this->client->id, 'issue_date' => '2026-03-05', 'total_amount' => 2_000_000]);
        Invoice::factory()->sent()->create(['billed_to_id' => $this->client->id, 'issue_date' => '2026-03-06', 'total_amount' => 1_000_000]);

        $this->actingAs($this->admin)
            ->get('/invoices?month=2026-03&status=paid')
            ->assertInertia(fn ($page) => $page
                ->where('stats.total_revenue', 2_000_000)
                ->where('stats.invoice_count', 1)
                ->where('stats.total_outstanding', 0)
                ->where('stats.paid_count', 1)
                ->where('stats.sent_count', 1)
            );
    }

    public function test_update_preserves_item_client(): void
    {
        $other = Client::factory()->create();
        $invoice = Invoice::factory()->draft()->create(['billed_to_id' => $this->client->id]);

        $this->actingAs($this->admin)->put("/invoices/{$invoice->id}", [
            'client_id' => $this->client->id,
            'issue_date' => '2026-03-01',
            'due_date' => '2026-03-15',
            'items' => [
                ['client_id' => $other->id, 'service_name' => 'Jasa untuk anak usaha', 'quantity' => 1, 'unit_price' => 1000],
            ],
        ]);

        $this->assertDatabaseHas('invoice_items', ['invoice_id' => $invoice->id, 'client_id' => $other->id]);
    }
}
