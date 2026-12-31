// Supplemental audit of the saved replies. No imports from chat rendering,
// no replacement of the sealed scorer. Check each branch on its own line.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { currentExplore } from '../../current-explore.mjs';

const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const {journeys}=read('cases.json');
const {rows}=read('results-cards.json');
const db=currentExplore(()=>Date.parse('2026-12-21T09:00:00Z'));
const {places}=db.publicSnapshot();
db.close();
const checks={branches:0,map:0,review:0,search:0,ticket:0,missing:0,clarify:0};
for(const [id,steps] of journeys) {
  for(const [i,[,refs,,type]] of steps.entries()) {
    const {text}=rows.find(r=>r.id===id+'-'+i);
    const lines=text.split('\n');
    if(!refs.length) {
      assert.match(text,/\?/);
      assert.doesNotMatch(text,/https?:|₫/);
      checks.clarify++;
      continue;
    }
    for(const [j,ref] of refs.entries()) {
      const p=places[ref], line=lines[j];
      assert.ok(line.startsWith(p.name+' · '+p.address+' · '),line);
      checks.branches++;
      const urls=line.match(/https?:\/\/\S+/g) ?? [];
      const dates=line.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
      const numbers=line.match(/\d{1,3}(?:\.\d{3})* ₫/g) ?? [];
      if(type==='threads') {
        const link=new URL(lines[1].split(' · ').at(-1));
        assert.equal(link.origin+link.pathname,'https://www.threads.com/search');
        assert.equal(link.searchParams.get('q'),p.name+' '+p.address);
        assert.ok(!p.sources.some(s=>s.url===link.href));
        assert.match(line,/tìm kiếm.*chưa xác minh/);
        checks.search++;
      } else if(type==='map') {
        const source=p.sources.find(s=>s.url===p.explore.url);
        assert.deepEqual(urls,[source.url]);
        assert.ok(line.includes(source.title) && !source.checkedOn);
        if(dates.length) {
          assert.deepEqual(dates,[p.explore.stamp.slice(0,10)]);
          assert.ok(line.includes(source.note) && line.includes('Chưa rõ ngày đối chiếu'));
        }
        checks.map++;
      } else if(type==='quiet') {
        const f=p.explore.features.find(f=>f.id==='quiet');
        assert.equal(f.kind,'review');
        assert.ok(p.sources.some(s=>s.url===f.url));
        assert.deepEqual(urls,[f.url]);
        assert.deepEqual(dates,[f.checkedOn]);
        assert.ok(line.includes(f.label) && line.includes('Nhận xét'));
        checks.review++;
      } else if(['both','ref','fare'].includes(type)) {
        const fare=p.sandboxEvidence?.find(f=>f.field==='price');
        const refPrice=p.explore.reference;
        const source=fare ?? refPrice;
        assert.ok(p.sources.some(s=>s.url===source.url));
        assert.deepEqual(urls,[source.url]);
        assert.deepEqual(dates,[fare?.verifiedAt.slice(0,10) ?? refPrice.checked]);
        const amount=fare?.ticket.amount ?? refPrice.amount;
        assert.deepEqual(numbers,type==='both' || i===0 ? [amount.toLocaleString('vi-VN')+' ₫'] : []);
        if (fare) {
          assert.equal(fare.ticket.per,'visitor');
          assert.equal(fare.ticket.admission,'day-standard');
          assert.match(line,/vé ban ngày tiêu chuẩn mỗi khách/i);
          assert.doesNotMatch(line,/miễn|giảm/i);
        } else assert.ok(line.includes(refPrice.scope));
        checks.ticket++;
        continue;
      } else {
        assert.equal(p.cost,null);
        assert.ok(!p.priceEvidence?.length && !p.sources.some(s=>/₫|VND/.test(s.note)));
        assert.match(line,/Chưa có nguồn xác minh giá/);
        assert.deepEqual(urls,[]);
        checks.missing++;
      }
      assert.deepEqual(numbers,[]);
    }
  }
}
console.log(checks);
