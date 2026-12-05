// 健保署固定服務時段（21 碼看診星期）轉成頁面上的一句話
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hoursText, opensEvening, opensSunday, obsLine } from '../src/lib/view.mjs';

test('週一至週六上午下午、晚上全休', () => {
  assert.equal(hoursText('NNNNNNY' + 'NNNNNNY' + 'YYYYYYY'), '週一至週六上午、下午；週日休診');
});

test('相鄰兩天寫成「週六、週日」，三天以上寫「至」', () => {
  assert.equal(hoursText('NNNNNYY' + 'NNNNNYY' + 'NNNNNYY'), '週一至週五上午、下午、晚上；週六、週日休診');
});

test('不相鄰的同樣時段不併', () => {
  assert.equal(hoursText('NYNYNYY' + 'YYYYYYY' + 'YYYYYYY'),
    '週一上午；週二休診；週三上午；週四休診；週五上午；週六、週日休診');
});

test('格式不對或整週休診回空字串', () => {
  assert.equal(hoursText(''), '');
  assert.equal(hoursText('NNN'), '');
  assert.equal(hoursText('Y'.repeat(21)), '');
});

test('晚上、週日判斷', () => {
  const c = 'NNNNNNN' + 'NNNNNNY' + 'NNNNNYY';
  assert.equal(opensEvening(c), true);
  assert.equal(opensSunday(c), true);
  assert.equal(opensEvening('N'.repeat(14) + 'Y'.repeat(7)), false);
  assert.equal(opensSunday('NNNNNNY'.repeat(3)), false);
});

test('列表那一行：衛生局頁有門診時間時不再補健保時段', () => {
  const obs = [
    { entity_key: 'a', field: 'nhi_hours', value: 'NNNNNNY' + 'NNNNNNY' + 'YYYYYYY' },
    { entity_key: 'b', field: 'nhi_hours', value: 'NNNNNNY' + 'NNNNNNY' + 'YYYYYYY' },
    { entity_key: 'b', field: 'clinic_hours', value: '星期一:下午門診' },
  ];
  assert.equal(obsLine(obs, 'a', ''), '門診：週一至週六上午、下午；週日休診');
  assert.equal(obsLine(obs, 'b', ''), '門診：星期一:下午門診');
  assert.equal(obsLine(obs, 'a', '', false), '');
});
