<?php

namespace Tests\Unit;

use App\Exports\MiningReportExport;
use App\Services\Mining\MiningMatrix;
use PHPUnit\Framework\TestCase;
use SimpleXMLElement;
use ZipArchive;

class MiningExportSourcesTest extends TestCase
{
    public function test_numeric_cells_follow_the_sheet_font_alignment_and_unit_across_all_periods(): void
    {
        $engine = new MiningMatrix;
        $inputs = $engine->build(2034, 4)['inputs'];
        $matrix = $engine->build(2034, 4, [], array_map(fn ($type) => match ($type) {
            'volume' => 1234.567,
            'text' => 'Contoh',
            default => 125000,
        }, $inputs));
        $matrix['sources'] = array_fill_keys(array_keys($inputs), 'manual');
        $parts = $this->workbookParts($matrix);
        $styles = $this->xml($parts['xl/styles.xml']);
        $codes = [10 => '0.00%'];
        foreach ($styles->numFmts->numFmt as $format) {
            $codes[(int) $format['numFmtId']] = (string) $format['formatCode'];
        }

        $template = new ZipArchive;
        $this->assertTrue($template->open(__DIR__.'/../../resources/templates/mining/matriks-20.xlsx'));
        try {
            $original = $this->xml($template->getFromName('xl/styles.xml'));
            foreach ($matrix['sheets'] as $index => $sheet) {
                $part = 'xl/worksheets/sheet'.($index + 1).'.xml';
                $before = $this->xml($template->getFromName($part));
                $after = $this->xml($parts[$part]);
                $widths = [];
                foreach ($after->cols->col as $col) {
                    foreach (range((int) $col['min'], (int) $col['max']) as $position) {
                        $widths[chr(64 + $position)] = (float) $col['width'];
                    }
                }
                foreach ($sheet['columns'] as $column) {
                    if (! isset($column['unit'])) {
                        $this->assertGreaterThanOrEqual(16, $widths[$column['id']] ?? 0, $sheet['id'].$column['id']);
                    }
                }
                [$name, $size] = match ($sheet['id']) {
                    'b', 'd' => ['Bookman Old Style', 8],
                    'e' => ['Bookman Old Style', 9],
                    default => ['Arial', 9],
                };
                foreach ($sheet['rows'] as $row) {
                    if ($row['kind'] === 'section') {
                        continue;
                    }
                    foreach ($sheet['columns'] as $column) {
                        $unit = $column['unit'] ?? $row['unit'];
                        if ($unit === '') {
                            continue;
                        }
                        $address = $column['id'].$row['id'];
                        $key = $sheet['id'].$address;
                        $base = $original->cellXfs->xf[(int) $this->cell($before, $address)['s']];
                        $style = $styles->cellXfs->xf[(int) $this->cell($after, $address)['s']];
                        $font = $styles->fonts->font[(int) $style['fontId']];
                        $expected = match ($unit) {
                            '%' => '0.00%',
                            'm³' => '#,##0.000;\(#,##0.000\);\-',
                            default => '#,##0;\(#,##0\);\-',
                        };
                        $this->assertSame($expected, $codes[(int) $style['numFmtId']] ?? null, $key);
                        $horizontal = in_array($sheet['id'], ['b', 'e'], true) && $unit !== '%' ? 'center' : 'right';
                        $this->assertSame('1', (string) $style['applyAlignment'], $key);
                        $this->assertSame($horizontal, (string) $style->alignment['horizontal'], $key);
                        $this->assertSame('center', (string) $style->alignment['vertical'], $key);
                        $this->assertSame([$name, $size, $row['kind'] === 'total'], [
                            (string) $font->name['val'], (int) $font->sz['val'], isset($font->b),
                        ], $key);
                        $this->assertSame((string) $base['borderId'], (string) $style['borderId'], $key);
                        if (isset($matrix['formulas'][$key])) {
                            $this->assertSame((string) $base['fillId'], (string) $style['fillId'], $key);
                        }
                    }
                }
            }
        } finally {
            $template->close();
        }
    }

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

            // Penambahan warna dapat menggeser indeks gaya berikutnya tanpa mengubah isinya.
            foreach ($sheet->sheetData->row as $row) {
                foreach ($row->c as $cell) {
                    $address = (string) $cell['r'];
                    if (! isset($cell['s']) || isset($markedCells[$address])) {
                        continue;
                    }
                    $previous = $this->cell($original, $address);
                    $this->assertSame(
                        $originalStyles->cellXfs->xf[(int) $previous['s']]->asXML(),
                        $styles->cellXfs->xf[(int) $cell['s']]->asXML(),
                        $address,
                    );
                    $cell['s'] = $previous['s'];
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
