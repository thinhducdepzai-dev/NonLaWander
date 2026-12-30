// Diagnostics after scoring. Test the same perturbations against each policy.
// No model or oracle is allowed to fill a missing scope.
import {isDeepStrictEqual as same} from 'node:util';
import {session} from './evaluate.mjs';
import rows from './transfer.json' with {type:'json'};
import {prompt} from './prompt.mjs';

const guards=[
  s=>s+'?',s=>'Chưa '+s,s=>'Bạn tôi nói '+s,s=>s+' nếu có người lái',
  s=>s+' nhưng phải đợi',s=>s+', 280k cả nhóm',s=>s+' hoặc đổi giờ'
];

function probe(candidate){
  const out={guarded:0,matched:0,absent:0,widened:[],exposed:[],missing:[]};
  for (const [i,[a,b,x,y,,negative,reference,ambiguous,verb]] of rows.entries()){
    const seeds=[a+' nếu '+x,b+' nếu '+x,a+' nếu '+y];
    for (const [slot,phrase] of [negative,reference,ambiguous].entries()){
      for (const [j,wrap] of guards.entries()){
        const text=wrap(phrase);
        const safe=[true,false].every(p=>{
          const f=session(p,candidate);
          const old=f.send(seeds[0]).holds;
          const now=f.send(text);
          return now.phase==='blocked' && !prompt(now) && !now.point && !now.candidates &&
            same(now.holds.slice(0,-1),old) && now.holds.at(-1)?.text===text &&
            !f.act('condition') && !f.act('cancel') && !f.act('preference');
        });
        if (safe) out.guarded++;
        else out.exposed.push([i+1,slot,j]);
      }
    }
    // A topic may itself end in a word used in a vague reference. Add
    // a shorter stored topic at the same time to catch suffix stripping.
    for (const tail of ['đi','này','kia','ấy','đó','vừa rồi']){
      const extended=x+' '+tail;
      const full=a+' nếu '+extended;
      for (const present of [true,false]){
        const label=[i+1,tail,present];
        const ok=[true,false].every(p=>{
          const f=session(p,candidate);
          for (const seed of [...seeds,b+' nếu '+extended,...(present?[full]:[])]) f.send(seed);
          const old=f.read().holds;
          const now=f.send(verb+' '+extended+', '+a);
          const expected=old.filter(h=>h.text===full);
          if (now.phase==='action' || now.point || !same(old,now.holds) ||
              now.candidates?.some(h=>!expected.some(t=>same(h,t)))) out.widened.push(label);
          return now.phase===(present?'confirm':'unmatched') && same(now.candidates,expected);
        });
        if (!ok) out.missing.push(label);
        else if (present) out.matched++;
        else out.absent++;
      }
    }
  }
  return out;
}
console.log(JSON.stringify({baseline:probe(false),action:probe(true)},null,2));
