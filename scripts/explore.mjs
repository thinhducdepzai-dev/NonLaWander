// Local, read-only Explore release. There is no import endpoint or environment
// override for the trusted public key, destination, model or cost ledger.
import {DatabaseSync} from 'node:sqlite';
import {createHash,verify} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createWanderServer} from '../server.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url));
const sum=bytes=>createHash('sha256').update(bytes).digest('hex');
const requireThat=(ok)=>{if(!ok)throw Error('Invalid Explore release');};
// Older portable sandboxes ship just this file and cannot accept a D13 overlay.
const health=existsSync(new URL('./explore-health.mjs',import.meta.url))?await import('./explore-health.mjs'):null;
export function openExplore(packet,dataset,clock=Date.now,sidecar){
  const {body,signature}=packet;
  const check=key=>verify(null,Buffer.from(body),read(key),Buffer.from(signature,'base64'));
  const enriched=check('./explore-v3-public.pem')||Boolean(sidecar&&check('./explore-release-public.pem'));
  const current=enriched||check('./explore-v2-public.pem');
  requireThat(current||check('./explore-public.pem'));
  const {audience,profile,sourceHash,places}=JSON.parse(body);
  if(sidecar)requireThat(health&&enriched);
  const index=sidecar&&health.healthIndex(sidecar,body,places);
  requireThat(audience==='wander:explore:sandbox'&&profile===(enriched?'d11c-osm-v1':current?'d11b.2-osm-v1':'d11b.1-osm-v1')&&
    sourceHash===sum(JSON.stringify(dataset))&&dataset.license==='ODbL-1.0'&&places.length>0);
  const rows=new Map(dataset.rows.map(r=>['https://www.openstreetmap.org/'+r.type+'/'+r.id,r]));
  requireThat(rows.size===dataset.rows.length&&rows.size===places.length);
  const db=new DatabaseSync(':memory:');
  try{
    db.exec('CREATE TABLE release (id TEXT PRIMARY KEY, url TEXT UNIQUE, data TEXT NOT NULL);BEGIN');
    const insert=db.prepare('INSERT INTO release VALUES (?,?,?)');
    for(const p of places){
      const e=p.explore;
      requireThat(/^discovery-pilot-d11-[a-z0-9-]+$/.test(p.id)&&p.name&&['READY','PARTIAL'].includes(e.state)&&
        e.profile===profile&&p.cost===null&&p.sources.every(s=>new URL(s.url).protocol==='https:'));
      const row=rows.get(e.url);
      const stamp=current?dataset.inputs?.[row?.input]?.timestamp:dataset.timestamp;
      requireThat(stamp===e.stamp&&Number.isFinite(Date.parse(stamp)));
      requireThat(row&&p.name===row.tags.name&&p.lat===row.lat&&p.lon===row.lon&&
        Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&e.version===sum(JSON.stringify([profile,stamp,row])));
      if(enriched){
        const features=e.features;
        requireThat(Array.isArray(features)&&features.every(f=>p.sources.some(s=>s.url===f.url))&&
          JSON.stringify(p.vibes)===JSON.stringify([...new Set(features.map(f=>f.id))])&&
          (p.topicEvidence??[]).every(f=>features.some(t=>t.kind!=='suggestion'&&t.label===f.label&&t.url===f.sourceUrl))&&
          (!p.image||p.image.branch===row.type+'/'+row.id)&&JSON.stringify(p.image)===JSON.stringify(row.photo));
      }
      if(p.image)requireThat(/^\/assets\/explore\/\d+\.jpg$/.test(p.image.src)&&
        sum(read('../public'+p.image.src))===p.image.sha256);
      insert.run(p.id,e.url,JSON.stringify(p));
    }
    db.exec('COMMIT;PRAGMA query_only=ON');
  }catch(error){db.close();throw error;}
  return {
    publicSnapshot(){
      const places=db.prepare('SELECT data FROM release ORDER BY rowid').all().map(({data})=>{
        const p=JSON.parse(data);
        const ref=p.explore.reference;
        if(ref&&!(Date.parse(ref.checked)<=clock()&&clock()<Date.parse(ref.expires))){
          delete p.explore.reference;
          p.explore.fields.price='expired';
        }
        if(p.ticket&&!p.sandboxEvidence.every(f=>Date.parse(f.verifiedAt)<=clock()&&clock()<Date.parse(f.recheckAt))){
          delete p.ticket;
          delete p.sandboxEvidence;
          p.explore.fields.price='expired';
        }
        return p;
      });
      return index?health.applyHealth({places},index,clock()):{places,explore:sourceHash};
    },
    close:()=>db.close()
  };
}

export function exploreServer({withHealth=false}={}){
  const load=name=>JSON.parse(read('../../NonLa-Discovery/data/explore/'+name+'.json'));
  const sidecar=withHealth?load('health'):undefined;
  if(withHealth)requireThat(sidecar?.signature);
  return createWanderServer({explore:openExplore(load('signed'),load('hanoi'),Date.now,sidecar)});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  exploreServer().listen(4311,'127.0.0.1',()=>console.log('Explore · http://127.0.0.1:4311/#library'));
}
