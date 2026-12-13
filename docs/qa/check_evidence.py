#!/usr/bin/env python3
"""Jalankan gerbang bukti visual skill qa-evidence pada tata letak project ini.

Implementasinya ada di skill (`scripts/check_evidence.py`) supaya aturan yang
sama berlaku untuk project lain. Di sini hanya path-nya yang ditunjuk.

    python docs/qa/check_evidence.py
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CHECK = ROOT / '.agents' / 'skills' / 'qa-evidence' / 'scripts' / 'check_evidence.py'

if __name__ == '__main__':
    qa = ROOT / 'docs' / 'qa'
    raise SystemExit(subprocess.call([
        sys.executable, '-X', 'utf8', CHECK, qa / 'test-cases', qa / 'manifests', '--reports', qa / 'report',
    ]))
