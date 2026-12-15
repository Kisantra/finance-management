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

    private function bank(): BankAccount
    {
        return BankAccount::create(['account_number' => '123', 'account_name' => 'Contoh', 'bank_name' => 'Contoh', 'initial_balance' => 1000]);
    }
}
