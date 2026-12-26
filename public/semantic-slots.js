import { topicKey } from './library-topics.js';
import { ordinalMatches, vietnamese } from './chat-routing.js';

// Use the active catalog as a vocabulary. Longest phrase wins. Unknown tokens
// stay visible to the caller, so a hard requirement cannot silently disappear.
export function featureSlots(text,places) {
  const labels = new Map();
  for (const place of places) for (const {id,label} of place.explore?.features ?? [])
    labels.set(topicKey(label),{id,label});
  if (labels.has('yen tinh')) labels.set('yen',labels.get('yen tinh'));
  const widths=[...new Set([...labels.keys()].map(key=>key.split(' ').length))].sort((a,b)=>b-a);
  const words=topicKey(text).split(' ');
  const found=new Map(), rest=[];
  for (let i=0;i<words.length;) {
    const width=widths.find(n=>i+n<=words.length && labels.has(words.slice(i,i+n).join(' ')));
    if (!width) { rest.push(words[i++]); continue; }
    const phrase=words.slice(i,i+width).join(' ');
    const {id,label}=labels.get(phrase);
    found.set(id,{id,label,phrase});
    i+=width;
  }
  return {features:[...found.values()],rest};
}

const browseWords=new Set('mach chi tim goi y gioi thieu xem kiem'.split(' '));
const filler=new Set('giup cho minh toi to ban vai nhung mot cac noi diem that rat de ngoi voi nhe nha va nao duoc o'.split(' '));
export function browseSlots(input,places) {
  if (input.times.length || input.budget || !browseWords.has(input.search.split(' ')[0])) return;
  const {features,rest}=featureSlots(input.search,places);
  if (!features.length || rest.some(w=>!browseWords.has(w) && !filler.has(w))) return;
  return {features,query:features.map(f=>f.label).join(' '),browse:true};
}

// Resolve a role per clause. A clock with a visit can imply a proposed
// time even without a move verb. This path only permits a simulation.
const preserve = new Set(['giu','de nguyen','de yen','giu nguyen','giu nguyen gio']);
const particles = new Set(['cu','minh','toi','nhe','nha','voi','giup','ban']);
const connectors = new Set(['di','ghe','luc','sang','den','vao','toi','chuyen','doi','lui']);
export function clauseRole(text,target,clock) {
  const words=topicKey(text).replace(topicKey(target),' ').split(' ').filter(w=>w && !particles.has(w));
  if (!clock) return preserve.has(words.join(' ')) ? 'keep' : null;
  const time=topicKey(clock);
  if (!words.includes(time) || words.some(w=>w!==time && !connectors.has(w))) return;
  return 'move';
}

export function implicitPreview(input) {
  if (input.budget || input.times.length!==1 || input.times[0].kind!=='start') return;
  const parts=input.normalized.split(/[,;]+/).map(p=>p.trim());
  if (parts.length!==2) return;
  const operations=[];
  for (const instruction of parts) {
    const words=instruction.split(' ');
    const matches=ordinalMatches(topicKey(instruction));
    if (matches.length!==1) return;
    const [phrase]=matches[0];
    const offset=topicKey(instruction).slice(0,matches[0].index).split(' ').filter(Boolean).length;
    const target=words.slice(offset,offset+phrase.split(' ').length).join(' ');
    if (topicKey(target)!==phrase) return;
    const clock=words.find(word=>vietnamese(word).times.length);
    const op=clauseRole(instruction,target,clock);
    if (!op) return;
    operations.push({op,instruction,target,constraints:clock ?
      [{field:'time',strength:'required',scope:'item',unit:'none',quote:clock}] : []});
  }
  if (operations.some(o=>o.op==='keep') && operations.some(o=>o.op==='move'))
    return {version:'shadow1',act:'simulate',missing:[],operations};
}
