<?php

namespace Tests\Feature\Admin;

use App\Models\BankAccount;
use App\Models\BankTransaction;
use App\Models\Company;
use App\Models\Organization;
use App\Models\Payment;
use App\Models\User;
use App\Services\CashFlowExportService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class UserControllerTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        Permission::firstOrCreate(['name' => 'manage users']);
        $adminRole = Role::firstOrCreate(['name' => 'admin']);
        $adminRole->givePermissionTo('manage users');
        Role::firstOrCreate(['name' => 'staff']);
        // Dibutuhkan statistik di halaman index (User::role('finance manager')).
        Role::firstOrCreate(['name' => 'finance manager']);

        $this->admin = User::factory()->create();
        $this->admin->assignRole('admin');
    }

    public function test_admin_membatasi_rekening_dan_pencatat_tanpa_mengubah_saldo(): void
    {
        $user = User::factory()->create();
        $user->companies()->attach(self::TEST_COMPANY);
        $account = BankAccount::factory()->create(['initial_balance' => 100]);
        $hidden = BankAccount::factory()->create();
        $own = BankTransaction::factory()->credit()->create(['bank_account_id' => $account->id, 'amount' => 10, 'created_by' => $user->id]);
        $other = BankTransaction::factory()->credit()->create(['bank_account_id' => $account->id, 'amount' => 30, 'created_by' => $this->admin->id]);
        BankTransaction::factory()->credit()->create(['bank_account_id' => $hidden->id, 'amount' => 50, 'created_by' => $user->id]);
        Payment::factory()->create(['bank_account_id' => $account->id, 'amount' => 60, 'created_by' => $this->admin->id]);
        $payload = ['name' => $user->name, 'email' => $user->email, 'status' => 'active', 'role' => 'staff'];
        $url = "/admin/users/{$user->id}";
        $access = ['accounts' => [$account->id], 'own_only' => true];
        $this->actingAs($this->admin)->put($url, [...$payload, 'transaction_access' => $access])->assertSessionHasNoErrors();
        $this->get('/admin/users')->assertOk()->assertInertia(fn ($page) => $page->has('accountOptions', 2)
            ->where('users.data', fn ($rows) => collect($rows)->firstWhere('id', $user->id)['transaction_access']['own_only']));
        foreach (['view bank-accounts', 'view income', 'create income', 'delete income', 'create transfer'] as $permission) {
            $user->givePermissionTo(Permission::findOrCreate($permission));
        }
        $this->actingAs($user)->get('/bank-accounts')->assertOk()->assertInertia(fn ($page) => $page
            ->has('accounts', 1)->where('accounts.0.balance', 200)->where('overallSummary.income', 10));
        $this->getJson('/api/bank-accounts')->assertOk()->assertJsonCount(1);
        $this->getJson('/bank-accounts/transactions?account='.$account->id)->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $own->id);
        $this->getJson('/bank-accounts/payments?account='.$account->id)->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/bank-accounts/transactions?account='.$hidden->id)->assertForbidden();
        $this->get('/bank-accounts?account='.$hidden->id)->assertForbidden();
        $this->delete('/bank-transactions/'.$other->id)->assertNotFound();
        Storage::fake('public');
        foreach ([$own, $other] as $tx) {
            $path = 'transaction-attachments/uji-'.$tx->id.'.txt';
            Storage::disk('public')->put($path, 'uji');
            $tx->update(['attachment_path' => $path]);
        }
        $this->get('/storage/'.$own->attachment_path)->assertOk();
        $this->get('/storage/'.$other->attachment_path)->assertNotFound();
        $this->postJson('/bank-transactions/bulk-delete', ['ids' => [$own->id, $other->id]])->assertForbidden();
        $this->postJson('/bank-transactions/transfer', ['from_account_id' => $account->id, 'to_account_id' => $hidden->id])
            ->assertJsonValidationErrors('to_account_id');
        $this->assertDatabaseHas('bank_transactions', ['id' => $own->id]);
        $report = app(CashFlowExportService::class)->buildReportData();
        $this->assertCount(1, $report['transactions']);
        $this->assertSame(200, $report['closingBalance']);
        $this->actingAs($this->admin)->put($url, [...$payload, 'transaction_access' => ['accounts' => [$account->id], 'own_only' => false]])->assertSessionHasNoErrors();
        $this->actingAs($user)->getJson('/bank-accounts/transactions?account='.$account->id)->assertJsonCount(2, 'data');
        $this->actingAs($this->admin)->put($url, [...$payload, 'transaction_access' => ['accounts' => [], 'own_only' => true]])->assertSessionHasNoErrors();
        $this->actingAs($user)->getJson('/api/bank-accounts')->assertJsonCount(0);
        $this->actingAs($this->admin)->put($url, [...$payload, 'transaction_access' => ['accounts' => null, 'own_only' => false]])->assertSessionHasNoErrors();
        $this->actingAs($user)->getJson('/api/bank-accounts')->assertJsonCount(2);
    }

    public function test_akses_tidak_dapat_diubah_sendiri_dan_transfer_terbatas_tidak_bisa_dihapus_separuh(): void
    {
        $this->actingAs($this->admin);
        $account = BankAccount::factory()->create();
        $other = BankAccount::factory()->create();
        $access = ['accounts' => [$account->id], 'own_only' => true];
        $payload = ['name' => 'Petugas', 'email' => 'petugas@example.test', 'role' => 'staff', 'status' => 'active',
            'password' => 'example-test-123', 'password_confirmation' => 'example-test-123'];
        $this->postJson('/admin/users', [...$payload, 'transaction_access' => ['accounts' => [999999], 'own_only' => false]])
            ->assertUnprocessable()->assertJsonValidationErrors('transaction_access.accounts.0');
        $this->post('/admin/users', [...$payload, 'transaction_access' => $access])->assertSessionHasNoErrors();
        $user = User::whereEmail($payload['email'])->firstOrFail();
        $user->givePermissionTo(['manage users', Permission::findOrCreate('delete transfer')]);
        $group = (string) Str::ulid();
        $tx = BankTransaction::factory()->credit()->create(['bank_account_id' => $account->id, 'reference_number' => 'TRF-TEST',
            'created_by' => $user->id, 'transfer_group_id' => $group]);
        BankTransaction::factory()->debit()->create(['bank_account_id' => $other->id, 'reference_number' => 'TRF-TEST',
            'created_by' => $user->id, 'transfer_group_id' => $group]);
        $this->actingAs($user)->putJson("/admin/users/{$user->id}", [...$payload,
            'transaction_access' => ['accounts' => null, 'own_only' => false]])->assertUnprocessable();
        $this->delete("/bank-transactions/{$tx->id}")->assertForbidden();
        $this->assertDatabaseCount('bank_transactions', 2);
        $this->get('/admin/users')->assertInertia(fn ($page) => $page->where('accountOptions', null));
    }

    public function test_admin_can_update_a_user(): void
    {
        $target = User::factory()->create(['status' => 'inactive']);
        $target->assignRole('staff');
        // Keanggotaan perusahaan WAJIB disetel eksplisit: actingAs() hanya
        // mendaftarkan user yang login, bukan sasarannya. Di produksi sasaran
        // selalu anggota — /admin/users hanya melisting anggota — jadi tanpa
        // baris ini fixture-nya menguji keadaan yang tidak mungkin terjadi.
        $target->companies()->syncWithoutDetaching([self::TEST_COMPANY]);

        $this->actingAs($this->admin)
            ->put("/admin/users/{$target->id}", [
                'name' => 'Nama Baru',
                'email' => $target->email,
                'status' => 'active',
                'role' => 'staff',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', [
            'id' => $target->id,
            'name' => 'Nama Baru',
            'status' => 'active',
        ]);
    }

    /**
     * GERBANG. `manage users` adalah izin, bukan keanggotaan.
     *
     * `users` hidup di database CENTRAL, jadi route-model binding menemukan
     * pengguna perusahaan MANA PUN dari id-nya. Sebelum penjaga dipasang, PUT
     * ke id pengguna perusahaan lain menjawab 422 — validasi sudah berjalan,
     * artinya barisnya ditemukan dan hampir diperbarui, termasuk sandi dan
     * role-nya. Harus 404, bukan 403: keberadaan pengguna perusahaan lain bukan
     * informasi yang perlu dibocorkan.
     */
    public function test_admin_cannot_update_user_of_another_company(): void
    {
        $asing = User::factory()->create(['name' => 'Milik PT Lain']);
        $asing->assignRole('staff');
        $asing->companies()->detach();

        $this->actingAs($this->admin)
            ->put("/admin/users/{$asing->id}", [
                'name' => 'Diubah Dari Luar',
                'email' => $asing->email,
                'status' => 'active',
                'role' => 'staff',
            ])
            ->assertNotFound();

        $this->assertDatabaseHas('users', [
            'id' => $asing->id,
            'name' => 'Milik PT Lain',
        ]);
    }

    public function test_admin_cannot_delete_user_of_another_company(): void
    {
        $asing = User::factory()->create();
        $asing->companies()->detach();

        $this->actingAs($this->admin)
            ->delete("/admin/users/{$asing->id}")
            ->assertNotFound();

        $this->assertDatabaseHas('users', ['id' => $asing->id]);
    }

    public function test_bulk_delete_skips_users_of_another_company(): void
    {
        $milikKita = User::factory()->create();
        $milikKita->companies()->syncWithoutDetaching([self::TEST_COMPANY]);

        $asing = User::factory()->create();
        $asing->companies()->detach();

        $this->actingAs($this->admin)
            ->post('/admin/users/bulk-delete', ['ids' => [$milikKita->id, $asing->id]])
            ->assertRedirect();

        $this->assertDatabaseMissing('users', ['id' => $milikKita->id]);
        $this->assertDatabaseHas('users', ['id' => $asing->id]);
    }

    public function test_user_list_only_contains_members_of_active_company(): void
    {
        $anggota = User::factory()->create(['name' => 'Anggota Perusahaan Ini']);
        $anggota->companies()->syncWithoutDetaching([self::TEST_COMPANY]);

        $asing = User::factory()->create(['name' => 'Anggota PT Lain']);
        $asing->companies()->detach();

        $terlihat = $this->actingAs($this->admin)
            ->get('/admin/users')
            ->assertOk()
            ->viewData('page')['props']['users']['data'];

        $nama = array_column($terlihat, 'name');

        $this->assertContains('Anggota Perusahaan Ini', $nama);
        $this->assertNotContains(
            'Anggota PT Lain',
            $nama,
            'BOCOR: daftar pengguna memuat anggota perusahaan lain. Tabel `users` central — '
            .'Admin\UserController::index() kehilangan cakupan memberOfCurrentCompany().'
        );
    }

    public function test_update_is_forbidden_without_manage_users(): void
    {
        $noPerm = User::factory()->create();
        $target = User::factory()->create();
        $target->assignRole('staff');

        $this->actingAs($noPerm)
            ->put("/admin/users/{$target->id}", [
                'name' => 'Hack',
                'email' => $target->email,
                'status' => 'active',
                'role' => 'staff',
            ])
            ->assertForbidden();

        $this->assertDatabaseMissing('users', ['name' => 'Hack']);
    }

    /**
     * Penugasan lintas perusahaan: inti pengelolaan grup.
     *
     * Sebelum ini tidak ada satu pun jalur UI yang bisa menempatkan satu orang di
     * dua perusahaan — hanya `central:bootstrap`, `central:import-users`, dan
     * pembuatan user baru ke perusahaan yang sedang aktif. Praktisnya sebuah grup
     * tidak bisa menempatkan satu finance manager di dua PT tanpa membuka tinker.
     */
    public function test_admin_can_assign_user_to_multiple_companies(): void
    {
        $lain = $this->perusahaanLainSeorganisasi('kedua');

        $target = User::factory()->create();
        $target->companies()->syncWithoutDetaching([self::TEST_COMPANY]);
        $target->assignRole('staff');

        $this->actingAs($this->admin)
            ->put("/admin/users/{$target->id}", [
                'name' => $target->name,
                'email' => $target->email,
                'status' => 'active',
                'role' => 'staff',
                'companies' => [self::TEST_COMPANY, $lain->getKey()],
            ])
            ->assertRedirect();

        $this->assertEqualsCanonicalizing(
            [self::TEST_COMPANY, $lain->getKey()],
            $target->fresh()->companies()->pluck('companies.id')->all(),
            'Keanggotaan perusahaan tidak tersimpan.'
        );
    }

    /**
     * Peran bersifat per-perusahaan (Spatie teams). Menambahkan orang ke perusahaan
     * tanpa memberinya peran di sana menghasilkan akun yang bisa masuk tetapi tidak
     * boleh melakukan apa pun — terlihat seperti bug, bukan seperti konfigurasi.
     */
    public function test_role_is_granted_in_every_assigned_company(): void
    {
        $lain = $this->perusahaanLainSeorganisasi('ketiga');

        $target = User::factory()->create();
        $target->companies()->syncWithoutDetaching([self::TEST_COMPANY]);

        $this->actingAs($this->admin)
            ->put("/admin/users/{$target->id}", [
                'name' => $target->name,
                'email' => $target->email,
                'status' => 'active',
                'role' => 'staff',
                'companies' => [self::TEST_COMPANY, $lain->getKey()],
            ])
            ->assertRedirect();

        foreach ([self::TEST_COMPANY, $lain->getKey()] as $slug) {
            setPermissionsTeamId($slug);
            $segar = User::find($target->id);
            $this->assertTrue(
                $segar->hasRole('staff'),
                "Pengguna tidak punya peran staff di perusahaan {$slug} — bisa masuk tapi tanpa izin apa pun."
            );
        }

        setPermissionsTeamId(self::TEST_COMPANY);
    }

    /**
     * GERBANG WEWENANG. `users` dan `companies` hidup di database PUSAT, jadi slug
     * perusahaan milik organisasi lain terjangkau dari sini hanya dengan mengirimnya
     * di request. Admin tidak boleh bisa menitipkan siapa pun ke luar grupnya.
     */
    public function test_cannot_assign_user_to_company_of_another_organization(): void
    {
        $asing = Organization::create(['name' => 'Grup Asing', 'slug' => 'grup-asing', 'company_quota' => 5]);
        $perusahaanAsing = Company::withoutEvents(fn () => Company::create([
            'id' => 'pt-asing',
            'organization_id' => $asing->id,
            'name' => 'PT Asing',
            'abbreviation' => 'ASG',
        ]));

        $target = User::factory()->create();
        $target->companies()->syncWithoutDetaching([self::TEST_COMPANY]);
        $target->assignRole('staff');

        $this->actingAs($this->admin)
            ->put("/admin/users/{$target->id}", [
                'name' => $target->name,
                'email' => $target->email,
                'status' => 'active',
                'role' => 'staff',
                'companies' => [self::TEST_COMPANY, $perusahaanAsing->getKey()],
            ])
            ->assertRedirect();

        $this->assertNotContains(
            $perusahaanAsing->getKey(),
            $target->fresh()->companies()->pluck('companies.id')->all(),
            'BOCOR: admin berhasil menugaskan pengguna ke perusahaan milik organisasi LAIN.'
        );
    }

    /**
     * Admin tidak boleh mengunci dirinya sendiri di luar perusahaan yang sedang
     * dibuka: request berikutnya ditolak EnsureUserBelongsToCompany dan tidak ada
     * jalan kembali lewat UI.
     */
    public function test_admin_cannot_remove_own_membership_of_active_company(): void
    {
        $lain = $this->perusahaanLainSeorganisasi('keempat');
        $this->admin->companies()->syncWithoutDetaching([self::TEST_COMPANY, $lain->getKey()]);

        $this->actingAs($this->admin)
            ->put("/admin/users/{$this->admin->id}", [
                'name' => $this->admin->name,
                'email' => $this->admin->email,
                'status' => 'active',
                'role' => 'admin',
                'companies' => [$lain->getKey()],
            ])
            ->assertRedirect();

        $this->assertContains(
            self::TEST_COMPANY,
            $this->admin->fresh()->companies()->pluck('companies.id')->all(),
            'Admin berhasil mengeluarkan dirinya sendiri dari perusahaan yang sedang dibuka.'
        );
    }

    public function test_company_list_cannot_be_emptied(): void
    {
        $target = User::factory()->create();
        $target->companies()->syncWithoutDetaching([self::TEST_COMPANY]);
        $target->assignRole('staff');

        $this->actingAs($this->admin)
            ->put("/admin/users/{$target->id}", [
                'name' => $target->name,
                'email' => $target->email,
                'status' => 'active',
                'role' => 'staff',
                'companies' => [],
            ])
            ->assertSessionHasErrors('companies');
    }

    /** Perusahaan kedua di organisasi yang sama dengan perusahaan test. */
    private function perusahaanLainSeorganisasi(string $suffix): Company
    {
        $aktif = Company::findOrFail(self::TEST_COMPANY);

        return Company::withoutEvents(fn () => Company::firstOrCreate(
            ['id' => "pt-{$suffix}"],
            [
                'organization_id' => $aktif->organization_id,
                'name' => 'PT '.ucfirst($suffix),
                'abbreviation' => strtoupper(substr($suffix, 0, 3)),
            ]
        ));
    }
}
