<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\CompanyProfile;
use App\Models\RecurringInvoice;
use App\Models\RecurringTemplate;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Tests\TestCase;

/**
 * Regresi BUG-RI-01, BUG-RI-02, BUG-RI-03.
 */
class RecurringInvoiceHardeningTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Client $klien;

    protected function setUp(): void
    {
        parent::setUp();

        foreach ([
            'view recurring-invoices', 'create recurring-invoices',
            'edit recurring-invoices', 'delete recurring-invoices',
            'publish recurring-invoices', 'view invoices', 'create invoices',
        ] as $name) {
            Permission::findOrCreate($name, 'web');
        }

        setPermissionsTeamId(self::TEST_COMPANY);
        $this->admin = User::factory()->create();
        $this->admin->companies()->syncWithoutDetaching([self::TEST_COMPANY]);
        $this->admin->givePermissionTo(Permission::all());

        $this->klien = Client::factory()->create();
    }

    private function template(string $frequency = 'monthly'): RecurringTemplate
    {
        return RecurringTemplate::create([
            'template_name' => 'Template Uji',
            'client_id' => $this->klien->id,
            'frequency' => $frequency,
            'invoice_template' => 'kisantra-invoice',
            'start_date' => now()->startOfYear(),
            'end_date' => now()->endOfYear(),
            'status' => 'active',
        ]);
    }

    public function test_nilai_kontrak_bulanan_memisahkan_jadwal_dan_mengabaikan_titipan_serta_template_di_luar_periode(): void
    {
        foreach (['monthly', 'quarterly', 'semi_annual', 'annual', 'monthly', 'monthly', 'monthly', 'monthly'] as $i => $frequency) {
            $this->template($frequency)->update([
                'invoice_template' => [
                    'items' => [['amount' => 130000], ['amount' => 25000, 'is_tax_deposit' => true]],
                    'discount_amount' => 10000, 'total_amount' => 120000,
                ],
                ...match ($i) {
                    4 => ['status' => 'inactive'],
                    5 => ['status' => 'archived'],
                    6 => ['start_date' => now()->startOfYear()->addMonths(5)],
                    7 => ['end_date' => now()->startOfYear()->addMonth()],
                    default => [],
                },
            ]);
        }
        $this->actingAs($this->admin)->get('/recurring-invoices?tab=templates&month=4&year='.now()->year)
            ->assertInertia(fn ($page) => $page->where('contracts.count', 4)
                ->where('contracts.equivalent', 190000)
                ->where('contracts.monthly', 120000)
                ->where('contracts.scheduled.4', 240000));
    }

    /** BUG-RI-01 — publish harus menyalin unit dan penanda titipan pajak. */
    public function test_jadwal_mengikuti_siklus_dan_draft_menggantikan_estimasi(): void
    {
        $quarter = $this->template('quarterly');
        $quarter->update(['invoice_template' => [
            'items' => [['amount' => 110000], ['amount' => 25000, 'is_tax_deposit' => true]],
            'discount_amount' => 10000, 'total_amount' => 100000,
        ]]);
        $other = $this->template();
        $year = now()->year;
        $url = "/recurring-invoices?month=4&year=$year&template_id={$quarter->id}";
        $data = [
            'year' => $year, 'month' => 4, 'template_id' => $quarter->id,
            'issue_date' => "$year-04-01", 'due_date' => "$year-04-15",
        ];

        $this->actingAs($this->admin);
        $before = collect($this->get($url)->assertOk()->viewData('page')['props']['templates'])->firstWhere('id', $quarter->id);
        $this->assertSame([4, 7, 10], $before['pending']);
        $this->assertSame(125000, $before['amounts'][4]);

        $this->postJson('/recurring-invoices/monthly/generate', $data)->assertOk()->assertJsonPath('generated', 1);
        $this->postJson('/recurring-invoices/monthly/generate', $data)->assertOk()->assertJsonPath('generated', 0);
        $this->assertSame(0, $other->recurringInvoices()->count());
        $quarter->recurringInvoices()->sole()->update(['invoice_data' => ['total_amount' => 100000]]);
        $after = collect($this->get($url)->assertOk()->viewData('page')['props']['templates'])->firstWhere('id', $quarter->id);
        $this->assertSame([7, 10], $after['pending']);
        $this->assertSame(100000, $after['amounts'][4]);
    }

    public function test_publish_menyalin_unit_dan_penanda_titipan_pajak(): void
    {
        $template = $this->template();

        $recurring = RecurringInvoice::create([
            'template_id' => $template->id,
            'client_id' => $this->klien->id,
            'scheduled_date' => now(),
            'issue_date' => now(),
            'due_date' => now()->addDays(30),
            'status' => 'draft',
            'invoice_data' => [
                'total_amount' => 1_500_000,
                'subtotal' => 1_500_000,
                'items' => [
                    [
                        'service_name' => 'Jasa',
                        'quantity' => 1,
                        'unit' => 'bulan',
                        'unit_price' => 1_000_000,
                        'amount' => 1_000_000,
                        'cogs_amount' => 0,
                        'is_tax_deposit' => false,
                    ],
                    [
                        'service_name' => 'Titipan PPh',
                        'quantity' => 1,
                        'unit' => 'dokumen',
                        'unit_price' => 500_000,
                        'amount' => 500_000,
                        'cogs_amount' => 0,
                        'is_tax_deposit' => true,
                    ],
                ],
            ],
        ]);

        $invoice = $recurring->publish();

        $titipan = $invoice->items()->where('service_name', 'Titipan PPh')->firstOrFail();
        $biasa = $invoice->items()->where('service_name', 'Jasa')->firstOrFail();

        $this->assertTrue((bool) $titipan->is_tax_deposit,
            'Penanda titipan pajak harus ikut tersalin — basis PPh 0,5% bergantung padanya.');
        $this->assertFalse((bool) $biasa->is_tax_deposit);
        $this->assertSame('bulan', $biasa->unit, 'Satuan item harus ikut tersalin.');
        $this->assertSame('dokumen', $titipan->unit);
    }

    /** BUG-RI-02 — bulan di luar siklus template harus ditolak. */
    public function test_bulan_di_luar_siklus_template_ditolak(): void
    {
        $template = $this->template('quarterly');

        // start_date 1 Jan; siklus triwulanan jatuh pada Apr, Jul, Okt.
        // Februari bukan periode penagihan yang sah.
        $this->actingAs($this->admin)
            ->postJson('/recurring-invoices/monthly', [
                'template_id' => $template->id,
                'scheduled_date' => now()->startOfYear()->addMonth()->toDateString(),
                'issue_date' => now()->startOfYear()->addMonth()->toDateString(),
                'due_date' => now()->startOfYear()->addMonths(2)->toDateString(),
                'items' => [[
                    'service_name' => 'Jasa',
                    'quantity' => 1,
                    'unit_price' => 1_000_000,
                ]],
            ])
            ->assertStatus(422);

        $this->assertDatabaseCount('recurring_invoices', 0);
    }

    /** BUG-RI-03 — satuan yang terlalu panjang ditolak, bukan dipotong DB. */
    public function test_satuan_terlalu_panjang_ditolak(): void
    {
        $template = $this->template();

        $this->actingAs($this->admin)
            ->postJson('/recurring-invoices/monthly', [
                'template_id' => $template->id,
                'scheduled_date' => now()->startOfYear()->addMonth()->toDateString(),
                'issue_date' => now()->startOfYear()->addMonth()->toDateString(),
                'due_date' => now()->startOfYear()->addMonths(2)->toDateString(),
                'items' => [[
                    'service_name' => 'Jasa',
                    'quantity' => 1,
                    'unit' => str_repeat('A', 100),
                    'unit_price' => 1_000_000,
                ]],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('items.0.unit');
    }

    /**
     * Invoice hasil publish harus menagih sejumlah barisnya — termasuk titipan pajak.
     *
     * Ditemukan QC 2026-11-03 (T-04). `invoice_data['subtotal']` dan
     * `['total_amount']` yang disimpan adalah basis OMZET: builder di
     * RecurringInvoiceController sengaja TIDAK menjumlahkan item titipan pajak,
     * dan halaman analitik memang menolak item titipan saat menghitung
     * pendapatan. Itu benar untuk pelaporan.
     *
     * publish() dulu memakai angka omzet itu sebagai nilai TAGIHAN, sehingga
     * invoice menagih kurang persis sebesar titipannya: baris berjumlah
     * 9.500.000 tetapi total tertulis 8.000.000 — satu-satunya invoice di
     * aplikasi ini yang totalnya tidak sama dengan jumlah barisnya. PDF-nya
     * bahkan mencetak "Termasuk titipan pajak Rp 1.500.000" yang dibantah
     * totalnya sendiri, dan perusahaan menyetor pajak lebih besar dari yang ia
     * tagih ke klien.
     *
     * Fixture di sini SENGAJA memakai bentuk yang dihasilkan builder sungguhan
     * (subtotal tanpa titipan). Test publish yang lama memakai fixture yang
     * kebetulan konsisten, jadi ia tidak pernah bisa menangkap ini.
     */
    public function test_publish_menagih_sejumlah_barisnya_termasuk_titipan_pajak(): void
    {
        $template = $this->template();

        $recurring = RecurringInvoice::create([
            'template_id' => $template->id,
            'client_id' => $this->klien->id,
            'scheduled_date' => now(),
            'issue_date' => now(),
            'due_date' => now()->addDays(30),
            'status' => 'draft',
            'invoice_data' => [
                // Basis omzet: 8.000.000 saja, titipan 1.500.000 tidak dijumlahkan.
                'subtotal' => 8_000_000,
                'total_amount' => 8_000_000,
                'discount_amount' => 0,
                'items' => [
                    [
                        'service_name' => 'Jasa Konsultan',
                        'quantity' => 1,
                        'unit' => 'bulan',
                        'unit_price' => 8_000_000,
                        'amount' => 8_000_000,
                        'cogs_amount' => 0,
                        'is_tax_deposit' => false,
                    ],
                    [
                        'service_name' => 'Titipan PPh 21',
                        'quantity' => 1,
                        'unit' => 'dokumen',
                        'unit_price' => 1_500_000,
                        'amount' => 1_500_000,
                        'cogs_amount' => 0,
                        'is_tax_deposit' => true,
                    ],
                ],
            ],
        ]);

        $invoice = $recurring->publish();

        $jumlahBaris = (int) $invoice->items()->sum('amount');

        $this->assertSame(9_500_000, $jumlahBaris, 'Prasyarat: kedua item harus tersalin.');

        $this->assertSame(
            $jumlahBaris,
            (int) $invoice->total_amount,
            'Invoice menagih '.$invoice->total_amount.' padahal barisnya berjumlah '.$jumlahBaris
            .'. Selisihnya adalah titipan pajak yang tidak ikut ditagih — perusahaan menyetor '
            .'pajak lebih besar daripada yang diterimanya dari klien.'
        );

        $this->assertSame(
            9_500_000,
            (int) $invoice->subtotal,
            'Subtotal invoice harus mencakup semua baris, sama seperti invoice biasa.'
        );
    }

    public function test_publish_tanpa_jatuh_tempo_memakai_termin_bawaan_perusahaan(): void
    {
        CompanyProfile::factory()->create(['default_due_days' => 21]);

        $recurring = RecurringInvoice::create([
            'template_id' => $this->template()->id,
            'client_id' => $this->klien->id,
            'scheduled_date' => '2026-11-10',
            'issue_date' => '2026-11-10',
            'due_date' => null,
            'status' => 'draft',
            'invoice_data' => [
                'total_amount' => 1_000_000,
                'subtotal' => 1_000_000,
                'items' => [[
                    'service_name' => 'Jasa',
                    'quantity' => 1,
                    'unit' => 'bulan',
                    'unit_price' => 1_000_000,
                    'amount' => 1_000_000,
                    'cogs_amount' => 0,
                    'is_tax_deposit' => false,
                ]],
            ],
        ]);

        $this->assertSame('2026-12-01', $recurring->publish()->due_date->toDateString(), 'Sebelumnya selalu +30 hari.');
    }
}
