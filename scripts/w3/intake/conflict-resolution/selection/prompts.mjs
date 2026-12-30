// A prompt narrows the view of ONE issued ticket. No intermediate answer
// changes the journal or creates a new capability to withdraw a hold.
export function prompt(ticket,guided=false){
  if (!['select','confirm'].includes(ticket.phase)) return;
  function ask(items){
    const field=guided && ['topic','day','minute'].find(key=>items.some(h=>h.scope[key]!==items[0].scope[key]));
    const options=field?[...new Set(items.map(h=>h.scope[field]))]:[...items];
    let used=false;
    return Object.freeze({kind:field || 'withdraw',options:Object.freeze(options),answer(value){
      if (used || !options.includes(value)) return;
      used=true;
      if (!field) return {ticket,target:value};
      return ask(items.filter(h=>h.scope[field]===value));
    }});
  }
  return ask(ticket.candidates);
}
