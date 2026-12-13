<?php

// Arahkan boost:update ke sumber bersama agar panduan dan skill tetap satu salinan.
return [
    'agents' => [
        'claude_code' => [
            'guidelines_path' => '.agents/README.md',
            'skills_path' => '.agents/skills',
        ],
    ],
];
