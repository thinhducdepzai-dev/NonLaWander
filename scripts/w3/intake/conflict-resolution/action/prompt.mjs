import {prompt as pick} from '../selection/prompts.mjs';

const labels={
  cancel:'Chỉ dừng lời nhờ hiện tại, giữ mọi điều kiện',
  condition:'Chọn điều kiện để xem lại trước khi rút',
  pause:'Chưa quyết định, giữ nguyên tin này'
};

export function prompt(ticket){
  if (ticket.phase!=='action') return pick(ticket);
  const options=Object.freeze([...ticket.actions,'pause'].map(type=>Object.freeze({type,label:labels[type]})));
  let used=false;
  return Object.freeze({kind:'action',options,answer(option){
    if (used || !options.includes(option)) return;
    used=true;
    return {ticket,type:option.type};
  }});
}
