// Offline experiment only. No production or pilot imports this module.
import { diagnoseIntent } from '../../public/intent.js';

const words = ['không','một','hai','ba','bốn','năm','sáu','bảy','tám','chín','mười'];
function quantity(field,quote) {
  const text = quote.toLowerCase().trim().replace(/\s+/gu,' ');
  const count = word => /^\d+$/u.test(word) ? Number(word) : words.indexOf(word);
  if (field === 'duration' && text === 'nửa tiếng') return 30;
  if (field === 'distance') {
    const match = /^(\d+(?:[,.]\d{1,3})?)\s*(km|m|mét)$/u.exec(text);
    if (!match) return null;
    const [whole,fraction=''] = match[1].split(/[,.]/u);
    return match[2]==='km' ? Number(whole+fraction.padEnd(3,'0')) : Number(whole+'.'+fraction);
  }
  const match = /^(\S+) (người|mẹ con|tiếng|giờ|phút)( rưỡi)?$/u.exec(text);
  if (!match || count(match[1])<1) return null;
  const n = count(match[1]);
  if (field==='people') return !match[3] && ['người','mẹ con'].includes(match[2]) ? n : null;
  if (match[2]==='phút' && !match[3]) return n;
  return ['tiếng','giờ'].includes(match[2]) ? n*60+(match[3]?30:0) : null;
}

export function shadow(v,c) {
  const baseline=diagnoseIntent(v,c);
  if (!baseline.valid && ['schema-invalid','unsupported-field'].includes(baseline.code)) return baseline;
  const message=c.userMessage.normalize('NFC');
  const copy=structuredClone(v);
  const evidence=[];
  for (const [index,change] of copy.changes.entries()) {
    const q=change.quote.normalize('NFC');
    const path='$.changes['+index+']';
    if (!message.includes(q)) return {valid:false,code:'missing-quote',path:path+'.quote'};
    change.quote=q;
    change.value=change.value.normalize('NFC');
    if (!['people','duration','distance'].includes(change.field)) continue;
    const n=quantity(change.field,q);
    if (!Number.isSafeInteger(n) || String(n)!==change.value)
      return {valid:false,code:'unverified-quantity',path:path+'.value'};
    // Supply a canonical digit witness only after proving the entire original span.
    change.quote=String(n);
    evidence.push(change.quote);
  }
  return diagnoseIntent(copy,{...c,userMessage:[message,...evidence].join('\n')});
}
