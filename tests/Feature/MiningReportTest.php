<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\Company;
use App\Models\MiningReport;
use App\Models\Permission;
use App\Models\Role;
use App\Models\TransactionCategory;
use App\Models\User;
use App\Services\Mining\MiningSources;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MiningReportTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/reports/mining';

    private const PERIOD = ['year' => 2026, 'quarter' => 1];

    private User $editor;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->editor = User::factory()->create();
        foreach (['view mining reports', 'edit mining reports', 'finalize mining reports', 'manage companies'] as $name) {
            $this->editor->givePermissionTo(Permission::firstOrCreate(['name' => $name]));
        }
        $this->actingAs($this->editor);
        Company::findOrFail(self::TEST_COMPANY)->setModule('mining', true);
    }

    private function token(): string
    {
        return $this->get(self::URL.'?year=2026&quarter=1')->assertOk()->viewData('page')['props']['token'];
    }

    private function submit(string $action, array $manual = [], array $mapping = [], ?string $token = null)
    {
        return $this->post(self::URL, self::PERIOD + [
            'token' => $token ?? $this->token(), 'action' => $action, 'manual' => $manual, 'mapping' => $mapping,
        ]);
    }

    public function test_disabled_company_and_unauthorized_members_cannot_access_any_endpoint(): void
    {
        $company = Company::findOrFail(self::TEST_COMPANY);
        $this->editor->givePermissionTo([
            Permission::findOrCreate('view bank-accounts'),
            Permission::findOrCreate('use ai'),
        ]);
        $this->submit('save', ['aE41' => 1000])->assertSessionHasNoErrors()->assertRedirect();
        $draftToken = $this->token();
        $company->setModule('mining', false);
        tenancy()->end();
        $this->get(self::URL)->assertNotFound();
        $this->postJson(self::URL.'/suggestions')->assertNotFound();
        $this->assertDatabaseCount('mining_reports', 1);
        $this->get(self::URL.'/export')->assertNotFound();
        $this->post(self::URL)->assertNotFound();
        $this->post('/admin/companies/'.self::TEST_COMPANY.'/mining', ['enabled' => true])->assertForbidden();
        $this->artisan('central:module', ['company' => self::TEST_COMPANY, 'module' => 'mining', 'state' => 'on'])->assertSuccessful();
        $this->assertTrue($company->fresh()->hasModule('mining'));
        tenancy()->end();
        $this->assertSame($draftToken, $this->token());
        $this->actingAs(User::factory()->create());
        $this->get(self::URL)->assertForbidden();
        $this->get(self::URL.'/export')->assertForbidden();
        $this->post(self::URL)->assertForbidden();
    }

    public function test_disabled_company_cannot_change_hidden_permissions_through_bulk_actions(): void
    {
        Company::findOrFail(self::TEST_COMPANY)->setModule('mining', false);
        foreach (['view permissions', 'manage permissions'] as $permission) {
            $this->editor->givePermissionTo(Permission::firstOrCreate(['name' => $permission]));
        }
        $role = Role::firstOrCreate(['name' => 'qc-mining']);
        $role->givePermissionTo('view mining reports');
        $props = $this->get('/admin/permissions')->assertOk()->viewData('page')['props'];
        $this->assertArrayNotHasKey('Mining Reports', $props['groupedPermissions']);
        $id = Permission::where('name', 'view mining reports')->firstOrFail()->id;
        $this->post('/admin/permissions/toggle', ['role_id' => $role->id, 'permission_id' => $id])->assertNotFound();
        $this->delete('/admin/permissions/'.$id)->assertNotFound();
        foreach (['revoke', 'grant'] as $action) {
            $this->post('/admin/permissions/sync-all', ['role_id' => $role->id, 'action' => $action])->assertRedirect();
            $this->assertTrue($role->fresh()->hasPermissionTo('view mining reports'));
            $this->assertFalse($role->fresh()->hasPermissionTo('finalize mining reports'));
        }
    }

    public function test_final_preserves_its_snapshot_after_revision_refresh_and_export(): void
    {
        $bank = $this->bank();
        $firstToken = $this->token();
        $cells = ['aE41' => 1000, 'bF7' => 0, 'bF8' => 0, 'eQ7' => '=1+1'];
        $this->submit('save', $cells, [], $firstToken)->assertSessionHasNoErrors()->assertRedirect();
        $saved = MiningReport::sole();
        $this->assertSame([], $saved->matrix['issues']);
        $this->submit('save', [], [], $firstToken)->assertSessionHasErrors('report');
        $this->submit('review', $cells)->assertRedirect();
        $this->submit('save', [])->assertSessionHasErrors('report');
        $this->editor->revokePermissionTo('finalize mining reports');
        $this->submit('finalize')->assertForbidden();
        $this->editor->givePermissionTo('finalize mining reports');
        $this->submit('finalize', ['aE41' => 999])->assertRedirect();
        $locked = $saved->fresh();
        $this->assertSame('final', $locked->status);
        $this->assertSame(1000, $locked->manual['aE41']);
        $this->submit('refresh')->assertSessionHasErrors('report');
        $this->submit('revise')->assertRedirect();
        $bank->update(['initial_balance' => 1350]);
        $this->submit('refresh')->assertRedirect();
        $this->assertSame(1350, MiningReport::where('revision', 2)->firstOrFail()->matrix['values']['aE8']);
        $this->assertSame($locked->matrix, $locked->fresh()->matrix);
        $this->get(self::URL.'?year=2026&quarter=1&revision=9')->assertNotFound();
        $previous = $this->get(self::URL.'?year=2026&quarter=1&revision=1')->assertOk()->viewData('page')['props'];
        $this->assertSame($locked->token, $previous['token']);
        $this->assertSame('finance', $previous['matrix']['sources']['aE8']);
        $this->assertSame(1000, $previous['matrix']['values']['aE8']);
        $this->assertSame('manual', $previous['matrix']['sources']['eQ7']);
        $this->assertSame('manual', $previous['matrix']['originalSources']['eQ7']);
        $this->assertArrayNotHasKey('aF8', $previous['matrix']['sources']);
        $export = $this->get(self::URL.'/export?year=2026&quarter=1&revision=1')->assertOk()->assertDownload();
        $this->assertStringStartsWith('PK', $export->streamedContent());
        $this->assertArrayNotHasKey('sources', $locked->fresh()->matrix);
        $next = $this->get(self::URL.'?year=2026&quarter=2')->assertOk()->viewData('page')['props'];
        $this->assertSame(1000, $next['matrix']['values']['aE8']);
        $this->assertSame(1350, $next['matrix']['values']['aF8']);
    }

    public function test_rejects_invalid_cells_mappings_and_unreconciled_finalization(): void
    {
        $this->submit('save', ['bF8' => 100000, 'bF9' => 999999999999999])->assertSessionHasErrors('report');
        $this->post(self::URL, self::PERIOD + ['token' => $this->token(), 'action' => 'review'])
            ->assertSessionHasErrors(['mapping', 'manual']);
        foreach ([['aE22' => 99], ['aF8' => 0], ['bF8' => -1], ['bF8' => '1.2345'], ['bF9' => -1], ['aE41' => '1.2'], ['eQ7' => ['x']]] as $cells) {
            $this->submit('save', $cells)->assertSessionHasErrors('report');
        }
        $this->submit('save', [], [999999 => 'b14'])->assertSessionHasErrors('report');
        $this->assertSame(0, MiningReport::count());
        $this->submit('save', ['aE41' => 100])->assertRedirect();
        $this->submit('review', ['aE41' => 100])->assertRedirect();
        $this->submit('finalize')->assertSessionHasErrors('report');
        $this->submit('reopen')->assertRedirect();
        $this->assertSame('draft', MiningReport::sole()->status);
    }

    public function test_category_totals_respect_dates_direction_and_manual_zero(): void
    {
        $bank = $this->bank();
        $category = TransactionCategory::create(['label' => 'Bahan bakar contoh', 'type' => 'expense']);
        foreach (['2026-01-01' => 70, '2026-03-31' => 20, '2026-04-01' => 500, '2026-03-26' => -10] as $date => $value) {
            BankTransaction::create([
                'bank_account_id' => $bank->id, 'category_id' => $category->id,
                'transaction_date' => $date, 'amount' => abs($value),
                'transaction_type' => $value > 0 ? 'debit' : 'credit', 'description' => 'Contoh',
            ]);
        }
        $this->submit('save', [], [$category->id => 'c10'])->assertSessionHasNoErrors();
        $record = MiningReport::sole();
        $this->assertSame(80, $record->automatic['cE10']);
        $this->assertSame(920, $record->automatic['aE8']);
        $this->assertSame(80, $record->matrix['values']['bF11']);
        $this->submit('save', ['cE10' => 0], $record->mapping)->assertSessionHasNoErrors();
        $this->assertSame(0, $record->fresh()->matrix['values']['bF11']);
        $matrix = $this->get(self::URL.'?year=2026&quarter=1')->assertOk()->viewData('page')['props']['matrix'];
        $this->assertSame('override', $matrix['sources']['cE10']);
        $this->assertSame(['cE10' => 'finance'], $matrix['originalSources']);
        $this->assertSame('unmapped', $matrix['sources']['eE9']);
        $this->assertArrayNotHasKey('bF11', $matrix['sources']);
        $this->submit('save', [], [$category->id => 'e9'])->assertSessionHasNoErrors();
        $this->assertSame(70, $record->fresh()->automatic['eE9']);
        $this->assertSame(10, $record->fresh()->automatic['eG9']);
    }

    public function test_transaction_mapping_splits_category_without_touching_bank_data_or_double_counting(): void
    {
        $this->editor->givePermissionTo(Permission::findOrCreate('view bank-accounts'));
        $bank = $this->bank();
        $category = TransactionCategory::create(['label' => 'Beban gabungan', 'type' => 'expense']);
        $fallback = $this->transaction($bank, 70, $category->id);
        $reclassified = $this->transaction($bank, 20, $category->id);
        $excluded = $this->transaction($bank, 30, $category->id);
        $refund = $this->transaction($bank, 10, $category->id, 'credit');
        $uncategorized = $this->transaction($bank, 15, null, 'credit');
        $mapping = [$category->id => 'c10'];
        $rows = [$reclassified, $excluded, $uncategorized, $refund];

        $this->classify([
            $reclassified->id => 'e9', $excluded->id => MiningSources::EXCLUDE_TRANSACTION,
            $uncategorized->id => 'b22', $refund->id => 'c10',
        ], $rows, $mapping)->assertRedirect();

        $report = MiningReport::sole();
        $this->assertSame(60, $report->automatic['cE10']);
        $this->assertSame(20, $report->automatic['eE9']);
        $this->assertSame(15, $report->automatic['bF22']);
        $this->assertSame(905, $report->automatic['aE8']);
        $this->assertSame('category', $report->transaction_snapshot['entries'][$fallback->id]['source']);
        $this->assertSame('eE9', $report->transaction_snapshot['entries'][$reclassified->id]['cell']);
        $this->assertDatabaseHas('mining_transaction_mapping_changes', ['mining_report_id' => $report->id, 'user_id' => $this->editor->id]);
        $this->assertSame($category->id, $reclassified->fresh()->category_id);
        $this->assertNull($uncategorized->fresh()->category_id);

        $this->submit('save', ['cE10' => 0], $mapping)->assertSessionHasNoErrors();
        $this->assertSame(0, $report->fresh()->matrix['values']['cE10']);
        $this->assertCount(4, $report->fresh()->transaction_mapping);
        $this->classify([$reclassified->id => null], [], $mapping)->assertRedirect();
        $this->assertSame(80, $report->fresh()->automatic['cE10']);
        $this->assertArrayNotHasKey('eE9', $report->fresh()->automatic);
        $this->assertDatabaseCount('mining_transaction_mapping_changes', 2);

        $props = $this->get(self::URL.'?year=2026&quarter=1')->assertOk()->viewData('page')['props'];
        $this->assertSame(4, $props['transactionCoverage']['mapped']);
        $this->assertSame(['category' => 2, 'transaction' => 1], ((array) $props['matrix']['transactionSources'])['cE10']);
        $this->editor->revokePermissionTo('view bank-accounts');
        $props = $this->get(self::URL.'?year=2026&quarter=1')->assertOk()->viewData('page')['props'];
        $this->assertSame([], (array) $props['transactionMapping']);
        $this->assertNull($props['transactionCoverage']);
        $this->assertArrayNotHasKey('transactionSources', $props['matrix']);
    }

    public function test_transaction_mapping_rejects_ineligible_direction_period_and_unverified_evidence(): void
    {
        $bank = $this->bank();
        $transfer = TransactionCategory::create(['label' => 'Transfer contoh', 'type' => 'transfer']);
        $adjustment = TransactionCategory::create(['label' => 'Penyesuaian contoh', 'type' => 'adjustment']);
        $eligible = $this->transaction($bank, 20);
        $nextQuarter = $this->transaction($bank, 40, date: '2026-04-01');
        $transferLeg = $this->transaction($bank, 50, $transfer->id);
        $referenceLeg = $this->transaction($bank, 50);
        $referenceLeg->update(['reference_number' => 'TRF-CONTOH']);
        $adjustmentRow = $this->transaction($bank, 50, $adjustment->id);
        $this->classify([$eligible->id => 'c10'], [$eligible])->assertForbidden();

        $this->editor->givePermissionTo(Permission::findOrCreate('view bank-accounts'));
        foreach ([$nextQuarter, $transferLeg, $referenceLeg, $adjustmentRow] as $row) {
            $this->classify([$row->id => 'c10'], [$row])->assertUnprocessable()->assertJsonValidationErrors('report');
        }
        $this->classify([$eligible->id => 'b22'], [$eligible])->assertUnprocessable()->assertJsonValidationErrors('report');
        $this->classify([$eligible->id => 'c10'])->assertUnprocessable()->assertJsonValidationErrors('report');
        $this->assertDatabaseCount('mining_reports', 0);
    }

    public function test_changed_or_deleted_evidence_requires_review_and_preserves_the_final_revision(): void
    {
        $this->editor->givePermissionTo(Permission::findOrCreate('view bank-accounts'));
        $transaction = $this->transaction($this->bank(), 20);
        $cells = ['aE41' => 1000, 'bF7' => 0, 'bF8' => 0];
        $this->classify([$transaction->id => 'c10'], [$transaction])->assertRedirect();
        $this->submit('review', $cells)->assertSessionHasNoErrors();
        $changed = $transaction->fresh();
        $changed->update(['amount' => 25]);
        $this->submit('finalize')->assertSessionHasErrors('report');
        $this->assertSame('review', MiningReport::sole()->status);

        $this->submit('reopen')->assertSessionHasNoErrors();
        $this->submit('refresh')->assertSessionHasNoErrors();
        $stale = MiningReport::sole();
        $this->assertSame('changed', $stale->transaction_snapshot['entries'][$transaction->id]['reason']);
        $this->assertArrayNotHasKey('cE10', $stale->automatic);
        $this->submit('review', $cells)->assertSessionHasErrors('report');
        $this->classify([$transaction->id => 'c10'], [$transaction])->assertUnprocessable();
        $this->classify([$changed->id => 'c10'], [$changed])->assertRedirect();
        $this->submit('review', $cells)->assertSessionHasNoErrors();
        $this->submit('finalize')->assertSessionHasNoErrors();
        $this->submit('revise')->assertSessionHasNoErrors();

        $changed->delete();
        $this->submit('refresh')->assertSessionHasNoErrors();
        $revised = MiningReport::where('revision', 2)->sole();
        $this->assertSame('missing', $revised->transaction_snapshot['entries'][$transaction->id]['reason']);
        $this->classify([$transaction->id => null])->assertRedirect();
        $this->assertSame([], $revised->fresh()->transaction_mapping);
        $original = MiningReport::where('revision', 1)->sole();
        $this->assertSame(25, $original->automatic['cE10']);
        $this->assertSame('transaction', $original->transaction_snapshot['entries'][$transaction->id]['source']);
    }

    private function classify(array $decisions, array $rows = [], array $mapping = [])
    {
        $sources = app(MiningSources::class);
        $evidence = [];
        foreach ($rows as $row) {
            $evidence[$row->id] = $sources->transactionFingerprint($row);
        }

        return $this->postJson(self::URL, self::PERIOD + [
            'token' => $this->token(), 'action' => 'save', 'manual' => [], 'mapping' => $mapping,
            'transaction_mapping' => $decisions, 'transaction_evidence' => $evidence,
        ]);
    }

    private function transaction(BankAccount $bank, int $amount, ?int $category = null, string $direction = 'debit', string $date = '2026-01-08'): BankTransaction
    {
        return BankTransaction::create([
            'bank_account_id' => $bank->id, 'category_id' => $category, 'transaction_date' => $date,
            'amount' => $amount, 'transaction_type' => $direction, 'description' => 'Mutasi contoh',
        ]);
    }

    private function bank(): BankAccount
    {
        return BankAccount::create(['account_number' => '123', 'account_name' => 'Contoh', 'bank_name' => 'Contoh', 'initial_balance' => 1000]);
    }
}
