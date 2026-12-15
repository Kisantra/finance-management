<?php

return [
    // Dibaca sekali oleh migrasi upgrade. Akses berjalan mengikuti grant di database pusat.
    'legacy_operators' => array_values(array_filter(array_map('intval', explode(',', (string) env('MODULE_OPERATOR_IDS', ''))))),

    'catalog' => [
        'mining' => [
            'label' => 'Laporan Pertambangan',
            'description' => 'Susun laporan pertambangan triwulanan dan ekspor matriks 20a–20f.',
            'category' => 'Laporan',
            'dependencies' => [],
            'permissions' => ['view mining reports', 'edit mining reports', 'finalize mining reports'],
            'defaultEnabled' => false,
        ],
    ],
];
