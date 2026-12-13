import {intentSchema} from '../../public/intent.js';

// Only preserve schema vocabulary and facts from the locked, public test fixtures.
// Never persist provider-supplied keys, free text or arbitrary IDs.
export function filteredPayload(payload,context,schema = intentSchema) {
  const refs = new Set([...context.referencedPlaces,...context.referencedVisits.map(v=>v.visitId),
    'official','review','address','menu','price']);
  if (schema!==intentSchema) {
    for (const id of [context.tripContext.tripId,context.tripContext.startDate,context.tripContext.endDate,
      context.conversationContext.focus,context.conversationContext.selected,context.conversationContext.anchor,
      ...Object.values(context.references??{}).flat()]) if(id) refs.add(id);
  }
  function project(schema,value,key) {
    if (schema.type==='object') {
      if (!value || typeof value!=='object' || Array.isArray(value)) return null;
      return Object.fromEntries(Object.entries(schema.properties).filter(([k])=>Object.hasOwn(value,k))
        .map(([k,s])=>[k,project(s,value[k],k)]));
    }
    if (schema.type==='array') return Array.isArray(value)
      ? value.slice(0,schema.maxItems).map(v=>project(schema.items,v,key)) : null;
    if (typeof value!=='string' || value.length>160) return null;
    if (schema.enum) return schema.enum.includes(value) ? value : null;
    if (key==='at' && value==='*') return value;
    if (key==='at' || key==='ref') return refs.has(value) || /^\d{1,2}$/u.test(value) ? value : null;
    const original = context.userMessage.normalize('NFC');
    if (schema.type==='string' && key==='value' && payload?.version==='v2' &&
        /^(?:[+-]\d{1,4}|\d{1,10}-\d{1,10})$/.test(value)) return value;
    if (original.includes(value.normalize('NFC')) || (key==='value' &&
        /^(?:\d{1,7}|\d\d:\d\d(?:-\d\d:\d\d)?)$/u.test(value))) return value;
    return null;
  }
  return project(schema,payload);
}
