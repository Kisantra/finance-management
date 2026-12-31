<?php

// Alias multimodal dengan Structured Outputs. Harga standar USD per sejuta token.
// https://developers.openai.com/api/docs/models dan /api/docs/guides/reasoning
$astra = ['low', 'medium', 'high', 'xhigh', 'max'];
$full = ['none', ...$astra];
$standard = ['none', 'low', 'medium', 'high', 'xhigh'];

return [
    'gpt-6.2-astra' => ['label' => 'GPT-6.2 Astra', 'efforts' => $astra, 'input' => 8, 'cache_baca' => 0.4, 'output' => 40, 'cache_tulis' => 10],
    'gpt-6.3-astra' => ['label' => 'GPT-6.3 Astra', 'efforts' => $astra, 'input' => 8, 'cache_baca' => 0.4, 'output' => 40, 'cache_tulis' => 10],
    'gpt-6.2-sol' => ['label' => 'GPT-6.2 Sol', 'efforts' => $astra, 'input' => 2, 'cache_baca' => 0.1, 'output' => 10, 'cache_tulis' => 2.5],
    'gpt-6.1-terra' => ['label' => 'GPT-6.1 Terra', 'efforts' => $full, 'input' => 1, 'cache_baca' => 0.05, 'output' => 5, 'cache_tulis' => 1.25],
    'gpt-6-luna' => ['label' => 'GPT-6 Luna', 'efforts' => $full, 'input' => 0.1, 'cache_baca' => 0.01, 'output' => 0.5, 'cache_tulis' => 0.125],
    'gpt-6.1-sol' => ['label' => 'GPT-6.1 Sol', 'efforts' => $astra, 'input' => 2, 'cache_baca' => 0.1, 'output' => 10, 'cache_tulis' => 2.5],
    'gpt-6-astra' => ['label' => 'GPT-6 Astra', 'efforts' => $astra, 'input' => 10, 'cache_baca' => 1, 'output' => 50, 'cache_tulis' => 12.5],
    'gpt-6-sol' => ['label' => 'GPT-6 Sol', 'efforts' => $full, 'input' => 2, 'cache_baca' => 0.2, 'output' => 10, 'cache_tulis' => 2.5],
    'gpt-5.6-sol' => ['label' => 'GPT-5.6 Sol', 'efforts' => $full, 'input' => 5, 'cache_baca' => 0.5, 'output' => 30, 'cache_tulis' => 6.25],
    'gpt-5.6-terra' => ['label' => 'GPT-5.6 Terra', 'efforts' => $full, 'input' => 2, 'cache_baca' => 0.2, 'output' => 12, 'cache_tulis' => 0],
    'gpt-5.6-luna' => ['label' => 'GPT-5.6 Luna', 'efforts' => $full, 'input' => 0.2, 'cache_baca' => 0.02, 'output' => 1.2, 'cache_tulis' => 0],
    'gpt-5.5' => ['label' => 'GPT-5.5', 'efforts' => $standard, 'input' => 5, 'cache_baca' => 0.5, 'output' => 30, 'cache_tulis' => 0],
    'gpt-5.4' => ['label' => 'GPT-5.4', 'efforts' => $standard, 'input' => 2.5, 'cache_baca' => 0.25, 'output' => 15, 'cache_tulis' => 0],
    'gpt-5.4-mini' => ['label' => 'GPT-5.4 mini', 'efforts' => $standard, 'input' => 0.75, 'cache_baca' => 0.075, 'output' => 4.5, 'cache_tulis' => 0],
    'gpt-5.4-nano' => ['label' => 'GPT-5.4 nano', 'efforts' => $standard, 'input' => 0.2, 'cache_baca' => 0.02, 'output' => 1.25, 'cache_tulis' => 0],
    'gpt-5.2' => ['label' => 'GPT-5.2', 'efforts' => $standard, 'input' => 1.75, 'cache_baca' => 0.175, 'output' => 14, 'cache_tulis' => 0],
    'gpt-5.1' => ['label' => 'GPT-5.1', 'efforts' => ['none', 'low', 'medium', 'high'], 'input' => 1.25, 'cache_baca' => 0.125, 'output' => 10, 'cache_tulis' => 0],
    'gpt-5-mini' => ['label' => 'GPT-5 mini', 'efforts' => ['minimal', 'low', 'medium', 'high'], 'input' => 0.25, 'cache_baca' => 0.025, 'output' => 2, 'cache_tulis' => 0],
    'gpt-4.1' => ['label' => 'GPT-4.1', 'efforts' => [], 'input' => 2, 'cache_baca' => 0.5, 'output' => 8, 'cache_tulis' => 0],
    'gpt-4.1-mini' => ['label' => 'GPT-4.1 mini', 'efforts' => [], 'input' => 0.4, 'cache_baca' => 0.1, 'output' => 1.6, 'cache_tulis' => 0],
    'gpt-4o' => ['label' => 'GPT-4o', 'efforts' => [], 'input' => 2.5, 'cache_baca' => 1.25, 'output' => 10, 'cache_tulis' => 0],
    'gpt-4o-mini' => ['label' => 'GPT-4o mini', 'efforts' => [], 'input' => 0.15, 'cache_baca' => 0.075, 'output' => 0.6, 'cache_tulis' => 0],
];
