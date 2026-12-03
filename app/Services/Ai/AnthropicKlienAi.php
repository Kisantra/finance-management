<?php

namespace App\Services\Ai;

use Anthropic\Client;
use Anthropic\Messages\Base64ImageSource;
use Anthropic\Messages\Base64PDFSource;
use Anthropic\Messages\DocumentBlockParam;
use Anthropic\Messages\ImageBlockParam;
use Anthropic\Messages\TextBlockParam;

/**
 * Transport Claude API lewat SDK resmi `anthropic-ai/sdk`.
 *
 * - Prompt sistem (pengetahuan akuntansi) dikirim sebagai blok ber-cache: isinya sama untuk semua
 *   permintaan, jadi pembacaan berikutnya jauh lebih murah. Data & instruksi yang berubah-ubah ada
 *   di pesan pengguna, SETELAH titik cache.
 * - Jawaban dipaksa JSON lewat structured outputs (`outputConfig.format` = json_schema).
 * - `thinking` tidak dikirim: Claude Opus 5.5 selalu berpikir adaptif; kedalamannya lewat `effort`.
 */
final class AnthropicKlienAi implements KlienAi
{
    private ?Client $client = null;

    public function kirim(array $permintaan): array
    {
        // Dibuat saat pertama dipakai: instalasi tanpa kunci API tetap bisa menanyakan status AI.
        $this->client ??= new Client(
            apiKey: (string) config('ai.api_key'),
            requestOptions: ['timeout' => (float) config('ai.timeout')],
        );

        $outputConfig = ['format' => ['type' => 'json_schema', 'schema' => $permintaan['skema']]];

        if ($permintaan['effort'] !== null) {
            $outputConfig['effort'] = $permintaan['effort'];
        }

        $pesan = $this->client->messages->create(
            maxTokens: $permintaan['max_tokens'],
            messages: [['role' => 'user', 'content' => $this->isiPesan($permintaan)]],
            model: $permintaan['model'],
            outputConfig: $outputConfig,
            system: $this->system($permintaan),
        );

        $teks = '';
        foreach ($pesan->content as $blok) {
            if ($blok->type === 'text') {
                $teks = $blok->text;
                break;
            }
        }

        return [
            'teks' => $teks,
            'stop' => $pesan->stopReason,
            'model' => $pesan->model,
            'input' => $pesan->usage->inputTokens,
            'output' => $pesan->usage->outputTokens,
            'cache_baca' => $pesan->usage->cacheReadInputTokens ?? 0,
            'cache_tulis' => $pesan->usage->cacheCreationInputTokens ?? 0,
        ];
    }

    /**
     * Blok sistem ber-cache: pengetahuan akuntansi (sama untuk semua fitur & perusahaan), lalu konteks
     * tetap perusahaan bila ada. Urutan ini menjaga awalan cache tetap sama antarpermintaan.
     *
     * @param  array{system: string, konteks: ?string}  $permintaan
     * @return list<array<string, mixed>>
     */
    private function system(array $permintaan): array
    {
        $blok = [['type' => 'text', 'text' => $permintaan['system'], 'cacheControl' => ['type' => 'ephemeral']]];

        if ($permintaan['konteks'] !== null) {
            $blok[] = ['type' => 'text', 'text' => $permintaan['konteks'], 'cacheControl' => ['type' => 'ephemeral']];
        }

        return $blok;
    }

    /**
     * Teks saja, atau lampiran (gambar/PDF) lalu teks — urutan yang dianjurkan untuk dokumen.
     * Blok dibangun dengan kelas SDK supaya nama kunci API (`media_type`) tidak perlu ditebak.
     *
     * @param  array{pesan: string, lampiran: list<array{media_type: string, data: string}>}  $permintaan
     * @return string|list<ImageBlockParam|DocumentBlockParam|TextBlockParam>
     */
    private function isiPesan(array $permintaan): string|array
    {
        if ($permintaan['lampiran'] === []) {
            return $permintaan['pesan'];
        }

        $blok = array_map(
            fn (array $lampiran) => $lampiran['media_type'] === 'application/pdf'
                ? DocumentBlockParam::with(source: Base64PDFSource::with(data: $lampiran['data']))
                : ImageBlockParam::with(source: Base64ImageSource::with(data: $lampiran['data'], mediaType: $lampiran['media_type'])),
            $permintaan['lampiran'],
        );

        return [...$blok, TextBlockParam::with(text: $permintaan['pesan'])];
    }
}
