// Opt-in, read-only until the final confirmation. Rendering a different
// question invalidates old buttons even if the trip has not changed yet.
const labels={cancel:'Dừng lời nhờ trong tin này',condition:'Chọn điều kiện đã lưu để rút',
  back:'Quay lại',close:'Giữ nguyên và đóng',confirm:'Xác nhận'};

// Text-only guess. It knows nothing about the trip or choices. Every quote
// must be a contiguous verbatim span supported by the local role check.
export function guess(text){
  const tokens=text.split(' ');
  const index=tokens.findIndex(w=>['nhờ','yêu','đề','điều'].includes(w));
  if (index<0) return;
  const word=tokens[index];
  const quote=tokens.slice(index,index+(['yêu','đề','điều'].includes(word)?2:1)).join(' ');
  return {action:word==='điều'?'condition':'cancel',quote};
}

function checkedHint(hold,hint){
  if (!hint || hold.revisit?.length!==1 || hold.revisit[0]!==hint.action) return;
  const quotes=hint.action==='cancel'?['nhờ','đề nghị','yêu cầu']:['điều kiện'];
  if (quotes.includes(hint.quote) && (' '+hold.text+' ').includes(' '+hint.quote+' '))
    return Object.freeze({action:hint.action,quote:hint.quote});
}

export function inspect(ticket,source,submit,hint){
  if (ticket.phase!=='blocked' || !ticket.holds.includes(source)) return;
  const record=structuredClone(source);
  const revision=ticket.revision;
  const suggestion=checkedHint(record,hint);
  const matches=ticket.holds.filter(h=>h.reason==='condition' && h.scope &&
    h.revision<record.revision).map(h=>structuredClone(h));
  let current;
  function show(kind,action,target){
    const entries=new Map();
    function add(type,item){
      const label=item?'#'+item.revision+' · '+item.text:labels[type];
      entries.set(Object.freeze({type,label,revision:item?.revision}),item);
    }
    if (kind==='action') for (const item of record.revisit??[]) add(item);
    if (kind==='target') for (const item of matches) add('target',item);
    if (kind==='confirm') add('confirm');
    if (kind==='confirm' || kind==='target') add('back');
    add('close');
    const page=Object.freeze({kind,source:record.text,revision:record.revision,
      suggestion,action,target:target?.text,targetRevision:target?.revision,
      options:Object.freeze([...entries.keys()]),choose(option){
        if (current!==page || !entries.has(option)) return;
        current=undefined;
        switch (option.type){
          case 'close': return {phase:'closed'};
          case 'back': return target?show('target',action):show('action');
          case 'cancel': return show('confirm','cancel');
          case 'condition': return show('target','condition');
          case 'target': return show('confirm',action,entries.get(option));
          case 'confirm': return submit(ticket,{operation:'revisit',revision,source:record,action,target});
        }
      }});
    current=page;
    return page;
  }
  return show(record.revisit?'action':'read');
}
