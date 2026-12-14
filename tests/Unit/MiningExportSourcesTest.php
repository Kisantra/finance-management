<?php

namespace Tests\Unit;

use App\Exports\MiningReportExport;
use App\Services\Mining\MiningMatrix;
use PHPUnit\Framework\TestCase;
use SimpleXMLElement;
use ZipArchive;

class MiningExportSourcesTest extends TestCase
{
    public function test_each_source_marks_only_the_input_cell_and_explains_what_to_do(): void
    {
        $matrix = (new MiningMatrix)->build(2034, 1, ['aE8' => 0, 'dF40' => 347, 'fE8' => 900], [
            'bF7' => 1.25,
            'bF8' => 0,
            'eQ7' => '=1+1',
            'fE8' => 0,
            'eH7' => 99,
        ]);
        $matrix['inputs']['bF31'] = 'money';
        $matrix['inputs']['bE4'] = 'money';

        $baseline = $this->workbookParts($matrix);
        $matrix['sources'] = [
            'aE8' => 'finance',
            'bF7' => 'manual',
            'bF16' => 'unmapped',
            'bF17' => 'unmapped',
            'cE15' => 'unavailable',
            'cE16' => 'indeterminate',
            'dF40' => 'review',
            'eQ7' => 'manual',
            'fE8' => 'override',
            'bF31' => 'finance',
            'bE4' => 'finance',
            'aF8' => 'finance',
            'eH7' => 'unmapped',
            'zF8' => 'manual',
        ];
        $book = $this->workbookParts($matrix);

        $this->assertSame(array_keys($baseline), array_keys($book));
        $this->assertSame($baseline['xl/workbook.xml'], $book['xl/workbook.xml']);
        $styles = $this->xml($book['xl/styles.xml']);
        $originalStyles = $this->xml($baseline['xl/styles.xml']);
        $this->assertSame(count($styles->cellXfs->xf), (int) $styles->cellXfs['count']);
        $this->assertSame(count($styles->fills->fill), (int) $styles->fills['count']);

        $expected = [
            1 => ['E8' => ['0', 'FFDDF1E3', 'Hijau | Otomatis dari FM', 'Cocokkan dengan pembukuan']],
            2 => [
                'F7' => ['1.25', 'FFDCECFB', 'Biru | Isian manual', 'dokumen pendukung'],
                'F16' => ['', 'FFFFF2C2', 'Kuning | Belum dipetakan', 'Petakan kategori'],
                'F17' => ['', 'FFFFF2C2', 'Kuning | Belum dipetakan', 'Petakan kategori'],
            ],
            3 => ['E15' => ['', 'FFFFE1C9', 'Jingga | Data belum tersedia', 'sinkronkan laporan']],
            4 => ['F40' => ['347', 'FFE7E9ED', 'Abu-abu | Perlu verifikasi', 'sebelum dipakai dalam laporan']],
            5 => ['Q7' => ['=1+1', 'FFDCECFB', 'Biru | Isian manual', 'dokumen pendukung']],
            6 => ['E8' => ['0', 'FFFADDE4', 'Merah muda | Pengganti manual', 'Gunakan nilai otomatis']],
        ];
        foreach ($expected as $index => $markedCells) {
            $name = "xl/worksheets/sheet{$index}.xml";
            $sheet = $this->xml($book[$name]);
            $original = $this->xml($baseline[$name]);
            $prompts = [];
            foreach ($sheet->dataValidations->dataValidation as $prompt) {
                foreach (explode(' ', (string) $prompt['sqref']) as $address) {
                    $this->assertArrayNotHasKey($address, $prompts);
                    $prompts[$address] = $prompt;
                }
            }
            $this->assertEqualsCanonicalizing(array_keys($markedCells), array_keys($prompts));
            $this->assertSame(count($sheet->dataValidations->dataValidation), (int) $sheet->dataValidations['count']);

            foreach ($markedCells as $address => [$value, $fill, $title, $action]) {
                $cell = $this->cell($sheet, $address);
                $originalCell = $this->cell($original, $address);
                $this->assertSame($value, (string) ($cell->is->t ?? $cell->v));
                $this->assertFalse(isset($cell->f));

                $format = clone $styles->cellXfs->xf[(int) $cell['s']];
                $originalFormat = clone $originalStyles->cellXfs->xf[(int) $originalCell['s']];
                $pattern = $styles->fills->fill[(int) $format['fillId']]->patternFill;
                $this->assertSame('1', (string) $format['applyFill']);
                $this->assertSame('solid', (string) $pattern['patternType']);
                $this->assertSame($fill, (string) $pattern->fgColor['rgb']);
                unset($format['fillId'], $format['applyFill'], $originalFormat['fillId'], $originalFormat['applyFill']);
                $this->assertSame($originalFormat->asXML(), $format->asXML());

                $prompt = $prompts[$address];
                $this->assertSame('1', (string) $prompt['showInputMessage']);
                $this->assertSame('0', (string) $prompt['showErrorMessage']);
                $this->assertSame('1', (string) $prompt['allowBlank']);
                $this->assertSame('none', (string) $prompt['type']);
                $this->assertSame($title, (string) $prompt['promptTitle']);
                $this->assertStringContainsString($action, (string) $prompt['prompt']);

                if (isset($originalCell['s'])) {
                    $cell['s'] = $originalCell['s'];
                } else {
                    unset($cell['s']);
                }
            }

            unset($sheet->dataValidations);
            $this->assertSame($original->asXML(), $sheet->asXML(), $name);
        }

        $income = $this->xml($book['xl/worksheets/sheet2.xml']);
        $netProfit = $this->cell($income, 'F31');
        $this->assertSame($matrix['formulas']['bF31'], '='.$netProfit->f);
        $this->assertSame('0', (string) $netProfit->v);
        $investment = $this->xml($book['xl/worksheets/sheet5.xml']);
        $this->assertSame('inlineStr', (string) $this->cell($investment, 'Q7')['t']);
        $this->assertCount(0, $this->cell($investment, 'H7')->children());
    }

    public function test_unknown_source_metadata_leaves_the_workbook_parts_unchanged(): void
    {
        $matrix = (new MiningMatrix)->build(2034, 1, ['aE8' => 0]);
        $baseline = $this->workbookParts($matrix);

        $matrix['sources'] = [
            'aE8' => 'indeterminate',
            'aF8' => 'finance',
            'bF31' => 'finance',
            'aXFD100' => 'manual',
        ];
        $this->assertSame($baseline, $this->workbookParts($matrix));

        unset($matrix['inputs']);
        $matrix['sources']['aE8'] = 'finance';
        $missingInputs = $this->workbookParts($matrix);
        unset($matrix['sources']);
        $this->assertSame($this->workbookParts($matrix), $missingInputs);
    }

    private function xml(string $xml): SimpleXMLElement
    {
        $document = simplexml_load_string($xml, options: LIBXML_NONET);
        $this->assertInstanceOf(SimpleXMLElement::class, $document);

        return $document;
    }

    private function cell(SimpleXMLElement $sheet, string $address): SimpleXMLElement
    {
        $sheet->registerXPathNamespace('s', 'http://schemas.openxmlformats.org/spreadsheetml/2006/main');
        $matches = $sheet->xpath("/s:worksheet/s:sheetData/s:row/s:c[@r='{$address}']");
        $this->assertCount(1, $matches);

        return $matches[0];
    }

    private function workbookParts(array $matrix): array
    {
        $path = $this->downloadPath($matrix);
        $archive = new ZipArchive;
        try {
            $this->assertTrue($archive->open($path, ZipArchive::CHECKCONS));
            $parts = [];
            for ($index = 0; $index < $archive->numFiles; $index++) {
                $parts[$archive->getNameIndex($index)] = $archive->getFromIndex($index);
            }

            return $parts;
        } finally {
            if ($archive->filename !== '') {
                $archive->close();
            }
            unlink($path);
        }
    }

    private function downloadPath(array $matrix): string
    {
        $response = (new MiningReportExport)->download($matrix, 2034, 1, 3);
        ob_start();
        try {
            $response->sendContent();
            $content = ob_get_contents();
            $this->assertIsString($content);
        } finally {
            ob_end_clean();
        }

        $path = tempnam(sys_get_temp_dir(), 'mining-sources-');
        $this->assertNotFalse($path);
        file_put_contents($path, $content);

        return $path;
    }
}
