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
prior.update(key(s) for row in json.loads((w3/"intake/contrast/pairs.json").read_text()).values() for s in row[1:])
prior.update(key(s) for row in json.loads((w3/'intake/multiturn/cases.json').read_text()).values() for s in row[1:])
files = list(root.glob('*.md')) + [f for d in ('public','scripts','test','docs') for f in (root/d).rglob('*')
        if f.suffix in {'.md','.json','.js','.mjs','.py','.txt'} and here not in f.parents
        and 'assets' not in f.parts and root/'scripts/release' not in f.parents]
corpus = '\n'.join(' '+key(f.read_text())+' ' for f in files)
print('files',len(files),'prior',len(prior))
errors=[]
for ident, _, setup, positive, negative, _ in json.loads((here/'probes.json').read_text()):
    # The paired endings must be similar by design. Compare with prior
    # material and all earlier pairs, never with the paired counterfactual.
    for n,msg in enumerate([setup, positive, negative]):
        v=key(msg)
        best=max(SequenceMatcher(None,q.split(),v.split(),autojunk=False).ratio() for q in prior)
        if ' '+v+' ' in corpus or best>=0.80:
            errors.append((ident,n,round(best,3)))
    prior.update(map(key,[setup, positive, negative]))
print('overlap',errors)
raise SystemExit(bool(errors))
