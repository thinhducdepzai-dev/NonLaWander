"""Do not print the reference corpus or test replies."""
from pathlib import Path
from difflib import SequenceMatcher
import re, json, runpy

here = Path(__file__).resolve().parent
w3 = here.parents[1]
root = w3.parents[1]
helpers = runpy.run_path(str(w3/'round3/novelty.py'))
key = helpers['key']
prior = {msg for name in ('holdout/cases','round2/cases','round3/cases','intake/cases','journeys/cases','semantic/journeys')
         for _,msg in helpers['read_cases'](w3/(name+'.json'))}
prior.update(key(s) for row in json.loads((w3/'cases.json').read_text()) for s in row[3])
prior.update(key(s) for s in re.findall(r"^  \['[DBN]\d+','([^']+)'", (w3/'intake/probes.mjs').read_text(), re.M))
for name in ('cases','independent'):
    prior.update(key(row['message']) for row in json.loads((w3.parent/'intent'/(name+'.json')).read_text()))
prior.update(key(row[2]) for row in json.loads((w3/'intake/pilot/cases.json').read_text()))
prior.update(key(s) for row in json.loads((w3/"intake/e2e/cases.json").read_text()) for s in row[2:])
files = list(root.glob('*.md')) + [f for d in ('public','scripts','test','docs') for f in (root/d).rglob('*')
        if f.suffix in {'.md','.json','.js','.mjs','.py','.txt'} and here not in f.parents
        and 'assets' not in f.parts and root/'scripts/release' not in f.parents]
corpus = '\n'.join(' '+key(f.read_text())+' ' for f in files)
print('files',len(files),'prior',len(prior))
errors=[]
pairs=json.loads((here/'pairs.json').read_text())
for ident,(_,first,a,b) in pairs.items():
    # Each A/B pair deliberately shares words. Exempt only its sibling from near-match rejection.
    for slot,text in [('first',first),('A',a),('B',b)]:
        v=key(text)
        best=max(SequenceMatcher(None,q.split(),v.split(),autojunk=False).ratio() for q in prior)
        if ' '+v+' ' in corpus or best>=0.80:
            errors.append((ident,slot,round(best,3)))
        if slot=='first':
            prior.add(v)
    assert key(a)!=key(b)
    prior.update([key(a),key(b)])
print('overlap',errors)
raise SystemExit(bool(errors))
