<?php

namespace App\Exports;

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

    /**
     * @param  array{values: array<string, int|float|string|bool|null>, formulas: array<string, string>}  $matrix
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
            foreach (range('a', 'f') as $index => $sheet) {
                $name = 'xl/worksheets/sheet'.($index + 1).'.xml';
                $xml = $archive->getFromName($name);
                if ($xml === false || ! $archive->addFromString($name, $this->fillSheet($xml, $sheet, $matrix, $year))) {
                    throw new RuntimeException("Failed to write matrix 20{$sheet}.");
                }
            }
        } finally {
            $saved = $archive->close();
        }

        if (! $saved) {
            throw new RuntimeException('Failed to save the mining report workbook.');
        }
    }

    private function fillSheet(string $xml, string $sheet, array $matrix, int $year): string
    {
        $document = new DOMDocument;
        if (! $document->loadXML($xml, LIBXML_NONET)) {
            throw new RuntimeException("Invalid template for matrix 20{$sheet}.");
        }

        foreach ($document->getElementsByTagNameNS(self::WORKSHEET_NS, 't') as $label) {
            $label->textContent = str_replace('{year}', (string) $year, $label->textContent);
        }

        foreach ($document->getElementsByTagNameNS(self::WORKSHEET_NS, 'c') as $cell) {
            if ($cell->hasChildNodes()) {
                continue;
            }

            $key = $sheet.$cell->getAttribute('r');
            $value = $matrix['values'][$key] ?? null;
            $formula = $matrix['formulas'][$key] ?? null;

            if ($formula !== null) {
                // The report engine supplies the Excel formula and its cached result.
                $this->appendElement($cell, 'f', substr($formula, 1));
                $this->writeValue($cell, $value, cached: true);
            } elseif ($value !== null) {
                $this->writeValue($cell, $value);
            }
        }

        return $document->saveXML();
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
