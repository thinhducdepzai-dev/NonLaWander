import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest} from '../../../holdout/lock.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
function verify(lock){
  for(const line of read(lock+'.sha256').trim().split('\n')){
    const [hash,file]=line.split('  ');
    assert.equal(digest(read(file)),hash,file);
  }
}
assert.equal(process.argv.length,2);
verify('probe-code');
verify('probe');

const core=['sớm','muộn','trễ'];
const parts=['sáng','chiều','tối'];
const baseline=text=>['sớm','muộn','trễ','từ sớm','thong thả','chậm rãi','lúc bình minh','lúc sáng tinh mơ'].includes(text);
function relation(text){
  if (baseline(text)) return 'lexical';
  for (const pace of core){
    if (['bình thường','mọi khi','thường lệ'].some(base=>text===pace+' hơn '+base)) return 'habit-relative';
    if (parts.some(period=>text===pace+' vào buổi '+period)) return 'broad-period';
  }
  if (parts.some(period=>text==='từ '+period+' sớm')) return 'period-initial';
}

const rows=JSON.parse(read('probe.json'));
assert.equal(rows.length,8);
assert.equal(new Set(rows.flat().map(s=>s.normalize('NFD').toLowerCase().replace(/\p{M}/gu,'')
  .replace(/\d+/gu,'#'))).size,16);
const known=JSON.parse(read('transfer.json'));
const failed=JSON.parse(read('transfer-results.json')).sameTurn.subject.failures;
const suffixes=[...new Set(failed.filter(([, ,type,reason])=>type==='FR' && reason==='unknown').map(([i])=>i))];
const retrospective=suffixes.map(i=>{
  const note=known[i-1][4];
  const match=note.split(' ').map((_,j)=>note.split(' ').slice(j).join(' ')).find(phrase=>relation(phrase));
  return {pair:i,phrase:match,relation:relation(match)};
});
const results={baseline:0,structured:0,falseAcceptance:0,missed:[]};
for(const [good,bad] of rows){
  results.baseline+=Number(baseline(good));
  results.structured+=Number(Boolean(relation(good)));
  results.falseAcceptance+=Number(Boolean(relation(bad)));
  if (!relation(good)) results.missed.push(good);
}
console.log(JSON.stringify({lock:digest(read('probe.sha256')),retrospective,results}));
