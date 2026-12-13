#!/usr/bin/env python3
"""Periksa bukti visual yang dirujuk manifest untuk setiap test case."""

from __future__ import annotations

import argparse
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

CASE_ID = re.compile(r'[NAC]\d+')
IMAGE_SUFFIXES = ('.png', '.jpg', '.jpeg')


def read_cases(path: Path) -> list[tuple[str, str, str]]:
    cases = []
    for line in path.read_text(encoding='utf-8-sig').splitlines():
        if not line.lstrip().startswith('|'):
            continue
        cells = [cell.strip().strip('`*').strip()
                 for cell in re.split(r'(?<!\\)\|', line.strip().strip('|'))]
        if len(cells) < 7 or not CASE_ID.fullmatch(cells[0]):
            continue
        layer = cells[4].split(' (', 1)[0]
        if layer not in ('FE', 'FE+BE', 'BE'):
            raise ValueError(f'{path.name} {cells[0]} — lapisan tidak valid ({layer})')
        cases.append((cells[0], cells[1], layer))
    return cases


def image_exists(folder: Path, image: str) -> bool:
    path = folder / image
    if path.suffix.lower() in IMAGE_SUFFIXES:
        return path.is_file()
    return any(path.with_name(path.name + suffix).is_file() for suffix in IMAGE_SUFFIXES)


def normalize_title(title: str) -> str:
    return ' '.join(title.replace('**', '').replace('`', '').split())


def match_titles(titles: list[str], candidates: list[tuple[dict, Path]]) -> dict[str, tuple[dict, Path]]:
    """Pasangkan judul unik lebih dahulu, tanpa memakai urutan baris sebagai petunjuk."""
    wanted = Counter(titles)
    available = defaultdict(list)
    for case, folder in candidates:
        available[normalize_title(case.get('title', ''))].append((case, folder))
    pairs = {
        title: available[title][0] for title in wanted
        if title and wanted[title] == 1 and len(available[title]) == 1
    }
    # Judul di laporan bisa disingkat. Satu pasangan tersisa juga mencakup ID tunggal.
    if len(titles) == len(candidates) == len(pairs) + 1:
        remaining = next(title for title in wanted if title not in pairs)
        pairs[remaining] = next(items[0] for title, items in available.items() if items and title not in pairs)
    return pairs


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('test_cases', type=Path, metavar='test-cases')
    parser.add_argument('manifests', type=Path)
    parser.add_argument('--reports', type=Path, help='Folder tambahan berisi qa-manifest-<modul>.json')
    args = parser.parse_args(argv)
    if not args.manifests.is_dir():
        parser.error(f'folder manifest tidak ditemukan ({args.manifests})')

    total = required = verified = unverified = missing = 0
    try:
        for path in sorted(args.test_cases.glob('*.md')):
            cases = read_cases(path)
            if not cases:
                continue
            total += len(cases)
            ui_count = sum(layer != 'BE' for _, _, layer in cases)
            required += ui_count
            sources = [args.manifests / f'{path.stem}.json']
            if args.reports:
                sources.append(args.reports / f'qa-manifest-{path.stem}.json')
            manifest_cases = defaultdict(list)
            folders = set()
            for source in sources:
                if not source.is_file():
                    continue
                manifest = json.loads(source.read_text(encoding='utf-8-sig'))
                folder = source.parent / (manifest.get('shots_dst') or f'../evidence/{path.stem}')
                folders.add(folder)
                for case in manifest.get('cases', []):
                    if 'id' in case:
                        manifest_cases[case['id']].append((case, folder))

            if not folders:
                folders.add(args.manifests.parent / 'evidence' / path.stem)
            if not any(folder.is_dir() for folder in folders):
                if ui_count:
                    print(f'{path.stem} — TIDAK DIVERIFIKASI ({ui_count} case UI, folder bukti tidak tersedia)')
                    unverified += ui_count
                continue

            titles = defaultdict(list)
            for case_id, title, _ in cases:
                titles[case_id].append(normalize_title(title))
            pairs = {key: match_titles(names, manifest_cases[key]) for key, names in titles.items()}

            for case_id, title, layer in cases:
                label = f'{path.stem} {case_id} ({layer})'
                if not manifest_cases[case_id]:
                    if layer != 'BE':
                        print(f'BUKTI KURANG — {label} — kasus tidak ada di manifest')
                        missing += 1
                    continue
                match = pairs[case_id].get(normalize_title(title))
                if match is None:
                    print(f'TIDAK DIVERIFIKASI — {label} — ID berulang, judul tidak cocok secara unik')
                    unverified += int(layer != 'BE')
                    continue
                case, shots = match
                if len(titles[case_id]) > 1 and normalize_title(title) != normalize_title(case.get('title', '')):
                    print(f'PASANGAN TERSISA — {label} — {title} → {case.get("title", "")}')
                if not shots.is_dir():
                    unverified += int(layer != 'BE')
                    continue
                steps = case.get('steps') or []
                images = [step['img'] for step in steps]
                absent = [image for image in images if not image_exists(shots, image)]
                if layer == 'BE':
                    if len(absent) < len(images):
                        print(f'PERINGATAN — {label} punya bukti visual')
                elif absent or not images:
                    detail = ', '.join(absent) if absent else 'manifest tidak merujuk gambar langkah'
                    print(f'BUKTI KURANG — {label} — {detail}')
                    missing += 1
                else:
                    verified += 1
    except (AttributeError, KeyError, OSError, TypeError, ValueError) as error:
        parser.error(str(error))

    if not total:
        parser.error(f'tidak ada test case dengan kolom Lapisan ({args.test_cases})')
    print(f'{total} case | butuh bukti UI: {required} | lengkap: {verified} | kurang: {missing} | '
          f'tidak diverifikasi: {unverified}')
    return int(missing > 0)


if __name__ == '__main__':
    raise SystemExit(main())
