<?php

namespace App\Services\Ai;

use App\Models\CompanyProfile;
use GuzzleHttp\Exception\TransferException;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\HttpClientException;
use Illuminate\Support\Facades\Http;

final class OpenAiKlienAi implements KlienAi
{
    public function __construct(private readonly ?CompanyProfile $profil = null) {}

    public function kirim(array $permintaan): array
    {
        $isi = [];
        if ($permintaan['konteks'] !== null) {
            $isi[] = ['type' => 'input_text', 'text' => $permintaan['konteks']];
        }
        foreach ($permintaan['lampiran'] as $berkas) {
            $url = 'data:'.$berkas['media_type'].';base64,'.$berkas['data'];
            $isi[] = $berkas['media_type'] === 'application/pdf'
                ? ['type' => 'input_file', 'filename' => 'dokumen.pdf', 'file_data' => $url]
                : ['type' => 'input_image', 'image_url' => $url];
        }
        $isi[] = ['type' => 'input_text', 'text' => $permintaan['pesan']];

        $payload = [
            'model' => $permintaan['model'],
            'store' => false,
            'instructions' => $permintaan['system'],
            'input' => [['role' => 'user', 'content' => $isi]],
            'max_output_tokens' => $permintaan['max_tokens'],
            'text' => ['format' => [
                'type' => 'json_schema',
                'name' => 'hasil',
                'strict' => true,
                'schema' => $permintaan['skema'],
            ]],
        ];
        if ($permintaan['effort'] !== null) {
            $payload['reasoning'] = ['effort' => $permintaan['effort']];
        }

        try {
            $kunci = $this->profil ? $this->profil->openai_api_key : config('ai.api_key');
            if (blank($kunci)) {
                throw new HttpClientException('Kunci OpenAI belum tersedia');
            }
            $respons = Http::withToken($kunci)
                ->withoutRedirecting()
                ->timeout((float) config('ai.timeout'))
                ->post('https://api.openai.com/v1/responses', $payload);
        } catch (DecryptException) {
            throw new HttpClientException('Kunci OpenAI tidak dapat dibaca');
        } catch (ConnectionException $e) {
            $cause = $e->getPrevious();
            $errno = $cause instanceof TransferException && method_exists($cause, 'getHandlerContext')
                ? ($cause->getHandlerContext()['errno'] ?? null) : null;

            throw new HttpClientException(match ($errno) {
                6 => 'OpenAI DNS',
                7 => 'OpenAI connect',
                28 => 'OpenAI timeout',
                35, 51, 60, 77 => 'OpenAI TLS',
                default => 'Koneksi OpenAI gagal',
            });
        }

        // Jangan teruskan isi galat penyedia ke log atau database perusahaan.
        if (! $respons->successful()) {
            $status = $respons->status();
            $kode = $respons->json('error.code');
            $detail = match (true) {
                $status === 429 && ($kode === 'insufficient_quota' || $respons->json('error.type') === 'insufficient_quota') => ' insufficient_quota',
                $status === 429 && $kode === 'rate_limit_exceeded' => ' rate_limit_exceeded',
                $status === 404 && $kode === 'model_not_found' => ' model_not_found',
                default => '',
            };

            throw new HttpClientException('OpenAI HTTP '.$status.$detail, $status);
        }

        $data = $respons->json();
        $pesan = collect($data['output'] ?? [])->firstWhere('type', 'message');
        $blok = $pesan['content'][0] ?? [];
        $selesai = ($data['status'] ?? null) === 'completed' && ($blok['type'] ?? null) === 'output_text';
        $usage = $data['usage'] ?? [];
        $cache = (int) ($usage['input_tokens_details']['cached_tokens'] ?? 0);

        return [
            'teks' => $selesai ? (string) ($blok['text'] ?? '') : '',
            'stop' => $selesai ? 'end_turn' : (($blok['type'] ?? null) === 'refusal' ? 'refusal' : 'incomplete'),
            'model' => $data['model'] ?? $permintaan['model'],
            // OpenAI memasukkan token cache dalam total input.
            'input' => max(0, ($usage['input_tokens'] ?? 0) - $cache),
            'output' => (int) ($usage['output_tokens'] ?? 0),
            'cache_baca' => $cache,
            'cache_tulis' => 0,
        ];
    }
}
