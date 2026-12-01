import assert from 'node:assert/strict';
import test from 'node:test';
import { createLibraryGeocoder, matchLibraryLocation } from '../library-geocoder.mjs';

const name = 'Drop In Café & Bistro';
const address = '38 Quán Sứ, Hoàn Kiếm, Hà Nội, Việt Nam';
const located = {
  name: 'Drop In Cafe & Bistro',
  osm_id: 12345,
  osm_type: 'node',
  lat: '21.0284461',
  lon: '105.8463531',
  address: { house_number: '38', road: 'Phố Quán Sứ', city: 'Thành phố Hà Nội', country_code: 'vn' },
};
const expected = { lat: 21.0284461, lon: 105.8463531, url: 'https://www.openstreetmap.org/node/12345' };

test('chỉ chọn duy nhất một địa điểm có tên, số nhà, phố và thành phố khớp', () => {
  const otherBranch = { ...located, osm_id: 555, address: { ...located.address, road: 'Phùng Hưng' } };
  const street = { ...located, name: 'Phố Quán Sứ', address: { ...located.address, house_number: undefined } };
  assert.deepEqual(matchLibraryLocation([otherBranch, street, located], name, address), expected);
  assert.equal(matchLibraryLocation([street], name, address), null);
  assert.equal(matchLibraryLocation([located, { ...located, osm_id: 777 }], name, address), null);
  assert.equal(matchLibraryLocation([located], name, 'Quán Sứ, Hà Nội'), null);
  assert.equal(matchLibraryLocation([located], name, '38A Quán Sứ, Hà Nội'), null);
});

test('máy tra gộp truy vấn trùng, báo lỗi HTTP và cho thử lại', async () => {
  let requests = 0;
  const find = createLibraryGeocoder('https://example.invalid/search', async (url) => {
    requests++;
    assert.equal(url.searchParams.get('q'), `${name}, ${address}`);
    if (requests === 1) return new Response('', { status: 503 });
    return Response.json([located]);
  });
  assert.equal(await find(name, 'Quán Sứ, Hà Nội'), null);
  assert.equal(requests, 0);
  await assert.rejects(find(name, address), /không phản hồi/);
  assert.deepEqual(await Promise.all([find(name, address), find(name, address)]), [expected, expected]);
  assert.deepEqual(await find(name, address), expected);
  assert.equal(requests, 2);
});
