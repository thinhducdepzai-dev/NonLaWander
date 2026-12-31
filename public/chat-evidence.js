import { exploreSearchLinks } from './data.js';
import { readQuestion, street, withoutNames } from './chat-references.js';
import { descriptionTags, featureTokens } from './explore-retrieval.js';
import { topicKey, matchesTopic } from './library-topics.js';
import { asksAddress, asksHours } from './chat-routing.js';

const scopes={visit:'giá trọn lượt',dish:'giá món hoặc đồ uống',ticket:'giá vé',workshop:'giá workshop'};
const basis={review:'Nhận xét (Review)',photo:'Quan sát từ ảnh',osm:'Thẻ bản đồ',site:'Trang cơ sở',guide:'Thông tin tham khảo'};
const validAmount=n=>Number.isSafeInteger(n) && n>=0;
const money=n=>n.toLocaleString('vi-VN')+' ₫';
const date=d=>d ? 'Đối chiếu ngày '+d : 'Chưa rõ ngày đối chiếu.';
export function sourceAt(place,url) {
  const source=place.sources?.find(s=>s.url===url);
  if (!source || !URL.canParse(url)) return;
  const parsed=new URL(url);
  if (!['http:','https:'].includes(parsed.protocol) || parsed.username || parsed.password ||
      /\/search(?:\/|$)/i.test(parsed.pathname) || parsed.searchParams.has('q') || parsed.searchParams.has('query')) return;
  return source;
}
export const branchLabel=place=>[place.name,place.address].filter(Boolean).join(' · ');

export function asksAmount(text) {
  return /\b\d+\s*(?:k|nghin|ngan|trieu|dong|vnd)\b/.test(text) &&
    /\b(?:duoi|tren|toi da|it nhat|khong qua|moi nguoi|mot nguoi|ca luot|tron luot|suat|bat|don vi)\b/.test(text);
}

export function evidenceIntent(text) {
  if (/\b(?:nguon|link|url|duong dan|doi chieu|chinh thuc|xac minh khi nao|dan chung|bai nao|trang do|bai do|ban do|ghim|trang nao|ngay kiem tra)\b/.test(text))
    return 'source';
  if (/\b(?:gia|chi phi|bao nhieu tien|ve bao nhieu|bao nhieu mot ve)\b/.test(text)) return 'price';
}

// Accents distinguish "vé" from the preposition "về". Do not derive
// an all-in price from a ticket, a menu line or a class.
function priceScopes(text) {
  const patterns={
    visit:/\b(?:tron luot|ca luot|toan bo luot)\b/,
    workshop:/\b(?:workshop|lop)\b/,
    dish:/\b(?:mon|do uong|thuc uong|suat|thuc don|bat(?! dau)|to pho|ly nuoc)\b/,
    ticket:/\b(?:gia ve|ve vao|ve tham quan|ve ban ngay|ve tour|veticket)\b/,
  };
  return Object.keys(patterns).filter(k=>patterns[k].test(text))
    .sort((a,b)=>text.search(patterns[a])-text.search(patterns[b]));
}

function priceText(message) {
  return topicKey(message.replace(/(?<!\p{L})vé(?!\p{L})/giu,' veticket ').replace(/về/giu,' '));
}

export function priceScope(message,branches=[]) {
  const kinds=priceScopes(withoutNames(priceText(message),branches));
  return kinds.length>1 ? 'ambiguous' : kinds[0];
}

const amenities=[
  {id:'wifi',label:'Wi-Fi',tag:'wifi',pattern:/\bwi ?fi\b/},
  {id:'ac',label:'Điều hòa',tag:'dieu hoa',pattern:/\b(?:dieu hoa|may lanh)\b/},
  {id:'seating',label:'Chỗ ngồi ngoài trời',tag:'cho ngoi ngoai troi',pattern:/\b(?:cho )?ngoi ngoai troi\b/},
];

// Collect independent fields after resolving names. A map request does
// not supersede opening hours, nor a citation request the price.
export function readFields(text,catalog) {
  const tags=amenities.filter(a=>a.pattern.test(text));
  const features=featureTokens(text,catalog).filter(t=>t.id &&
    !(t.id==='outdoor' && tags.some(a=>a.id==='seating')));
  const attributes=[...new Map([...features,...tags].map(t=>[t.id,t])).values()];
  const hours=asksHours(text) || /\b(?:bat dau ban|(?:mo|dong) (?:luc|may gio|tu may gio|den may gio|muon hon|som hon))\b/.test(text);
  const map=/\b(?:ban do|openstreetmap|ghim)\b/.test(text);
  const address=asksAddress(text) || /\b(?:so nha|so bao nhieu)\b/.test(text) || !map && /\bo dau\b/.test(text) && !evidenceIntent(text);
  return {attributes,hours,address,map};
}

export function featureSummary(place,attributes,{links=false}={}) {
  const parts=[],notes=new Set(),facts=[],sources=new Map();
  let matched=0;
  for (const {id,label,tag} of attributes) {
    const fact=place.explore.features.find(f=>f.id===id && basis[f.kind] && sourceAt(place,f.url));
    const observed=tag && descriptionTags(place).includes(tag) && sourceAt(place,place.explore.url);
    if (!fact && !observed) {
      parts.push('Chưa xác minh '+label);
      continue;
    }
    matched++;
    parts.push(label+' ('+(fact ? (fact.kind==='review' ? 'nhận xét' : basis[fact.kind]) : 'thẻ bản đồ')+')');
    // A description tag may answer a question, but it cannot establish
    // a field-specific URL or verification date.
    if (links && !fact) notes.add('Chưa có nguồn riêng xác minh '+label+'.');
    if (links && fact) {
      const url=fact.url;
      const checked=fact.checkedOn ?? sourceAt(place,url).checkedOn;
      sources.set(url,date(checked)+' · Link trực tiếp · '+url);
    }
    if (fact) {
      facts.push(fact);
      if (fact.note && !/https?:\/\//i.test(fact.note)) notes.add(fact.note);
    }
    if (id==='music') notes.add('Chưa xác nhận suất diễn cụ thể.');
  }
  if (attributes.length>1 && matched===attributes.length)
    parts.push('Có đủ các đặc điểm theo dữ liệu tham khảo, chưa xác nhận hiện trạng.');
  const [first]=facts;
  const evidenceRef=first && facts.every(f=>f.url===first.url) && facts.length===attributes.length ?
    {placeId:place.id,kind:'feature',label:first.label,basis:first.kind,sourceId:first.url,status:'referenced'} :
    attributes.length>1 ? {placeId:place.id,kind:'multiple'} :
    {placeId:place.id,kind:'feature',status:'unknown',label:attributes[0].label};
  return {text:[...parts,...notes,...sources.values()].join(' · '),evidenceRef};
}

export function hoursSummary(place) {
  if (place.explore?.fields?.hours==='conflicting')
    return 'Các nguồn giờ mở cửa mâu thuẫn, chưa xác định được khung giờ.';
  const windows=place.hours?.filter(h=>!h.days && !h.date).map(h=>h.start+'–'+h.end);
  const schedule=windows?.length ? windows.join(', ') : place.explore?.schedule;
  return schedule && !/https?:\/\//i.test(schedule) ? 'Giờ mở cửa tham khảo '+schedule : 'Chưa xác minh giờ mở cửa.';
}

// Only compare unqualified daily windows with an explicit overnight marker
// when the closing time is earlier than the opening time.
export function closingMinute(place) {
  if (place.explore?.fields?.hours==='conflicting') return;
  const windows=place.hours;
  const schedule=windows?.length===1 && !windows[0].days && !windows[0].date ?
    windows[0].start+'–'+windows[0].end : place.explore?.schedule;
  const match=/^(\d\d):(\d\d)\s*[-–]\s*(\d\d):(\d\d)( hôm sau)?(?: \([^)]*\))?$/.exec(schedule);
  if (!match || match[1]>23 || match[2]>59 || match[3]>23 || match[4]>59) return;
  const start=Number(match[1])*60+Number(match[2]);
  const end=Number(match[3])*60+Number(match[4])+(match[5]?1440:0);
  if (end>start && end-start<=1440) return end;
}

function priceRows(place,scope) {
  const rows=[];
  function add(url,description,checked,amount,unit) {
    const source=sourceAt(place,url);
    if (source && validAmount(amount)) rows.push({url,description,checked,amount,unit});
  }
  if (scope==='visit') {
    for (const f of place.priceEvidence ?? [])
      if (validAmount(f.amount)) add(f.url,money(f.amount)+'/người',f.checkedOn,f.amount,'Mỗi người');
  } else if (scope==='ticket') {
    const ticket=place.ticket;
    for (const f of place.sandboxEvidence ?? []) {
      if (ticket && validAmount(ticket.amount) && f.field==='price' && f.status==='verified' && f.unit==='ticket' &&
          ticket.admission==='day-standard' && ticket.currency==='VND' && ticket.per==='visitor' && ticket.unit==='ticket' &&
          ['admission','currency','per','unit','amount'].every(k=>ticket[k]===f.ticket?.[k]))
        add(f.url,money(ticket.amount)+'/vé ban ngày tiêu chuẩn mỗi khách',f.verifiedAt?.slice(0,10),ticket.amount,'Vé ban ngày tiêu chuẩn mỗi khách');
    }
    // D13 removes expired references before exposing the public snapshot.
    const ref=place.explore?.reference;
    if (ref?.currency==='VND' && validAmount(ref.amount) && topicKey(ref.scope).startsWith('ve '))
      add(ref.url,money(ref.amount)+' · '+ref.scope+' (tham khảo)',ref.checked,ref.amount,ref.scope);
  } else {
    // Only quote a complete unit-bearing offer tied to this branch and topic.
    for (const fact of place.topicEvidence ?? []) {
      if (fact.kind!=='topic' || fact.basis!=='offer') continue;
      const workshop=/\b(?:workshop|lop)\b/.test(topicKey(fact.label));
      if (workshop!==(scope==='workshop')) continue;
      const source=sourceAt(place,fact.sourceUrl);
      for (const line of (source?.note ?? '').split(/(?<=\.)\s+|\s*;\s*|\n/u)) {
        const amounts=[...line.matchAll(/(\d+(?:\.\d{3})*)\s*(?:₫|VND)\s*\/\s*[\p{L}]+/giu)];
        if (amounts.length!==1 || /https?:\/\//i.test(line) ||
            !matchesTopic(line,workshop?'workshop':fact.label) ||
            workshop!==matchesTopic(line,'workshop')) continue;
        add(source.url,line.trim(),fact.checkedOn ?? source.checkedOn,Number(amounts[0][1].replaceAll('.','')),fact.label);
      }
    }
  }
  return [...new Map(rows.map(row=>[JSON.stringify(row),row])).values()];
}

export function priceDetails(place,scope,prior,{sourceOnly=false,compare=false,links=true,international=false}={}) {
  const label=scopes[scope];
  const rows=priceRows(place,scope);
  const evidenceRef={placeId:place.id,kind:'price',scope,status:'unknown'};
  if (!rows.length || prior?.sourceId && !rows.some(r=>r.url===prior.sourceId))
    return {text:'Chưa có nguồn xác minh '+label+'.',evidenceRef};
  const conflict=new Set(rows.map(r=>r.amount)).size>1 ||
    scope==='visit' && !rows.some(r=>r.amount===place.cost);
  const details=rows.map(({description,checked,url,unit})=>{
    const sameUrl=place.sources.filter(s=>s.url===url);
    const scoped=sameUrl.find(s=>s.coverage===unit) ?? (sameUrl.length===1 ? sameUrl[0] : undefined);
    const title=scoped?.title?.split(' · ').filter(part=>part!==checked).join(' · ');
    let value=sourceOnly && !conflict ? unit : description;
    // Keep provenance and caveats when omitting an exemption for a different audience.
    if (international && scope==='ticket' && topicKey(unit).includes('khach quoc te')) {
      value=value.split(', ').flatMap(part=>{
        if (!topicKey(part).startsWith('mien ve ')) return [part];
        const attribution=part.indexOf(' theo ');
        return attribution<0 ? [] : [part.slice(attribution+1)];
      }).join(', ');
    }
    return [value,title,date(checked),links && 'Link trực tiếp',links && url].filter(Boolean).join(' · ');
  });
  const prefix=conflict ? 'Các mức '+label+' mâu thuẫn, cần đối chiếu lại' : label[0].toUpperCase()+label.slice(1);
  const text=[prefix,...details,!compare && !sourceOnly && scope!=='visit' && place.cost==null && 'Chưa xác minh giá trọn lượt.'].filter(Boolean).join(' · ');
  const single=rows.length===1 && !conflict && rows[0];
  return {text,amount:single ? single.amount : undefined,unit:single && ['visit','ticket'].includes(scope) ? single.unit : undefined,
    evidenceRef:{...evidenceRef,sourceId:rows.length===1?rows[0].url:undefined,
    checkedOn:rows.length===1?rows[0].checked:undefined,status:conflict?'conflict':'referenced'}};
}

// Strip the resolved name before looking for attributes ("Quốc gia",
// "Workshop" or "Coffee" can all be part of a place name).
function subjectText(message,place) {
  const text=withoutNames(topicKey(message),[place]);
  if (!place.address) return text.trim();
  const address=street(place.address);
  return street(text).replace(address,' ').replace(address.replace(/^\d+\s+/,''),' ').trim();
}

// Only reuse an earlier source (or fall back to the map) for a generic
// request. Unrecognized qualifiers must not be discarded.
const referenceWords=new Set(('cho toi minh ban gui dua giup xin hoi xem lay lai con cua o dau nao tu den la ra sao vay nhe nhi a khong '+
  'ten dia diem dia chi noi cho quan chi nhanh co so ben the muc thu so dau tien cuoi cung nhat nhi hai ba tu bon nam sau bay tam chin muoi '+
  'luot ghe trong tren lich cap vua so sanh ket qua moi nay do kia day ay da duoc vua roi '+
  'thong tin link url duong dan nguon loai thuoc gi trang bai bao chinh thuc truc tiep doi chieu ngay thang khi luc may xac minh '+
  'ban do openstreetmap xem lai co phai quan nao cua hang ca phe phuong an').split(' '));

export function branchEvidence(place,message,intent,previous,workshop=false,catalog=[place],allowLinks=true) {
  const question=readQuestion(message);
  const links=allowLinks && question.links;
  message=question.original;
  const text=subjectText(message,place);
  if (!text && question.excluded) return {reply:'Bạn muốn hỏi thông tin nào?'};
  const last=previous?.placeId===place.id ? previous : undefined;
  const prior=last?.kind==='search' ? last.direct : last;
  const answer=(body,evidenceRef)=>({reply:branchLabel(place)+' · '+body,body,evidenceRef});
  const missing=(label,kind)=>answer('Chưa có nguồn xác minh '+label+' tại chi nhánh này.',
    {placeId:place.id,kind,status:'unknown',label});
  const search=/\b(?:tim kiem|tiktok|threads)\b/.test(text);
  if (search && last?.kind==='search' && /\b(?:loai|ngay|doi chieu|kiem tra|xac minh)\b/.test(text) &&
      !/\b(?:gia|ve vao|truc tiep|bai viet)\b/.test(text))
    return answer('Đây là truy vấn tìm kiếm, chưa xác minh kết quả và không có ngày đối chiếu.',last);
  if (search && place.explore) {
    if (text.includes('chinh thuc') && /\b(?:threads|tiktok)\b/.test(text)) {
      const platform=text.includes('threads') ? 'Threads' : 'TikTok';
      return missing('bài đăng '+platform+' chính thức'+
        (/\b(?:dien|nhac)\b/.test(text) ? ' về lịch diễn' : ''),'social');
    }
    if (text.includes('truc tiep') || text.includes('chinh thuc') || /\b(?:khong|khoi|dung) (?:gui|dua|tim)\b/.test(text))
      return answer('Bạn cần URL trực tiếp của nguồn hay link tìm kiếm?',prior);
    if (!links) return answer('Liên kết tìm kiếm không phải nguồn trực tiếp và không có ngày đối chiếu.',last);
    const searches=exploreSearchLinks(place).filter(l=>!/\b(?:tiktok|threads)\b/.test(text) ||
      text.includes(topicKey(l.title).split(' ').at(-1)));
    return answer(['Link tìm kiếm, kết quả chưa xác minh. Đây không phải nguồn trực tiếp.',
      ...searches.map(l=>l.title+' · '+l.url)].join('\n'),
      {placeId:place.id,kind:'search',status:'unverified',direct:prior});
  }
  const {attributes:requested,hours,address,map}=readFields(text,catalog);
  const units=priceScopes(subjectText(priceText(message),place));
  const price=asksAmount(text) || /\b(?:gia|chi phi|bao nhieu tien)\b/.test(text) || units.includes('ticket') ||
    units.length && /\b(?:bao nhieu|don vi)\b/.test(text);
  const features=place.explore?.features ?? [];
  const continuation=!map && !address && !hours && !requested.length && !units.length && !price;
  if (continuation && last?.kind==='search' && !text.includes('truc tiep'))
    return answer('Đó là link tìm kiếm. Kết quả chưa xác minh và không có ngày đối chiếu.',last);
  if (continuation && intent!=='detail' && place.explore && text.split(' ').some(word=>word && !referenceWords.has(word) && !/^\d+$/.test(word)))
    return answer('Bạn muốn hỏi nguồn cho thông tin nào, ở chi nhánh nào?');
  const parts=[];
  let ref;
  if (hours && (map || intent!=='source' || requested.length || price)) {
    parts.push(hoursSummary(place));
    if (/\b(?:chac|bao dam|dam bao)\b/.test(text) && place.explore?.fields?.hours==='advisory')
      parts.push('Chưa xác nhận quán mở vào giờ bạn hỏi.');
    ref={placeId:place.id,kind:'hours'};
  }
  if (requested.length && place.explore && (intent==='detail' || map || hours || price || requested.length>1 || requested[0].tag)) {
    const summary=featureSummary(place,requested,{links:links && intent==='source' && !map && !price});
    parts.push(summary.text);
    ref=summary.evidenceRef;
  }
  if (price || continuation && prior?.kind==='price' || units.includes(prior?.scope)) {
    const previousUnit=intent==='source' && prior?.kind==='price' && prior.scope;
    if (!units.length && !previousUnit && !workshop) {
      const available=Object.keys(scopes).filter(unit=>priceRows(place,unit).length);
      if (available.length>1) return answer('Bạn muốn hỏi giá món, vé, workshop hay giá trọn lượt?');
      if (available.length===1) units.push(available[0]);
    }
    if (units.length>1 && (/\b(?:hay|hoac)\b/.test(text) || !/\b(?:va|con|voi|lan|tung)\b/.test(text)))
      return answer('Bạn muốn hỏi giá món, vé, workshop hay giá trọn lượt?');
    if (!units.length) units.push(previousUnit || (workshop ? 'workshop' :
      place.ticket || place.explore?.reference ? 'ticket' : 'visit'));
    // The amount can be requested before the citation, or in a separate
    // clause. A price mentioned only as the subject of a link is not a quote.
    const citation=text.search(/\b(?:nguon|link|url|duong dan|doi chieu|trang nao)\b/);
    const amount=text.search(/\b(?:gia|chi phi)\b/);
    const wantsAmount=asksAmount(text) || /\b(?:bao nhieu|may tien|muc gia|muc ve|(?:can|hoi|xem|va|kem) gia)\b/.test(text) ||
      amount>=0 && (citation<0 || amount<citation);
    const sourceOnly=intent==='source' && !wantsAmount;
    for (const unit of units) {
      if (unit==='ticket' && /\b(?:dem|tour)\b/.test(text)) {
        const label=text.includes('dem') ? 'giá tour đêm' : 'giá tour';
        parts.push('Vé chuẩn ban ngày không xác nhận '+label+'. Chưa có nguồn xác minh '+label+'.');
        ref={placeId:place.id,kind:'tour',status:'unknown',label};
        continue;
      }
      const result=priceDetails(place,unit,prior?.scope===unit && intent==='source' ? prior : undefined,
        {sourceOnly,compare:units.length>1,links,international:text.includes('quoc te')});
      parts.push(result.text);
      ref=result.evidenceRef;
      if (ref.status==='conflict' && asksAmount(text))
        parts.push('Chưa thể xác nhận chi phí theo mức bạn hỏi.');
      if (ref.status==='unknown') {
        if (unit==='visit' && asksAmount(text) && /\b(?:duoi|toi da|khong qua)\b/.test(text))
          parts.push('Chưa thể xác nhận chi phí trong mức bạn hỏi.');
        if (unit==='visit' && (prior?.scope==='ticket' || place.ticket || place.explore?.reference))
          parts.push('Vé chỉ là một khoản, chưa đủ căn cứ xác nhận tổng chi phí mỗi người.');
        if (unit==='dish' && /\b(?:don vi|suat|bat)\b/.test(text)) {
          const measure=/\bsuat\b/.test(text) ? 'suất' : /\bbat\b/.test(text) ? 'bát' : 'được hỏi';
          const incomplete=place.topicEvidence?.some(f=>{
            if (f.kind!=='topic' || f.basis!=='offer' || !matchesTopic(text,f.label)) return false;
            const note=sourceAt(place,f.sourceUrl)?.note;
            return matchesTopic(note,f.label) && /\d\s*(?:₫|VND)(?!\s*\/)/iu.test(note);
          });
          parts[parts.length-1]=incomplete ? 'Nguồn ghi số tiền nhưng thiếu đơn vị, chưa xác nhận giá theo '+measure+'.' :
            'Chưa có nguồn xác minh giá món theo đơn vị '+measure+'.';
        }
        if (text.includes('mien phi')) parts.push('Thiếu giá không có nghĩa là miễn phí.');
      }
    }
    if (units.length>1 || hours || requested.length) ref={placeId:place.id,kind:'multiple'};
  }
  if ((intent==='detail' || !links) && address && !map && !parts.length)
    return answer(place.address ? 'Địa chỉ theo bản đồ.' : 'Chưa xác minh địa chỉ.',
      {placeId:place.id,kind:'address',status:place.address?'known':'unknown'});
  if (intent==='detail' && !map && !parts.length) return;
  if (parts.length && !map) return answer(parts.join(' · '),ref);
  if (continuation && prior?.kind==='multiple') return answer('Bạn muốn kiểm tra nguồn của thông tin nào?');
  if (!place.explore) return;
  if (continuation && prior?.status==='unknown') return missing(prior.label ?? 'thông tin này',prior.kind);
  const saved=continuation && prior;
  const attribute=!map && requested[0];
  const matches=features.filter(f=>f.kind!=='suggestion' && (attribute ? f.id===attribute.id :
    saved?.label && f.label===saved.label && f.url===saved.sourceId));
  if (matches.length>1) return answer('Có nhiều nguồn cho đặc điểm này. Bạn muốn xem loại nguồn nào?');
  const [fact]=matches;
  if (fact) {
    const source=sourceAt(place,fact.url);
    if (!source || !basis[fact.kind] || saved?.basis && saved.basis!==fact.kind && saved.kind==='feature') return missing(fact.label,'feature');
    const checked=fact.checkedOn ?? source.checkedOn;
    const body=[fact.label,basis[fact.kind],new URL(fact.url).hostname,fact.note && !/https?:\/\//i.test(fact.note) && fact.note,date(checked),
      text.includes('chinh thuc') && 'Chưa xác nhận đây là trang chính thức của cơ sở.',
      text.includes('hop lam viec') && 'Chưa xác nhận còn chỗ hoặc đủ yên tĩnh khi bạn đến.',
      links && 'Link trực tiếp',links && fact.url].filter(Boolean).join(' · ');
    return answer(body,{placeId:place.id,kind:'feature',label:fact.label,sourceId:fact.url,
      checkedOn:checked,basis:fact.kind,status:'referenced'});
  }
  if (!map && (attribute || saved?.label || units.length || /\b(?:khong gian|cho ngoi|tien ich|wifi|wi fi|mon|dich vu|co ban)\b/.test(text)))
    return missing(attribute?.label ?? saved?.label ?? 'đặc điểm này','feature');
  // A generic source can identify a branch. It cannot establish an
  // unspecified amenity, an opening time or an offering.
  if (!map && (hours || saved?.kind==='hours')) {
    const evidence=place.sandboxEvidence?.find(f=>f.field==='hours' && f.status==='verified' && sourceAt(place,f.url));
    if (!evidence || saved?.sourceId && saved.sourceId!==evidence.url || !place.hours?.some(h=>h.start+'-'+h.end===evidence.value)) return missing('giờ mở cửa','hours');
    return answer(['Giờ mở cửa tham khảo',evidence.value,date(evidence.verifiedAt?.slice(0,10)),
      links && 'Link trực tiếp',links && evidence.url].filter(Boolean).join(' · '),{placeId:place.id,kind:'hours',sourceId:evidence.url,status:'referenced'});
  }

  const url=place.explore.url;
  const source=sourceAt(place,url);
  if (!source?.coverage || saved?.sourceId && saved.sourceId!==url ||
      (address || saved?.kind==='address') && place.explore.fields?.address!=='observed')
    return missing('thông tin này','map');
  const first=saved?.kind!=='map' && !/\b(?:moi|chi) (?:link|ghim|url|duong dan)\b/.test(text);
  const showDate=first || /\b(?:ngay|khi nao|doi chieu|xac minh)\b/.test(text);
  return answer([...parts,source.title,first && source.coverage,showDate && date(source.checkedOn),
    showDate && /^Dữ liệu bản đồ \d{4}-\d{2}-\d{2}$/.test(source.note) && source.note,
    text.includes('chinh thuc') ? 'Nguồn bản đồ, chưa xác nhận trang chính thức của cơ sở.' : 'Nguồn bản đồ',links && 'Link trực tiếp',links && url].filter(Boolean).join(' · '),
    {placeId:place.id,kind:'map',sourceId:url,status:'referenced'});
}
