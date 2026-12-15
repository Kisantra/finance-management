<?php

namespace Tests\Feature;

use App\Models\AiRequest;
use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\Company;
use App\Models\CompanyProfile;
use App\Models\MiningReport;
use App\Models\Permission;
use App\Models\TransactionCategory;
use App\Models\User;
use App\Services\Ai\AiTidakTersedia;
use App\Services\Ai\KlienAi;
use App\Services\Mining\MiningSources;
use App\Services\Mining\MiningTransactionAdvisor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\Fakes\KlienAiPalsu;
use Tests\TestCase;

class MiningTransactionClassificationTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/reports/mining';

    private const PERIOD = ['year' => 2026, 'quarter' => 2];

    private const LIST_PERMISSIONS = ['view mining reports', 'edit mining reports', 'view bank-accounts'];

    private User $editor;

    private BankAccount $bank;

    private KlienAiPalsu $client;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();

        $this->editor = User::factory()->create(['locale' => 'id']);
        foreach ([...self::LIST_PERMISSIONS, 'use ai'] as $permission) {
            $this->editor->givePermissionTo(Permission::firstOrCreate(['name' => $permission]));
        }
        $this->actingAs($this->editor);
        Company::findOrFail(self::TEST_COMPANY)->setModule('mining', true);
        config(['ai.enabled' => true, 'ai.api_key' => 'kunci-tes', 'ai.batas_bulanan_usd' => 10]);
        CompanyProfile::factory()->create(['ai_enabled' => true]);
        $this->client = new KlienAiPalsu;
        $this->app->instance(KlienAi::class, $this->client);
        $this->bank = BankAccount::create([
            'account_number' => '987654321', 'account_name' => 'Rekening Privasi Sintetis',
            'bank_name' => 'Bank Contoh', 'initial_balance' => 10_000_000,
        ]);
    }

    public function test_mutations_are_filtered_paginated_and_available_without_ai(): void
    {
        $this->editor->revokePermissionTo('use ai');
        config(['ai.enabled' => false]);
        $expense = $this->expenseCategory();
        $first = $this->transaction('Servis alat berat 10%', $expense, ['transaction_date' => '2026-01-01']);
        $last = $this->transaction('Bunga kas contoh', extra: ['transaction_date' => '2026-06-30', 'transaction_type' => 'credit']);
        $this->transaction('Biaya tahun lama', $expense, ['transaction_date' => '2025-12-31']);
        $this->transaction('Biaya sesudah batas', $expense, ['transaction_date' => '2026-07-01']);
        $this->transaction('Transfer lama', extra: ['reference_number' => 'TRF-SINTETIS']);
        $this->transaction('Transfer baru', extra: ['transfer_group_id' => (string) Str::ulid()]);
        $transfer = TransactionCategory::create(['label' => 'Transfer contoh', 'type' => 'transfer']);
        $this->transaction('Transfer manual', $transfer);
        $adjustment = TransactionCategory::create(['label' => 'Selisih kas contoh', 'type' => 'adjustment']);
        $this->transaction('Koreksi saldo', $adjustment);
        $token = $this->token();

        $page = $this->transactions($token, ['per_page' => 1])->assertOk()
            ->assertJsonPath('current_page', 1)->assertJsonPath('last_page', 2)
            ->assertJsonPath('from', 1)->assertJsonPath('to', 1)->assertJsonPath('total', 2)
            ->assertJsonPath('data.0.id', $last->id)
            ->assertJsonPath('data.0.category_id', null)
            ->assertJsonPath('data.0.allowed_targets', ['b22', 'b23', 'b27']);
        $this->assertStringContainsString('no-store', $page->headers->get('Cache-Control'));
        $this->transactions($token, ['per_page' => 1, 'page' => 2])->assertOk()
            ->assertJsonPath('data.0.id', $first->id);
        $this->transactions($token, ['category_id' => $expense->id, 'direction' => 'debit', 'search' => '10%'])
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $first->id);
        $this->transactions($token, ['search' => $expense->label])->assertOk()->assertJsonPath('total', 1);
        $this->transactions($token, ['category_id' => 'none'])->assertOk()->assertJsonPath('data.0.id', $last->id);
        $this->transactions($token, ['mapping_status' => 'unmapped'])->assertOk()->assertJsonPath('total', 2);
        $this->transactions($token, ['search' => '%'])->assertOk()->assertJsonPath('total', 1);
        $this->transactions($token, ['per_page' => 101])->assertUnprocessable();
        $this->assertSame([], $this->client->permintaan);
        $this->assertDatabaseCount('mining_reports', 0);
    }

    public function test_ai_classifies_mixed_and_uncategorized_mutations_independently_with_private_payload(): void
    {
        $category = $this->expenseCategory();
        $asset = $this->transaction('Transfer ke Vendor Privat: service excavator 11223344', $category, [
            'amount' => 7654321, 'reference_number' => 'REF-PRIVAT-SINTETIS',
            'attachment_path' => 'sintetis/berkas-privat.pdf', 'attachment_name' => 'berkas-privat.pdf',
        ]);
        $office = $this->transaction('Biaya ATK kantor Kontraktor Privat', $category);
        $interest = $this->transaction('Jasa giro bank', extra: ['transaction_type' => 'credit']);
        $ambiguous = $this->transaction('Pembelian solar', $category);
        $noEvidence = $this->transaction('Mutasi anonim tidak spesifik', $category);
        $reversal = $this->transaction('Refund service excavator', $category, ['transaction_type' => 'credit']);
        $later = $this->transaction('Biaya ATK kantor', $category, ['transaction_date' => '2026-07-01']);
        $before = $asset->fresh()->getAttributes();
        $token = $this->token();
        $evidence = $this->transactions($token, ['search' => 'Vendor Privat'])->assertOk()
            ->assertJsonPath('data.0.id', $asset->id)->assertJsonPath('data.0.has_attachment', true)
            ->assertJsonPath('data.0.attachment_name', 'berkas-privat.pdf');
        $this->assertStringContainsString('/c/'.self::TEST_COMPANY.'/storage/sintetis/berkas-privat.pdf', $evidence->json('data.0.attachment_url'));
        $this->client->jawab(['suggestions' => [
            $this->proposal(1, 'c11'), $this->proposal(2, 'b16'), $this->proposal(3, 'b23'),
        ]]);

        $response = $this->suggestions($token, [
            $office->id, $asset->id, $interest->id, $ambiguous->id, $noEvidence->id, $reversal->id, $later->id, 999_999,
        ])->assertOk()
            ->assertJsonPath('suggestions.0.id', $asset->id)->assertJsonPath('suggestions.0.target', 'c11')
            ->assertJsonPath('suggestions.1.id', $office->id)->assertJsonPath('suggestions.1.target', 'b16')
            ->assertJsonPath('suggestions.2.id', $interest->id)->assertJsonPath('suggestions.2.target', 'b23')
            ->assertJsonPath('skipped', [$ambiguous->id, $noEvidence->id, $reversal->id, $later->id, 999_999]);
        $this->assertSame(app(MiningSources::class)->transactionFingerprint($asset), $response->json('suggestions.0.fingerprint'));
        $this->assertSame($evidence->json('data.0.fingerprint'), $response->json('suggestions.0.fingerprint'));
        $this->assertStringContainsString('no-store', $response->headers->get('Cache-Control'));
        $this->assertSame([], $this->client->permintaan[0]['lampiran']);
        $request = json_encode($this->client->permintaan[0], JSON_THROW_ON_ERROR);
        $this->assertStringContainsString('service excavator', $request);
        $this->assertStringContainsString('atk', $request);
        foreach (['Vendor Privat', 'Kontraktor Privat', '11223344', '7654321', 'berkas-privat', 'REF-PRIVAT-SINTETIS', '987654321', 'Rekening Privasi Sintetis', $category->label, '2026-06-18'] as $private) {
            $this->assertStringNotContainsString($private, $request);
        }
        $this->assertSame(MiningTransactionAdvisor::FITUR, AiRequest::sole()->fitur);
        $this->assertDatabaseCount('mining_reports', 0);
        $this->assertSame($before, $asset->fresh()->getAttributes());
    }

    public function test_output_rejects_duplicate_alias_other_transaction_target_unknown_alias_and_wrong_direction(): void
    {
        $maintenance = $this->transaction('Servis alat berat');
        $office = $this->transaction('ATK kantor');
        $interest = $this->transaction('Jasa giro bank', extra: ['transaction_type' => 'credit']);
        $materials = $this->transaction('Material tambang');
        $this->client->jawab(['suggestions' => [
            $this->proposal(1, 'c11'), $this->proposal(1, 'c11'), $this->proposal(2, 'c11'),
            $this->proposal(3, 'b16'), $this->proposal(100, 'c9'), $this->proposal(4, 'c9'),
        ]]);

        $this->suggestions($this->token(), [$maintenance->id, $office->id, $interest->id, $materials->id])
            ->assertOk()->assertJsonCount(1, 'suggestions')->assertJsonPath('suggestions.0.id', $materials->id)
            ->assertJsonPath('skipped', [$maintenance->id, $office->id, $interest->id]);
    }

    public function test_saved_manual_choices_are_skipped_by_ai_and_missing_or_changed_choices_are_visible(): void
    {
        $category = $this->expenseCategory();
        $saved = $this->transaction('ATK kantor', $category);
        $excluded = $this->transaction('Service excavator', $category);
        $untouched = $this->transaction('ATK kantor', $category);
        $token = $this->token();
        $fingerprint = fn (BankTransaction $row) => app(MiningSources::class)->transactionFingerprint($row);
        $this->post(self::URL, self::PERIOD + [
            'action' => 'save', 'token' => $token, 'manual' => [], 'mapping' => [$category->id => 'b24'],
            'transaction_mapping' => [$saved->id => 'b16', $excluded->id => MiningSources::EXCLUDE_TRANSACTION],
            'transaction_evidence' => [$saved->id => $fingerprint($saved), $excluded->id => $fingerprint($excluded)],
        ])->assertSessionHasNoErrors()->assertRedirect();
        $report = MiningReport::sole();
        $this->transactions($report->token, ['mapping_status' => 'excluded'])->assertOk()
            ->assertJsonPath('data.0.id', $excluded->id)->assertJsonPath('data.0.target', '__exclude');
        $this->transactions($report->token, ['mapping_status' => 'mapped'])->assertOk()->assertJsonPath('total', 2);
        $this->client->jawab(['suggestions' => [$this->proposal(1, 'b16')]]);
        $this->suggestions($report->token, [$saved->id, $excluded->id, $untouched->id])->assertOk()
            ->assertJsonCount(1, 'suggestions')->assertJsonPath('suggestions.0.id', $untouched->id)
            ->assertJsonPath('skipped', [$saved->id, $excluded->id]);
        $this->assertSame($report->getAttributes(), $report->fresh()->getAttributes());

        $saved->update(['description' => 'ATK kantor setelah koreksi']);
        $excluded->update(['transaction_date' => '2026-07-01']);
        $this->transactions($report->token, ['mapping_status' => 'stale'])->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $saved->id)
            ->assertJsonPath('data.0.stale', true)->assertJsonPath('missing_overrides', [$excluded->id]);
    }

    public function test_attachment_upload_replacement_rename_and_removal_invalidate_reviewed_evidence(): void
    {
        $transaction = $this->transaction('Service excavator');
        $token = $this->token();
        $oldFingerprint = $this->transactions($token)->assertOk()->json('data.0.fingerprint');
        $transaction->update(['attachment_path' => 'mutasi/berkas-1.pdf', 'attachment_name' => 'nota.pdf']);
        $newFingerprint = $this->transactions($token)->assertOk()->json('data.0.fingerprint');
        $this->assertNotSame($oldFingerprint, $newFingerprint);

        $payload = self::PERIOD + [
            'action' => 'save', 'token' => $token, 'manual' => [], 'mapping' => [],
            'transaction_mapping' => [$transaction->id => MiningSources::EXCLUDE_TRANSACTION],
        ];
        $this->postJson(self::URL, $payload + ['transaction_evidence' => [$transaction->id => $oldFingerprint]])
            ->assertUnprocessable()->assertJsonValidationErrors('report');
        $this->postJson(self::URL, $payload + ['transaction_evidence' => [$transaction->id => $newFingerprint]])->assertRedirect();

        $report = MiningReport::sole();
        foreach ([
            ['attachment_path' => 'mutasi/berkas-2.pdf'],
            ['attachment_name' => 'nota-pengganti.pdf'],
            ['attachment_path' => null, 'attachment_name' => null],
        ] as $change) {
            $transaction->update($change);
            $this->transactions($report->token, ['mapping_status' => 'excluded'])->assertOk()->assertJsonPath('total', 0);
            $stale = $this->transactions($report->token, ['mapping_status' => 'stale'])->assertOk()
                ->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $transaction->id)->assertJsonPath('data.0.stale', true);
            $this->assertNotSame($newFingerprint, $stale->json('data.0.fingerprint'));
        }

        $payload['token'] = $report->token;
        $payload['action'] = 'review';
        $this->postJson(self::URL, $payload + ['transaction_evidence' => [$transaction->id => $newFingerprint]])
            ->assertUnprocessable()->assertJsonValidationErrors('report');
        $this->postJson(self::URL, self::PERIOD + ['action' => 'refresh', 'token' => $report->token])->assertRedirect();
        $report->refresh();
        $this->assertSame('changed', $report->transaction_snapshot['entries'][$transaction->id]['reason']);

        $payload['token'] = $report->token;
        $payload['transaction_mapping'] = [$transaction->id => null];
        $this->postJson(self::URL, $payload)->assertRedirect();
        $this->assertSame('review', $report->fresh()->status);
        $this->assertSame([], $report->fresh()->transaction_mapping);
    }

    public function test_stale_filter_excludes_live_direction_and_category_conflicts_from_mapped(): void
    {
        $category = $this->expenseCategory();
        $refund = $this->transaction('Pengembalian ATK', $category, ['transaction_type' => 'credit']);
        $debit = $this->transaction('ATK kantor', $category);
        $token = $this->token();
        $evidence = collect($this->transactions($token)->assertOk()->json('data'))->pluck('fingerprint', 'id')->all();
        $this->postJson(self::URL, self::PERIOD + [
            'action' => 'save', 'token' => $token, 'manual' => [], 'mapping' => [$category->id => 'b16'],
            'transaction_mapping' => [$refund->id => 'b16', $debit->id => 'b16'], 'transaction_evidence' => $evidence,
        ])->assertRedirect();
        $report = MiningReport::sole();

        // Simulasikan pemetaan kategori yang lebih baru daripada snapshot nilai otomatis.
        $report->update(['mapping' => [$category->id => 'b24']]);
        $this->transactions($report->token, ['mapping_status' => 'stale'])->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $refund->id)->assertJsonPath('data.0.stale', true);
        $this->transactions($report->token, ['mapping_status' => 'mapped'])->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $debit->id);

        $label = $category->label;
        $category->update(['label' => 'ATK dan perlengkapan kantor']);
        $this->transactions($report->token, ['mapping_status' => 'mapped'])->assertOk()->assertJsonPath('total', 0);
        $this->transactions($report->token, ['mapping_status' => 'stale'])->assertOk()->assertJsonPath('total', 2);

        $category->update(['label' => $label]);
        $this->transactions($report->token, ['mapping_status' => 'stale'])->assertOk()->assertJsonPath('total', 1);
        $category->update(['type' => 'income']);
        $this->transactions($report->token, ['mapping_status' => 'stale'])->assertOk()->assertJsonPath('total', 2);
    }

    public function test_permissions_and_draft_status_gate_transaction_endpoints(): void
    {
        $row = $this->transaction('ATK kantor');
        $token = $this->token();
        foreach (self::LIST_PERMISSIONS as $permission) {
            $this->editor->revokePermissionTo($permission);
            $this->transactions($token)->assertForbidden();
            $this->suggestions($token, [$row->id])->assertForbidden();
            $this->editor->givePermissionTo($permission);
        }
        $this->editor->revokePermissionTo('use ai');
        $this->transactions($token)->assertOk();
        $this->suggestions($token, [$row->id])->assertForbidden();
        $this->editor->givePermissionTo('use ai');
        $this->transactions('token-lama')->assertUnprocessable();
        $this->post(self::URL, self::PERIOD + ['action' => 'review', 'token' => $token, 'manual' => [], 'mapping' => []])
            ->assertSessionHasNoErrors()->assertRedirect();
        $review = MiningReport::sole();
        $this->transactions($review->token)->assertUnprocessable();
        $this->suggestions($review->token, [$row->id])->assertUnprocessable();
        $this->assertSame([], $this->client->permintaan);
    }

    public function test_cell_contributors_read_paginated_snapshot_across_report_states_without_bank_payload_details(): void
    {
        $fuel = $this->expenseCategory();
        $debit = $this->transaction('Uraian privat contoh', $fuel, ['amount' => 150_000]);
        $refund = $this->transaction('Koreksi privat contoh', $fuel, ['amount' => 50_000, 'transaction_type' => 'credit']);
        $override = $this->transaction('Bahan bakar tanpa kategori', extra: ['amount' => 80_000]);
        $this->postJson(self::URL, self::PERIOD + [
            'action' => 'save', 'token' => $this->token(), 'manual' => ['cF10' => 0], 'mapping' => [$fuel->id => 'c10'],
            'transaction_mapping' => [$override->id => 'c10'],
            'transaction_evidence' => [$override->id => app(MiningSources::class)->transactionFingerprint($override)],
        ])->assertRedirect();

        $report = MiningReport::sole();
        $this->editor->revokePermissionTo(['edit mining reports', 'use ai']);
        $refund->update(['amount' => 5_000, 'transaction_date' => '2026-07-01']);
        $override->delete();

        foreach (['draft', 'review', 'final'] as $status) {
            $report->update(['status' => $status]);
            $response = $this->contributors(['per_page' => 1])->assertOk()
                ->assertJsonPath('total', 3)->assertJsonPath('last_page', 3)->assertJsonPath('current_page', 1)
                ->assertJsonPath('manual_override', true)->assertJsonPath('automatic_amount', 180_000)
                ->assertJsonPath('revision', 1);
            $this->assertSame([[
                'id' => $override->id, 'date' => '2026-06-18', 'direction' => 'debit',
                'amount' => 80_000, 'method' => 'transaction', 'target' => 'c10',
            ]], $response->json('data'));
            $this->assertStringContainsString('no-store', $response->headers->get('Cache-Control'));
        }

        $later = $report->replicate();
        $later->fill(['revision' => 2, 'status' => 'draft', 'transaction_mapping' => null, 'transaction_snapshot' => null])->save();
        $this->contributors()->assertNotFound();
        $this->contributors(['revision' => 1, 'token' => $report->token, 'per_page' => 1, 'page' => 2])->assertOk()
            ->assertJsonPath('data.0.id', $refund->id)->assertJsonPath('data.0.amount', -50_000)
            ->assertJsonPath('data.0.method', 'category');
        $this->contributors(['revision' => 1, 'per_page' => 1, 'page' => 3])->assertOk()
            ->assertJsonPath('data.0.id', $debit->id)->assertJsonPath('data.0.amount', 150_000);
        $this->contributors(['revision' => 1, 'cell' => 'cE10'])->assertNotFound();
        $this->contributors(['revision' => 1, 'cell' => 'cF21'])->assertNotFound();
        $this->contributors(['revision' => 9])->assertNotFound();
        $this->contributors(['revision' => 1, 'token' => 'token-lama'])->assertUnprocessable()->assertJsonValidationErrors('report');

        $this->editor->revokePermissionTo('view bank-accounts');
        $this->contributors(['revision' => 1])->assertForbidden();
        $this->editor->givePermissionTo('view bank-accounts');
        $this->editor->revokePermissionTo('view mining reports');
        $this->contributors(['revision' => 1])->assertForbidden();
    }

    public function test_disabled_module_hides_both_endpoints(): void
    {
        Company::findOrFail(self::TEST_COMPANY)->setModule('mining', false);

        $this->transactions('draft-token')->assertNotFound();
        $this->suggestions('draft-token', [1])->assertNotFound();
        $this->contributors()->assertNotFound();
        $this->assertSame([], $this->client->permintaan);
    }

    public function test_batch_limiting_validation_and_ai_switches_without_transport(): void
    {
        $row = $this->transaction('Mutasi tanpa petunjuk');
        $token = $this->token();
        $this->suggestions($token, range(1, 26))->assertUnprocessable()->assertJsonValidationErrors('transaction_ids');
        $this->suggestions($token, [$row->id, (string) $row->id])->assertUnprocessable();
        config(['ai.enabled' => false]);
        $this->suggestions($token, [$row->id])->assertUnprocessable()->assertJsonPath('message', AiTidakTersedia::instalasi()->getMessage());
        config(['ai.enabled' => true]);
        CompanyProfile::query()->update(['ai_enabled' => false]);
        $this->suggestions($token, [$row->id])->assertUnprocessable()->assertJsonPath('message', AiTidakTersedia::perusahaan()->getMessage());
        CompanyProfile::query()->update(['ai_enabled' => true]);
        for ($attempt = 4; $attempt < 10; $attempt++) {
            $this->suggestions($token, [$row->id])->assertOk()->assertExactJson(['suggestions' => [], 'skipped' => [$row->id]]);
        }
        $this->suggestions($token, [$row->id])->assertTooManyRequests();
        $this->assertSame([], $this->client->permintaan);
        $this->assertDatabaseCount('ai_requests', 0);
    }

    private function token(): string
    {
        return $this->get(self::URL.'?'.http_build_query(self::PERIOD))->assertOk()->viewData('page')['props']['token'];
    }

    private function transactions(string $token, array $filters = []): TestResponse
    {
        return $this->getJson(self::URL.'/transactions?'.http_build_query(self::PERIOD + ['token' => $token] + $filters));
    }

    private function suggestions(string $token, array $ids): TestResponse
    {
        return $this->postJson(self::URL.'/transaction-suggestions', self::PERIOD + ['token' => $token, 'transaction_ids' => $ids]);
    }

    private function contributors(array $query = []): TestResponse
    {
        return $this->getJson(self::URL.'/transaction-contributors?'.http_build_query(self::PERIOD + $query + ['cell' => 'cF10']));
    }

    private function transaction(string $description, ?TransactionCategory $category = null, array $extra = []): BankTransaction
    {
        return BankTransaction::create($extra + [
            'bank_account_id' => $this->bank->id, 'category_id' => $category?->id,
            'transaction_date' => '2026-06-18', 'transaction_type' => 'debit',
            'amount' => 1_000_000, 'description' => $description,
        ]);
    }

    private function expenseCategory(): TransactionCategory
    {
        return TransactionCategory::create(['label' => 'Operasional campuran privat', 'type' => 'expense', 'pl_group' => 'opex']);
    }

    private function proposal(int $alias, string $target): array
    {
        return ['transaction' => $alias, 'target' => $target, 'confidence' => 'high', 'reason' => 'Uraian memberi petunjuk tujuan transaksi.'];
    }
}
