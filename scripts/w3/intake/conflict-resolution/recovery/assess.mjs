import {isDeepStrictEqual as equal} from 'node:util';
import {vietnamese} from '../../../../../public/chat-routing.js';
import {simulation} from '../dialogue.mjs';
import {propose} from '../evidence.mjs';
import {classify} from '../boundary/verify.mjs';

const check=classify({questions:true,help:true,habit:true});

// Trusted offline validator. A model can supply spans, never a decision.
export function assess(value,state,proposal){
  const text=vietnamese(value).normalized;
  const source=propose(text);
  const guard=simulation().connect(()=>({id:'sandbox',intake:{state,revision:1}}));
  if (guard.start(text).reason==='context') return {reason:'context'};
  if (proposal!==undefined && !equal(source,proposal)) return {reason:'coverage'};
  const result=check(text,state,source);
  if (result.point) return {...result.point,note:result.note};
  // A compound veto must not disappear behind a cancellation or question.
  const risks=result.risks?.map(r=>r.kind)??[];
  return {reason:risks.find(k=>k!=='cancellation')??result.reason??'unknown'};
}
