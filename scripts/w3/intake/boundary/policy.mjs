// Offline counterfactuals. These verdicts are diagnostics, never a usable
// frame, an authorization or an instruction to disregard a clause.
import {departureParts} from '../../../../public/intake-frame.js';
import {vietnamese} from '../../../../public/chat-routing.js';
import {inspectTurn,shadowRoute} from '../routing/shadow.mjs';

// Bind only a complete group subject. Keep all other words for the frozen
// speaker + attitude + verb + pace check. Do not strip an arbitrary prefix.
const groups=new Set(['nhà','nhóm','đội','đoàn']);
const first=new Set(['mình','tớ','tôi','ta','chúng','tụi','bọn']);
function predicate(note) {
  const words=note.toLowerCase().split(' ');
  if (groups.has(words[0]) && first.has(words[1])) return words.slice(1).join(' ');
  if (['cả','toàn'].includes(words[0]) && groups.has(words[1])) return words.slice(2).join(' ');
}

export function compare(text,candidate,state,prior) {
  const frozen=inspectTurn(text,candidate,state,prior);
  const result={frozen,trust:frozen,roles:frozen};
  if (frozen!=='hold' || prior || shadowRoute(text,state)!=='departure' ||
      Object.keys(state).some(k=>!['start','end','starts','people'].includes(k))) return result;
  const {clauses}=candidate;
  const note=clauses.find(c=>c.kind==='preference');
  const action=clauses.find(c=>c.kind==='departure');
  if (clauses.length!==2 || !note || !action || note.evidence.length ||
      clauses.some(c=>!c.quote || c.quote!==c.quote.trim() || /[,;.!]/u.test(c.quote)) ||
      clauses.map(c=>c.quote).join(', ')!==vietnamese(text).normalized) return result;
  // Negative control only. Demonstrates the cost of trusting a label.
  result.trust=inspectTurn(action.quote,{clauses:[action]},state);
  const rest=predicate(note.quote);
  if (result.trust==='supported' && rest) {
    const checked=clauses.map(c=>c===note?{...note,quote:rest}:c);
    result.roles=inspectTurn(checked.map(c=>c.quote).join(', '),{clauses:checked},state);
  }
  return result;
}

// Exploratory control without annotations. Change only a verified subject,
// and only if the frozen parser consumes the entire preference and finds
// the same single action. Never use the test's split or roles here.
export function probeText(text) {
  const input=vietnamese(text);
  if (input.budget || input.times.length!==1 || departureParts(input)) return text;
  const parts=input.normalized.split(', ');
  if (parts.length!==2) return text;
  for (const [i,part] of parts.entries()) {
    const rest=predicate(part);
    if (!rest) continue;
    const other=parts[1-i];
    const probe=parts.with(i,rest).join(', ');
    const split=departureParts(vietnamese(probe));
    if (split?.note===rest && split.command.normalized===other &&
        split.command.times[0].minutes===input.times[0].minutes) return probe;
  }
  return text;
}
