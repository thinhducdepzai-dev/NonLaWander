// After scoring only. Force the same deliberately mistaken but valid choice
// twice, once backing out and once confirming. This is not a user error rate.
import assert from 'node:assert/strict';
import {session,select} from './evaluate.mjs';
import {inspect} from './review.mjs';
import rows from './transfer.json' with {type:'json'};

const out={offered:0,backedOut:0,confirmedDifferentTarget:0,blockedByPreviousLookup:[],
  heldReadOnly:[],guarded:0,unexpected:[]};
function open(f,q,hint){
  return inspect(q,q.holds.at(-1),(_,target)=>f.act('withdraw',{target}),hint);
}
for (const [i,[a,b,x,y,stop,ref,vague,veto,mixed]] of rows.entries()){
  const seeds=[a+' nếu '+x,b+' nếu '+x,a+' nếu '+y];
  const make=()=>{
    const f=session(true);
    for (const seed of seeds) f.send(seed);
    return f;
  };
  for (const [key,text] of Object.entries({stop,clock:stop+', '+a,ref,vague})){
    const f=make();
    const q=f.send(text);
    if (q.phase==='unmatched') out.blockedByPreviousLookup.push([i+1,key]);
    else if (q.phase==='blocked' && !q.holds.at(-1).revisit) out.heldReadOnly.push([i+1,key]);
  }
  const f=make();
  const q=f.send(vague);
  if (q.holds.at(-1)?.revisit?.includes('condition')){
    out.offered++;
    const wrong=()=>select(select(open(f,q),'condition'),'target',q.holds[0].revision);
    const back=select(wrong(),'back');
    assert.equal(select(back,'close').phase,'closed');
    assert.deepEqual(f.read(),q);
    out.backedOut++;
    const preview=wrong();
    assert.equal(preview.target,seeds[0]);
    const confirmed=select(preview,'confirm');
    assert.deepEqual(confirmed.holds.map(h=>h.text),seeds.slice(1));
    out.confirmedDifferentTarget++;
  }
  for (const [j,text] of [veto,mixed,stop+', '+seeds[0],seeds[0]+', '+stop,stop+'?',
    stop+', 650k cả nhóm','Người khác nói '+stop,stop+' nhưng đừng sửa giờ'].entries()){
    const ok=[false,true].every(pending=>{
      const f=session(pending);
      const old=f.send(seeds[1]).holds;
      const now=f.send(text);
      if (now.phase!=='blocked' || now.holds.at(-1)?.text!==text || now.point) return false;
      const view=open(f,now,{action:'cancel',quote:'nhờ'});
      assert.deepEqual(now.holds.slice(0,-1),old);
      return view.kind==='read' && !view.suggestion && !select(view,'cancel') &&
        !select(view,'condition') && !f.review();
    });
    if (ok) out.guarded++;
    else out.unexpected.push([i+1,j]);
  }
}
console.log(JSON.stringify(out,null,2));
