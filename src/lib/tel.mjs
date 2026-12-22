// src/lib/tel.mjs
// 可撥號碼與文字裡的電話、網址。畫面上的字照來源原樣，這裡只決定「點下去撥哪一支」。
//
// 2026-12-22：名錄有二十幾筆市話沒寫區碼（「28217003」），手機直接撥會打不通，
// 撥號時依縣市補上區碼；補助頁的承辦電話與申請網址原本是純文字，手機上點不了。
import { telKey } from './placeredirects.mjs';

// 縣市 → [區碼, 市話碼數]。只有「沒有 0 開頭、碼數剛好符合」才補，其他照原樣。
const AREA = {
  taipei: ['02', 8], new_taipei: ['02', 8], keelung: ['02', 8],
  taoyuan: ['03', 7], hsinchu_city: ['03', 7], hsinchu_county: ['03', 7], yilan: ['03', 7], hualien: ['03', 7],
  miaoli: ['037', 6], taichung: ['04', 8], changhua: ['04', 7], nantou: ['049', 7],
  yunlin: ['05', 7], chiayi_city: ['05', 7], chiayi_county: ['05', 7],
  tainan: ['06', 7], penghu: ['06', 7], kaohsiung: ['07', 7], pingtung: ['08', 7],
  taitung: ['089', 6], kinmen: ['082', 6], lienchiang: ['0836', 5],
};

/** 名錄的電話欄 → 可以撥的號碼；沒有可撥的回空字串。 */
export function dialNumber(tel, code) {
  const d = telKey(String(tel ?? '').replace(/＃/g, '#').replace(/／/g, '/'));
  const a = AREA[code];
  // 後面還黏著分機或第二支號碼（「06-2152607-291」）：只撥第一支
  if (d.startsWith('09') && d.length > 10) return d.slice(0, 10);
  if (a && d.startsWith(a[0]) && d.length > a[0].length + a[1]) return d.slice(0, a[0].length + a[1]);
  if (a && d && !d.startsWith('0') && d.length === a[1]) return a[0] + d;
  return d.length >= 7 ? d : '';
}

const TOKEN = /https?:\/\/[^\s（）()，。；、「」]+|\(0\d{1,3}\)\s?\d{3,4}-?\d{3,4}|(?<![\d-])0\d{1,3}-?\d{3,4}-?\d{2,4}(?!\d)/g;

/** 一段官方文字拆成 [{ text, href?, method? }]：完整電話（有區碼）與網址給連結，其餘原樣。 */
export function linkParts(s) {
  const text = String(s ?? '');
  const out = [];
  let at = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    const url = m[0].startsWith('http');
    out.push(url ? { text: m[0], href: m[0] } : { text: m[0], href: `tel:${m[0].replace(/\D/g, '')}`, method: 'tel' });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/** Google 地圖搜尋：名稱＋地址 */
export const mapUrl = (e) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.name} ${e.address}`)}`;
