// 機構頁 <title>／description 用的本名：去掉法人別與「(時段)」類註記，其他括號保留。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coreName, titleNames, noindexReason, noindexScope } from '../src/lib/placepages.mjs';

test('去掉開頭法人別與結尾註記（半形、全形括號）', () => {
  assert.equal(coreName('社團法人全腦科學教育協會(時段)'), '全腦科學教育協會');
  assert.equal(coreName('財團法人某某基金會（健保特約、時段）'), '某某基金會');
  assert.equal(coreName('某某發展中心(日間、時段、到宅)'), '某某發展中心');
  assert.equal(coreName('某某協會(114.09.17核可)'), '某某協會');
});

test('區分不同單位的括號保留', () => {
  assert.equal(coreName('高雄市立小港醫院(委託財團法人私立高雄醫學大學經營)'), '高雄市立小港醫院(委託財團法人私立高雄醫學大學經營)');
  assert.equal(coreName('某某中心(西區-到宅)'), '某某中心(西區-到宅)');
  assert.equal(coreName('(三重)活力復健診所'), '(三重)活力復健診所');
});

test('去完太短就用原名', () => {
  assert.equal(coreName('財團法人'), '財團法人');
  assert.equal(coreName('(時段)'), '(時段)');
});

test('同縣市去掉註記後撞名，兩家都用全名', () => {
  const c = { entities: [
    { entity_key: 'a', name: '某某中心(日間)' },
    { entity_key: 'b', name: '某某中心(時段)' },
    { entity_key: 'c', name: '社團法人甲協會(時段)' },
    { entity_key: 'd', name: '乙協會(時段)' },
    { entity_key: 'e', name: '乙協會' },
  ] };
  const m = titleNames(c);
  assert.equal(m.get('a'), '某某中心(日間)');
  assert.equal(m.get('b'), '某某中心(時段)');
  assert.equal(m.get('c'), '甲協會');
  assert.equal(m.get('d'), '乙協會(時段)');
  assert.equal(m.get('e'), '乙協會');
});

test('noindex：門牌去空白、認國字；療育提供者沒門牌但有行政區照樣收錄', () => {
  const base = { tel: '03-1234567', district: '平鎮區', sfaa: [{ area: '平鎮區' }] };
  assert.equal(noindexReason({ ...base, name: '某某復健科診所', cats: '療育-醫療單位', address: '桃園市平鎮區某路 49 號' }), null);
  assert.equal(noindexReason({ ...base, name: '某某醫院', cats: '聯合評估中心', address: '台中市北區育德路二號' }), null);
  assert.equal(noindexReason({ ...base, name: '某協會社區療育據點', cats: '社區療育據點', address: '南投縣埔里鎮行動式服務' }), null);
  assert.equal(noindexReason({ ...base, name: '某國小', cats: '療育-教育單位', address: '某縣某鄉無' }), '地址沒有門牌號碼');
  assert.equal(noindexReason({ ...base, name: '某婦產科診所', cats: '兒童發展篩檢院所', address: '某市某路1號' }), '只列在篩檢名單上的一般診所');
  assert.equal(noindexReason({ ...base, district: '', name: '某治療所', cats: '療育-醫療單位', address: '無' }), '地址沒有門牌號碼');
});

test('noindex：2026-11-01 方案 A，只收錄療育類機構', () => {
  const base = { district: '某區', tel: '04-12345678', address: '某市某路1號', sfaa: [{ content: '語言治療' }] };
  assert.equal(noindexReason({ ...base, name: '某語言治療所', cats: '療育-醫療單位' }), null);
  assert.equal(noindexReason({ ...base, name: '某心理諮商所', cats: '療育-醫療單位' }), null);
  assert.equal(noindexReason({ ...base, name: '某某醫院', cats: '兒童發展篩檢院所;療育-醫療單位;聯合評估中心' }), null);
  assert.equal(noindexReason({ ...base, name: '某協會', cats: '社區療育據點' }), null);
  assert.equal(noindexReason({ ...base, name: '某小兒科診所', cats: '兒童發展篩檢院所' }), '篩檢診所或小兒科（只收錄療育類機構）');
  assert.equal(noindexReason({ ...base, name: '某某醫院(健保特約)', cats: '療育-醫療單位' }), '篩檢診所或小兒科（只收錄療育類機構）');
  assert.equal(noindexReason({ ...base, name: '某縣兒童發展通報轉介中心', cats: '通報轉介中心' }), '非療育類機構（只收錄療育類機構）');
});

test('noindex：2026-11-15 療育類機構要有社家署服務內容，或是聯評／評估醫院類', () => {
  const base = { district: '某區', tel: '04-12345678', address: '某市某路1號' };
  const NO_SFAA = '沒有社家署登記的服務內容（只有名稱、類型、地址、電話）';
  // 只有名稱、類型、地址、電話
  assert.equal(noindexReason({ ...base, name: '某語言治療所', cats: '療育-醫療單位' }), NO_SFAA);
  assert.equal(noindexReason({ ...base, name: '某協會', cats: '社區療育據點', sfaa: [] }), NO_SFAA);
  // 只有更新日期、或服務內容只是郵遞區號加行政區，不算
  assert.equal(noindexReason({ ...base, name: '某語言治療所', cats: '療育-醫療單位', sfaa: [{ updated: '113/01/01' }] }), NO_SFAA);
  assert.equal(noindexReason({ ...base, name: '某語言治療所', cats: '療育-醫療單位', sfaa: [{ content: '40201臺中市南區' }] }), NO_SFAA);
  // 有服務方式／內容／區域／辦理單位任一項就收錄
  for (const r of [{ mode: '到宅' }, { content: '語言治療' }, { area: '某區' }, { operator: '某基金會' }]) {
    assert.equal(noindexReason({ ...base, name: '某語言治療所', cats: '療育-醫療單位', sfaa: [r] }), null);
  }
  // 聯評中心／評估醫院類沒有社家署資料也收錄
  for (const cat of ['聯合評估中心', '評估醫院', '其他經許可辦理評估之醫院']) {
    assert.equal(noindexReason({ ...base, name: '某某醫院', cats: cat }), null);
  }
});

test('noindex 範圍：2026-12-07 收斂類只對 Google，資料不足類對所有引擎', () => {
  const base = { district: '某區', tel: '04-12345678', address: '某市某路1號' };
  // 收斂（11/01 方案 A、11/15 社家署內容門檻）→ 只對 googlebot
  assert.equal(noindexScope({ ...base, name: '某小兒科診所', cats: '兒童發展篩檢院所' }), 'googlebot');
  assert.equal(noindexScope({ ...base, name: '某縣兒童發展通報轉介中心', cats: '通報轉介中心' }), 'googlebot');
  assert.equal(noindexScope({ ...base, name: '某語言治療所', cats: '療育-醫療單位' }), 'googlebot');
  // 頁面本身沒有可回答的內容 → 所有引擎
  assert.equal(noindexScope({ ...base, district: '', name: '某治療所', cats: '療育-醫療單位', address: '無' }), 'all');
  assert.equal(noindexScope({ ...base, tel: '', name: '某語言治療所', cats: '療育-醫療單位' }), 'all');
  assert.equal(noindexScope({ ...base, name: '某婦產科診所', cats: '兒童發展篩檢院所' }), 'all');
  assert.equal(noindexScope({ ...base, name: '某國小(時段)', cats: '療育-教育單位' }), 'all');
  // 收錄
  assert.equal(noindexScope({ ...base, name: '某某醫院', cats: '聯合評估中心' }), null);
});
