import test from 'node:test';
import assert from 'node:assert/strict';
import { vietnamese, routeChat } from '../public/chat-routing.js';
import { buildConversationContext } from '../public/conversation-memory.js';
import { agentWindow } from '../public/agent-schedule.js';

const memory = { placeId:'p', visitId:'v', pending:'choose', order:{ ids:['p','q'] }, undoId:'u' };
const groups = {
  local: ['Chọn 2','chon 1','Mục thứ hai','Hủy','Hoàn tác','undo','Giá thế nào?','Nguồn thông tin ở đâu?',
    'Bạn lấy thông tin này từ đâu?', 'Quán này có bán phở không?', 'Áp dụng phương án đó','Đưa vào nháp nhé',
    'Thêm vào lịch luôn đi','Dời café sang 10 giờ','Bỏ điểm cuối','Lùi lịch nửa tiếng','Quán lúc nãy thì sao?',
    'Quay lại phương án đầu tiên','Chỗ hiện tại là chỗ nào?', 'Nguồn đó là của quán à?'],
  llm_intent:['Mai mình muốn đi chơi quanh phố cổ','Tôi muốn dẫn bạn đi ăn rồi đi xem phim','So sánh hai quán',
    'Không đổi café, chỉ đổi chỗ ăn','Giữ quán này nhưng đừng thêm vội','Bỏ bữa tối, còn hoạt động giữ nguyên',
    'Tôi không muốn ăn phở, tìm món khác gần đây','Tôi đổi ý rồi','cho toi quan cf dep dep','minh mun di choy',
    'Còn món vừa nói thì sao?','Thế còn chỗ trước nữa?','Tôi muốn đổi mỗi bữa ăn thôi','Lập lịch hai ngày',
    'Đi date gần hồ','Đi ăn và ngắm phố','Tìm góc yên tĩnh 200k/người','pho co hay pho bo'],
  clarify:['500k cho cả hai người','một triệu cho cả nhóm'],
};
for (const [route,cases] of Object.entries(groups)) for (const msg of cases)
  test(route+' · '+msg,()=>assert.equal(routeChat(msg,memory).route,route));
for (const msg of ['Đừng thêm vào lịch','Tôi chưa muốn thêm','Không cần đổi quán nữa','Chưa cần xóa đâu',
  'Khoan, giữ nguyên như cũ','Nếu đổi sang quán khác thì sao?','Bạn có thể dời sang 15h không?',
  'Thử cho tôi xem nếu bỏ điểm cuối','Tôi chỉ hỏi thôi','Không phải quán này, quán trước cơ.',
  'Đưa vào nháp nhé?', 'Nếu áp dụng thì sao?', 'Có thể bỏ điểm cuối không?', 'Đừng áp dụng phương án đó'])
  test('read only · '+msg,()=>assert.equal(routeChat(msg,memory).writeEligible,false));
for (const [msg,value] of Object.entries({'10h':600,'10 giờ':600,'10:00':600,'mười giờ':600,'10h30':630,
  'mười giờ rưỡi':630,'Hai giờ chiều':840,'Bảy giờ tối':1140,'Sau ba giờ chiều':900,'Trước 19h':1140}))
  test('time · '+msg,()=>assert.equal(vietnamese(msg).times[0].minutes,value));
for (const [msg,value] of Object.entries({'200k':200000,'200 nghìn':200000,'hai trăm nghìn':200000,
  '1 triệu':1000000,'một triệu rưỡi':1500000}))
  test('money · '+msg,()=>assert.deepEqual(vietnamese(msg).budget.amounts,[value]));
test('units and time ranges remain distinct',()=>{
  assert.equal(vietnamese('200–300k/người').budget.minimum,200000);
  assert.equal(vietnamese('500k cho cả hai người').budget.unit,'group');
  assert.equal(vietnamese('tầm mười giờ').times[0].kind,'flexible');
  assert.equal(vietnamese('trong 2 giờ').times[0].kind,'duration');
  assert.equal(vietnamese('muộn hơn nửa tiếng').offset,30);
  assert.equal(vietnamese('sớm hơn 15 phút').offset,-15);
  assert.deepEqual(vietnamese('Trong khoảng 14h đến 15h').times.map(t=>t.minutes),[840,900]);
  assert.equal(agentWindow('trước 19h',0,{start:480,end:1380}).end,1140);
});
test('sensitive context and unrelated turns are excluded, distinct units survive',()=>{
  const agent={tripId:'t',requestId:'r',constraints:['person','group'].map(unit=>({field:'budget',unit,value:200000}))};
  const messages=['một','hai','ba','bốn','Bearer abc'].map(text=>({text,author:'you',requestId:'r'}));
  messages.push({author:'you',text:'other',requestId:'x'});
  const ctx=buildConversationContext({id:'t',conversation:{agent,messages}},'Giá?');
  assert.deepEqual(ctx.recentTurns,['ba','bốn']);
  assert.deepEqual(ctx.activeConstraints.map(c=>c.unit),['person','group']);
});
test('missing target, unavailable model and Unicode',()=>{
  assert.equal(routeChat('Dời quán này sang 14h').route,'clarify');
  assert.equal(routeChat('So sánh quán',{}, {available:false}).route,'fallback');
  for(const pair of ['phố phở','bạn bán bàn','đổi dời','ăn an','đồ độ','giờ giơ','đặt đất','đằng đăng']){
    const words=pair.split(' ');
    assert.deepEqual(words.map(w=>vietnamese(w.normalize('NFD')).normalized),words);
  }
});

test('chính thức is not chín + h', () => {
  const message = 'Đây có phải trang chính thức không?';
  assert.equal(vietnamese(message).parsed, message);
  assert.equal(routeChat(message, memory).reason, 'inquiry');
});
