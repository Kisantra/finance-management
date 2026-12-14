<?php

namespace Tests\Unit;

use App\Exports\MiningReportExport;
use App\Services\Mining\MiningMatrix;
use DOMDocument;
use DOMElement;
use DOMXPath;
use PHPUnit\Framework\TestCase;
use ZipArchive;

class MiningExportCoverageTest extends TestCase
{
    public function test_download_marks_each_sheet_without_changing_the_rest_of_the_workbook(): void
    {
        $engine = new MiningMatrix;
        $matrix = $engine->build(2034, 1, ['cD8' => 0], $this->balanceInputs($engine) + [
            'bF8' => 0,
            'eQ7' => '  Catatan contoh  ',
        ]);
        $matrix['values']['eR7'] = " \t\n";
        $matrix['values']['fD8'] = '';
        $matrix['values']['fE8'] = null;

        $parts = $this->downloadParts($matrix, 1);
        $balance = $this->sheet($parts['xl/worksheets/sheet1.xml']);
        $cash = $this->sheet($parts['xl/worksheets/sheet4.xml']);
        $this->assertSame('0', $this->cell($balance, 'E8')->getElementsByTagName('v')->item(0)->textContent);
        $this->assertFalse($this->cell($balance, 'F8')->hasChildNodes());
        $cashProfit = $this->cell($cash, 'F8');
        $this->assertStringContainsString("'Matriks 20b'!F31", $cashProfit->getElementsByTagName('f')->item(0)->textContent);
        $this->assertSame('0', $cashProfit->getElementsByTagName('v')->item(0)->textContent);

        $legacy = $matrix;
        unset($legacy['inputs']);
        $legacyParts = $this->downloadParts($legacy, 1);

        $expectedColors = [1 => 'FF16A34A', 'FFD97706', 'FFD97706', 'FF9CA3AF', 'FFD97706', 'FF9CA3AF'];
        foreach ($expectedColors as $index => $expectedColor) {
            $name = "xl/worksheets/sheet{$index}.xml";
            $sheet = $this->sheet($parts[$name]);
            $properties = $sheet->documentElement->firstElementChild;
            $this->assertSame('sheetPr', $properties->localName);
            $color = $properties->firstElementChild;
            $this->assertSame('tabColor', $color->localName);
            $this->assertSame($expectedColor, $color->getAttribute('rgb'), $name);

            $properties->remove();
            $this->assertSame($this->sheet($legacyParts[$name])->saveXML(), $sheet->saveXML(), $name);
            unset($parts[$name], $legacyParts[$name]);
        }
        $this->assertSame($legacyParts, $parts);
    }

    public function test_coverage_uses_the_inputs_available_in_the_exported_quarter(): void
    {
        $engine = new MiningMatrix;
        $matrix = $engine->build(2034, 2, [], $this->balanceInputs($engine));
        $matrix['values']['eQ7'] = " \t\n";

        $this->assertArrayHasKey('aF8', $matrix['inputs']);
        $this->assertArrayNotHasKey('aG8', $matrix['inputs']);
        $parts = $this->downloadParts($matrix, 2);
        $balance = $this->sheet($parts['xl/worksheets/sheet1.xml']);
        $investment = $this->sheet($parts['xl/worksheets/sheet5.xml']);

        $this->assertSame('FFD97706', $balance->getElementsByTagName('tabColor')->item(0)->getAttribute('rgb'));
        $this->assertFalse($this->cell($balance, 'F8')->hasChildNodes());
        $this->assertFalse($this->cell($balance, 'G8')->hasChildNodes());
        $this->assertSame('FF9CA3AF', $investment->getElementsByTagName('tabColor')->item(0)->getAttribute('rgb'));
    }

    private function balanceInputs(MiningMatrix $engine): array
    {
        $inputs = $engine->build(2034, 1)['inputs'];
        $balanceInputs = array_filter(array_keys($inputs), static fn (string $key): bool => str_starts_with($key, 'a'));

        return array_fill_keys($balanceInputs, 0);
    }

    private function downloadParts(array $matrix, int $quarter): array
    {
        $response = (new MiningReportExport)->download($matrix, 2034, $quarter, 3);
        ob_start();
        try {
            $response->sendContent();
            $content = ob_get_contents();
            $this->assertIsString($content);
        } finally {
            ob_end_clean();
        }

        $path = tempnam(sys_get_temp_dir(), 'mining-coverage-');
        $this->assertNotFalse($path);
        $archive = new ZipArchive;

        try {
            file_put_contents($path, $content);
            $this->assertTrue($archive->open($path));
            $parts = [];
            for ($index = 0; $index < $archive->numFiles; $index++) {
                $parts[$archive->getNameIndex($index)] = $archive->getFromIndex($index);
            }
            ksort($parts);

            return $parts;
        } finally {
            if ($archive->filename !== '') {
                $archive->close();
            }
            unlink($path);
        }
    }

    private function sheet(string $xml): DOMDocument
    {
        $sheet = new DOMDocument;
        $this->assertTrue($sheet->loadXML($xml, LIBXML_NONET));

        return $sheet;
    }

    private function cell(DOMDocument $sheet, string $address): DOMElement
    {
        $xpath = new DOMXPath($sheet);
        $xpath->registerNamespace('s', $sheet->documentElement->namespaceURI);
        $cell = $xpath->query("/s:worksheet/s:sheetData/s:row/s:c[@r='{$address}']")->item(0);
        $this->assertInstanceOf(DOMElement::class, $cell);

        return $cell;
    }
}
