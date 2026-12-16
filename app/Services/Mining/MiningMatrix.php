<?php

namespace App\Services\Mining;

use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

class MiningMatrix
{
    private const QUARTERS = ['Triwulan I', 'Triwulan II', 'Triwulan III', 'Triwulan IV'];

    private const MONTHS = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];

    private const SHEETS = [
        'a' => ['Neraca', 'D', null, null],
        'b' => ['Laba Rugi', 'E', 'J', 'K'],
        'c' => ['Harga Pokok Penjualan', 'D', 'I', 'J'],
        'd' => ['Arus Kas', 'E', 'J', 'K'],
        'e' => ['Investasi', 'D', null, null],
        'f' => ['Penerimaan Negara', 'D', 'I', 'J'],
    ];

    // Rows without a unit use Rupiah, except section headings.
    private const ROWS = [
        'a' => [
            6 => ['Neraca', 'section'],
            7 => ['Aset Lancar', 'section'],
            8 => ['Kas dan Bank'],
            9 => ['Piutang Usaha'],
            10 => ['Pajak Dibayar di Muka'],
            11 => ['Piutang Lain-lain dan Biaya Dibayar di Muka'],
            12 => ['Persediaan'],
            13 => ['Jumlah Aset Lancar', 'total'],
            14 => ['Aset Lain-lain', 'section'],
            15 => ['Aset Tetap'],
            16 => ['Aset Pajak Tangguhan'],
            17 => ['Biaya Ditangguhkan'],
            18 => ['Uang Jaminan'],
            19 => ['Amortisasi'],
            20 => ['Depresiasi'],
            21 => ['Jumlah Aset Lain-lain', 'total'],
            22 => ['Jumlah Aset', 'total'],
            23 => ['Liabilitas dan Ekuitas', 'section'],
            24 => ['Liabilitas Jangka Pendek', 'section'],
            25 => ['Utang Bank Jangka Pendek'],
            26 => ['Utang Lain-lain'],
            27 => ['Utang Pajak'],
            28 => ['Biaya yang Masih Harus Dibayar'],
            29 => ['Pendapatan Ditangguhkan'],
            30 => ['Pendapatan Diterima di Muka'],
            31 => ['Jumlah Liabilitas Jangka Pendek', 'total'],
            32 => ['Liabilitas Jangka Panjang', 'section'],
            33 => ['Utang Bank Jangka Panjang'],
            34 => ['Estimasi Liabilitas Imbalan Kerja'],
            35 => ['Utang Sewa Pembiayaan'],
            36 => ['Utang Afiliasi'],
            37 => ['Penyisihan Uang Jasa dan Ganti Rugi Karyawan'],
            38 => ['Jumlah Liabilitas Jangka Panjang', 'total'],
            39 => ['Jumlah Liabilitas', 'total'],
            40 => ['Modal Saham', 'section'],
            41 => ['Modal Disetor'],
            42 => ['Cadangan Jaminan Reklamasi'],
            43 => ['Laba Ditahan'],
            44 => ['Laba (Rugi) Tahun Lalu'],
            45 => ['Laba (Rugi) Tahun Berjalan'],
            46 => ['Jumlah Ekuitas', 'total'],
            47 => ['Jumlah Liabilitas dan Ekuitas', 'total'],
        ],
        'b' => [
            7 => ['Produksi', 'item', 'm³'],
            8 => ['Penjualan', 'item', 'm³'],
            9 => ['Harga Jual', 'item', 'Rp/m³'],
            10 => ['Pendapatan Usaha', 'total'],
            11 => ['Harga Pokok Penjualan', 'total'],
            12 => ['Laba Kotor', 'total'],
            13 => ['Beban Operasi', 'section'],
            14 => ['Eksplorasi'],
            15 => ['Beban Penjualan'],
            16 => ['Beban Umum'],
            17 => ['Biaya Transportasi'],
            18 => ['Jumlah Beban Operasi', 'total'],
            19 => ['Laba Usaha', 'total'],
            20 => ['Pendapatan dan Beban Lain-lain', 'section'],
            21 => ['Beban Bunga'],
            22 => ['Laba Selisih Kurs'],
            23 => ['Pendapatan Bunga'],
            24 => ['Biaya Lain-lain'],
            25 => ['Beban Bunga Lainnya'],
            26 => ['Rugi Selisih Kurs'],
            27 => ['Pendapatan Bunga Lainnya'],
            28 => ['Jumlah Pendapatan dan Beban Lain-lain', 'total'],
            29 => ['Laba Sebelum Pajak', 'total'],
            30 => ['Beban Pajak Penghasilan'],
            31 => ['Laba Bersih', 'total'],
        ],
        'c' => [
            6 => ['Harga Pokok Penjualan', 'section'],
            8 => ['Biaya Kontraktor'],
            9 => ['Biaya Bahan dan Material'],
            10 => ['Biaya Bahan Bakar'],
            11 => ['Biaya Pemeliharaan dan Suku Cadang'],
            12 => ['Biaya Produksi Lain-lain'],
            13 => ['Konsultan'],
            14 => ['Jumlah Biaya Penambangan, Pengolahan, dan Pemurnian', 'total'],
            15 => ['Depresiasi'],
            16 => ['Amortisasi'],
            17 => ['Jumlah Depresiasi dan Amortisasi', 'total'],
            18 => ['Total Biaya Produksi', 'total'],
            19 => ['Persediaan Awal'],
            20 => ['Persediaan Akhir'],
            21 => ['Total Harga Pokok Penjualan', 'total'],
        ],
        'd' => [
            7 => ['Arus Kas dari Aktivitas Operasi', 'section'],
            8 => ['Laba (Rugi) Bersih'],
            9 => ['Penyesuaian Laba Bersih', 'section'],
            10 => ['Penyusutan'],
            11 => ['Amortisasi'],
            12 => ['Beban Pensiun di Atas Pembayaran'],
            13 => ['Penyesuaian Lain-lain'],
            14 => ['Perubahan Modal Kerja Nonkas', 'section'],
            15 => ['Perubahan Piutang Usaha'],
            16 => ['Perubahan Piutang Lain-lain'],
            17 => ['Perubahan Persediaan'],
            18 => ['Perubahan Biaya Dibayar di Muka'],
            19 => ['Perubahan Utang Usaha'],
            20 => ['Perubahan Utang Pajak'],
            21 => ['Perubahan Utang Lain-lain'],
            22 => ['Perubahan Biaya yang Masih Harus Dibayar'],
            23 => ['Perubahan Pendapatan Diterima di Muka'],
            24 => ['Perubahan Liabilitas Lancar Lainnya'],
            25 => ['Arus Kas Neto dari Aktivitas Operasi', 'total'],
            26 => ['Arus Kas dari Aktivitas Investasi', 'section'],
            27 => ['Perubahan Aset Tetap'],
            28 => ['Perubahan Aset Lain-lain'],
            29 => ['Arus Kas Neto dari Aktivitas Investasi', 'total'],
            30 => ['Arus Kas dari Aktivitas Pendanaan', 'section'],
            31 => ['Perubahan Deposito'],
            32 => ['Perubahan Utang Pemegang Saham'],
            34 => ['Perubahan Utang Afiliasi'],
            35 => ['Perubahan Utang Pendanaan Lain-lain'],
            36 => ['Koreksi Laba Ditahan'],
            37 => ['Tambahan Modal Disetor'],
            38 => ['Arus Kas Neto dari Aktivitas Pendanaan', 'total'],
            39 => ['Perubahan Neto Kas dan Bank', 'total'],
            40 => ['Kas dan Bank Awal Periode'],
            41 => ['Kas dan Bank Akhir Periode', 'total'],
        ],
        'e' => [
            6 => ['Kegiatan Investasi', 'section'],
            7 => ['Bangunan'],
            8 => ['Prasarana'],
            9 => ['Mesin'],
            10 => ['Peralatan'],
            11 => ['Kapal'],
            12 => ['Kendaraan dan Angkutan'],
            13 => ['Alat dan Perabotan'],
            15 => ['Eksplorasi'],
            16 => ['Aset Tidak Berwujud'],
        ],
        'f' => [
            6 => ['Penerimaan Negara', 'section'],
            7 => ['Pajak', 'section'],
            8 => ['PPh Pasal 21'],
            9 => ['PPh Pasal 22'],
            10 => ['PPh Pasal 23/26'],
            11 => ['PPh Pasal 25'],
            12 => ['PPh Pasal 29'],
            13 => ['PPN Masukan'],
            14 => ['PPN Keluaran'],
            15 => ['Pajak Daerah'],
            16 => ['Jumlah Pajak', 'total'],
            17 => ['Nonpajak', 'section'],
            18 => ['Iuran Tetap'],
            19 => ['SPW3D'],
            20 => ['Pembayaran di Muka'],
            21 => ['BBN'],
            22 => ['Jumlah Nonpajak', 'total'],
            23 => ['Jumlah Penerimaan Negara', 'total'],
        ],
    ];

    private const COLUMN_LABELS = [
        'plan' => 'Rencana Tahunan',
        'total' => 'Total Realisasi',
        'ratio' => 'Persentase Realisasi',
        'internal' => 'Kendala Internal',
        'external' => 'Hambatan Eksternal',
    ];

    private const ISSUE_LABELS = [
        'cash' => 'Isi kas dan bank pada neraca untuk setiap triwulan yang dilaporkan.',
        'balance' => 'Lengkapi saldo aset serta liabilitas dan ekuitas pada neraca.',
        'unbalanced' => 'Jumlah aset berbeda dari jumlah liabilitas dan ekuitas.',
        'opening' => 'Isi saldo awal kas dan bank untuk Triwulan I.',
        'cash_mismatch' => 'Saldo akhir kas dan bank pada arus kas berbeda dari neraca.',
        'volume' => 'Isi volume produksi dan penjualan untuk setiap triwulan yang dilaporkan.',
        'price' => 'Isi harga jual untuk setiap triwulan yang memiliki penjualan.',
        'production_cost' => 'Isi data harga pokok penjualan untuk setiap triwulan dengan produksi atau penjualan.',
    ];

    // A negative row number subtracts the corresponding amount.
    private const SUMS = [
        'a' => [
            13 => [8, 9, 10, 11, 12],
            21 => [15, 16, 17, 18, 19, 20],
            22 => [13, 21],
            31 => [25, 26, 27, 28, 29, 30],
            38 => [33, 34, 35, 36, 37],
            39 => [31, 38],
            46 => [41, 42, 43, 44, 45],
            47 => [39, 46],
        ],
        'b' => [
            12 => [10, -11],
            18 => [14, 15, 16, 17],
            19 => [12, -18],
            28 => [-21, 22, 23, -24, -25, -26, 27],
            29 => [19, 28],
            31 => [29, -30],
        ],
        'c' => [
            14 => [8, 9, 10, 11, 12, 13],
            17 => [15, 16],
            18 => [14, 17],
            21 => [18, 19, -20],
        ],
        'd' => [
            25 => [8, 10, 11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24],
            29 => [27, 28],
            38 => [31, 32, 34, 35, 36, 37],
            39 => [25, 29, 38],
        ],
        'f' => [
            16 => [8, 9, 10, 11, 12, 13, 14, 15],
            22 => [18, 19, 20, 21],
            23 => [16, 22],
        ],
    ];

    /** @return array{unit: string, total: bool} */
    public static function numericCell(string $sheet, string $column, int $row): array
    {
        $definition = self::ROWS[$sheet][$row] ?? [];

        return [
            'unit' => $column === self::SHEETS[$sheet][3] ? '%' : ($definition[2] ?? 'Rp'),
            'total' => ($definition[1] ?? 'item') === 'total',
        ];
    }

    public function build(int $year, int $quarter, array $automatic = [], array $manual = []): array
    {
        if ($year < 1 || $quarter < 1 || $quarter > 4) {
            throw new InvalidArgumentException('Invalid mining report period.');
        }

        $sheets = [];
        $values = [];
        $inputs = [];
        $rules = [];
        $formulas = [];

        foreach (self::SHEETS as $sheet => [$title]) {
            $columns = $this->columns($sheet);
            $rows = [];

            foreach (self::ROWS[$sheet] as $row => $definition) {
                [$label, $kind, $unit] = $definition + [1 => 'item', 2 => 'Rp'];
                $rows[] = ['id' => $row, 'label' => $label, 'kind' => $kind, 'unit' => $kind === 'section' ? '' : $unit];

                if ($kind === 'section') {
                    continue;
                }

                foreach ($columns as $column) {
                    if ($column['period'] > $quarter) {
                        continue;
                    }

                    $key = $sheet.$column['id'].$row;
                    $cellUnit = $column['unit'] ?? $unit;
                    $rule = $this->rule($sheet, $column['id'], $column['period'], $row, $quarter);
                    if ($rule !== null) {
                        $rules[$key] = [$rule, $cellUnit];

                        continue;
                    }

                    $type = match ($cellUnit) {
                        '' => 'text',
                        'm³' => 'volume',
                        default => 'money',
                    };
                    $inputs[$key] = $type;
                    $value = $this->inputValue($manual[$key] ?? null, $type)
                        ?? $this->inputValue($automatic[$key] ?? null, $type);
                    if ($value !== null) {
                        if ($type !== 'text') {
                            $this->guardPrecision($value);
                        }
                        $values[$key] = $value;
                    }
                }
            }

            $sheets[] = ['id' => $sheet, 'title' => $title, 'columns' => $columns, 'rows' => $rows];
        }

        foreach (array_keys($rules) as $key) {
            $this->resolve($key, $rules, $values, $formulas);
        }

        return [
            'sheets' => $sheets,
            'values' => $values,
            'inputs' => $inputs,
            'formulas' => $formulas,
            'issues' => $this->issues($values, $quarter),
        ];
    }

    private function columns(string $sheet): array
    {
        [, $plan, $total, $ratio] = self::SHEETS[$sheet];
        $columns = [['id' => $plan, 'label' => self::COLUMN_LABELS['plan'], 'period' => 0]];

        if ($sheet === 'e') {
            foreach (self::MONTHS as $index => $label) {
                $columns[] = ['id' => chr(ord('E') + $index), 'label' => $label, 'period' => intdiv($index, 3) + 1];
            }
            $columns[] = ['id' => 'Q', 'label' => self::COLUMN_LABELS['internal'], 'period' => 0, 'unit' => ''];
            $columns[] = ['id' => 'R', 'label' => self::COLUMN_LABELS['external'], 'period' => 0, 'unit' => ''];

            return $columns;
        }

        foreach (self::QUARTERS as $index => $label) {
            $columns[] = ['id' => $this->actualColumn($sheet, $index + 1), 'label' => $label, 'period' => $index + 1];
        }
        if ($total !== null) {
            $columns[] = ['id' => $total, 'label' => self::COLUMN_LABELS['total'], 'period' => 0];
            $columns[] = ['id' => $ratio, 'label' => self::COLUMN_LABELS['ratio'], 'period' => 0, 'unit' => '%'];
        }

        return $columns;
    }

    private function actualColumn(string $sheet, int $quarter): string
    {
        return chr(ord(self::SHEETS[$sheet][1]) + $quarter);
    }

    private function actualCells(string $sheet, int $row, int $quarter): array
    {
        return array_map(fn (int $period): string => $sheet.$this->actualColumn($sheet, $period).$row, range(1, $quarter));
    }

    /** Each rule contains an operation and the cell references it reads. */
    private function rule(string $sheet, string $column, int $period, int $row, int $quarter): ?array
    {
        [, $plan, $total, $ratio] = self::SHEETS[$sheet];
        $prefix = $sheet.$column;

        if ($column === $ratio) {
            return ['ratio', [$sheet.$total.$row, $sheet.$plan.$row]];
        }
        if ($column === $total) {
            return match ([$sheet, $row]) {
                ['b', 9] => ['weighted', [...$this->actualCells('b', 8, $quarter), ...$this->actualCells('b', 9, $quarter)]],
                ['b', 11] => ['sum', ['cI21']],
                ['c', 19], ['d', 40] => ['sum', [$sheet.$this->actualColumn($sheet, 1).$row]],
                ['c', 20], ['d', 41] => ['sum', [$sheet.$this->actualColumn($sheet, $quarter).$row]],
                default => ['sum', $this->actualCells($sheet, $row, $quarter)],
            };
        }
        if ($sheet === 'a' && $row === 45 && $period > 0) {
            return ['sum', $this->actualCells('b', 31, $period)];
        }
        if ($sheet === 'b' && $row === 10) {
            return ['revenue', [$prefix.'8', $prefix.'9']];
        }
        if ($sheet === 'b' && $row === 11) {
            return ['sum', ['c'.$this->actualColumn('c', $period).'21']];
        }
        if ($sheet === 'd' && $row === 8) {
            return ['sum', ['b'.$column.'31']];
        }
        if ($sheet === 'd' && $row === 40 && $period > 1) {
            return ['sum', ['d'.$this->actualColumn('d', $period - 1).'41']];
        }
        if ($sheet === 'd' && $row === 41) {
            return ['closing', [$prefix.'40', $prefix.'39']];
        }
        if (isset(self::SUMS[$sheet][$row])) {
            return ['sum', array_map(
                fn (int $reference): string => ($reference < 0 ? '-' : '').$prefix.abs($reference),
                self::SUMS[$sheet][$row],
            )];
        }

        return null;
    }

    private function inputValue(mixed $value, string $type): int|float|string|null
    {
        if ($type === 'text') {
            return is_string($value) && trim($value) !== '' ? trim($value) : null;
        }
        if (! is_numeric($value) || ! is_finite((float) $value)) {
            return null;
        }
        if ($type === 'volume') {
            return round((float) $value, 3);
        }
        if (is_int($value)) {
            return $value;
        }
        $integer = is_string($value) ? filter_var($value, FILTER_VALIDATE_INT) : false;

        return $integer !== false ? $integer : (int) round((float) $value);
    }

    private function resolve(string $key, array $rules, array &$values, array &$formulas): int|float|string|null
    {
        if (! isset($rules[$key]) || isset($formulas[$key])) {
            return $values[$key] ?? null;
        }

        [[$operation, $references], $unit] = $rules[$key];
        $operands = [];
        $addresses = [];
        foreach ($references as $reference) {
            $cell = ltrim($reference, '-');
            $operands[] = $this->resolve($cell, $rules, $values, $formulas);
            $addresses[] = $cell[0] === $key[0] ? substr($cell, 1) : "'Matriks 20{$cell[0]}'!".substr($cell, 1);
        }

        [$value, $expression] = match ($operation) {
            'sum' => $this->sum($references, $operands, $addresses, $unit === 'm³'),
            'ratio' => $this->ratio($operands, $addresses),
            'weighted' => $this->weightedPrice($operands, $addresses),
            'revenue' => $this->revenue($operands, $addresses),
            'closing' => $this->closingCash($operands, $addresses),
        };
        $formulas[$key] = '='.$expression;
        if ($value !== null) {
            if ($unit !== '%') {
                $this->guardPrecision($value);
            }
            $values[$key] = match ($unit) {
                '%' => $value,
                'm³' => round($value, 3),
                default => is_int($value) ? $value : (int) round($value),
            };
        }

        return $values[$key] ?? null;
    }

    private function guardPrecision(int|float $value): void
    {
        if (! is_finite((float) $value) || abs($value) > 999_999_999_999_999) {
            throw ValidationException::withMessages(['report' => __('Nilai laporan melebihi batas presisi Excel. Periksa kembali volume dan nominal.')]);
        }
    }

    private function sum(array $references, array $operands, array $addresses, bool $volume): array
    {
        $positive = [];
        $negative = [];
        $value = null;
        foreach ($references as $index => $reference) {
            $operand = $operands[$index];
            if ($reference[0] === '-') {
                $negative[] = $addresses[$index];
                $operand = $operand === null ? null : -$operand;
            } else {
                $positive[] = $addresses[$index];
            }
            if ($operand !== null) {
                $value = ($value ?? 0) + $operand;
            }
        }

        $expression = $positive === [] ? '0' : 'SUM('.implode(',', $positive).')';
        if ($negative !== []) {
            $expression .= '-SUM('.implode(',', $negative).')';
        }
        if ($volume) {
            $expression = "ROUND({$expression},3)";
        }
        $present = implode(',', array_map(fn (string $address): string => 'ISNUMBER('.$address.')', $addresses));

        return [$value, 'IF(OR('.$present.'),'.$expression.',"")'];
    }

    private function ratio(array $operands, array $addresses): array
    {
        [$actual, $planned] = $operands;
        [$numerator, $denominator] = $addresses;
        $value = $actual !== null && $planned !== null && $planned != 0 ? $actual / $planned : null;

        return [$value, 'IF(AND(ISNUMBER('.$numerator.'),ISNUMBER('.$denominator.')),IFERROR('.$numerator.'/'.$denominator.',""),"")'];
    }

    private function weightedPrice(array $operands, array $addresses): array
    {
        $quarters = intdiv(count($operands), 2);
        $priceTerms = [];
        $missingPrices = [];
        $salesVolume = 0;
        $weightedTotal = 0;
        $complete = true;

        for ($index = 0; $index < $quarters; $index++) {
            $volume = $addresses[$index];
            $price = $addresses[$index + $quarters];
            $quantity = $operands[$index] ?? 0;
            $rate = $operands[$index + $quarters];
            $priceTerms[] = 'N('.$volume.')*N('.$price.')';
            $missingPrices[] = 'AND('.$volume.'>0,NOT(ISNUMBER('.$price.')))';
            $salesVolume += $quantity;
            $weightedTotal += $quantity * ($rate ?? 0);
            $complete = $complete && ($quantity <= 0 || $rate !== null);
        }

        $value = $complete && $salesVolume != 0 ? $weightedTotal / $salesVolume : null;
        $numerator = implode('+', $priceTerms);
        $denominator = 'SUM('.implode(',', array_slice($addresses, 0, $quarters)).')';
        $expression = 'IF(OR('.implode(',', $missingPrices).'),"",IFERROR(ROUND(('.$numerator.')/'.$denominator.',0),""))';

        return [$value, $expression];
    }

    private function revenue(array $operands, array $addresses): array
    {
        [$volume, $price] = $operands;
        [$volumeCell, $priceCell] = $addresses;
        $value = match (true) {
            $volume !== null && $volume == 0 => 0,
            $volume === null || $price === null => null,
            default => $volume * $price,
        };
        $expression = 'IF(AND(ISNUMBER('.$volumeCell.'),'.$volumeCell.'=0),0,'
            .'IF(AND(ISNUMBER('.$volumeCell.'),ISNUMBER('.$priceCell.')),ROUND('.$volumeCell.'*'.$priceCell.',0),""))';

        return [$value, $expression];
    }

    private function closingCash(array $operands, array $addresses): array
    {
        [$opening, $movement] = $operands;
        [$openingCell, $movementCell] = $addresses;
        $value = $opening === null ? null : $opening + ($movement ?? 0);

        return [$value, 'IF(ISNUMBER('.$openingCell.'),SUM('.$openingCell.','.$movementCell.'),"")'];
    }

    private function issues(array $values, int $quarter): array
    {
        $issues = [];
        if (! isset($values['dF40'])) {
            $issues['opening'] = true;
        }

        for ($period = 1; $period <= $quarter; $period++) {
            $balance = 'a'.$this->actualColumn('a', $period);
            $profitLoss = 'b'.$this->actualColumn('b', $period);
            $cash = 'd'.$this->actualColumn('d', $period);

            if (! isset($values[$balance.'8'])) {
                $issues['cash'] = true;
            }
            if (! isset($values[$balance.'22'], $values[$balance.'47'])) {
                $issues['balance'] = true;
            } elseif ($values[$balance.'22'] !== $values[$balance.'47']) {
                $issues['unbalanced'] = true;
            }
            if (isset($values[$balance.'8'], $values[$cash.'41']) && $values[$balance.'8'] !== $values[$cash.'41']) {
                $issues['cash_mismatch'] = true;
            }
            if (! isset($values[$profitLoss.'7'], $values[$profitLoss.'8'])) {
                $issues['volume'] = true;
            }
            if (($values[$profitLoss.'8'] ?? 0) > 0 && ! isset($values[$profitLoss.'9'])) {
                $issues['price'] = true;
            }
            if ((($values[$profitLoss.'7'] ?? 0) > 0 || ($values[$profitLoss.'8'] ?? 0) > 0)
                && ! isset($values['c'.$this->actualColumn('c', $period).'21'])) {
                $issues['production_cost'] = true;
            }
        }

        return array_map(fn (string $issue): string => self::ISSUE_LABELS[$issue], array_keys($issues));
    }
}
