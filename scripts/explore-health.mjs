// D13 trusts one offline release. An old or missing sidecar cannot authorize a new one.
import {createHash,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
const sum=bytes=>createHash('sha256').update(bytes).digest('hex');
const reasons={POSSIBLY_CLOSED:'uncertain',TEMPORARILY_CLOSED:'temporary',
  PERMANENTLY_CLOSED:'permanent',MOVED:'moved'};
function check(ok){if(!ok)throw Error('Invalid Explore health or photo evidence');}
function https(value){
  if(!URL.canParse(value))return false;
  const u=new URL(value);
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(u.hostname);
}
export function validateMedia(row,seen,read){
  const {id,link,gallery}=row;
  check(Array.isArray(gallery)&&gallery.length<=4);
  if(link){
    check(link.branch===id&&https(link.url));
    if(link.mode==='embed')check(/^https:\/\/www\.tiktok\.com\/player\/v1\/\d+$/.test(link.url)&&
      link.permission==='embed'&&https(link.terms)&&Number.isFinite(Date.parse(link.expires)));
    else check(link.mode==='source');
  }
  for(const [i,x] of gallery.entries()){
    const c=x.credit,e=x.evidence;
    check(x.branch===id&&e?.branch===id&&e.reviewed===true&&e.page===c?.source&&
      https(c.source)&&https(x.original)&&c.author&&c.changes&&x.alt&&Number.isFinite(Date.parse(x.retrieved))&&
      ((c.license==='CC BY-SA 4.0'&&c.licenseUrl==='https://creativecommons.org/licenses/by-sa/4.0/')||
       (c.license==='CC BY 4.0'&&c.licenseUrl==='https://creativecommons.org/licenses/by/4.0/')));
    if(x.provider==='commons')check(c.source.startsWith('https://commons.wikimedia.org/wiki/File:')&&
      x.original.startsWith('https://upload.wikimedia.org/wikipedia/commons/'));
    else check(x.provider==='operator'&&e.operatorVerified===true&&e.file===x.original&&e.license===c.license&&
      https(e.terms)&&new URL(e.terms).origin===new URL(c.source).origin);
    check(x.format==='JPEG'&&Number.isInteger(x.width)&&Number.isInteger(x.height)&&x.width>=720&&x.height>=400&&
      (i>0||x.cover===true)&&/^\/assets\/explore\/\d+\.jpg$/.test(x.src)&&!seen.has(x.sha256));
    const bytes=read(x.src);
    check(bytes[0]===255&&bytes[1]===216&&sum(bytes)===x.sha256);
    seen.add(x.sha256);
  }
}
export function healthIndex(sidecar,base,places){
  const {body,signature}=sidecar;
  const key=readFileSync(new URL('./explore-v4-public.pem',import.meta.url));
  check(verify(null,Buffer.from(body),key,Buffer.from(signature,'base64')));
  const data=JSON.parse(body);
  check(data.audience==='wander:explore:health:v1'&&data.base===sum(base)&&data.entries.length===places.length);
  const seen=new Set(places.map(p=>p.image?.sha256).filter(Boolean));
  const records=new Map();
  for(const [i,r] of data.entries.entries()){
    const p=places[i],s=r.status;
    check(p.id===r.id&&s.branch===p.id&&!records.has(p.id)&&
      (['ACTIVE','UNKNOWN'].includes(s.state)||Object.hasOwn(reasons,s.state))&&
      Number.isFinite(Date.parse(s.recheckAt))&&s.evidence.every(e=>e.branch===p.id&&https(e.url))&&
      (!r.link||r.link.address===p.address)&&!(r.gallery.length&&p.image));
    if(s.state==='ACTIVE')check(s.evidence.some(e=>e.operator===true&&e.scope==='branch'&&e.state==='ACTIVE'&&
      Date.parse(e.observed)<=Date.parse(s.checked)&&Date.parse(s.recheckAt)<=Date.parse(e.observed)+14*86400000));
    validateMedia(r,seen,src=>readFileSync(new URL('../public'+src,import.meta.url)));
    records.set(r.id,r);
  }
  return {version:sum(body),records};
}
export function applyHealth(snapshot,index,now){
  const places=[],retired=[];
  for(const p of snapshot.places){
    const {status:s,gallery,link}=index.records.get(p.id);
    if(Object.hasOwn(reasons,s.state)){
      retired.push({id:p.id,name:p.name,unavailable:reasons[s.state]});
      continue;
    }
    const state=s.state==='ACTIVE'&&(now>=Date.parse(s.recheckAt)||now<Date.parse(s.checked+'T00:00:00+07:00'))?'UNKNOWN':s.state;
    p.explore.health={state,checked:s.checked,recheckAt:s.recheckAt};
    if(state==='ACTIVE')for(const e of s.evidence.filter(x=>x.state==='ACTIVE'))
      p.sources.push({url:e.url,title:'Dấu hiệu hoạt động · '+e.observed,coverage:e.reason});
    if(gallery.length){p.image=gallery[0];p.explore.gallery=gallery;}
    if(link&&(link.mode==='source'||now<Date.parse(link.expires)))p.explore.photoLink=link;
    places.push(p);
  }
  return {places,retired,explore:index.version};
}
