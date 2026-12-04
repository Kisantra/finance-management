<?php

/*
 * Penimpaan minimal untuk Laravel Boost; kunci lain tetap dari bawaan paket (digabung per kunci
 * teratas). Blok <laravel-boost-guidelines> milik boost:update ditulis ke .claude/CLAUDE.md,
 * bukan ke CLAUDE.md di akar repositori (Claude Code membaca ./.claude/CLAUDE.md).
 */
return [
    'agents' => [
        'claude_code' => [
            'guidelines_path' => '.claude/CLAUDE.md',
        ],
    ],
];
