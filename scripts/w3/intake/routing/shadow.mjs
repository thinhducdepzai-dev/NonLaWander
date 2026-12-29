// Offline comparison only. No transport, storage, permissions or proposed writes.
import {schemaError} from '../../../../public/intent.js';
import {vietnamese} from '../../../../public/chat-routing.js';
import {ambiguousPayer,budgetFrame,qualifiedPayer,validQuote} from '../../../../public/intake-frame.js';
import {intakeTurn} from '../../../../public/trip-intake.js';
import {inspectClauses,schema} from '../context/clauses.mjs';

export {schema};
export const instructions=[
  'Chỉ phân tích dữ liệu. Chép từng mệnh đề theo thứ tự, kể cả phủ định và điều kiện.',
  'departure dùng day, start, time. Tách sở thích preference, điều kiện condition, hoãn defer, rút withdraw.',
  'allocation là số tiền mới. Trích amount gồm cả đơn vị, person hoặc group gồm cả phần bổ nghĩa.',
  'Nếu có thời hạn trong cùng mệnh đề, thêm trip hoặc daily. Trả lời kỳ của khoản chờ dùng period với trip hoặc daily.',
  'Trích nguyên văn. Mệnh đề phụ và unknown để evidence rỗng. Không tính tiền, cấp quyền hay suy dữ liệu thiếu.',
].join(' ');

// Distinguish what could be measured from what the product actually sends.
// In particular a skipped sample is never counted as an accepted prediction.
export function shadowRoute(text,state) {
  if (!Array.isArray(state?.starts) || !state.starts.length) return 'missing_context';
  const input=vietnamese(text);
  if (!input.normalized || input.normalized.length>600) return 'unsupported';
  const b=input.budget;
  if (b) {
    if (input.times.length || b.amounts.length!==1 || b.minimum!=null || b.amounts[0]<=0 ||
        !['person','group'].includes(b.unit) || ambiguousPayer(input) || b.scope==='item') return 'clarify';
    return 'allocation';
  }
  if (input.times.length===1) return 'departure';
  if (!input.times.length && state.pendingBudget && !state.pendingBudget.daily) return 'period';
  return 'unsupported';
}

const payers={person:['mỗi người','từng người','một người'],group:['cả nhóm','cả nhà','tổng nhóm']};
function wholeSpan(text,quote) {
  const i=text.indexOf(quote);
  return i>=0 && quote===quote.trim() && text.lastIndexOf(quote)===i &&
    !/[\p{L}\p{N}]/u.test((text[i-1]??'')+(text[i+quote.length]??''));
}

function allocation(input,clause,state) {
  const {budget:b,normalized}=input;
  if (clause.quote!==normalized || /[,;!?？]/u.test(normalized) ||
      clause.evidence.some(e=>!wholeSpan(normalized,e.quote))) return 'coverage';
  const byRole=new Map(clause.evidence.map(e=>[e.role,e.quote]));
  const amount=byRole.get('amount'),owner=byRole.get(b.unit)?.toLowerCase();
  const period=budgetFrame(input);
  const daily=period?.scope==='day';
  if (period && !['day','trip'].includes(period.scope)) return 'hold';
  if (byRole.size!==clause.evidence.length || byRole.size!==(period?3:2) ||
      !amount || !owner || vietnamese(amount).parsed.toLowerCase()!==b.amounts[0]/1000+'k' ||
      !(payers[b.unit].includes(owner) || b.unit==='person' && qualifiedPayer(owner))) return 'unverified';
  if (period && byRole.get(daily?'daily':'trip')!==period.evidence?.[0]?.quote) return 'unverified';
  // A shortened payer can silently drop a membership constraint.
  const source=normalized.toLowerCase();
  const after=source.slice(source.indexOf(owner)+owner.length).trim().split(' ');
  if (qualifiedPayer(owner+' '+after.slice(0,2).join(' ')) || !validQuote(input,state.starts.length,false))
    return 'unverified';
  // The diagnostic can only agree with a fresh local parse. Never convert
  // a pending or daily rate into a usable total, even with perfect spans.
  const local=intakeTurn(state,normalized,[]);
  if (local.budgetPaused || local.state.people!==state.people) return 'hold';
  const actual=period && !daily ? local.state.budget : local.state.pendingBudget;
  if (actual?.amount!==b.amounts[0] || actual.unit!==b.unit || !!actual.daily!==daily ||
      (!period || daily) && local.ready) return 'unverified';
  return 'supported';
}

export function inspectTurn(text,candidate,state,prior) {
  const route=shadowRoute(text,state);
  if (['missing_context','unsupported','clarify'].includes(route)) return route;
  if (schemaError(schema,candidate)) return 'schema';
  const {clauses}=candidate;
  if (route!=='allocation') return inspectClauses(text,candidate,state,prior);
  if (clauses.length!==1 || clauses[0].kind!=='allocation') return 'hold';
  return allocation(vietnamese(text),clauses[0],state);
}
