import { readQuestion, readReferences } from './chat-references.js';
import { asksAmount, branchEvidence, branchLabel, closingMinute, evidenceIntent, featureSummary, hoursSummary, priceDetails, priceScope, readFields, sourceAt } from './chat-evidence.js';
import { ordinalReferences, resolveVisitOrdinal, visitPosition } from './chat-routing.js';
import { momentLabel, orderedEvents } from './calendar.js';
import { comparisonPlace } from './intent.js';
import { topicKey } from './library-topics.js';

export const asksComparison=text=>/\b(?:so sanh|so voi|so gia|re hon|dat hon|khac nhau)\b/.test(
  text.replace(/\b(?:vua|da) so sanh\b/g,' '));

export function exploreInquiry(input,calendar,catalog,options,agent) {
  const question=readQuestion(input.original);
  const {text}=question;
  if (!text) return;
  if (asksComparison(text)) return 'pair';
  if (/^(?:tim|goi y|xep|lap lich|tu van)\b/.test(text)) return;
  const visits=calendar.events.filter(e=>e.placeId).toSorted((a,b)=>a.start-b.start).map(e=>({id:e.placeId}));
  const refs=readReferences(text,visits,options,catalog,{allowPair:true});
  const subject=refs.subject ?? text;
  const intent=evidenceIntent(subject);
  const {attributes,hours,address}=readFields(subject,catalog);
  const information=hours || address || attributes.length && (refs.targets || agent?.focusId || refs.branch);
  if (asksAmount(subject) && (refs.targets || agent?.focusId) && !/\b(?:xep|them vao|doi gio|ngan sach chuyen)\b/.test(subject))
    return refs.targets?.length===2 ? 'pair' : 'price';
  if (input.budget && !priceScope(question.original)) return;
  const price=priceScope(question.original) && /\b(?:bao nhieu|may tien)\b/.test(subject);
  if (refs.targets?.length===2 && (information || intent || price)) return 'pair';
  if (intent) return intent;
  if (price) return 'price';
  if (information && (refs.targets || refs.branch || agent?.focusId || options.length) &&
      !/\b(?:xoa|doi gio|ap dung|them vao|dat lich|xep lich)\b/.test(subject)) return 'detail';
}

export function compareVisits(input, calendar, catalog, intent, context, options=[],listRead=false) {
  if (!listRead && !asksComparison(input.search)) return;
  const visits = orderedEvents(calendar.events.filter(e=>e.placeId))
    .map(e=>({id:e.placeId,visitId:e.id,name:e.title}));
  const question=readQuestion(input.original);
  const refs=readReferences(question.text,visits,options,catalog,{compare:true});
  const pair=(refs.targets ?? []).map(o=>({placeId:o.id,id:o.visitId}));
  if (refs.branch) return {reply:'Bạn muốn so sánh chi nhánh nào? Hãy ghi địa chỉ từng nơi.'};
  const ids = pair.map(e=>e.placeId);
  const ask = {reply:'Bạn muốn so sánh hai địa điểm khác nhau nào trong chuyến?'};
  if (new Set(ids).size !== 2) return ask;
  if (intent) {
    const refs = intent.targets.map(t=>comparisonPlace(t,context));
    if (!intent.intents.includes('compare') || intent.intents.some(i=>!['compare','information','price'].includes(i)) ||
        refs.length !== 2 || !ids.every(id=>refs.includes(id))) return ask;
  }
  const subject=refs.subject;
  const branches=ids.map(id=>catalog.find(p=>p.id===id && !p.unavailable)).filter(Boolean);
  if (branches.length!==2) return {reply:'Chưa đọc được đủ dữ kiện của hai chi nhánh này trong Explore.'};
  if (listRead && !asksComparison(question.text)) {
    const different=separateFields(question,visits,options,catalog,branches,pair);
    if (different) return different;
  }
  const fields=readFields(subject,catalog);
  const attributes=[];
  if (/\b(?:gia|chi phi|re hon|dat hon)\b/.test(subject) || priceScope(question.original,branches)) attributes.push('gia');
  if (subject.includes('cho ngoi') && !fields.attributes.some(t=>t.id==='seating')) attributes.push('cho ngoi');
  if (fields.address || subject.includes('vi tri')) attributes.push('dia chi');
  if (fields.map || evidenceIntent(subject)==='source' && !fields.attributes.length && !attributes.includes('gia') && !fields.hours) attributes.push('map');
  if (fields.hours) attributes.push('hours');
  if (!attributes.length && !fields.attributes.length) {
    if (/\b(?:gio|khoang cach|duong di|som hon|muon hon|gan hon)\b/.test(subject))
      return {reply:'Bạn muốn kiểm tra giờ hay chặng đi của địa điểm nào trước?'};
    attributes.push('dia chi','gia');
  }
  return describePair(input,pair,catalog,attributes.join(' '),fields.attributes);
}

// Use local fields only if both clauses independently identify their
// target in the same order. Otherwise keep shared comparison semantics.
function separateFields(question,visits,options,catalog,branches,pair) {
  const clauses=question.positive.flatMap((part,index)=>{
    // Keep coordinated fields together unless a conjunction introduces
    // the second target. Never split a name on its own conjunction.
    const refs=readReferences(topicKey(part),visits,options,catalog,{allowPair:true});
    const pieces=refs.targets?.length===2 ? part.split(/\s+(?:và|va|roi|sau do|con)\s+/iu) : [part];
    return pieces.map(clause=>({clause,index}));
  });
  if (clauses.length<2) return;
  const requests=[];
  for (const {clause,index} of clauses) {
    const text=topicKey(clause);
    const refs=readReferences(text,visits,options,catalog);
    const target=refs.targets?.[0];
    if (!target) continue;
    const {hours,address,map,attributes}=readFields(refs.subject,catalog);
    const intent=evidenceIntent(refs.subject) ?? (priceScope(clause,branches) ? 'price' :
      hours || address || map || attributes.length ? 'detail' : undefined);
    if (!intent) return;
    const links=question.links || !question.withoutLinks.has(index) && (map || intent==='source');
    requests.push({target,clause,intent,links});
  }
  if (requests.length!==2 || requests.some(({target},i)=>target.id!==branches[i].id)) return;
  const referenceOptions=[],lines=[];
  for (const [i,{clause,intent,links}] of requests.entries()) {
    const place=branches[i];
    const result=branchEvidence(place,clause,intent,undefined,false,catalog,links);
    if (!result) return {reply:'Bạn muốn hỏi thông tin nào ở từng địa điểm?'};
    referenceOptions.push({id:place.id,name:place.name,visitId:pair[i].id,evidenceRef:result.evidenceRef});
    lines.push(result.reply);
  }
  return {reply:lines.join('\n'),ids:branches.map(p=>p.id),referenceOptions};
}

export function describePair(input,pair,catalog,attribute,feature) {
  const ids = pair.map(e=>e.placeId);
  if (ids.length!==2 || ids[0]===ids[1]) return {reply:'Bạn muốn so sánh hai nơi nào?'};
  const branches = ids.map(id=>catalog.find(p=>p.id===id && !p.unavailable));
  if (branches.some(p=>!p)) return {reply:'Chưa đọc được đủ dữ kiện của hai chi nhánh này trong Explore.'};
  const question=readQuestion(input.original);
  const scope=priceScope(question.original,branches);
  const prices=[];
  const features=Array.isArray(feature) ? feature : feature ? [feature] : [];
  if (scope==='ambiguous') return {reply:'Bạn muốn so sánh giá món, giá vé, workshop hay giá trọn lượt?'};
  const referenceOptions=branches.map(({id,name},i)=>({id,name,visitId:pair[i].id}));
  const details = branches.map((place,i)=>{
    const facts = [branchLabel(place)];
    if (attribute.includes('gia')) {
      const unit=scope ?? (place.ticket || place.explore?.reference ? 'ticket' : 'visit');
      const price=priceDetails(place,unit,undefined,{compare:true,links:question.links});
      const {text,evidenceRef}=price;
      prices.push(price);
      facts.push(text);
      if (evidenceRef.status!=='unknown') referenceOptions[i].evidenceRef=evidenceRef;
    }
    if (attribute.includes('hours')) facts.push(hoursSummary(place));
    if (attribute.includes('map') && question.links) {
      const url=place.explore?.url;
      const source=url && sourceAt(place,url);
      if (source?.coverage) {
        facts.push(source.title,'Link trực tiếp tới bản đồ',url);
        referenceOptions[i].evidenceRef={placeId:place.id,kind:'map',sourceId:url,status:'referenced'};
      } else facts.push('Chưa có nguồn bản đồ.');
    }
    if (features.length && place.explore) {
      const summary=featureSummary(place,features,{links:question.links && (features.length===1 || evidenceIntent(question.text)==='source')});
      facts.push(summary.text);
      referenceOptions[i].evidenceRef ??= summary.evidenceRef;
    }
    if (attribute.includes('dia chi') && !place.address) facts.push('Chưa xác minh địa chỉ');
    if (attribute.includes('cho ngoi')) {
      const seating = place.explore?.features?.find(f=>f.kind !== 'suggestion' && sourceAt(place,f.url) && /\b(?:cho ngoi|ban ghe|ghe ngoi)\b/.test(topicKey(f.note)));
      facts.push(seating ? 'Nguồn mô tả “' + seating.note + '”. Chưa xác minh còn chỗ'+(question.links?' · '+seating.url:'') : 'Chưa có thông tin cụ thể về chỗ ngồi');
    }
    return facts.join(' · ');
  });
  if (referenceOptions.some(o=>o.evidenceRef?.kind==='price' && o.evidenceRef.scope!=='visit'))
    details.push('Các khoản riêng chưa xác nhận giá trọn lượt mỗi người.');
  const rank=(values,smaller,label)=>{
    if (!values.every(Number.isFinite) || values[0]===values[1]) return;
    const best=smaller ? Math.min(...values) : Math.max(...values);
    const winner=branches[values.indexOf(best)];
    details.push(winner.name+' '+label+' theo dữ liệu tham khảo.');
  };
  if (prices.length===2 && /\b(?:re|dat) hon\b/.test(question.text)) {
    const sameUnit=prices.every(p=>p.unit && p.unit===prices[0].unit && p.evidenceRef.scope===prices[0].evidenceRef.scope);
    const standard=prices.every(p=>p.evidenceRef.scope==='ticket' &&
      ['ve nguoi lon','ve ban ngay tieu chuan moi khach'].includes(topicKey(p.unit)));
    if (sameUnit || standard) {
      const cheaper=question.text.includes('re hon');
      rank(prices.map(p=>p.amount),cheaper,cheaper?'rẻ hơn':'đắt hơn');
    }
  }
  if (attribute.includes('hours') && question.text.includes('dong cua') && /\b(?:som|muon) hon\b/.test(question.text)) {
    const early=question.text.includes('som hon');
    rank(branches.map(closingMinute),early,early?'đóng cửa sớm hơn':'đóng cửa muộn hơn');
  }
  const {budget} = input;
  if (budget) {
    const people = [...input.search.matchAll(/\b([1-9]\d*) nguoi\b/g)];
    if (budget.amounts.length !== 1 || budget.minimum != null || !['group','person'].includes(budget.unit) || people.length > 1)
      return {reply:'Bạn muốn dùng mức ngân sách nào cho cả nhóm hay mỗi người?'};
    const scope = budget.unit === 'person' ? 'mỗi người' : 'cả nhóm' + (people.length ? ' ' + people[0][1] + ' người' : '');
    details.push('Ngân sách ' + budget.amounts[0].toLocaleString('vi-VN') + ' ₫ cho ' + scope + '. Chưa xác nhận tổng chi phí.');
  }
  return {reply:details.join('\n'), ids, referenceOptions};
}

// A position in the last comparison may refer to a different visit in the draft.
// Compare Visit IDs even for two visits to the same branch.
export function comparisonEditQuestion(text, options, visits) {
  if (!options?.length) return;
  const words = text.replaceAll('doi chieu',' ').replaceAll('trong chuyen',' ').split(' ');
  if (!words.some(w=>['xoa','bo','doi','chuyen','lui','thay','giu','day','dich'].includes(w)) ||
      !words.some(w=>['diem','quan','cho','luot','lan','muc','cai','noi','thu'].includes(w))) return;
  const ordered = visits.toSorted((a,b)=>a.start-b.start);
  const positions = ordinalReferences(text);
  if (!positions.length || /\b(?:nay|do|vua roi)\b/.test(text)) return 'Bạn muốn chỉnh lượt thứ mấy trong lịch nháp?';
  for (const word of positions) {
    if (!resolveVisitOrdinal(word,ordered,options))
      return 'Thứ tự trong cặp vừa so sánh khác với thứ tự lịch. Bạn muốn chỉnh lượt thứ mấy tính từ đầu lịch nháp?';
  }
}

// Only offer two alternatives if both still identify live visits. A response
// chooses a target, never confirms deletion.
export function removalChoices(input, options, calendar) {
  if (!/^(?:xoa|bo) (?:diem|luot ghe|quan) (?:thu )?\w+(?: di| nhe)?$/.test(input.search) ||
      /[?？]/.test(input.original)) return;
  const [position] = ordinalReferences(input.search);
  if (!position) return;
  const ordered=calendar.events.filter(e=>e.placeId).toSorted((a,b)=>a.start-b.start);
  const option=options?.[visitPosition(position,options.length)-1];
  const fromPair=ordered.find(e=>e.id===option?.visitId && e.placeId===option.id);
  const fromSchedule=ordered[visitPosition(position,ordered.length)-1];
  if (!fromPair || !fromSchedule || fromPair.id===fromSchedule.id) return;
  const events=[fromSchedule,fromPair];
  return {op:'remove',ids:events.map(e=>e.id),version:JSON.stringify(calendar),scope:'comparison',
    labels:events.map(e=>e.title+' · '+momentLabel(e.start))};
}

export function removalPreview(input,pending,calendar) {
  if (pending?.scope!=='comparison' || pending.op!=='remove' || pending.version!==JSON.stringify(calendar) ||
      !/\b(?:xem truoc|mo phong|xem thu)\b/.test(input.search) ||
      !/\b(?:tu dau lich|trong lich|tren lich)\b/.test(input.search) ||
      /\b(?:dung|khong|khoan|chua|huy|giu|chuyen|doi|them|thay)\b/.test(input.search)) return;
  const positions=ordinalReferences(input.search);
  if (positions.length!==1) return;
  const ordered=calendar.events.filter(e=>e.placeId).toSorted((a,b)=>a.start-b.start);
  const event=ordered[visitPosition(positions[0],ordered.length)-1];
  if (event && !event.fixed && pending.ids.includes(event.id)) return event;
}
