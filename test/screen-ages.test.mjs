// 社家署檢核表的抓取清單：依月齡回推生日，任何一天去問都要落在 13 個年齡層各一次。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf-8'));

test('檢核表抓取：不管哪天跑，13 層都問得到、不重複', () => {
  const src = read('../research/scripts/sources.json').sources.find((s) => s.id === 'screen_checklist');
  const bands = read('../src/data/age.json').sfaa;
  assert.equal(src.posts.length, 13);
  const out = JSON.parse(execFileSync('python3', ['-c', `
import sys, json, datetime
sys.path.insert(0, 'research/scripts')
from sync import resolve
posts = json.loads(sys.argv[1])
print(json.dumps([[d, [resolve(p['data'], datetime.date.fromisoformat(d))['birthDt'] for p in posts]] for d in ('2026-12-28', '2027-03-01', '2028-02-29', '2029-08-31')]))
`, JSON.stringify(src.posts)], { cwd: new URL('..', import.meta.url), encoding: 'utf-8' }));
  for (const [day, births] of out) {
    const hit = births.map((b) => {
      const [y, m, d] = b.split('/').map(Number), [Y, M, D] = day.split('-').map(Number);
      const age = (Y - y) * 12 + (M - m) + (D - d) / 30;
      return bands.filter((x) => age > x.month_min + 0.2 && age < x.month_max - 0.2).map((x) => x.key).join();
    });
    assert.deepEqual(hit, bands.map((x) => x.key), day);
  }
});
