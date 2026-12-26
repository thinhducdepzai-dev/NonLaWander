import { topicKey } from './library-topics.js';

const ordinals = { 'dau tien':1, dau:1, nhat:1, nhi:2, hai:2, ba:3, tu:4, bon:4, nam:5, sau:6, bay:7, tam:8, chin:9, muoi:10 };
export function visitPosition(word, count) {
  return word.startsWith('cuoi') ? count : Number(ordinals[word] ?? word);
}

export function ordinalMatches(text) {
  return [...text.matchAll(/\b(?:quan|cho|noi|diem|muc|phuong an|luot(?: ghe)?|lan ghe) (?:dung )?(?:thu )?(dau tien|dau|cuoi(?: cung)?|nhat|nhi|hai|ba|tu|bon|nam|sau|bay|tam|chin|muoi|\d+)\b/gu)];
}

export function ordinalReferences(text) {
  return ordinalMatches(text).map(match=>match[1]);
}

const numbers = ['không','một','hai','ba','bốn','năm','sáu','bảy','tám','chín','mười'];
const number = s => /^\d+$/u.test(s) ? Number(s) : numbers.indexOf(s);
const amount = new RegExp('(?<![\\p{L}\\d])(' + numbers.slice(1).join('|') + '|\\d+)( trăm)?\\s*(nghìn|ngàn|triệu|k)( rưỡi)?(?!\\p{L})','giu');
const hour = new RegExp('(?<![\\p{L}\\d])(' + numbers.slice(1).join('|') + '|\\d{1,2})\\s*(?:giờ|h|:)([0-5]\\d| rưỡi)?(?: (sáng|chiều|tối))?(?![\\p{L}\\d])','giu');

export function vietnamese(original) {
  const normalized = original.normalize('NFC').trim().replace(/\s+/gu,' ');
  const search = topicKey(normalized);
  // Preserve distinctions that disappear in the Library index.
  const intentKey = topicKey(normalized.replace(/(?<!\p{L})(phố|bạn|bàn|đứng|đổi|dời|an|độ|giơ|đất|đằng|đây|đôi|thứ|bộ|những|dụng|dùng|khoảng|chùa)(?!\p{L})/giu,
    word => ({ 'đổi':'doi', 'dời':'move', 'thứ':'thu', 'dụng':'dung' }[word.toLowerCase()] ?? 'vn'+topicKey(word)))).replace(/\bphuong vnan\b/gu, 'phuong an');
  const times = [], money = [];
  const parsed = normalized.replace(hour,(raw,n,m,period,index) => {
    if (!/^\d/u.test(n) && !/giờ/iu.test(raw)) return raw;
    period = period?.toLowerCase();
    let h = number(n.toLowerCase());
    const prefix = topicKey(normalized.slice(0,index));
    if (h > 23 || period && h > 12) return raw;
    if (period && period !== 'sáng' && h < 12) h += 12;
    const minutes = h*60 + (m?.trim().toLowerCase() === 'rưỡi' ? 30 : Number(m || 0));
    const kind = /\b(?:trong|keo dai|muon hon|som hon)\b$/u.test(prefix) && !period ? 'duration'
      : /\btruoc$/u.test(prefix) ? 'before' : /\bsau$/u.test(prefix) ? 'after'
      : /\b(?:tam|khoang)$/u.test(prefix) ? 'flexible' : 'start';
    times.push({ kind, minutes });
    return kind === 'duration' ? minutes+' phút' : h+'h'+(minutes%60 ? String(minutes%60).padStart(2,'0') : '');
  }).replace(amount,(raw,n,hundred,unit,half) => {
    const value = (number(n.toLowerCase())*(hundred ? 100 : 1)+(half ? .5 : 0))*
      (unit.toLowerCase()==='triệu' ? 1000000 : 1000);
    if (!Number.isSafeInteger(value)) return raw;
    money.push(value);
    return value/1000+'k';
  });
  const relative = /\b(muon hon|som hon|lui) (nua tieng|\d+ phut)\b/u.exec(search);
  const min = /(\d+)\s*[–—-]\s*\d+\s*k/iu.exec(normalized);
  const groups = [...search.matchAll(/\b(?:ca |cho |nhom )?(hai|ba|bon|nam|sau|bay|tam|chin|muoi|[1-9]\d*) (?:nguoi|dua)\b/g)];
  const people = groups.length===1 ? visitPosition(groups[0][1],0) : undefined;
  const group = /\b(?:ca (?:hai|nhom|nha|\d+)(?! (?:ngay|hom|tuan|thang)\b)|tong nhom)\b/u.test(search) ||
    groups.some(g=>/^(?:ca|cho|nhom) /.test(g[0]));
  const person = /\b(?:moi|mot|tung) nguoi\b/u.test(search) || /\/\s*người/iu.test(normalized);
  const budget = money.length ? { amounts: money, ...(Number.isSafeInteger(people) && {people}), minimum: min ? Number(min[1])*1000 : undefined,
    unit: group && person ? 'ambiguous' : group ? 'group' : person ? 'person' : null,
    scope: /\b(?:ca chuyen|tong chuyen|toan chuyen)\b/u.test(search) ? 'trip' :
      /\b(?:bua|an trua|an toi)\b/u.test(search) ? 'item' : null } : null;
  return { original, normalized, search, intentKey, parsed, times, budget,
    offset: relative ? (relative[1]==='som hon' ? -1 : 1)*(relative[2]==='nua tieng' ? 30 : parseInt(relative[2],10)) : null };
}

// Classify before generating a plan. A clock, a day or an explicit request to
// fit a visit requires simulation. A normal search has no calendar constraint.
export function exploreIntent(input) {
  const text = input.search.replace(/^(?:(?:thoi|vay|minh doi y|cho minh|cho toi|toi muon|minh muon|hay|vui long) )+/, '');
  if (input.budget || /\b(?:lap lich|xep|them|thay|bo diem|doi diem|doi gio|roi|so sanh|ap dung|xoa|dat cho)\b/.test(text)) return;
  // A replacement request must supply a new required clause. Never interpret
  // dropping a filter as removing a visit or as evidence of absence.
  const reset = /^bo tieu chi (.+?) (?:chi )?can (.+)$/.exec(text);
  if (reset && !input.times.length && !/\b(?:ngay|gio|thu|lich|tru|khong|dung|sang|chieu|toi)\b/.test(text))
    return {browse:true,query:reset[2].replace(/ (?:va )?thich /,' uu tien ')};
  const query = text.replace(/^(?:lich (?:kin|day|ban) (?:thi )?)?(?:van )?xem duoc (?=(?:quan|cho|noi|dia diem) )/,'')
    .replace(/^(?:co (?=(?:quan|noi|cho|dia diem) .*\bnao\b)|chi can )/, '')
    .replace(/^(?:tim kiem|tim|goi y|tham khao|tu van|kham pha|cho (?:to|minh|toi) xem|xem(?= (?:may |cac )?(?:noi|quan|dia diem) )) (?:giup (?:minh|toi) )?(?:(?:may|cac) )?/, '');
  if (query === text && !/^(?:quan ca phe|ca phe|nha hang|bao tang|nghe thuat|cong vien|cho chup anh)\b/.test(text)) return;
  if (/\b(?:gia bao nhieu|dia chi|nguon|mo cua luc|the nao|o dau)\b/.test(query)) return;
  const fit = input.times.length || /\b(?:hom nay|ngay mai|thu (?:hai|ba|tu|nam|sau|bay)|chu nhat|(?:buoi|vao) (?:sang|chieu|toi)|(?:trong|voi|hop|vua) lich|con kip|khung gio|luc \d+)\b/.test(query) ||
    /\d+[./-]\d+/.test(input.normalized);
  return { browse:!fit, query:query.replace(/\bco the (?=doc|xem|ngoi|hoc|lam|chup)/g,'').replace(/ (?:nhe|di|voi|chu)$/, '').replace(/ giup (?:minh|toi)$/, '') };
}

export function asksHours(text) {
  return /\b(?:(?:mo|dong) cua|mo (?:toi|den) (?:may gio|luc nao))\b/.test(text);
}

export function routeChat(message, memory = {}, { available = true, visits = [] } = {}) {
  const input = vietnamese(message);
  const { intentKey: t, normalized, budget } = input;
  const result = (route,reason,writeEligible=false) => ({ route, reason, input, readOnly: question || negative || mixed,
    requiresClarification: route==='clarify', writeEligible });
  const deep = reason => result(available ? 'llm_intent' : 'fallback', reason);
  const question = /[?？]/u.test(normalized) || /\b(?:co the|neu|gia su|lieu|chi hoi|thi sao|duoc khong|xem truoc)\b/u.test(t) || /^thu /u.test(t);
  const negative = /\b(?:dung|khoan|chua (?=muon|can|doi|move|them|bo|xoa|apply)|khong (?:can|muon|doi|move|them|bo|xoa|phai|dat))\b/u.test(t.replace(/\bap dung\b/gu, 'apply'));
  const mixed = /\b(?:nhung|chi doi|con .+ giu|roi (?:di|an|them))\b/u.test(t) || negative && /[,;]/u.test(normalized);
  // Cancel the outstanding request, never a visit or an earlier receipt.
  const cancel = input.search.replace(/^(?:(?:thoi|khoan|(?:minh|toi) doi y) )+/, '').replace(/ (?:di|nhe)$/, '');
  if (!question && /^(?:huy|thoi|dung lai|giu nguyen nhu cu|(?:huy|bo) (?:thao tac|yeu cau|de xuat)(?: vua roi| nay| do)?)$/u.test(cancel))
    return result('local','cancel');
  if (/\bchot\b/.test(input.search) && /\b(?:lich|chuyen|ban nhap)\b/.test(input.search))
    return result('local','confirm_policy');
  if (/\b(?:tong (?:gia|tien|chi phi)|chi phi (?:ca |toan )?chuyen)\b/.test(input.search) &&
      !budget && !/\b(?:tim|xep|them|xoa|doi|move|so sanh|nguon|neu|thay)\b/.test(t))
    return result('local','total_cost');
  if (negative && /\bhoi (?:thu|thoi)\b/u.test(t)) return result('local','negative');
  if (/\bquay lai\b.*\b(?:doi|move|thay)\b/u.test(t)) return deep('multiple_intents');
  if (!question && !negative && /^(?:thoi )?lam nhu cu(?: di)?$/.test(input.search))
    return memory.pending ? result('local','cancel') : result(memory.undoId ? 'local':'clarify','undo',!!memory.undoId);
  if (!question && !negative && (/^giu (?:nguyen )?(hai|ba|\d+) diem dau (?:doi|thay) diem cuoi$/.test(input.search) ||
      /^(?:thay|doi) (?:quan|diem|cho) (?:nay|do|vua them) (?:bang|sang) /.test(input.search) ||
      /^(?:doi|chuyen|lui|bo|xoa) (?:diem|luot ghe|quan) (?:thu |dau|cuoi|vua them)/.test(input.search)))
    return result(visits.length || memory.visitId ? 'local':'clarify','edit',!!(visits.length || memory.visitId));
  if (mixed && !question && negative) {
    const clauses = normalized.split(/[,;]/).map(topicKey).filter(Boolean);
    // A refusal followed by preservation cancels the prior proposal. A positive
    // edit anywhere in the message must still be disambiguated.
    if (clauses.length>1 && clauses.every(s=>/^(?:khong|dung|giu)\b/.test(s)) &&
        !clauses.some(s=>/\b(?:nhung|roi|va|chi|chuyen|them|xoa|thay|bo)\b/.test(s)))
      return result('local','negative');
  }
  if (mixed) return deep('multiple_intents');
  if (negative) return result('local','negative');
  if (/\b(?:so sanh|so voi|doi y|nghi lai)\b/u.test(t)) return deep('comparison_or_change');
  if (budget && !budget.unit && !/\b(?:so sanh|gia|doi|thay|them|xoa)\b/.test(t)) return result('clarify','budget_unit');
  if (budget?.unit === 'group' || budget?.unit === 'ambiguous') return result('clarify','group_budget');
  if (/^(?:thu|xem truoc|cho xem(?! (?:nguon|link))) /u.test(t)) return result('local','consult');
  if (/^(?:hoan tac|undo)(?: giup (?:minh|toi|to))?(?: voi| nhe)?$/u.test(t) && !question) return result(memory.undoId ? 'local':'clarify','undo',!!memory.undoId);
  if (asksHours(t) && /\b(?:som hon|muon hon|tre hon|ben nao|giua|so voi)\b/.test(t))
    return deep('comparison_or_change');
  if (/\b(?:cung (?:cho|quan|noi|dia diem)|trung (?:diem|quan|cho|dia diem))\b/.test(t) &&
      /\b(?:lan|luot|ghe|trung)\b/.test(t) && !input.times.length && !budget &&
      !/\b(?:them|bo|xoa|doi|move|chuyen|thay|tim|nguon|gia)\b/.test(t))
    return result('local','repeat_visits');
  if (question && ordinalReferences(input.search).length && /\b(?:may gio|luc nao|gio nao)\b/.test(t) &&
      !/\b(?:dong|mo|doi|move|chuyen|them|xoa|bo|neu|gia su|nguon|link)\b/.test(t))
    return result('local','visit_time');
  if (/\b(?:nguon|link|tu dau|chinh thuc|doi chieu|trang do|gia the nao|gia bao nhieu|bao nhieu tien|co ban(?! cong)|bai nao|con cho ngoi|hop lam viec)\b/u.test(t) ||
      (!budget && !/\b(?:va|roi|tung cach)\b/.test(t) && (asksHours(t) || /\b(?:chi phi|dia chi|toa do)\b/.test(t))))
    return result(memory.placeId || visits.length===1 || visits.length && ordinalReferences(t).length ? 'local':'clarify','inquiry');
  if (question && /\b(?:doi|move|them|xoa|bo|ap dung|xep|dat|lay|dua|chi hoi)\b/u.test(t)) return result('local','consult');
  const numbered = /^(?:ap dung phuong an (?:thu )?(nhat|hai|ba|[1-9])|chon phuong an (?:thu )?(nhat|hai|ba|[1-9]) de ap dung)(?: nhe)?$/.exec(t);
  if (numbered && !question) {
    const index = visitPosition(numbered[1] ?? numbered[2],0) - 1;
    return { ...result(memory.order?.ids?.[index] ? 'local':'clarify','selection'), adviceIndex:index };
  }
  if (/^(?:chon )?(?:(?:muc|phuong an|quan) )?(?:thu )?(?:\d+|nhat|hai|ba)$/u.test(t))
    return result(memory.pending || memory.order ? 'local':'clarify','selection', !question && !!memory.pending);
  if (/^(?:ap dung|(?:sap )?xep vao|them vao|dua vao|cho .+ vao|lay .+ luon)/u.test(t))
    return result(memory.placeId || memory.order?.ids?.length===1 ? 'local':'clarify','apply',!question && !!memory.placeId);
  if (/\b(?:quan|cho) (?:hien tai|luc nay|thu |dau tien)/u.test(t) || /\bquay lai phuong an\b/u.test(t))
    return result(memory.placeId || memory.order ? 'local':'clarify','reference');
  if (/^(?:doi|move|dich|day|lui|bo|xoa|chuyen|som hon|muon hon) /u.test(t)) {
    const clear = visits.length===1 || !!memory.visitId || visits.length && /\b(?:cuoi|dau tien)\b/u.test(t);
    return result(clear ? 'local':'clarify','edit',Boolean(clear && !question));
  }
  if (/\b(?:goi y|tim|tu van)\b/u.test(t) && !budget && !/\b(?:va|hen ho|roi)\b/u.test(t))
    return result('local','search');
  if (budget || /\b(?:lap lich|hen ho|di choi|di date|va|roi)\b/u.test(t)) return deep('multiple_constraints');
  return deep('unresolved');
}

// A period before an ordered list applies to every stage unless the user
// supplies another one. Do not strip an unrecognized or negative constraint.
export function previewPlan(input) {
  const text = input.search.replace(/ (?:(?:dung|khong) (?:tu )?luu|(?:cho (?:minh|toi) )?xem truoc)(?: nhe)?$/, '');
  const match = /^(?:lap|len|xep) lich (?:tu dau )?(?:giup (?:minh|toi) )?(?:buoi )?(sang|chieu|toi) (.+)$/.exec(text);
  if (!match || input.times.length || input.budget) return;
  const stages = match[2].split(/ (?:roi|sau do|tiep theo|xong) /);
  if (text === input.search && stages.length < 2) return;
  if (stages.length > 3 || stages.some(s=>/\b(?:buoi|vao|sang|chieu|toi|dung|khong|giu|xoa|thay|doi|bo|huy|\d+)\b/.test(s))) return;
  return 'Lập lịch ' + stages.map(s=>'buoi '+match[1]+' '+s).join(' rồi ');
}
