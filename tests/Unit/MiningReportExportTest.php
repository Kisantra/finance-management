<?php

namespace Tests\Unit;

use App\Exports\MiningReportExport;
use PHPUnit\Framework\TestCase;
use SimpleXMLElement;
use ZipArchive;

class MiningReportExportTest extends TestCase
{
    public function test_download_preserves_the_matrix_layout_and_uses_the_engine_values(): void
    {
        $matrix = [
            'values' => [
                'aE8' => 0,
                'aF8' => 2750,
                'bF31' => 2750,
                'bK31' => 0.125,
                'cI8' => 0,
                'cE15' => 120,
                'cE16' => 30,
                'cE17' => 150,
                'eQ7' => '=1+1',
                'eR7' => '  A & B <C> {year}  ',
            ],
            'formulas' => [
                'bF31' => "='Matriks 20a'!F8",
                'bK31' => '=IFERROR(J31/E31,0)',
                'cI8' => '=SUM(E8:H8)',
                'cE17' => '=SUM(E15:E16)',
            ],
        ];
        $response = (new MiningReportExport)->download($matrix, 2034, 2, 3);
        $this->assertSame('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', $response->headers->get('Content-Type'));
        $this->assertStringContainsString('Matriks-Keuangan-2034-TW2-R3.xlsx', $response->headers->get('Content-Disposition'));

        ob_start();
        try {
            $response->sendContent();
            $content = ob_get_contents();
        } finally {
            ob_end_clean();
        }

        $path = tempnam(sys_get_temp_dir(), 'mining-test-');
        $this->assertNotFalse($path);
        $archive = new ZipArchive;

        try {
            file_put_contents($path, $content);
            $this->assertTrue($archive->open($path));
            $book = $this->part($archive, 'xl/workbook.xml');
            $this->assertSame(
                ['Matriks 20a', 'Matriks 20b', 'Matriks 20c', 'Matriks 20d', 'Matriks 20e', 'Matriks 20f'],
                array_map(static fn (SimpleXMLElement $sheet): string => (string) $sheet['name'], iterator_to_array($book->sheets->sheet, false)),
            );
            $sheets = [];
            foreach (range(1, 6) as $id) {
                $sheet = $this->part($archive, "xl/worksheets/sheet{$id}.xml");
                $this->assertSame('9', (string) $sheet->pageSetup['paperSize']);
                $this->assertSame('portrait', (string) $sheet->pageSetup['orientation']);
                $sheets[] = $sheet;
            }

            [$balance, $income, $costs, $cash, $investment, $tax] = $sheets;
            $this->assertSame('RENCANA TAHUN (2034)', (string) $this->cell($balance, 'D4')->is->t);
            $this->assertSame('RENCANA TAHUN (2034)', (string) $this->cell($income, 'E4')->is->t);
            $this->assertSame('PENERIMAAN NEGARA', (string) $this->cell($tax, 'B6')->is->t);
            $this->assertSame('36.5', (string) $balance->cols->col[0]['width']);
            $this->assertSame('B13:B47', (string) $balance->mergeCells->mergeCell[0]['ref']);
            $this->assertSame(21, count($cash->mergeCells->mergeCell));
            $this->assertSame(7, count($costs->mergeCells->mergeCell));
            $this->assertSame('Alat-alat &', (string) $this->cell($investment, 'C13')->is->t);
            $this->assertSame('Perabotan', (string) $this->cell($investment, 'C14')->is->t);
            $this->assertSame('B4:K33', (string) $income->dimension['ref']);
            $this->assertFalse($archive->locateName('docProps/core.xml'));
            $this->assertFalse($archive->locateName('xl/sharedStrings.xml'));
            $this->assertFalse($archive->locateName('xl/calcChain.xml'));

            $this->assertSame('0', (string) $this->cell($balance, 'E8')->v);
            $this->assertSame('2750', (string) $this->cell($balance, 'F8')->v);
            $this->assertFalse(isset($this->cell($balance, 'H8')->v));
            $this->assertFalse(isset($this->cell($costs, 'E8')->v));
            $this->assertSame("'Matriks 20a'!F8", (string) $this->cell($income, 'F31')->f);
            $this->assertSame('2750', (string) $this->cell($income, 'F31')->v);
            $this->assertSame('SUM(E8:H8)', (string) $this->cell($costs, 'I8')->f);
            $this->assertSame('0', (string) $this->cell($costs, 'I8')->v);
            $this->assertSame('120', (string) $this->cell($costs, 'E15')->v);
            $this->assertSame('30', (string) $this->cell($costs, 'E16')->v);
            $this->assertSame('SUM(E15:E16)', (string) $this->cell($costs, 'E17')->f);
            $this->assertSame('150', (string) $this->cell($costs, 'E17')->v);

            $ratio = $this->cell($income, 'K31');
            $styles = $this->part($archive, 'xl/styles.xml');
            $this->assertSame('0.125', (string) $ratio->v);
            $this->assertSame('10', (string) $styles->cellXfs->xf[(int) $ratio['s']]['numFmtId']);

            $note = $this->cell($investment, 'Q7');
            $this->assertSame('inlineStr', (string) $note['t']);
            $this->assertFalse(isset($note->f));
            $this->assertSame('=1+1', (string) $note->is->t);
            $this->assertSame('  A & B <C> {year}  ', (string) $this->cell($investment, 'R7')->is->t);
        } finally {
            if ($archive->filename !== '') {
                $archive->close();
            }
            unlink($path);
        }
    }

    private function part(ZipArchive $archive, string $name): SimpleXMLElement
    {
        $xml = $archive->getFromName($name);
        $this->assertNotFalse($xml);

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
}
