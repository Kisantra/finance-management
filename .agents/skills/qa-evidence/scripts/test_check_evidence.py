"""Uji pencocokan kasus dari manifest dan laporan yang memakai ID sama."""

import unittest
from pathlib import Path

from check_evidence import match_titles


class MatchTitlesTest(unittest.TestCase):
    first = ({'title': 'Buat draf'}, Path('backend'))
    second = ({'title': 'Daftar bulanan'}, Path('ui'))

    def test_single_id_accepts_short_title(self):
        self.assertEqual(match_titles(['Daftar bulan ini'], [self.second]), {'Daftar bulan ini': self.second})

    def test_remaining_pair_is_independent_of_manifest_order(self):
        names = ['Buat draf', 'Daftar bulan ini']
        for candidates in ([self.first, self.second], [self.second, self.first]):
            self.assertEqual(match_titles(names, candidates), dict(zip(names, [self.first, self.second])))

    def test_does_not_reuse_a_single_matching_entry(self):
        self.assertEqual(match_titles(['Buat draf', 'Daftar'], [self.first]), {'Buat draf': self.first})

    def test_ambiguous_titles_remain_unmatched(self):
        self.assertEqual(match_titles(['Satu', 'Dua'], [self.first, self.second]), {})
        self.assertEqual(match_titles(['Buat draf'] * 2, [self.first, self.second]), {})
        self.assertEqual(match_titles(['Buat draf'], [self.first, self.first]), {})


if __name__ == '__main__':
    unittest.main()
