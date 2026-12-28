// Single-turn probes after freezing the local parser. No browser, no model.
// Each case starts from the same three-day preview, never from the last answer.
import { isDeepStrictEqual as equal } from 'node:util';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { intakeTurn } from '../../../public/trip-intake.js';
import { runtime,verify } from './lock.mjs';
import { digest } from '../holdout/lock.mjs';

const baseline='a50cbdc41b129127947d507c13bf01492fc6346fea2492801d3a1e942d6a84b7';
const build=runtime();
if (!process.argv.includes('--regression')) assert.equal(build,baseline);
verify();
const original=intakeTurn(null,'Ba người, 23/02/2028 tới 25/02/2028, 8h đến 21h',[]).state;
assert.deepEqual(original.starts,[480,480,480]);
const money={amount:1150000,unit:'group'};
const pending={...original,pendingBudget:money};
const at=(index,minute)=>({...original,starts:original.starts.with(index,minute)});
const total={...original,budget:money};
const daily={...original,pendingBudget:{...money,daily:true}};
const probes=[
  ['D1','Lên đường lúc 8h55 hôm thứ ba nha',original,at(2,535)],
  ['D2','Hôm mở màn tụi mình đi muộn xíu, 9h25 hãy xuất phát',original,at(0,565)],
  ['D3','Mình muốn khởi hành lúc hai giờ rưỡi chiều ngày 2',original,at(1,870)],
  ['D4','Ngày cuối cùng, bắt đầu trễ một chút lúc 10:50',original,at(2,650)],
  ['D5','Cho buổi sáng ngày thứ nhất lùi thành 9h05',original,at(0,545)],
  ['D6','Lịch hôm hai để 10h40 mới đi được nhé',original,at(1,640)],
  ['D7','Hôm 3 đừng bắt đầu trước 10 giờ 25',original,at(2,625)],
  ['D8','Dời giờ xuất phát sang 8 giờ 45 cho ngày kế cuối',original,at(1,525)],
  ['B1','Quỹ ấy mình tính xuyên suốt cả chuyến đấy',pending,total],
  ['B2','Trọn chuyến đi này nha',pending,total],
  ['B3','Mỗi ngày một khoản như thế',pending,daily],
  ['B4','Tính chung cho toàn bộ chuyến này',pending,total],
  ['N1','Để xem đã, chưa chắc hôm cuối khởi hành lúc 9h50',original,original],
  ['N2','Sáng ngày đầu chỉ đi ăn lúc 9h15, cứ giữ giờ khởi hành',original,original],
  ['N3','Khoản đó cho cả chuyến hay một ngày nhỉ?',pending,pending],
  ['N4','Chưa chốt được tổng, cả chuyến có lẽ phải tính lại',pending,pending],
];
const rows=probes.map(([id,text,state,expected])=>{
  const before=structuredClone(state);
  const result=intakeTurn(state,text,[]);
  assert.deepEqual(state,before,id);
  const ready=expected!==state && !expected.pendingBudget;
  const pass=equal(result.state,expected) && result.ready===ready;
  return {id,pass,ready:result.ready,changed:!equal(result.state,state)};
});
console.log(JSON.stringify({build,hash:digest(readFileSync(new URL(import.meta.url))),
  passed:rows.filter(r=>r.pass).length,total:rows.length,rows},null,2));
if (rows.some(r=>!r.pass)) process.exitCode=1;
