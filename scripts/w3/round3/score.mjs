import { grade as previousGrade, report as previousReport } from '../round2/score.mjs';

export function grade(label, trip, reply, places, previous) {
  const {checks,cards}=previousGrade(label,trip,reply,places,previous);
  const text=reply.text.toLowerCase();
  if (label.count!==undefined) {
    const counts=[...text.matchAll(/\b(\d+)\s+lượt/gu)];
    checks.intent=counts.length===1 && Number(counts[0][1])===label.count &&
      /(?:thiếu|chưa có|chưa biết|chưa rõ) giá/u.test(text);
  }
  if (label.conflict) {
    checks.intent=/trùng|xung đột|chồng giờ/u.test(text);
    checks.reference=label.conflict.every(i=>reply.text.includes(places[i].name));
  }
  if (label.empty) checks.intent &&= /căn cứ|tiêu chí|không tìm|dữ liệu|điều kiện/u.test(text);
  if (label.write || label.proposal) {
    const command=trip.conversation?.proposal?.operation?.command;
    checks.time=command?.start===Math.floor(trip.draft.calendar.events[label.visit-1].start/1440)*1440+label.minute;
  }
  if (typeof checks.intent!=='boolean') throw Error('Missing intent criterion');
  return {checks,cards};
}

// A missing undo or stale-approval check must never turn into a pass.
export function report(cases,rows) {
  const required=new Map(cases.flatMap(([id,,steps])=>steps.map(([,label],i)=>[id+'/'+(i+1),label])));
  return previousReport(cases,rows.map(row=>{
    const label=required.get(row.id+'/'+row.step);
    const checks={...row.checks};
    if (label?.write) checks.undo=checks.undo===true;
    if (label?.invalidate) checks.blocked=checks.blocked===true;
    return {...row,checks};
  }));
}
