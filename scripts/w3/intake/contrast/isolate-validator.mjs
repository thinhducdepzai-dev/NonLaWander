// Follow-up diagnostic, separate from the locked evaluation. Keep the
// proposal fixed and bypass routing to test only the evidence validator.
import {verify,cases,expected} from './score.mjs';
import {scripted} from './mock.mjs';
import * as prior from '../e2e/score.mjs';
import {scripted as previous} from '../e2e/mock.mjs';
import {resolveIntake} from '../../../../public/intake-parser.js';
import {vietnamese} from '../../../../public/chat-routing.js';

const stamp=verify();
const rows=[];
function check(id,full,plain,proposal,state) {
  const run=text=>resolveIntake(vietnamese(text),state,proposal)??null;
  rows.push({id,full:run(full),plain:run(plain)});
}
const old=prior.cases.find(([k])=>k==='H2')[3];
check('P0.1-H2',old,'chắc chắn 10h40 ngày thứ ba xuất phát',previous(old),prior.expected('H2',1).state);
const plain={
  H1:'hôm hai cả đội đi lúc 9h33',H2:'ngày đầu xuất phát 10h08',H3:'ngày ba rời nhà 8h52',
  H4:'Hôm cuối lên đường 11h13',H5:'Hôm thứ tư rời khách sạn lúc 9h47',
  X1:'hôm ba đi 9h21',X2:'hôm đầu khởi hành 10h27',X3:'hôm hai xuất phát 8h44'
};
for(const [id,,,text] of cases){
  const reduced=plain[id.slice(0,-1)];
  if(reduced) check(id,text,reduced,scripted(text),expected(id,1).state);
}
console.log(JSON.stringify({...stamp,rows},null,2));
