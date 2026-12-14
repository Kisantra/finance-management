<?php

namespace Tests\Unit;

use App\Services\Mining\MiningMatrix;
use App\Services\Mining\MiningSources;
use PHPUnit\Framework\TestCase;

class MiningCellSourcesTest extends TestCase
{
    public function test_sources_follow_balance_and_category_paths_for_active_inputs_only(): void
    {
        $automatic = [
            'aE8' => 0,
            'bF16' => 120,
            'bG16' => 0,
            'cE10' => 500,
            'eF7' => 700,
            'eG7' => 0,
            'aG8' => 100,
            'eK7' => 800,
        ];
        $manual = [
            'aE9' => 0,
            'bE16' => 200,
            'bF7' => 10,
            'bF16' => 0,
            'bG15' => 100,
            'dF10' => -200,
            'eQ7' => 'Kendala contoh',
            'eK7' => 900,
        ];
        $mapping = [1 => 'b16', 2 => 'c10', 3 => 'e7', 4 => 'f10', 5 => 'b16'];
        $matrix = (new MiningMatrix)->build(2026, 2, $automatic, $manual);
        $sources = (new MiningSources)->cellSources($matrix, $automatic, $mapping, $manual);

        $this->assertSame(array_keys($matrix['inputs']), array_keys($sources));
        foreach ([
            'aE8' => 'finance',
            'aF8' => 'unavailable',
            'aD8' => 'manual',
            'aE9' => 'manual',
            'bE16' => 'manual',
            'bF7' => 'manual',
            'bF15' => 'unmapped',
            'bF16' => 'override',
            'bG15' => 'override',
            'bG16' => 'finance',
            'cE10' => 'finance',
            'cF10' => 'unavailable',
            'cF19' => 'manual',
            'dF10' => 'manual',
            'dF40' => 'unavailable',
            'eD7' => 'manual',
            'eE7' => 'unavailable',
            'eF7' => 'finance',
            'eG7' => 'finance',
            'eJ8' => 'unmapped',
            'eQ7' => 'manual',
            'eR7' => 'manual',
            'fE10' => 'unavailable',
            'fF9' => 'unmapped',
        ] as $cell => $source) {
            $this->assertSame($source, $sources[$cell], $cell);
        }
        foreach (['aG8', 'aE22', 'bF10', 'bJ16', 'bK16', 'dF41', 'dG40', 'eE6', 'eK7'] as $cell) {
            $this->assertArrayNotHasKey($cell, $sources);
        }
        $this->assertSame(0, $matrix['values']['bF16']);
        $this->assertArrayNotHasKey('sources', $matrix);
    }

    public function test_existing_automatic_values_keep_their_source_after_mapping_is_removed(): void
    {
        $automatic = ['bF16' => 0, 'cE10' => 500, 'dF40' => 900];
        $manual = ['aE8' => 100, 'cE10' => 0, 'eE7' => 0];
        $matrix = (new MiningMatrix)->build(2026, 1, $automatic, $manual);
        $sources = (new MiningSources)->cellSources($matrix, $automatic, [], $manual);

        $this->assertSame('finance', $sources['bF16']);
        $this->assertSame('override', $sources['cE10']);
        $this->assertSame('finance', $sources['dF40']);
        $this->assertSame('override', $sources['aE8']);
        $this->assertSame('override', $sources['eE7']);
        $this->assertSame('unmapped', $sources['eF7']);
    }

    public function test_legacy_matrices_without_input_metadata_do_not_gain_sources(): void
    {
        $matrix = (new MiningMatrix)->build(2026, 1, ['aE8' => 100]);
        unset($matrix['inputs']);

        $this->assertSame([], (new MiningSources)->cellSources($matrix, ['aE8' => 100], [], []));
    }
}
