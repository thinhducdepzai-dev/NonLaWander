import test from 'node:test';
import assert from 'node:assert/strict';
import { searchLibraryPlaces } from '../public/data.js';
import { agentSearch } from '../public/agent-schedule.js';

function point(id, name, description, labels = []) {
  return {id, name, category: 'Khám phá', address: '24 Phố Ngọc, Hà Nội', description, duration: 45,
    vibes: labels.map(([id])=>id), explore: {features: labels.map(([id,label])=>({id,label,kind:'site'}))}};
}
const catalog = [
  point('a','Sen đỏ','Quán cà phê · Chỗ ngồi ngoài trời · Wi-Fi',[['family','Gia đình']]),
  point('b','Mây','Quán cà phê',[['indoor','Trong nhà'],['outdoor','Ngoài trời']]),
  point('c','Sen trắng','Phòng tranh · Chỗ ngồi ngoài trời',[['indoor','Trong nhà']]),
];
function check(text, expected) {
  const ids = rows => rows.map(row => row.id);
  assert.deepEqual(ids(searchLibraryPlaces(text, '', catalog)), expected, text);
  assert.deepEqual(ids(agentSearch({text}, catalog, {wardIds:[]}).rows), expected, text);
}

test('Explore and agent intersect sourced details even when a name or category matches', () => {
  check('Đi chơi trong nhà khi trời mưa',['b','c']);
  check('Ca phe co cho ngoi ngoai troi',['a']);
  check('Đi cùng gia đình',['a']);
  check('Gợi ý cà phê có wifi ở phố Ngọc',['a']);
  check('Gợi ý Mây có Wi-Fi',[]);
  check('Cà phê có wifi và bàn bi lắc',[]);
  check('café ngoài trời',['b']);
  check('Chụp ảnh tại quán cà phê',[]);
});
test('Unknown is neither true nor false. Exclude named places but keep soft preferences optional', () => {
  check('cà phê không có wifi',[]);
  check('cà phê không ồn',[]);
  check('cà phê trừ Sen đỏ',['b']);
  check('trong nhà, không phải quán cà phê',['c']);
  check('cà phê, ưu tiên trong nhà',['b','a']);
  check('cà phê hoặc nhà hàng',[]);
  check('cà phê dưới 100k',[]);
});

test('A multiword activity is not filler, a time stays with the schedule checker', () => {
  check('Ăn uống trong nhà',[]);
  check('Trong nhà có ban công',[]);
  check('Cà phê, ưu tiên wifi nhưng bắt buộc có máy in',[]);
  check('Đi chơi khi trời mưa',['b','c']);
  assert.deepEqual(agentSearch({text:'Xếp cà phê trong nhà lúc 14h'},catalog,{}).rows.map(x=>x.id), ['b']);
});

test('Folded Vietnamese keeps a dish separate from a street and a district', () => {
  const street = point('d','Nhà phố xưa','Bảo tàng');
  const dish = point('e','Phở xưa','Nhà hàng');
  for (const q of ['Phở','pho','Tìm phở']) {
    assert.deepEqual(searchLibraryPlaces(q, '', [street,dish]), [dish]);
  }
  assert.deepEqual(searchLibraryPlaces('Phố cổ', '', [street,dish]), []);
  assert.deepEqual(searchLibraryPlaces('phố Ngọc', '', [street,dish]), [street,dish]);
});
