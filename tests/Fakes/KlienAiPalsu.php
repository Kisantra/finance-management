<?php

namespace Tests\Fakes;

use App\Services\Ai\KlienAi;
use Throwable;

/**
 * Transport AI untuk tes: tidak memanggil API. Mengembalikan jawaban yang diantrekan (atau melempar
 * exception yang diantrekan) dan merekam setiap permintaan untuk diperiksa.
 */
class KlienAiPalsu implements KlienAi
{
    /** @var list<array<string, mixed>> */
    public array $permintaan = [];

    /** @var list<array<string, mixed>|Throwable> */
    private array $antrean = [];

    /**
     * @param  array<string, mixed>  $json  isi jawaban (di-encode menjadi teks JSON)
     * @param  array<string, mixed>  $timpa  mis. ['stop' => 'max_tokens', 'input' => 1200]
     */
    public function jawab(array $json, array $timpa = []): self
    {
        $this->antrean[] = [
            'teks' => json_encode($json),
            'stop' => 'end_turn',
            'model' => 'claude-opus-5-5',
            'input' => 1000,
            'output' => 200,
            'cache_baca' => 0,
            'cache_tulis' => 0,
            ...$timpa,
        ];

        return $this;
    }

    public function gagal(Throwable $galat): self
    {
        $this->antrean[] = $galat;

        return $this;
    }

    public function kirim(array $permintaan): array
    {
        $this->permintaan[] = $permintaan;
        $berikut = array_shift($this->antrean) ?? throw new \LogicException('KlienAiPalsu: tidak ada jawaban yang diantrekan.');

        if ($berikut instanceof Throwable) {
            throw $berikut;
        }

        return $berikut;
    }
}
