// 產生 dist/sitemap-bing.xml：主 sitemap（給 Google）＋只對 Google noindex 的頁（meta googlebot）。
//
// 2026-12-07 用戶決定：收斂類的 noindex 改成只對 Google，Bing／Yahoo／ChatGPT 照常收錄（見
// src/lib/placepages.mjs 的 GOOGLE_ONLY_REASONS）。主 sitemap 仍不放這些頁（Google 會報「已提交的網址
// 標示為 noindex」），另外給 Bing 一份完整的。這份不寫進 robots.txt（Google 也讀 robots.txt），
// 只在 Bing Webmaster 提交（seo-ops/bin/bing-webmaster.mjs --submit-sitemap）。
//
// 做法：直接掃 dist，帶 meta googlebot noindex、且沒有 meta robots noindex 的頁就加進去，
// 跟頁面模板實際輸出的東西對齊，不另外重算一次規則。超過 45,000 個網址時分檔並產生 sitemap-bing.xml 索引。
// 建置後跑（package.json build，lastmod 帳更新之後）。用法：node scripts/sitemap-bing.mjs [dist]
import { readFileSync, writeFileSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { lastmodFor } from '../src/lib/lastmod.mjs';

const DIST = process.argv[2] || 'dist';
const SITE = 'https://bansik.tw';
const PER_FILE = 45000;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// 主 sitemap 的網址與 lastmod（@astrojs/sitemap 的 sitemap-0.xml、sitemap-1.xml…）
const urls = new Map();
for (const f of readdirSync(DIST).filter((n) => /^sitemap-\d+\.xml$/.test(n)).sort()) {
  const xml = readFileSync(join(DIST, f), 'utf-8');
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = unesc(/<loc>\s*([^<\s]+)\s*<\/loc>/.exec(m[1])?.[1] ?? '');
    if (loc) urls.set(loc, /<lastmod>\s*([^<\s]+)\s*<\/lastmod>/.exec(m[1])?.[1] ?? '');
  }
}
const mainCount = urls.size;

function* pages(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* pages(p);
    else if (name === 'index.html') yield p;
  }
}
const metaNoindex = (html, name) => (html.match(new RegExp(`<meta[^>]+name=["']?${name}["']?[^>]*>`, 'gi')) || [])
  .some((m) => /content=["'][^"']*\b(noindex|none)\b/i.test(m));

let extra = 0;
for (const file of pages(DIST)) {
  const html = readFileSync(file, 'utf-8');
  if (!metaNoindex(html, 'googlebot') || metaNoindex(html, 'robots')) continue;
  const path = `/${file.slice(DIST.length + 1, -'index.html'.length)}`.normalize('NFC');
  const loc = SITE + encodeURI(path);
  if (urls.has(loc)) continue;
  urls.set(loc, lastmodFor(path, html) || '');
  extra++;
}

for (const f of readdirSync(DIST).filter((n) => /^sitemap-bing(-\d+)?\.xml$/.test(n))) unlinkSync(join(DIST, f));
const entries = [...urls].sort(([a], [b]) => a.localeCompare(b));
const urlset = (list) => '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + list.map(([u, d]) => `<url><loc>${esc(u)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n') + '\n</urlset>\n';
if (entries.length <= PER_FILE) {
  writeFileSync(join(DIST, 'sitemap-bing.xml'), urlset(entries));
} else {
  const parts = [];
  for (let i = 0; i * PER_FILE < entries.length; i++) {
    writeFileSync(join(DIST, `sitemap-bing-${i}.xml`), urlset(entries.slice(i * PER_FILE, (i + 1) * PER_FILE)));
    parts.push(`${SITE}/sitemap-bing-${i}.xml`);
  }
  writeFileSync(join(DIST, 'sitemap-bing.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + parts.map((u) => `<sitemap><loc>${u}</loc></sitemap>`).join('\n') + '\n</sitemapindex>\n');
}
console.log(`[sitemap-bing] ${entries.length} 個網址（主 sitemap ${mainCount}＋只對 Google noindex 的頁 ${extra}）`);
