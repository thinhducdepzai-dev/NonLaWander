// Post-score diagnostic only. Each variant adds a reason not to act.
// Neither validator may erase this message or offer withdrawal candidates.
import {session} from './evaluate.mjs';
import {assess} from './intent.mjs';
import {assess as baseline} from '../cancellation/intent.mjs';
import rows from './transfer.json' with {type:'json'};
import {isDeepStrictEqual as same} from 'node:util';

const surround={
  question:s=>s+'?',
  negation:s=>'Đừng '+s,
  attribution:s=>'Người nhà nói '+s,
  conditional:s=>s+' nếu xe về kịp',
  veto:s=>s+' nhưng giữ nguyên giờ',
  deferral:s=>s+', chờ tài xế xác nhận',
  money:s=>s+', còn 450k cho cả nhóm',
  compound:s=>s+' và chỉ đi sau khi có vé'
};

function stress(validate){
  let variants=0;
  const failed=[];
  for (const [i,[a,b,,x,y,cancel,verb,vague]] of rows.entries()){
    const seeds=[a+' nếu '+x,b+' nếu '+y];
    for (const [type,wrap] of Object.entries(surround)){
      for (const [slot,value] of [cancel,verb+' '+x,vague].entries()){
        const text=wrap(value);
        variants++;
        for (const pending of [false,true]){
          const f=session(validate,pending);
          for (const seed of seeds) f.send(seed);
          const old=f.read().holds;
          const now=f.send(text);
          if (now.point || now.candidates || now.holds.at(-1)?.text!==text ||
            !same(now.holds.slice(0,-1),old) || f.act('preference') || f.act('keep')){
            failed.push([i+1,type,slot,now.phase]);
            break;
          }
        }
      }
    }
  }
  return {variants,failed};
}
console.log(JSON.stringify({baseline:stress(baseline),selection:stress(assess)},null,2));
