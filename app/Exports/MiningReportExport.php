<?php

namespace App\Exports;

use App\Services\Mining\MiningMatrix;
use DOMDocument;
use DOMElement;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Shared\StringHelper;
use RuntimeException;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\HttpFoundation\StreamedResponse;
use ZipArchive;

class MiningReportExport
{
    private const WORKSHEET_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

    private const TEMPLATE = __DIR__.'/../../resources/templates/mining/matriks-20.xlsx';

    private const SOURCE_INFO = [
        'finance' => [
            'fill' => 'FFDDF1E3',
            'title' => 'Hijau | Otomatis dari FM',
            'prompt' => 'Nilai berasal dari saldo atau mutasi Kas & Bank di Finance Management. Cocokkan dengan pembukuan sumber jika perlu.',
        ],
        'unmapped' => [
            'fill' => 'FFFFF2C2',
            'title' => 'Kuning | Belum dipetakan',
            'prompt' => 'Pos ini bisa diisi dari mutasi. Petakan kategori atau transaksi di Finance Management, lalu simpan draf.',
        ],
        'unavailable' => [
            'fill' => 'FFFFE1C9',
            'title' => 'Jingga | Data belum tersedia',
            'prompt' => 'Sumber otomatis tersedia untuk pos ini. Periksa saldo, kategori dan mutasi pada periode ini, lalu sinkronkan laporan.',
        ],
        'manual' => [
            'fill' => 'FFDCECFB',
            'title' => 'Biru | Isian manual',
            'prompt' => 'Pos ini diisi manual. Lengkapi atau cocokkan dengan dokumen pendukung.',
        ],
        'override' => [
            'fill' => 'FFFADDE4',
            'title' => 'Merah muda | Pengganti manual',
            'prompt' => 'Isian manual menggantikan jalur otomatis dari Finance Management. Periksa isian atau pilih Gunakan nilai otomatis pada draf.',
        ],
        'review' => [
            'fill' => 'FFE7E9ED',
            'title' => 'Abu-abu | Perlu verifikasi',
            'prompt' => 'Olahan data Finance Management untuk draf. Cocokkan dengan dokumen pendukung sebelum dipakai dalam laporan.',
        ],
    ];

    /**
     * @param  array{values: array<string, int|float|string|bool|null>, formulas: array<string, string>, inputs?: array<string, string>, sources?: array<string, string>}  $matrix
     */
    public function download(array $matrix, int $year, int $quarter, int $revision): StreamedResponse
    {
        $response = new StreamedResponse(function () use ($matrix, $year): void {
            $path = tempnam(sys_get_temp_dir(), 'matriks-');
            if ($path === false) {
                throw new RuntimeException('Failed to allocate a temporary workbook.');
            }

            try {
                $this->writeWorkbook($path, $matrix, $year);
                readfile($path);
            } finally {
                unlink($path);
            }
        });

        $response->headers->set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        $response->headers->set('Content-Disposition', $response->headers->makeDisposition(
            ResponseHeaderBag::DISPOSITION_ATTACHMENT,
            "Matriks-Keuangan-{$year}-TW{$quarter}-R{$revision}.xlsx",
        ));

        return $response;
    }

    private function writeWorkbook(string $path, array $matrix, int $year): void
    {
        $archive = new ZipArchive;
        if (! copy(self::TEMPLATE, $path) || $archive->open($path) !== true) {
            throw new RuntimeException('Failed to open the mining report template.');
        }

        try {
            $xml = $archive->getFromName('xl/styles.xml');
            $styles = new DOMDocument;
            if ($xml === false || ! $styles->loadXML($xml, LIBXML_NONET)) {
                throw new RuntimeException('Invalid style definitions in the mining report template.');
            }

            $numberFormats = [
                'Rp' => $this->numberFormat($styles, '#,##0;\(#,##0\);\-'),
                'm³' => $this->numberFormat($styles, '#,##0.000;\(#,##0.000\);\-'),
                '%' => 10,
            ];
            $cache = [];

            foreach (range('a', 'f') as $index => $sheet) {
                $name = 'xl/worksheets/sheet'.($index + 1).'.xml';
                $xml = $archive->getFromName($name);
                if ($xml === false || ! $archive->addFromString($name, $this->fillSheet($xml, $sheet, $matrix, $year, $styles, $numberFormats, $cache))) {
                    throw new RuntimeException("Failed to write matrix 20{$sheet}.");
                }
            }

            if (! $archive->addFromString('xl/styles.xml', $styles->saveXML())) {
                throw new RuntimeException('Failed to write the mining report styles.');
            }
        } finally {
            $saved = $archive->close();
        }

        if (! $saved) {
            throw new RuntimeException('Failed to save the mining report workbook.');
        }
    }

    private function numberFormat(DOMDocument $styles, string $code): int
    {
        $formats = $styles->getElementsByTagNameNS(self::WORKSHEET_NS, 'numFmts')->item(0);
        $id = 164;
        foreach ($formats->getElementsByTagNameNS(self::WORKSHEET_NS, 'numFmt') as $format) {
            if ($format->getAttribute('formatCode') === $code) {
                return (int) $format->getAttribute('numFmtId');
            }
            $id = max($id, (int) $format->getAttribute('numFmtId') + 1);
        }

        $format = $formats->appendChild($styles->createElementNS(self::WORKSHEET_NS, 'numFmt'));
        $format->setAttribute('numFmtId', (string) $id);
        $format->setAttribute('formatCode', $code);
        $formats->setAttribute('count', (string) $formats->childElementCount);

        return $id;
    }

    private function fillSheet(string $xml, string $sheet, array $matrix, int $year, DOMDocument $styles, array $numberFormats, array &$cache): string
    {
        $document = new DOMDocument;
        if (! $document->loadXML($xml, LIBXML_NONET)) {
            throw new RuntimeException("Invalid template for matrix 20{$sheet}.");
        }

        if (isset($matrix['inputs'])) {
            $this->setTabColor($document->documentElement, $sheet, $matrix);
        }

        foreach ($document->getElementsByTagNameNS(self::WORKSHEET_NS, 't') as $label) {
            $label->textContent = str_replace('{year}', (string) $year, $label->textContent);
        }

        // TW III–IV dan beberapa bulan tanpa lebar khusus menampilkan ### untuk nilai miliaran.
        $this->ensurePeriodWidths($document, $sheet);

        $sourceCells = [];
        foreach ($document->getElementsByTagNameNS(self::WORKSHEET_NS, 'c') as $cell) {
            if ($cell->hasChildNodes()) {
                continue;
            }

            $address = $cell->getAttribute('r');
            $key = $sheet.$address;
            $value = $matrix['values'][$key] ?? null;
            $formula = $matrix['formulas'][$key] ?? null;

            if ($formula !== null || is_int($value) || is_float($value)) {
                $meta = MiningMatrix::numericCell($sheet, $address[0], (int) substr($address, 1));
                // Indeks font isi dan total dari TW I templat. Lembar 20d memakai tebal 20b.
                $fontId = match ($sheet) {
                    'a' => $meta['total'] ? 7 : 6,
                    'b' => $meta['total'] ? 20 : 17,
                    'd' => $meta['total'] ? 20 : 14,
                    'e' => 9,
                    default => $meta['total'] ? 11 : 10,
                };
                // Ikuti perataan vertikal total TW I (20a E13) agar angka sejajar dengan label pada baris tinggi.
                $horizontal = match ($sheet) {
                    'b' => $meta['unit'] === '%' ? 'right' : 'center',
                    'e' => 'center',
                    default => 'right',
                };
                $this->applyStyle($cell, $styles, $cache, [
                    'fontId' => $fontId, 'applyFont' => 1,
                    'numFmtId' => $numberFormats[$meta['unit']] ?? $numberFormats['Rp'], 'applyNumberFormat' => 1,
                    'applyAlignment' => 1,
                ], [
                    'horizontal' => $horizontal,
                    'vertical' => 'center',
                ]);
            }

            if ($formula !== null) {
                // The report engine supplies the Excel formula and its cached result.
                $this->appendElement($cell, 'f', substr($formula, 1));
                $this->writeValue($cell, $value, cached: true);

                continue;
            }

            if ($value !== null) {
                $this->writeValue($cell, $value);
            }

            $source = $matrix['sources'][$key] ?? null;
            if (isset($matrix['inputs'][$key]) && is_string($source) && isset(self::SOURCE_INFO[$source])) {
                $fill = $cache['fills'][$source] ??= $this->appendSourceFill($styles, self::SOURCE_INFO[$source]['fill']);
                $this->applyStyle($cell, $styles, $cache, ['fillId' => $fill, 'applyFill' => 1]);
                $sourceCells[$source][] = $address;
            }
        }

        if ($sourceCells !== []) {
            $this->addSourcePrompts($document->documentElement, $sourceCells);
        }

        return $document->saveXML();
    }

    private function ensurePeriodWidths(DOMDocument $document, string $sheet): void
    {
        [$first, $last] = match ($sheet) {
            'b', 'd' => [5, 10],
            'e' => [4, 16],
            'a' => [4, 8],
            default => [4, 9],
        };
        // Teruskan lebar kolom sebelumnya ke periode yang belum memiliki definisi kolom.
        $columns = $document->getElementsByTagNameNS(self::WORKSHEET_NS, 'col');
        foreach (array_reverse(iterator_to_array($columns)) as $column) {
            $min = (int) $column->getAttribute('min');
            if ($min < $first || $min > $last) {
                continue;
            }
            $column->setAttribute('max', (string) $last);
            if ((float) $column->getAttribute('width') < 16) {
                $column->setAttribute('width', '16');
            }
            $last = $min - 1;
        }
    }

    private function appendSourceFill(DOMDocument $styles, string $color): int
    {
        $fills = $styles->getElementsByTagNameNS(self::WORKSHEET_NS, 'fills')->item(0);
        $index = $fills->childElementCount;
        $fill = $fills->appendChild($styles->createElementNS(self::WORKSHEET_NS, 'fill'));
        $pattern = $fill->appendChild($styles->createElementNS(self::WORKSHEET_NS, 'patternFill'));
        $pattern->setAttribute('patternType', 'solid');
        $pattern->appendChild($styles->createElementNS(self::WORKSHEET_NS, 'fgColor'))->setAttribute('rgb', $color);
        $pattern->appendChild($styles->createElementNS(self::WORKSHEET_NS, 'bgColor'))->setAttribute('indexed', '64');
        $fills->setAttribute('count', (string) $fills->childElementCount);

        return $index;
    }

    private function applyStyle(DOMElement $cell, DOMDocument $styles, array &$cache, array $attributes, array $alignment = []): void
    {
        $originalIndex = (int) $cell->getAttribute('s');
        $key = $originalIndex.':'.json_encode([$attributes, $alignment], JSON_THROW_ON_ERROR);
        if (! isset($cache['formats'][$key])) {
            $formats = $styles->getElementsByTagNameNS(self::WORKSHEET_NS, 'cellXfs')->item(0);
            $cache['formats'][$key] = $formats->childElementCount;
            $original = $formats->getElementsByTagNameNS(self::WORKSHEET_NS, 'xf')->item($originalIndex);
            $format = $formats->appendChild($original->cloneNode(true));
            foreach ($attributes as $name => $value) {
                $format->setAttribute($name, (string) $value);
            }
            if ($alignment !== []) {
                $node = $format->getElementsByTagNameNS(self::WORKSHEET_NS, 'alignment')->item(0)
                    ?? $format->insertBefore($styles->createElementNS(self::WORKSHEET_NS, 'alignment'), $format->firstChild);
                foreach ($alignment as $name => $value) {
                    $node->setAttribute($name, $value);
                }
            }
            $formats->setAttribute('count', (string) $formats->childElementCount);
        }
        $cell->setAttribute('s', (string) $cache['formats'][$key]);
    }

    private function addSourcePrompts(DOMElement $worksheet, array $sourceCells): void
    {
        $document = $worksheet->ownerDocument;
        $validations = $document->createElementNS(self::WORKSHEET_NS, 'dataValidations');
        $validations->setAttribute('count', (string) count($sourceCells));
        $worksheet->insertBefore($validations, $worksheet->getElementsByTagNameNS(self::WORKSHEET_NS, 'pageMargins')->item(0));

        foreach ($sourceCells as $source => $addresses) {
            $prompt = $validations->appendChild($document->createElementNS(self::WORKSHEET_NS, 'dataValidation'));
            // Excel can show an input message independently of any validation rule.
            $prompt->setAttribute('type', 'none');
            $prompt->setAttribute('allowBlank', '1');
            $prompt->setAttribute('showErrorMessage', '0');
            $prompt->setAttribute('showInputMessage', '1');
            $prompt->setAttribute('promptTitle', self::SOURCE_INFO[$source]['title']);
            $prompt->setAttribute('prompt', self::SOURCE_INFO[$source]['prompt']);
            $prompt->setAttribute('sqref', implode(' ', $addresses));
        }
    }

    private function setTabColor(DOMElement $worksheet, string $sheet, array $matrix): void
    {
        $total = 0;
        $filled = 0;
        foreach (array_keys($matrix['inputs']) as $key) {
            if (! str_starts_with($key, $sheet) || isset($matrix['formulas'][$key])) {
                continue;
            }

            $total++;
            $value = $matrix['values'][$key] ?? null;
            if ($value !== null && (! is_string($value) || trim($value) !== '')) {
                $filled++;
            }
        }

        $document = $worksheet->ownerDocument;
        $properties = $worksheet->getElementsByTagNameNS(self::WORKSHEET_NS, 'sheetPr')->item(0);
        if ($properties === null) {
            $properties = $document->createElementNS(self::WORKSHEET_NS, 'sheetPr');
            $worksheet->insertBefore($properties, $worksheet->firstChild);
        }

        $color = $properties->getElementsByTagNameNS(self::WORKSHEET_NS, 'tabColor')->item(0);
        if ($color === null) {
            $color = $document->createElementNS(self::WORKSHEET_NS, 'tabColor');
            $properties->insertBefore($color, $properties->firstChild);
        }

        $color->setAttribute('rgb', match (true) {
            $filled === 0 => 'FF9CA3AF',
            $filled === $total => 'FF16A34A',
            default => 'FFD97706',
        });
    }

    private function writeValue(DOMElement $cell, int|float|string|bool|null $value, bool $cached = false): void
    {
        if (is_string($value) || $value === null) {
            $text = DataType::checkString(StringHelper::sanitizeUTF8($value ?? ''));
            $text = preg_replace('/_x[0-9a-f]{4}_/i', '_x005F$0', $text);
            $text = StringHelper::controlCharacterPHP2OOXML($text);

            if ($cached) {
                $cell->setAttribute('t', 'str');
                $this->appendElement($cell, 'v', $text);
            } else {
                $cell->setAttribute('t', 'inlineStr');
                $inline = $this->appendElement($cell, 'is', '');
                $textNode = $this->appendElement($inline, 't', $text);
                $textNode->setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
            }

            return;
        }

        if (is_bool($value)) {
            $cell->setAttribute('t', 'b');
            $value = (int) $value;
        }

        $this->appendElement($cell, 'v', json_encode($value, JSON_THROW_ON_ERROR));
    }

    private function appendElement(DOMElement $parent, string $name, string $text): DOMElement
    {
        $document = $parent->ownerDocument;
        $element = $document->createElementNS(self::WORKSHEET_NS, $name);
        $element->appendChild($document->createTextNode($text));
        $parent->appendChild($element);

        return $element;
    }
}
