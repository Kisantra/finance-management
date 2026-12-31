<?php

namespace Tests\Feature\Ai;

use Anthropic\Core\Exceptions\AnthropicException;
use App\Models\AiRequest;
use App\Models\CompanyProfile;
use App\Models\User;
use App\Services\Ai\AiGateway;
use App\Services\Ai\AiTidakTersedia;
use App\Services\Ai\KlienAi;
use GuzzleHttp\Exception\ConnectException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;
use Tests\Fakes\KlienAiPalsu;
use Tests\TestCase;

class AiGatewayTest extends TestCase
{
    use RefreshDatabase;

    private const SKEMA = [
        'type' => 'object',
        'properties' => ['ringkasan' => ['type' => 'string']],
        'required' => ['ringkasan'],
        'additionalProperties' => false,
    ];

    private KlienAiPalsu $klien;

    private User $pengguna;

    protected function setUp(): void
    {
        parent::setUp();

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        Permission::firstOrCreate(['name' => 'use ai']);

        config(['ai.provider' => 'anthropic', 'ai.enabled' => true, 'ai.api_key' => 'sk-tes', 'ai.batas_bulanan_usd' => 10, 'ai.model' => 'claude-opus-5-5']);
        CompanyProfile::factory()->create(['ai_enabled' => true]);

        $this->klien = new KlienAiPalsu;
        $this->app->instance(KlienAi::class, $this->klien);

        $this->pengguna = User::factory()->create();
        $this->pengguna->givePermissionTo('use ai');
        $this->actingAs($this->pengguna);
    }

    private function gateway(): AiGateway
    {
        return app(AiGateway::class);
    }

    private function gunakanOpenAi(): void
    {
        Http::preventStrayRequests();
        config(['ai.provider' => 'openai']);
        $this->app->forgetInstance(KlienAi::class);
    }

    public function test_openai_memakai_kunci_perusahaan_terbaru_dengan_atau_tanpa_kunci_server(): void
    {
        $this->gunakanOpenAi();
        Http::fake(['https://api.openai.com/v1/responses' => Http::response([
            'status' => 'completed',
            'output' => [['type' => 'message', 'content' => [['type' => 'output_text', 'text' => '{"ringkasan":"OK"}']]]],
            'usage' => ['input_tokens' => 10, 'output_tokens' => 5],
        ])]);
        config(['ai.provider' => 'anthropic', 'ai.enabled' => false, 'ai.model' => 'claude-opus-5-5']);
        $company = CompanyProfile::current();
        foreach (['pertama', 'kedua'] as $key) {
            $company->openai_api_key = $key;
            $company->save();
            $this->tanya();
            Http::assertSent(fn ($request) => $request['model'] === 'gpt-6.2-astra' && $request->hasHeader('Authorization', 'Bearer '.$key));
            config(['ai.api_key' => null]);
        }
    }

    public function test_openai_mengirim_skema_dan_lampiran_serta_menghitung_cache_sekali(): void
    {
        $this->gunakanOpenAi();
        Http::fake(['https://api.openai.com/v1/responses' => Http::response([
            'status' => 'completed',
            'output' => [
                ['type' => 'reasoning'],
                ['type' => 'message', 'content' => [['type' => 'output_text', 'text' => '{"ringkasan":"OK"}']]],
            ],
            'usage' => ['input_tokens' => 3000, 'input_tokens_details' => ['cached_tokens' => 2000], 'output_tokens' => 100],
        ])]);

        $hasil = $this->gateway()->json('uji', 'Ringkas.', [], self::SKEMA, konteksTetap: ['kas'], lampiran: [
            ['media_type' => 'image/png', 'data' => 'YWJj'],
            ['media_type' => 'application/pdf', 'data' => 'ZGVm'],
        ]);

        $this->assertSame(['ringkasan' => 'OK'], $hasil);
        Http::assertSent(function (Request $request) {
            $isi = $request['input'][0]['content'];

            return $request->hasHeader('Authorization', 'Bearer sk-tes')
                && $request['store'] === false
                && $request['model'] === 'gpt-6.2-astra'
                && $request['instructions'] === AiGateway::pengetahuan()
                && $request['text']['format']['strict'] === true
                && $request['text']['format']['schema'] === self::SKEMA
                && str_contains($isi[0]['text'], 'kas')
                && $isi[1]['image_url'] === 'data:image/png;base64,YWJj'
                && $isi[2]['file_data'] === 'data:application/pdf;base64,ZGVm'
                && str_contains($isi[3]['text'], 'Ringkas.');
        });
        $log = AiRequest::sole();
        $this->assertSame(1000, $log->input_tokens);
        $this->assertSame(2000, $log->cache_baca_tokens);
        $this->assertSame(12800, $log->biaya_mikro_usd);
    }

    public function test_openai_menolak_jawaban_terpotong_dan_tidak_merekam_isi_galat(): void
    {
        $this->gunakanOpenAi();
        Http::fakeSequence()
            ->push(['error' => ['message' => 'rahasia']], 401)
            ->push(['status' => 'incomplete', 'usage' => ['output_tokens' => 20]])
            ->push(['status' => 'completed', 'output' => [
                ['type' => 'message', 'content' => [['type' => 'refusal', 'refusal' => 'rahasia']]],
            ]]);

        $this->assertDitolak(AiTidakTersedia::LAYANAN_GAGAL);
        $this->assertStringNotContainsString('rahasia', AiRequest::sole()->galat);
        $this->assertDitolak(AiTidakTersedia::JAWABAN_TIDAK_VALID);
        $this->assertSame(800, AiRequest::latest('id')->first()->biaya_mikro_usd);
        $this->assertDitolak(AiTidakTersedia::JAWABAN_TIDAK_VALID);
        $this->assertSame('stop: refusal', AiRequest::latest('id')->first()->galat);
        Http::assertSentCount(3);
    }

    public function test_galat_jaringan_openai_menjelaskan_penyebab_tanpa_pesan_mentah(): void
    {
        $this->gunakanOpenAi();
        $kasus = [6 => 'DNS', 7 => 'firewall', 28 => 'Waktu tunggu', 60 => 'TLS'];
        $nomor = array_keys($kasus);
        Http::fake(function () use (&$nomor) {
            $cause = new ConnectException('rahasia', new \GuzzleHttp\Psr7\Request('POST', 'https://api.openai.com'), null, ['errno' => array_shift($nomor)]);
            throw new ConnectionException('rahasia', 0, $cause);
        });
        foreach ($kasus as $teks) {
            try {
                $this->tanya();
                $this->fail('Seharusnya gagal');
            } catch (AiTidakTersedia $e) {
                $this->assertStringContainsString($teks, $e->getMessage());
                $this->assertStringNotContainsString('rahasia', AiRequest::latest('id')->first()->galat);
            }
        }
    }

    public function test_galat_openai_dibedakan_tanpa_membocorkan_pesan_penyedia(): void
    {
        $this->gunakanOpenAi();
        $urutan = Http::fakeSequence();
        $kasus = [
            [401, 'invalid_api_key', 'autentikasi'],
            [403, null, 'menolak akses'],
            [429, 'insufficient_quota', 'Kuota API'],
            [429, 'rate_limit_exceeded', 'membatasi permintaan'],
            [404, 'model_not_found', 'Model OpenAI'],
            [400, 'rahasia', 'format permintaan'],
            [503, null, 'HTTP 503'],
        ];
        foreach ($kasus as [$status, $kode, $teks]) {
            $urutan->push(['error' => ['code' => $kode, 'message' => 'rahasia']], $status);
        }
        foreach ($kasus as [$status, $kode, $teks]) {
            try {
                $this->tanya();
                $this->fail('Seharusnya gagal');
            } catch (AiTidakTersedia $e) {
                $this->assertStringContainsString($teks, $e->getMessage());
                $this->assertStringNotContainsString('rahasia', $e->getMessage());
                $this->assertStringNotContainsString('rahasia', AiRequest::latest('id')->first()->galat);
            }
        }
    }

    private function tanya(): array
    {
        return $this->gateway()->json('uji', 'Ringkas data ini.', ['saldo' => 1500000], self::SKEMA);
    }

    private function assertDitolak(string $alasan): void
    {
        try {
            $this->tanya();
            $this->fail('Seharusnya ditolak: '.$alasan);
        } catch (AiTidakTersedia $e) {
            $this->assertSame($alasan, $e->alasan);
        }

        $this->assertSame([], $this->klien->permintaan, 'Permintaan yang ditolak tidak boleh sampai ke API.');
    }

    public function test_jawaban_json_dikembalikan_dan_panggilan_dicatat_dengan_biayanya(): void
    {
        $this->klien->jawab(['ringkasan' => 'Saldo Rp 1.500.000.'], ['input' => 2000, 'output' => 500, 'cache_baca' => 10000]);

        $hasil = $this->tanya();

        $this->assertSame(['ringkasan' => 'Saldo Rp 1.500.000.'], $hasil);

        $log = AiRequest::sole();
        $this->assertSame('uji', $log->fitur);
        $this->assertSame('claude-opus-5-5', $log->model);
        $this->assertSame(AiRequest::STATUS_OK, $log->status);
        $this->assertSame(2000, $log->input_tokens);
        $this->assertSame(500, $log->output_tokens);
        $this->assertSame(10000, $log->cache_baca_tokens);
        // Opus 5.5: 2.000 × 4 + 500 × 20 + 10.000 × 0,20 = 20.000 mikro-USD = USD 0,02
        $this->assertSame(20000, $log->biaya_mikro_usd);
        $this->assertSame($this->pengguna->id, $log->user_id);
    }

    public function test_permintaan_berisi_pengetahuan_akuntansi_data_dan_bahasa_pengguna(): void
    {
        app()->setLocale('en');
        $this->klien->jawab(['ringkasan' => 'Balance Rp 1.500.000.']);

        $this->tanya();

        $kirim = $this->klien->permintaan[0];
        $this->assertSame(AiGateway::pengetahuan(), $kirim['system']);
        $this->assertStringContainsString('Basis kas', $kirim['system']);
        $this->assertStringContainsString('Ringkas data ini.', $kirim['pesan']);
        $this->assertStringContainsString('"saldo": 1500000', $kirim['pesan']);
        $this->assertStringContainsString('English', $kirim['pesan']);
        $this->assertSame(self::SKEMA, $kirim['skema']);
        $this->assertNull($kirim['konteks'], 'Tanpa konteks tetap, hanya satu blok sistem.');
    }

    public function test_model_dan_effort_bisa_ditimpa_per_fitur(): void
    {
        config(['ai.fitur.uji' => ['model' => 'claude-haiku-5-5', 'effort' => 'low']]);
        $this->klien->jawab(['ringkasan' => 'ok'], ['input' => 1000, 'output' => 100]);

        $this->tanya();

        $this->assertSame('claude-haiku-5-5', $this->klien->permintaan[0]['model']);
        $this->assertSame('low', $this->klien->permintaan[0]['effort']);
        // Haiku 5.5: 1.000 × 0,10 + 100 × 0,50 = 150 mikro-USD
        $this->assertSame(150, AiRequest::sole()->biaya_mikro_usd);
    }

    public function test_ditolak_bila_ai_tidak_aktif_di_instalasi(): void
    {
        config(['ai.enabled' => false]);
        $this->assertDitolak(AiTidakTersedia::NONAKTIF_INSTALASI);

        config(['ai.enabled' => true, 'ai.api_key' => null]);
        $this->assertDitolak(AiTidakTersedia::NONAKTIF_INSTALASI);
    }

    public function test_ditolak_bila_perusahaan_belum_menyalakan_ai(): void
    {
        CompanyProfile::query()->update(['ai_enabled' => false]);

        $this->assertDitolak(AiTidakTersedia::NONAKTIF_PERUSAHAAN);
        $this->assertFalse($this->gateway()->tersedia());
    }

    public function test_ditolak_bila_pengguna_tanpa_izin(): void
    {
        $this->actingAs(User::factory()->create());

        $this->assertDitolak(AiTidakTersedia::TANPA_IZIN);
    }

    public function test_ditolak_bila_kuota_bulan_ini_habis_dan_bulan_lalu_tidak_dihitung(): void
    {
        $this->travelTo(Carbon::parse('2026-12-15 10:00'));

        $lalu = AiRequest::create(['fitur' => 'uji', 'model' => 'claude-opus-5-5', 'status' => 'ok', 'biaya_mikro_usd' => 9_000_000]);
        $lalu->forceFill(['created_at' => Carbon::parse('2026-11-30 23:00')])->save();
        AiRequest::create(['fitur' => 'uji', 'model' => 'claude-opus-5-5', 'status' => 'ok', 'biaya_mikro_usd' => 9_999_999]);

        $this->assertTrue($this->gateway()->tersedia(), 'USD 9,999999 bulan ini masih di bawah batas USD 10.');

        AiRequest::create(['fitur' => 'uji', 'model' => 'claude-opus-5-5', 'status' => 'ok', 'biaya_mikro_usd' => 1]);

        $this->assertDitolak(AiTidakTersedia::KUOTA_HABIS);
    }

    public function test_batas_nol_berarti_tanpa_batas(): void
    {
        config(['ai.batas_bulanan_usd' => 0]);
        AiRequest::create(['fitur' => 'uji', 'model' => 'claude-opus-5-5', 'status' => 'ok', 'biaya_mikro_usd' => 500_000_000]);

        $this->assertTrue($this->gateway()->tersedia());
    }

    public function test_layanan_gagal_dicatat_dan_pesan_ramah_dilempar(): void
    {
        $this->klien->gagal(new AnthropicException('overloaded'));

        try {
            $this->tanya();
            $this->fail('Seharusnya melempar AiTidakTersedia.');
        } catch (AiTidakTersedia $e) {
            $this->assertSame(AiTidakTersedia::LAYANAN_GAGAL, $e->alasan);
            $this->assertStringNotContainsString('overloaded', $e->getMessage());
        }

        $log = AiRequest::sole();
        $this->assertSame(AiRequest::STATUS_GAGAL, $log->status);
        $this->assertStringContainsString('overloaded', $log->galat);
        $this->assertSame(0, $log->biaya_mikro_usd);
    }

    public function test_jawaban_terpotong_atau_tidak_sesuai_skema_ditolak_tetapi_biayanya_tetap_dicatat(): void
    {
        $this->klien
            ->jawab(['ringkasan' => 'terpot'], ['stop' => 'max_tokens'])
            ->jawab(['lain' => 'x']);

        foreach (['stop: max_tokens', 'tidak sesuai skema'] as $galat) {
            try {
                $this->tanya();
                $this->fail('Seharusnya ditolak.');
            } catch (AiTidakTersedia $e) {
                $this->assertSame(AiTidakTersedia::JAWABAN_TIDAK_VALID, $e->alasan);
            }

            $log = AiRequest::latest('id')->first();
            $this->assertSame(AiRequest::STATUS_GAGAL, $log->status);
            $this->assertStringContainsString($galat, $log->galat);
            $this->assertGreaterThan(0, $log->biaya_mikro_usd, 'Token yang terpakai tetap berbiaya.');
        }
    }
}
