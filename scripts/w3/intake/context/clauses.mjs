// Offline-only shadow contract. No transport, model configuration or store.
// The candidate supplies text, never dates, money, day indices or permissions.
import {schemaError} from '../../../../public/intent.js';
import {vietnamese} from '../../../../public/chat-routing.js';
import {budgetFrame,qualifiedPayer,validQuote,departureDay,departureParts,resolveStart,unconditionalDeparture,deferredDeparture} from '../../../../public/intake-frame.js';
import {resolveIntake} from '../../../../public/intake-parser.js';

const object=properties=>({type:'object',properties,additionalProperties:false,required:Object.keys(properties)});
const choice=roles=>({type:'string',enum:roles.split(' ')});
const quote={type:'string'};
export const schema=object({clauses:{type:'array',minItems:1,maxItems:6,items:object({
  kind:choice('departure preference allocation period condition defer withdraw unknown'),quote,
  evidence:{type:'array',minItems:0,maxItems:3,items:object({role:choice('day start time trip daily amount person group'),quote})},
})}});
export const instructions=[
  'Chép đủ mọi mệnh đề theo thứ tự, kể cả phủ định và điều kiện. Chỉ bỏ dấu câu phân cách.',
  'Dùng departure cho giờ xuất phát, period cho thời hạn khoản tiền đang chờ.',
  'Trích nguyên văn ngày, động từ và giờ hoặc một phạm vi trip/daily. Không suy số ngày, số tiền hay quyền ghi.',
  'Tách preference cho sở thích giờ đi. Với allocation chỉ chép amount và cả cụm person/group gồm đại từ sở hữu.',
  'Tách condition, defer, withdraw. Đánh dấu unknown khi chưa rõ. Các mệnh đề phụ để evidence rỗng.',
].join(' ');

const gap=text=>/^[,;.!\s]*$/u.test(text);
function covers(text,clauses) {
  let offset=0;
  for(const clause of clauses) {
    const index=text.indexOf(clause.quote,offset);
    if (index<0 || clause.quote!==clause.quote.trim() || index===offset && offset>0 ||
        !gap(text.slice(offset,index))) return false;
    offset=index+clause.quote.length;
    if (clause.evidence.some(e=>e.quote!==e.quote.trim() || !clause.quote.includes(e.quote))) return false;
  }
  return gap(text.slice(offset));
}

// This shadow slot means amount + payer only. A duration, condition or
// alternative must never be discarded to manufacture a usable total.
function allocation(input,evidence,days) {
  const {budget,normalized}=input;
  if (/[,;!]/u.test(normalized) || !budget || budget.amounts.length!==1 || budget.minimum!=null || budget.scope ||
      !['person','group'].includes(budget.unit) || input.times.length || evidence.length!==2 ||
      budgetFrame(input) || !validQuote(input,days,false)) return false;
  const amount=evidence.find(e=>e.role==='amount')?.quote;
  const owner=evidence.find(e=>e.role===budget.unit)?.quote;
  if (!amount || !owner || vietnamese(amount).parsed.toLowerCase()!==budget.amounts[0]/1000+'k') return false;
  const payer=owner.toLowerCase();
  const heads=budget.unit==='group'?['cả nhóm','cả nhà','cả đội']:['từng người','mỗi người'];
  if (heads.includes(payer))
    return [owner+' '+amount,amount+' cho '+owner,amount+' '+owner].includes(normalized);
  // validQuote checks both the introduction and the possessive. Bind the
  // complete original payer to this amount, not an arbitrary substring.
  return budget.unit==='person' && qualifiedPayer(owner) &&
    (normalized===amount+' cho '+owner || normalized.endsWith(' '+amount+' cho '+owner));
}

// A match is diagnostic only. Validate the full original message again;
// partitioning must never make a veto disappear or supply a missing slot.
export function inspectClauses(text,candidate,state,prior) {
  if (schemaError(schema,candidate)) return 'schema';
  const input=vietnamese(text),{clauses}=candidate;
  if (!covers(input.normalized,clauses)) return 'coverage';
  const actions=clauses.filter(c=>['departure','period','allocation'].includes(c.kind));
  if (actions.length!==1 || clauses.some(c=>['condition','unknown'].includes(c.kind))) return 'hold';
  const [{kind,evidence}]=actions,days=state.starts.length;
  const secondary=clauses.filter(c=>c!==actions[0]);
  if (kind==='allocation') {
    if (secondary.length) return 'hold';
    return allocation(input,evidence,days)?'supported':'unverified';
  }
  if (kind==='departure') {
    // Derive the relation independently. A label must not turn a condition
    // into a preference or absorb the entire second clause into the action.
    const pace=departureParts(input);
    const release=unconditionalDeparture(input,prior);
    const pause=deferredDeparture(input,prior,days);
    const command=pace?.command ?? release ?? pause;
    if (command || secondary.length) {
      const modifier=secondary[0];
      const expected=pace?'preference':release?'withdraw':'defer';
      if (!command || secondary.length!==1 || modifier.evidence.length || modifier.kind!==expected ||
          command.normalized!==actions[0].quote || pace && modifier.quote!==pace.note) return 'hold';
    }
  } else if (secondary.length) return 'hold';
  const departure=kind==='departure';
  const roles=evidence.map(e=>e.role);
  if (departure ? roles.sort().join(' ')!=='day start time' :
      roles.length!==1 || !['trip','daily'].includes(roles[0])) return 'unverified';
  const day=departureDay(evidence.find(e=>e.role==='day')?.quote,days);
  const frame=resolveIntake(input,state,{
    intent:departure?'day_start':'budget_scope',dayIndex:departure?String(day):'none',
    evidence:evidence.map(e=>e.role==='daily'?{...e,role:'day'}:e),
  },prior);
  if (!frame || departure && !resolveStart(frame,state)) return 'unverified';
  return 'supported';
}
