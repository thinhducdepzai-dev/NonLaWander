// Offline only. No provider, preview, state mutation or executable frame.
import {schemaError} from '../../../../public/intent.js';
import {dayCount,validCalendarRange} from '../../../../public/calendar.js';
import {vietnamese} from '../../../../public/chat-routing.js';
import {collectiveSpeaker,dayFrame,departureDay,resolveStart} from '../../../../public/intake-frame.js';
import {resolveIntake} from '../../../../public/intake-parser.js';

const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const string={type:'string'};
const preference=['speaker','stance','activity','pace'];
const departure=['day','start','time'];
export const schema=object({clauses:{type:'array',minItems:2,maxItems:2,items:object({
  kind:{...string,enum:['departure','preference','unknown']},quote:string,
  evidence:{type:'array',minItems:0,maxItems:4,items:object({
    role:{...string,enum:[...preference,...departure]},quote:string,
  })},
})}});

function context(state) {
  if (!state || Object.keys(state).some(k=>!['start','end','starts','people'].includes(k))) return false;
  const {starts,people,start,end}=state;
  return validCalendarRange(start,end) && Number.isSafeInteger(people) && people>0 &&
    Array.isArray(starts) && starts.length===dayCount(state) && starts.length<=31 &&
    Array.from(starts).every((m,i)=>Number.isInteger(m) && m>=0 && m<end%1440 && (i || m>=start%1440));
}

// Require two adjacent, whole clauses. The proposed split cannot remove
// a question, a third clause, a second price or another clock.
function split(text) {
  if (typeof text!=='string' || !text || text.length>600) return;
  const input=vietnamese(text);
  if (input.budget || input.times.length!==1 || input.times[0].kind!=='start') return;
  const parts=input.normalized.split(/[,;]/u).map(q=>q.trim());
  if (parts.length===2 && parts.every(Boolean)) return parts;
}

const persons=new Set(['tôi','mình','tớ','ta']);
const groups=['gia đình','hội'];
function speaker(s) {
  if (persons.has(s) || collectiveSpeaker(s)) return true;
  return groups.some(noun=>{
    if (s==='cả '+noun || s==='toàn '+noun) return true;
    if (!s.startsWith(noun+' ')) return false;
    const owner=s.slice(noun.length+1);
    return persons.has(owner) || collectiveSpeaker(owner) && ['bọn','tụi','chúng'].includes(owner.split(' ')[0]);
  });
}

// Constrain the complement of a stance. A preference for a relaxed
// morning says nothing about an exact start time or a mandatory deadline.
const attitudes=new Set(['thích','chuộng','khoái','ưu tiên']);
const habits=new Set(['thường','có thói quen']);
const directions=['thiên','nghiêng'].flatMap(v=>[' về',' về việc'].map(end=>v+end));
const starts=new Set(['khởi hành','lên đường','xuất phát','đi','đi chơi']);
const times=new Set(['sớm','muộn','trễ','từ sớm']);
const periods=new Set(['buổi sáng','buổi chiều','buổi tối']);
function relation([who,stance,activity,pace]) {
  if (!speaker(who)) return 'speaker';
  if (!attitudes.has(stance) && !habits.has(stance) && !directions.includes(stance)) return 'stance';
  if (starts.has(activity)) return times.has(pace)?'supported':'pace';
  if (attitudes.has(stance) && activity==='thong thả' && periods.has(pace)) return 'supported';
  return 'activity';
}

// Independent local control. Search bounded partitions of one clause,
// never arbitrary subsequences. Ambiguous or incomplete parses abstain.
function parseNote(quote) {
  const words=quote.split(' ');
  if (words.length<4 || words.length>11) return;
  let found;
  for(let a=1;a<=Math.min(4,words.length-3);a++){
    for(let b=a+1;b<=Math.min(a+3,words.length-2);b++){
      for(let c=b+1;c<=Math.min(b+2,words.length-1);c++){
        const spans=[words.slice(0,a),words.slice(a,b),words.slice(b,c),words.slice(c)].map(w=>w.join(' '));
        if (relation(spans.map(s=>s.toLowerCase()))!=='supported') continue;
        if (found) return;
        found=preference.map((role,i)=>({role,quote:spans[i]}));
      }
    }
  }
  return found;
}

export function extract(text) {
  const parts=split(text);
  if (!parts) return;
  const clauses=parts.map(quote=>{
    const input=vietnamese(quote);
    const kind=input.times.length?'departure':'preference';
    const evidence=kind==='departure'?dayFrame(input)?.evidence:parseNote(quote);
    return evidence?{kind,quote,evidence}:{kind:'unknown',quote,evidence:[]};
  });
  return {clauses};
}

function fields(clause,roles) {
  const map=new Map(clause.evidence.map(e=>[e.role,e.quote]));
  if (clause.evidence.length===roles.length && roles.every(role=>map.has(role)))
    return roles.map(role=>map.get(role));
}

// A label alone is insufficient. The four complete spans must recompose
// the note, and the source command must independently resolve to the
// same exact calendar position via the local and quoted-evidence paths.
export function inspect(text,candidate,state,prior) {
  if (!context(state) || prior!=null) return 'context';
  if (!candidate) return 'abstain';
  if (schemaError(schema,candidate)) return 'schema';
  const parts=split(text);
  if (!parts || candidate.clauses.some((c,i)=>c.quote!==parts[i])) return 'coverage';
  const note=candidate.clauses.find(c=>c.kind==='preference');
  const action=candidate.clauses.find(c=>c.kind==='departure');
  if (!note || !action) return 'hold';
  const spans=fields(note,preference);
  if (!spans || spans.join(' ')!==note.quote || spans.some(s=>s.trim()!==s)) return 'coverage';
  const decision=relation(spans.map(s=>s.toLowerCase()));
  if (decision!=='supported') return decision;
  const command=vietnamese(action.quote);
  const source=dayFrame(command);
  const quotes=fields(action,departure);
  if (!source || source.relation!=='exact' || source.evidence.length!==3 || !quotes ||
      !departure.every((role,i)=>source.evidence.some(e=>e.role===role && e.quote===quotes[i]))) return 'command';
  const day=departureDay(quotes[0],state.starts.length);
  const checked=resolveIntake(command,state,{intent:'day_start',dayIndex:String(day),evidence:action.evidence});
  const local=resolveStart(source,state),proposed=resolveStart(checked,state);
  if (!local || !proposed || local.index!==proposed.index || local.minute!==proposed.minute) return 'command';
  return 'supported';
}
