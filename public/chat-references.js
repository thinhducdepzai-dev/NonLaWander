import { ordinalMatches, visitPosition } from './chat-routing.js';
import { topicKey } from './library-topics.js';

// Read-only references. Keep a selected Place ID separate from any permission
// to act on a visit. Never interpret a street number as a list position.
export const street = value => topicKey(value?.split(',')[0]).replace(/\b(?:pho|duong) /g,'');
const contains = (text,key) => key && (' '+text+' ').includes(' '+key+' ');

// Preserve the accented message for prices and separate exclusions before
// looking up names or fields. Declining a search URL still allows a citation.
export function readQuestion(message) {
  const positive=[],withoutLinks=new Set();
  let links=true,excluded=false;
  const parts=message.normalize('NFC').split(/[?？!;,]|\.(?!\d)|\s+(?=(?:đừng|khỏi|không cần|không kèm|bỏ qua|chưa cần|còn|sau đó|rồi)(?!\p{L}))/iu);
  for (const part of parts) {
    const key=topicKey(part);
    if (!key) continue;
    const refusal=/^(?:bo qua|khoi|(?:khong|chua) (?:can|kem|gui|hoi|lay)|dung (?:gui|kem|them|lay|tinh|thay|hoi|dua))\b/.test(key)
      && !/^đúng(?!\p{L})/iu.test(part.trim());
    if (!refusal) {
      positive.push(part.trim());
      continue;
    }
    excluded=true;
    if (/\b(?:link|url|duong dan|ghim)\b/.test(key) && !/\b(?:tim kiem|threads|tiktok|khac)\b/.test(key)) {
      links=false;
      withoutLinks.add(Math.max(positive.length-1,0));
    }
  }
  const original=positive.join(' ');
  return {original,text:topicKey(original),positive,links,withoutLinks,excluded};
}

// Only use a shortened brand present in the catalog. Resolve collisions
// through the same branch checks as full names.
function aliases(name) {
  const [short]=name.split(/ - | & /);
  const brand=topicKey(short).replace(/^(?:ca phe|nha hang|nha tu) /,'').replace(/ ca phe$/,'');
  const prefix=brand.split(' ')[0];
  const abbreviated=name.includes(' & ') && prefix.length>=5 && prefix;
  return [...new Set([topicKey(name),topicKey(short),brand.length>=4 && brand,abbreviated].filter(Boolean))];
}

export function withoutNames(text,branches) {
  let value=' '+text+' ';
  for (const name of branches.flatMap(p=>aliases(p.name)).sort((a,b)=>b.length-a.length))
    value=value.replaceAll(' '+name+' ',' ');
  return value.trim().replace(/\s+/g,' ');
}

function namedPlaces(text,catalog) {
  const names=new Map();
  for (const p of catalog) {
    if (!p.name) continue;
    for (const name of aliases(p.name)) {
      if (!contains(text,name)) continue;
      if (!names.has(name)) names.set(name,[]);
      names.get(name).push(p);
    }
  }
  const mentions=[];
  for (const name of [...names.keys()].sort((a,b)=>b.length-a.length)) {
    let start=0;
    while ((start=(' '+text+' ').indexOf(' '+name+' ',start))>=0) {
      const end=start+name.length;
      if (!mentions.some(m=>m.start<end && m.end>start))
        mentions.push({start,end,branches:names.get(name)});
      start=end;
    }
  }
  mentions.sort((a,b)=>a.start-b.start);
  return mentions.flatMap(({end,branches},i)=>{
    const suffix=street(text.slice(end,mentions[i+1]?.start).trim());
    const numbered=/^(?:chi nhanh |co so )?\d+\b/.test(suffix) &&
      !/^\d+ *(?:k|nghin|ngan|dong|trieu|nguoi|suat|gio|h)\b/.test(suffix);
    const qualified=branches.map(place=>{
      const address=street(place.address);
      const road=address.replace(/^\d+\s+/,'');
      const match=contains(suffix,address) ? address : !numbered && contains(suffix,road) ? road : null;
      return match && {place,index:(' '+suffix+' ').indexOf(' '+match+' ')};
    }).filter(Boolean);
    if (!qualified.length) return [{place:!numbered && branches.length===1 ? branches[0] : undefined,
      choices:branches.map(p=>p.id)}];
    // One brand can introduce two explicit street addresses. Two branches
    // matching the same street token remain ambiguous.
    if (new Set(qualified.map(m=>m.index)).size!==qualified.length) return [{}];
    return qualified.sort((a,b)=>a.index-b.index);
  });
}

export function readReferences(text,visits,options,catalog,{compare=false,allowPair=false}={}) {
  const ask={ambiguous:true};
  const names=namedPlaces(text,catalog);
  const unresolved=names.find(m=>!m.place);
  if (unresolved) return {...ask,branch:true,choices:names.length===1 ? unresolved.choices : undefined};
  // A branch qualifier can contain the same digits as a card ordinal.
  let key=withoutNames(text,names.map(m=>m.place)).replace(/\bdiem ghe\b/g,'luot ghe');
  for (const {place} of names) {
    const address=topicKey(place.address?.split(',')[0]);
    if (address) key=key.replace(address,' ').replace(street(address),' ');
  }
  key=key.replace(/\b(?:chi nhanh|co so|ben|cai dung)\b/g,'muc')
    .replace(/\b(the|quan|cho|noi|diem|muc|phuong an|luot ghe) so /g,'$1 thu ')
    .replace(/\bthe (?=thu |dau\b|cuoi\b|\d)/g,'muc ');
  const schedule=/\b(?:trong lich|tren lich|theo lich|tu dau lich|luot ghe)\b/.test(key);
  const displayed=/\b(?:trong cap|trong danh sach|muc|phuong an|the (?:thu|dau|cuoi|\d))\b/.test(key) ||
    /\b(?:the|chi nhanh|co so|ben) (?:so |thu )?(?:dau|cuoi|hai|ba|nhat|\d+)\b/.test(text);
  const ends=(compare || allowPair) && /\b(?:hai|2) (?:diem|luot(?: ghe)?|cho|noi|quan|the|muc) (dau|cuoi|sau)\b/.exec(key);
  const refs=ordinalMatches(ends ? key.replace(ends[0],' ') : key);
  if (!ends && !refs.length && /\b(?:muc|diem|quan|noi|cho|luot ghe|phuong an) (?:thu|so)\b/.test(key)) return ask;
  if (!refs.length && !ends && !names.length) return {};
  if (schedule && displayed && (refs.length || ends)) return ask;
  if ((compare || refs.length>1 || ends) && !displayed && !schedule && options.length && visits.length && (refs.length || ends) &&
      (options.length!==visits.length || options.some((option,i)=>option.id!==visits[i]?.id))) return ask;
  const pool=schedule || !displayed && !options.length ? visits : options;
  let targets;
  if (ends) {
    if (refs.length || names.length || ends[1]==='sau') return ask;
    targets=ends[1]==='dau'?pool.slice(0,2):pool.slice(-2);
  } else {
    targets=refs.map(([phrase,word])=>(word!=='sau' || phrase.endsWith('thu sau')) &&
      pool[visitPosition(word,pool.length)-1]);
    if (targets.some(t=>!t)) return ask;
    if (names.length && targets.length) {
      if (names.length!==targets.length || names.some(({place},i)=>place.id!==targets[i].id)) return ask;
    } else if (names.length) targets=names.map(({place})=>
      (schedule ? visits : options).find(o=>o.id===place.id) ??
      (!schedule && {id:place.id,name:place.name}));
  }
  if ((allowPair ? ![1,2].includes(targets.length) : targets.length!==(compare?2:1)) || targets.some(t=>!t) ||
      new Set(targets.map(t=>t.id)).size!==targets.length) return ask;
  return {targets,subject:key};
}

// Only accept a complete clarification drawn from the unresolved group.
// The return value identifies a place for reading, never an executable choice.
export function branchClarification(text,prior,catalog) {
  if (!prior?.pendingInquiry || !prior.branchChoices?.length) return;
  const key=street(text).replace(/^(?:chi nhanh|co so) /,'');
  const matches=catalog.filter(p=>!p.unavailable && prior.branchChoices.includes(p.id) && p.address &&
    [street(p.address),street(p.address).replace(/^\d+\s+/,'')].includes(key));
  if (matches.length===1) return {id:matches[0].id,name:matches[0].name};
}

// A list lookup and a comparison share the same ordered, read-only targets.
// Keep the initial card order separate from a subsequent pair.
export function readOptions(text,agent,order) {
  if (!agent) return [];
  if (agent.initialOptions && /\b(?:ban dau|dau tien hien thi)\b/.test(text)) return agent.initialOptions;
  const live=agent.referenceOptions ?? agent.adviceOptions ?? [];
  return order?.length ? order.map(id=>live.find(o=>o.id===id) ?? {id}) : live;
}
