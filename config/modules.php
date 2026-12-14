<?php

return [
    'operators' => array_values(array_filter(array_map('intval', explode(',', (string) env('MODULE_OPERATOR_IDS', ''))))),
];
