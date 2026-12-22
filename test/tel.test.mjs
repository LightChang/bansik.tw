import test from 'node:test';
import assert from 'node:assert/strict';
import { dialNumber, linkParts } from '../src/lib/tel.mjs';

test('dialNumber：沒寫區碼的市話依縣市補區碼', () => {
  assert.equal(dialNumber('28217003', 'taipei'), '0228217003');
  assert.equal(dialNumber('24579101分機229', 'keelung'), '0224579101');
  assert.equal(dialNumber('02-28587000', 'taipei'), '0228587000');
  assert.equal(dialNumber('0978-377-320', 'new_taipei'), '0978377320');
});
test('dialNumber：黏著分機或第二支號碼時只撥第一支', () => {
  assert.equal(dialNumber('2792-2705＃9400', 'taipei'), '0227922705');
  assert.equal(dialNumber('04-22139966＃266', 'taichung'), '0422139966');
  assert.equal(dialNumber('06-2152607-291', 'tainan'), '062152607');
  assert.equal(dialNumber('03-43643290958-021211', 'taoyuan'), '034364329');
  assert.equal(dialNumber('0918-600-736       0929-987-786', 'new_taipei'), '0918600736');
});
test('dialNumber：碼數不符或沒有號碼就不硬補', () => {
  assert.equal(dialNumber('1999', 'taipei'), '');
  assert.equal(dialNumber('無', 'tainan'), '');
  assert.equal(dialNumber('28217003', undefined), '28217003');
});
test('linkParts：只連完整電話與網址，文字一字不改', () => {
  for (const s of [
    '1999(外縣市02-27208889)轉6972~6974', '社會處(03)5352386分機502、503；北區及香山區 03-5339762；東區 03-5612920',
    '中正區公所社政課 (02)2463-3341 分機405', '082-318823 分機 62570', '(037)230265', '連江縣政府 0836-25022 分機 313',
    '可線上申辦（https://service.taipei/case-detail/AI021）。', '宜蘭縣政府 03-9328822；個案管理中心 03-9229275', '04-22121058＃1505',
  ]) assert.equal(linkParts(s).map((p) => p.text).join(''), s);
  const h = (s) => linkParts(s).filter((p) => p.href).map((p) => p.href);
  assert.deepEqual(h('1999(外縣市02-27208889)轉6972~6974'), ['tel:0227208889']);
  assert.deepEqual(h('社會處(03)5352386分機502；北區 03-5339762'), ['tel:035352386', 'tel:035339762']);
  assert.deepEqual(h('(02)2463-3341 分機405'), ['tel:0224633341']);
  assert.deepEqual(h('(037)230265'), ['tel:037230265']);
  assert.deepEqual(h('0836-25022 分機 313'), ['tel:083625022']);
  assert.deepEqual(h('082-318823'), ['tel:082318823']);
  assert.deepEqual(h('（https://service.taipei/case-detail/AI021）。'), ['https://service.taipei/case-detail/AI021']);
});
