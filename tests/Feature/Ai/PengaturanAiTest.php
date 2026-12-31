<?php

namespace Tests\Feature\Ai;

use App\Models\AiRequest;
use App\Models\CompanyProfile;
use App\Models\User;
use Database\Seeders\MasterPermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Sakelar Fitur AI di Profil perusahaan: tersedia tanpa konfigurasi server, menyimpan company_profiles.ai_enabled, dan menampilkan pemakaian bulan berjalan.
 */
class PengaturanAiTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        Permission::firstOrCreate(['name' => 'manage company profile']);
        Role::firstOrCreate(['name' => 'admin'])->givePermissionTo('manage company profile');

        $this->admin = User::factory()->create();
        $this->admin->assignRole('admin');
    }

    public function test_tes_openai_memerlukan_kedua_izin_dan_kunci_aktif(): void
    {
        Http::preventStrayRequests();
        Http::fake();
        config(['ai.enabled' => false]);
        $url = '/settings/company/openai-key/test';
        $izin = Permission::firstOrCreate(['name' => 'use ai']);
        $staf = User::factory()->create();
        $staf->givePermissionTo($izin);
        $this->actingAs($staf)->postJson($url)->assertForbidden();
        $this->actingAs($this->admin)->postJson($url)->assertForbidden();
        $this->admin->givePermissionTo($izin);
        $this->postJson($url)->assertOk()->assertJsonPath('ok', false)->assertSee('Tambahkan kunci');
        $profil = CompanyProfile::factory()->create(['ai_enabled' => false]);
        $profil->openai_api_key = 'sk-'.str_repeat('t', 30);
        $profil->save();
        $this->postJson($url)->assertOk()->assertJsonPath('ok', false)->assertSee('belum dinyalakan');
        Http::assertNothingSent();
    }

    public function test_koneksi_openai_menguji_model_tanpa_data_perusahaan_dan_menyaring_galat(): void
    {
        $this->admin->givePermissionTo(Permission::firstOrCreate(['name' => 'use ai']));
        $this->actingAs($this->admin);
        config(['ai.enabled' => false, 'ai.batas_bulanan_usd' => 0]);
        $profil = CompanyProfile::factory()->create(['ai_enabled' => true, 'name' => 'Contoh Privat']);
        $profil->openai_api_key = $key = 'sk-'.str_repeat('x', 30);
        $profil->save();
        $url = '/settings/company/openai-key/test';
        Http::preventStrayRequests();
        Http::fakeSequence()
            ->push(['error' => ['code' => 'insufficient_quota', 'message' => $key]], 429)
            ->push(['status' => 'completed', 'output' => [
                ['type' => 'message', 'content' => [['type' => 'output_text', 'text' => '{"ok":true}']]],
            ]])
            ->push(['status' => 'incomplete', 'output' => []]);

        $this->postJson($url)->assertJsonPath('ok', false)->assertSee('Kuota API')->assertDontSee($key);
        $this->postJson($url)->assertExactJson(['ok' => true, 'model' => config('ai.openai_model')]);
        $this->postJson($url)->assertJsonPath('ok', false)->assertSee('tidak memberikan jawaban tes');
        Http::assertSentCount(3);
        Http::assertSent(fn ($r) => $r->url() === 'https://api.openai.com/v1/responses'
            && $r->hasHeader('Authorization', 'Bearer '.$key) && $r['store'] === false
            && $r['model'] === config('ai.openai_model') && $r['max_output_tokens'] === 512
            && ! str_contains($r->body(), $profil->name));
        $this->assertSame(3, AiRequest::where('fitur', 'tes-openai')->count());
    }

    public function test_pilihan_model_dibatasi_kunci_dan_tes_yang_berhasil(): void
    {
        $this->actingAs($this->admin);
        $url = '/settings/company/openai-key/test';
        $list = '/settings/company/openai-models';
        $this->getJson($list)->assertForbidden();
        $this->admin->givePermissionTo(Permission::firstOrCreate(['name' => 'use ai']));
        $profile = CompanyProfile::factory()->create(['ai_enabled' => true]);
        $profile->openai_api_key = 'sk-'.str_repeat('z', 25);
        $profile->save();
        Http::preventStrayRequests();
        Http::fake([
            'https://api.openai.com/v1/models' => Http::response(['data' => [
                ['id' => 'gpt-6.2-astra'], ['id' => 'gpt-6-luna'], ['id' => 'audio-only'],
            ]]),
            'https://api.openai.com/v1/responses' => Http::sequence()
                ->push(['error' => ['code' => 'model_not_found']], 404)
                ->push(['status' => 'completed', 'output' => [
                    ['type' => 'message', 'content' => [['type' => 'output_text', 'text' => '{"ok":true}']]],
                ]]),
        ]);
        $models = $this->getJson($list)->assertOk()->json('models');
        $this->assertSame(['gpt-6.2-astra', 'gpt-6-luna'], array_keys($models));
        $this->assertNotContains('none', $models['gpt-6.2-astra']['efforts']);
        $this->postJson($url, ['model' => 'gpt-5-mini', 'effort' => 'low'])->assertJsonPath('ok', false);
        $this->postJson($url, ['model' => 'gpt-6.2-astra', 'effort' => 'none'])->assertJsonPath('ok', false);
        $choice = ['model' => 'gpt-6-luna', 'effort' => 'medium'];
        $this->postJson($url, $choice)->assertJsonPath('ok', false);
        $this->assertNull($profile->refresh()->openai_model);
        $this->postJson($url, $choice)->assertOk()->assertJsonPath('ok', true);
        $this->assertSame('gpt-6-luna', $profile->refresh()->openai_model);
        $this->assertSame('medium', $profile->openai_effort);
        Http::assertSent(fn ($r) => $r->method() === 'POST' && $r['model'] === 'gpt-6-luna' && $r['reasoning']['effort'] === 'medium');
        $this->get('/settings/company')->assertInertia(fn ($page) => $page->where('ai.model', 'gpt-6-luna')->where('ai.effort', 'medium'));
    }

    public function test_model_tanpa_effort_tidak_mengirim_reasoning_dan_memakai_tarif_yang_sesuai(): void
    {
        $this->admin->givePermissionTo(Permission::firstOrCreate(['name' => 'use ai']));
        $this->actingAs($this->admin);
        $profile = CompanyProfile::factory()->create(['ai_enabled' => true]);
        $profile->openai_api_key = 'sk-'.str_repeat('t', 28);
        $profile->openai_model = 'gpt-4.1-mini';
        $profile->save();
        Http::fake(['https://api.openai.com/v1/responses' => Http::response([
            'status' => 'completed', 'output' => [
                ['type' => 'message', 'content' => [['type' => 'output_text', 'text' => '{"ok":true}']]],
            ], 'usage' => ['input_tokens' => 1000, 'output_tokens' => 100],
        ])]);
        $this->postJson('/settings/company/openai-key/test')->assertJsonPath('ok', true);
        Http::assertSent(fn ($r) => $r['model'] === 'gpt-4.1-mini' && ! isset($r['reasoning']));
        $this->assertSame(560, AiRequest::sole()->biaya_mikro_usd);
    }

    public function test_pengaturan_openai_tersedia_tanpa_konfigurasi_server(): void
    {
        config(['ai.enabled' => false, 'ai.api_key' => 'sk-tes']);

        $this->actingAs($this->admin)->get('/settings/company')
            ->assertInertia(fn ($page) => $page->where('ai.provider', 'OpenAI')->where('ai.server_key', false));

        config(['ai.provider' => 'anthropic', 'ai.enabled' => true, 'ai.api_key' => null]);

        $this->actingAs($this->admin)->get('/settings/company')
            ->assertInertia(fn ($page) => $page->where('ai.provider', 'OpenAI')->where('ai.server_key', false));
    }

    public function test_pemakaian_bulan_ini_dan_batas_dikirim_ke_halaman(): void
    {
        config(['ai.provider' => 'anthropic', 'ai.enabled' => true, 'ai.api_key' => 'sk-tes', 'ai.batas_bulanan_usd' => 25]);
        CompanyProfile::factory()->create(['ai_enabled' => true]);
        AiRequest::create(['fitur' => 'uji', 'model' => 'claude-opus-5-5', 'status' => 'ok', 'biaya_mikro_usd' => 80_000]);
        AiRequest::create(['fitur' => 'uji', 'model' => 'claude-opus-5-5', 'status' => 'gagal', 'biaya_mikro_usd' => 0]);

        $this->actingAs($this->admin)->get('/settings/company')
            ->assertInertia(fn ($page) => $page
                ->where('companyProfile.ai_enabled', true)
                ->where('ai.provider', 'Anthropic')
                ->missing('ai.api_key')
                ->where('ai.permintaan', 2)
                ->where('ai.biaya_usd', 0.08)
                ->where('ai.batas_usd', 25));
    }

    public function test_profil_menampilkan_penyedia_openai_tanpa_kunci(): void
    {
        config(['ai.provider' => 'openai', 'ai.enabled' => true, 'ai.api_key' => 'kunci-tes-privat']);
        CompanyProfile::factory()->create();

        $this->actingAs($this->admin)->get('/settings/company')
            ->assertDontSee('kunci-tes-privat')
            ->assertInertia(fn ($page) => $page->where('ai.provider', 'OpenAI')->missing('ai.api_key'));
    }

    public function test_kunci_perusahaan_terenkripsi_dirahasiakan_dan_bisa_diganti_serta_dihapus(): void
    {
        config(['ai.provider' => 'anthropic', 'ai.enabled' => false, 'ai.api_key' => null]);
        $company = CompanyProfile::factory()->create(['ai_enabled' => false]);
        $url = '/settings/company/openai-key';
        $key = 'sk-'.str_repeat('a', 32);
        $this->actingAs($this->admin)->get('/settings/company')
            ->assertInertia(fn ($page) => $page->where('ai.company_key', false)->where('ai.server_key', false));
        $this->putJson($url, ['openai_api_key' => $key])->assertExactJson(['saved' => true]);
        $this->assertSame($key, $company->refresh()->openai_api_key);
        $this->assertNotSame($key, $company->getRawOriginal('openai_api_key'));
        $this->assertArrayNotHasKey('openai_api_key', $company->toArray());
        $this->assertFalse($company->ai_enabled);
        $this->get('/settings/company')->assertDontSee($key)
            ->assertInertia(fn ($page) => $page->where('ai.company_key', true)->missing('companyProfile.openai_api_key'));
        $this->post('/settings/company', [...$this->payload(), 'ai_enabled' => '1'])->assertSessionHasNoErrors();
        $this->putJson($url, ['openai_api_key' => 'invalid'])->assertUnprocessable();
        $this->assertSame($key, $company->refresh()->openai_api_key);
        $this->putJson($url, ['openai_api_key' => $key.'b'])->assertOk();
        $this->assertSame($key.'b', $company->refresh()->openai_api_key);
        $this->assertTrue($company->ai_enabled);
        config(['ai.api_key' => 'server']);
        $this->deleteJson($url)->assertExactJson(['saved' => false]);
        $this->assertNull($company->refresh()->openai_api_key);
        $this->assertFalse($company->ai_enabled);
    }

    public function test_kunci_memerlukan_izin_profil(): void
    {
        config(['ai.provider' => 'openai', 'ai.enabled' => true]);
        CompanyProfile::factory()->create();
        $url = '/settings/company/openai-key';
        $payload = ['openai_api_key' => 'sk-'.str_repeat('a', 32)];
        $this->actingAs(User::factory()->create())->putJson($url, $payload)->assertForbidden();
        $this->deleteJson($url)->assertForbidden();
    }

    public function test_sakelar_ai_tersimpan_dan_bisa_dimatikan(): void
    {
        config(['ai.enabled' => true, 'ai.api_key' => 'sk-tes']);

        $this->actingAs($this->admin)->post('/settings/company', [...$this->payload(), 'ai_enabled' => '1'])
            ->assertSessionHasNoErrors();
        $this->assertTrue(CompanyProfile::current()->ai_enabled);

        $this->actingAs($this->admin)->post('/settings/company', [...$this->payload(), 'ai_enabled' => '0'])
            ->assertSessionHasNoErrors();
        $this->assertFalse(CompanyProfile::current()->ai_enabled);
    }

    public function test_profil_manual_terenkripsi_dan_bisa_dikembalikan_ke_otomatis(): void
    {
        $data = [...$this->payload(), 'edit_business' => '1', 'business' => 'Penerbit buku'];
        $this->actingAs($this->admin)->post('/settings/company', $data)->assertSessionHasNoErrors();
        $company = CompanyProfile::current();
        $this->assertTrue($company->ai_business['manual']);
        $this->assertSame('Penerbit buku', $company->ai_business['text']);
        $this->assertStringNotContainsString('Penerbit buku', $company->getRawOriginal('ai_business'));
        $this->assertArrayNotHasKey('ai_business', $company->toArray());
        $this->post('/settings/company', [...$data, 'business' => ''])->assertSessionHasNoErrors();
        $this->assertNull($company->fresh()->ai_business);
    }

    public function test_izin_use_ai_terdaftar_untuk_admin_dan_finance_manager_saja(): void
    {
        $this->seed(MasterPermissionSeeder::class);

        $this->assertTrue(Role::findByName('admin')->hasPermissionTo('use ai'));
        $this->assertTrue(Role::findByName('finance manager')->hasPermissionTo('use ai'));
        $this->assertFalse(Role::findByName('staff')->hasPermissionTo('use ai'));
    }

    private function payload(): array
    {
        return [
            'name' => 'PT. CONTOH NUSANTARA',
            'abbreviation' => 'CTH',
            'address' => 'Jl. Contoh No. 1',
            'email' => 'contoh@example.com',
            'phone' => '0811-0000-0000',
            'ppn_rate' => 11,
            'finance_manager_name' => 'Nama Contoh',
            'finance_manager_position' => 'Manajer Keuangan',
        ];
    }
}
