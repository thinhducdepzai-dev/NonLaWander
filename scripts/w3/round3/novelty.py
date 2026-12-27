"""Preflight only. Never print or store past utterances."""
import csv
import json
import re
import sys
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[2]


def key(text):
    plain = unicodedata.normalize('NFD', text.lower()).replace('đ', 'd')
    plain = ''.join(c for c in plain if not unicodedata.combining(c))
    plain = re.sub(r'\d{1,2}\s*(?:h|:|gio)\s*\d{2}\b', 'clock', plain)
    return re.sub('[^a-z#]+', ' ', re.sub(r'\d+', '#', plain)).strip()


def utterances(rows):
    return [(ident + '/' + str(i), key(step[0])) for ident, *_, steps in rows
            for i, step in enumerate(steps, 1)]


def read_cases(path):
    return utterances(json.loads(path.read_text()))


def audit():
    prior = set()
    for name in ['holdout/cases', 'round2/cases', 'journeys/cases', 'semantic/journeys']:
        prior.update(text for _, text in read_cases(here.parent / (name + '.json')))
    prior.update(key(s) for row in json.loads((here.parent / 'cases.json').read_text()) for s in row[3])
    for filename in sys.argv[1:]:
        path = Path(filename)
        if path.suffix == '.csv':
            with path.open(encoding='utf-8-sig', newline='') as f:
                data = list(csv.DictReader(f))
                assert len(data) == 150
                prior.update(key(row['Câu']) for row in data)
        else:
            # The previous temporary browser suite embeds JSON. Never execute it.
            line, = [s for s in path.read_text().splitlines() if s.startswith('const cases=[')]
            prior.update(text for _, text in utterances(json.loads(line.split('=', 1)[1].rstrip(';'))))
    files = list(root.glob('*.md'))
    for name in ['public', 'scripts', 'test', 'docs']:
        files.extend(p for p in (root / name).rglob('*') if p.suffix in
                     {'.md', '.json', '.js', '.mjs', '.py', '.txt'} and here not in p.parents
                     and 'assets' not in p.parts and root / 'scripts/release' not in p.parents)
    corpus = '\n'.join(' ' + key(p.read_text()) + ' ' for p in files)
    rows = read_cases(here / 'cases.json')
    print('files', len(files), 'prior distinct', len(prior), 'turns', len(rows))
    failed = []
    for ident, text in rows:
        match = SequenceMatcher(None, [], text.split(), autojunk=False)
        best = 0
        for other in prior:
            match.set_seq1(other.split())
            if match.quick_ratio() > best:
                best = max(best, match.ratio())
        if not text or ' ' + text + ' ' in corpus or best >= .80:
            failed.append((ident, round(best, 3)))
        prior.add(text)
    print('overlap', failed)
    return bool(failed)


if __name__ == '__main__':
    sys.exit(audit())
