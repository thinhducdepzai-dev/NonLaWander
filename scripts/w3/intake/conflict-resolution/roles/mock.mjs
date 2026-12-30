// Text only. No imports, examples, expected roles, trip, or computed times.
export function mock(text){
  const clauses=text.split(', ');
  if (clauses.length!==2) return;
  const clock=part=>part.split(' ').some(word=>/^\d{1,2}[:h]\d{2}$/u.test(word));
  const command=clauses.find(clock);
  const note=clauses.find(part=>!clock(part));
  if (!command || !note) return;
  const words=command.split(' ');
  const start=words.findIndex(w=>['ngày','hôm'].includes(w.toLowerCase()));
  const end=words.findIndex(clock)+1;
  if (start<0 || start>=end) return;
  const lead=words.slice(0,start).join(' ');
  const body=words.slice(start,end).join(' ');
  const tail=words.slice(end).join(' ');
  const before=lead.toLowerCase().split(' ');
  const after=tail.toLowerCase().split(' ');
  const any=(tokens,keys)=>tokens.some(word=>keys.includes(word));
  let act=lead?'request':'direct';
  if (any(before,['bảo','báo','nhắn','theo','nói','nghe'])) act='report';
  if (any(before,['hỏi','liệu','có']) || any(after,['không','chứ','nhỉ','à']) ||
      command.endsWith('?')) act='question';
  if (any(before,['cấm','đừng','không','khoan','hủy'])) act='veto';
  return {act,lead,body,tail,note};
}
