<?php

namespace Tests\Unit;

use App\Services\Mining\MiningMatrix;
use PhpOffice\PhpSpreadsheet\Calculation\Calculation;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PHPUnit\Framework\TestCase;

class MiningMatrixTest extends TestCase
{
    public function test_quarterly_and_year_to_date_formulas_agree_with_the_workbook(): void
    {
        $matrix = (new MiningMatrix)->build(2026, 2, [
            'aE8' => 2550,
            'aF8' => 6370,
            'dF40' => 2000,
            'cE8' => 301,
            'eE7' => 12,
        ], [
            'aE41' => 2100,
            'aF41' => 2170,
            'bF7' => 12,
            'bG7' => 24,
            'bF8' => 10,
            'bG8' => 20,
            'bF9' => 100,
            'bG9' => 200,
            'bF15' => 50,
            'bF21' => 10,
            'bF22' => 20,
            'bF23' => 5,
            'bF24' => 4,
            'bF25' => 6,
            'bF26' => 7,
            'bF27' => 3,
            'bF30' => 11,
            'cE8' => 300,
            'cE15' => 100,
            'cE16' => 40,
            'cE19' => 80,
            'cE20' => 30,
            'cF8' => 200,
            'cF15' => 60,
            'cF16' => 10,
            'cF19' => 30,
            'cF20' => 50,
            'dF10' => 100,
            'dF11' => 40,
            'dF15' => -15,
            'dF27' => -50,
            'dF37' => 25,
            'dG10' => 60,
            'dG11' => 10,
            'eQ7' => 'Ketersediaan alat',
            'fD8' => 10,
            'fE8' => 5,
        ]);

        $this->assertSame([], $matrix['issues']);
        $this->assertSame(['a', 'b', 'c', 'd', 'e', 'f'], array_column($matrix['sheets'], 'id'));
        $this->assertSame('money', $matrix['inputs']['cE8']);
        $this->assertSame('text', $matrix['inputs']['eQ7']);

        foreach ([
            'aE45' => 450,
            'aF45' => 4200,
            'aF47' => 6370,
            'bF11' => 490,
            'bF28' => 1,
            'bJ9' => 167,
            'bJ10' => 5000,
            'bJ11' => 740,
            'bJ31' => 4200,
            'cE8' => 300,
            'cE17' => 140,
            'cI19' => 80,
            'cI20' => 50,
            'dF25' => 575,
            'dF29' => -50,
            'dF38' => 25,
            'dG40' => 2550,
            'dJ39' => 4370,
            'dJ40' => 2000,
            'dJ41' => 6370,
            'eE7' => 12,
            'eQ7' => 'Ketersediaan alat',
            'fI23' => 5,
            'fJ8' => 0.5,
        ] as $key => $value) {
            $this->assertSame($value, $matrix['values'][$key], $key);
        }

        $this->assertStringContainsString("'Matriks 20c'!E21", $matrix['formulas']['bF11']);
        $this->assertStringContainsString("'Matriks 20b'!G31", $matrix['formulas']['dG8']);
        $this->assertStringContainsString("'Matriks 20b'!F31", $matrix['formulas']['aF45']);
        $this->assertStringNotContainsString('H7', $matrix['formulas']['bJ7']);
        $this->assertWorkbookMatchesValues($matrix);
    }

    public function test_blank_and_future_actuals_stay_blank_and_draft_issues_explain_missing_data(): void
    {
        $matrix = (new MiningMatrix)->build(2026, 1, [
            'aF8' => 100,
            'bG7' => 500,
            'eH7' => 500,
        ], [
            'aE45' => 500,
            'bE8' => 0,
            'bF7' => 1.23456,
            'bF8' => 2,
            'bG9' => 500,
            'cF18' => 500,
            'eQ7' => 'Kendala',
            'eH7' => 500,
            'fF8' => 500,
        ]);

        foreach (['aF8', 'bG7', 'bG9', 'cF18', 'eH7', 'fF8'] as $key) {
            $this->assertArrayNotHasKey($key, $matrix['values']);
            $this->assertArrayNotHasKey($key, $matrix['inputs']);
            $this->assertArrayNotHasKey($key, $matrix['formulas']);
        }
        foreach (['aE45', 'bF10', 'bJ9', 'bK8', 'cE21', 'dF41'] as $key) {
            $this->assertArrayNotHasKey($key, $matrix['values']);
            $this->assertArrayHasKey($key, $matrix['formulas']);
        }
        $this->assertSame(1.235, $matrix['values']['bF7']);
        $this->assertSame('Kendala', $matrix['values']['eQ7']);
        $this->assertContains('Isi harga jual untuk setiap triwulan yang memiliki penjualan.', $matrix['issues']);
        $this->assertContains('Isi data harga pokok penjualan untuk setiap triwulan dengan produksi atau penjualan.', $matrix['issues']);
        $this->assertWorkbookMatchesValues($matrix);
    }

    public function test_reconciliation_flags_imbalances_and_accepts_explicit_zero_activity(): void
    {
        $matrix = new MiningMatrix;
        $balanced = ['aE8' => 0, 'bF7' => 0, 'bF8' => 0, 'dF40' => 0];
        $result = $matrix->build(2026, 1, [], $balanced);
        $this->assertSame([], $result['issues']);
        $this->assertSame(0, $result['values']['dF41']);
        $this->assertSame(0, $result['values']['bF10']);
        $this->assertArrayNotHasKey('bJ9', $result['values']);

        $unbalanced = $matrix->build(2026, 1, [], ['aE8' => 10] + $balanced);
        $this->assertContains('Jumlah aset berbeda dari jumlah liabilitas dan ekuitas.', $unbalanced['issues']);
        $this->assertContains('Saldo akhir kas dan bank pada arus kas berbeda dari neraca.', $unbalanced['issues']);
    }

    public function test_weighted_price_uses_unrounded_sales_products(): void
    {
        $matrix = (new MiningMatrix)->build(2026, 1, [], ['bF8' => 0.5, 'bF9' => 1]);

        $this->assertSame(1, $matrix['values']['bF10']);
        $this->assertSame(1, $matrix['values']['bJ9']);
        $this->assertWorkbookMatchesValues($matrix);
    }

    private function assertWorkbookMatchesValues(array $matrix): void
    {
        $workbook = new Spreadsheet;
        Calculation::getInstance($workbook)->disableBranchPruning();
        $worksheets = [];
        foreach ($matrix['sheets'] as $index => ['id' => $id]) {
            $worksheet = $index === 0 ? $workbook->getActiveSheet() : $workbook->createSheet();
            $worksheet->setTitle('Matriks 20'.$id);
            $worksheets[$id] = $worksheet;
        }
        foreach ($matrix['inputs'] as $key => $type) {
            if ($type !== 'text' && isset($matrix['values'][$key])) {
                $worksheets[$key[0]]->setCellValue(substr($key, 1), $matrix['values'][$key]);
            }
        }
        foreach ($matrix['formulas'] as $key => $formula) {
            $worksheets[$key[0]]->setCellValue(substr($key, 1), $formula);
        }
        foreach ($matrix['formulas'] as $key => $formula) {
            $computed = $worksheets[$key[0]]->getCell(substr($key, 1))->getCalculatedValue();
            $this->assertEquals($matrix['values'][$key] ?? '', $computed, "$key $formula");
        }
        $workbook->disconnectWorksheets();
    }
}
