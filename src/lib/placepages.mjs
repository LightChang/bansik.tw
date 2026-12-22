// 單一機構頁：/changhua/places/<機構名稱>/
//
// 家長在 Google 搜的多半是機構全名（「上巧語言治療所」「予泰心理暨職能聯合治療所」），
// 縣市的全部機構頁一頁列上百家，名稱只是表格裡的一格，搜尋結果很難指到它。
// 所以名錄裡的每一家都給一個自己的網址，網址直接用機構名稱，跟行政區頁用區名同一個風格。
//
// 這個檔不直接讀檔（試點名單用 JSON import），astro.config.mjs（sitemap 過濾）與頁面都會 import。
import { SERVICE_TYPES } from './facets.mjs';
import reindexPilot from '../../data/reindex-pilot-2026-12.json' with { type: 'json' };

/**
 * 2026-12 重新開放收錄的試點機構頁（2026-12-06 用戶決定「補內容後分批開放」）。
 * 名單與挑選依據在 data/reindex-pilot-2026-12.json；對照組同檔，維持 noindex 不動。
 * 試點頁另外多出 PilotExtra.astro 的幾段內容。
 */
const PILOT_KEYS = new Set(reindexPilot.pilot.map((p) => p.entity_key));
export const isReindexPilot = (e) => PILOT_KEYS.has(e.entity_key);
// 試點頁＋對照頁：觀察到 2027-01-06，版面先不加新東西
const STUDY_KEYS = new Set([...reindexPilot.pilot, ...reindexPilot.control].map((p) => p.entity_key));
export const inReindexStudy = (e) => STUDY_KEYS.has(e.entity_key);

/** 名錄類別的白話說明。只描述「這張名單是什麼」，不評價機構本身。 */
export const CAT_TEXT = {
  '聯合評估中心': '兒童發展聯合評估中心（國健署補助）',
  '評估醫院': '經認可辦理兒童發展評估的醫院',
  '其他經許可辦理評估之醫院': '經許可辦理兒童發展評估的醫院',
  '療育-醫療單位': '早期療育醫療單位',
  '療育-教育單位': '早期療育教育單位',
  '社區療育據點': '社區療育據點',
  '早療機構': '早期療育機構',
  '通報轉介中心': '發展遲緩兒童通報轉介中心',
  '個案管理中心': '發展遲緩兒童個案管理中心',
  '兒童發展篩檢院所': '兒童發展篩檢院所',
  '新生兒聽力篩檢院所': '新生兒聽力篩檢院所',
  '新生兒聽力確診醫院': '新生兒聽力確診醫院',
  '服務-教育單位': '學前特教服務單位',
  '其他社福單位': '其他社福單位',
};

export const catList = (e) => (e.cats || e.cat || '').split(';').filter(Boolean);

/**
 * 名稱裡網址不能用的字換掉、空白拿掉。同縣市同名的機構另外加行政區，見 placeSlugs()。
 * 先轉 NFC：名錄有 CJK 相容字（「樂」U+F914 等），Astro 寫出的頁面目錄是 NFC，
 * 連結、sitemap 排除清單若用原字就會指到不存在的網址。
 */
const clean = (s) => s.normalize('NFC').replace(/[/?#%\\]/g, '-').replace(/\s+/g, '');

/**
 * 這個縣市每一家的網址片段：Map(entity_key → slug)。
 * 同名的機構（新北兩家「吳婦產科診所」）後面接行政區；
 * 撞到行政區頁或類型頁的網址也一樣加行政區，免得兩頁搶同一個網址。
 */
export function placeSlugs(c) {
  const reserved = new Set([
    ...Object.keys(c.districts || {}),
    ...SERVICE_TYPES.map((t) => t.slug),
  ]);
  const count = new Map();
  for (const e of c.entities) {
    const s = clean(e.name);
    count.set(s, (count.get(s) || 0) + 1);
  }
  const out = new Map();
  const used = new Set();
  for (const e of c.entities) {
    let s = clean(e.name);
    if (count.get(s) > 1 || reserved.has(s)) s = `${s}-${e.district || '未分區'}`;
    let k = s;
    for (let i = 2; used.has(k); i++) k = `${s}-${i}`;
    used.add(k);
    out.set(e.entity_key, k);
  }
  return out;
}

export const placeUrl = (code, slug) => `/${code}/places/${encodeURIComponent(slug)}/`;

// 只列在兒童發展篩檢或新生兒聽力篩檢名單上的一般診所（婦產科、家醫科、衛生所），
// 頁面上能講的只有「這家可以做篩檢」一件事；名稱裡有兒科的例外，家長會直接搜小兒科。
const SCREEN_ONLY = new Set(['兒童發展篩檢院所', '新生兒聽力篩檢院所']);

/**
 * 要不要讓搜尋引擎收錄。回傳 null＝收錄；字串＝不收錄的理由（頁面註解與檢查用）。
 *
 * 資料只有名錄那幾欄，每家能寫的東西差不多，所以門檻看的是「這一頁對搜尋的人有沒有答案」：
 *   - 地址沒有門牌、或電話不像電話：連最基本的「在哪、怎麼聯絡」都給不出來
 *   - 只列在篩檢名單上的一般診所：跟早療沒有其他關聯，一頁只有一句話
 *   - 學校與幼兒園的療育時段（療育-教育單位）：名稱多是「某某國小(時段)」，
 *     家長不會拿它來搜，收錄了只是佔掉新站的檢索額度
 *   - 2026-11-01 起只收錄療育類機構（isTherapyPlace）：篩檢診所、小兒科與其他單位一律不收錄
 *   - 2026-11-15 起療育類機構還要有社家署登記的服務內容，或是聯評中心／評估醫院類，才收錄
 * 不收錄的頁照樣產生、照樣從清單頁連過去，只是加 noindex 並排除在 sitemap 外。
 * sitemap 排除（astro.config.mjs）與頁面 noindex（PlacePage.astro）都只呼叫這一個函式，判準只有這一處。
 *
 * 2026-10-02 放寬（站主核准）：
 *   - 門牌判斷先去空白、轉半形，也認國字數字：名錄常寫「49 號」「一號」，舊規則誤判成沒有門牌。
 *   - 療育提供者（療育-醫療單位、早療機構、社區療育據點，或名稱有治療所／發展中心／早療／療育）
 *     有行政區就收錄，即使地址是「行動式服務」「未設置據點」：家長搜的是機構名稱本身。
 */
const HOUSE_NO = /[0-9一二三四五六七八九十百零〇]+號/;
const TREATMENT_CATS = new Set(['療育-醫療單位', '早療機構', '社區療育據點']);
export const hasHouseNo = (addr) => HOUSE_NO.test((addr || '').normalize('NFKC').replace(/\s+/g, ''));
export const isTreatmentProvider = (e) => catList(e).some((k) => TREATMENT_CATS.has(k))
  || /治療所|發展中心|早療|療育/.test(e.name);

/**
 * 療育類機構：治療所、早療中心、聯評、復健、諮商（2026-11-01 用戶拍板方案 A 的收錄範圍）。
 * 判準只用名錄類別與名稱，跟類型頁（facets.mjs）同一套：
 *   - 聯合評估中心、評估醫院、其他經許可辦理評估之醫院
 *   - 早療機構、社區療育據點
 *   - 療育類別裡，名稱有治療所／語言・職能・物理・心理治療／心理諮商／諮商／復健的單位
 * 只有名稱是醫院或診所、沒寫出治療類別的療育醫療單位不算（家長搜的是那家診所，頁面講不出療育內容）。
 */
const THERAPY_CATS = /^(聯合評估中心|評估醫院|其他經許可辦理評估之醫院|早療機構|社區療育據點)$/;
const THERAPY_NAME = /治療所|語言治療|職能治療|物理治療|心理治療|諮商|復健/;
const SCREEN_CATS = /篩檢院所|聽力/;
export const isTherapyPlace = (e) => {
  const cats = catList(e);
  return cats.some((k) => THERAPY_CATS.test(k))
    || (cats.some((k) => /療育/.test(k)) && THERAPY_NAME.test(e.name));
};

/**
 * 社家署名錄登記的服務內容（服務方式、服務內容、服務區域、辦理單位）。PlacePage.astro 的
 * 「社家署名錄登記內容」那一段就是印這裡回傳的筆；只有更新日期的筆不算。
 * 「服務內容」偶爾只填了郵遞區號加行政區（「40201臺中市南區」），那不是服務內容，當空白。
 */
const ZIP_ONLY = /^\d{3,6}\S{2,4}[市縣]\S{1,4}[區鄉鎮市]$/;
export const sfaaRecords = (e) => (e.sfaa || [])
  .map((r) => (r.content && ZIP_ONLY.test(r.content.trim()) ? { ...r, content: '' } : r))
  .filter((r) => r.area || r.mode || r.content || r.operator);
const EVAL_CATS = /^(聯合評估中心|評估醫院|其他經許可辦理評估之醫院)$/;
/** 名錄類別裡有評估類（聯合評估中心、評估醫院） */
export const isEvalPlace = (e) => catList(e).some((k) => EVAL_CATS.test(k));

export function noindexReason(e) {
  const cats = catList(e);
  if (!hasHouseNo(e.address) && !(isTreatmentProvider(e) && e.district)) return '地址沒有門牌號碼';
  if ((e.tel || '').replace(/\D/g, '').length < 7) return '沒有可用的電話';
  // 名稱看得出兒童服務的例外（小兒科、兒童、愛兒、婦兒、親子、婦幼、幼安…），家長會拿名稱直接搜；
  // 家醫科本身看不出，但列在兒童發展篩檢名單上就是有做兒童服務，也收錄。
  const childNamed = /兒|親子|幼/.test(e.name)
    || (/家醫|家庭醫學/.test(e.name) && cats.includes('兒童發展篩檢院所'));
  if (cats.every((k) => SCREEN_ONLY.has(k)) && !childNamed) {
    return '只列在篩檢名單上的一般診所';
  }
  if (cats.every((k) => k === '療育-教育單位')) return '學校或幼兒園的療育時段';
  // 2026-12 試點：補了獨有內容（PilotExtra.astro）的篩檢診所／小兒科頁重新收錄，見 isReindexPilot
  if (isReindexPilot(e)) return null;
  // 2026-11-01 用戶拍板（方案 A）：只收錄療育類機構頁，篩檢診所／小兒科與其他單位一律 noindex。
  if (!isTherapyPlace(e)) {
    return cats.some((k) => SCREEN_CATS.test(k)) || /診所|醫院|兒科|婦產|婦幼/.test(e.name)
      ? '篩檢診所或小兒科（只收錄療育類機構）'
      : '非療育類機構（只收錄療育類機構）';
  }
  // 2026-11-15 用戶拍板（Google 2026 年 11 月核心更新期間，降低彙整型薄頁的比例）：
  // 療育類機構頁也要有名錄以外的內容才收錄——社家署名錄有登記服務內容（sfaaRecords），
  // 或是聯合評估中心／評估醫院類（頁面有國健署名單與評估流程可講）。
  // 只有名稱、類型、地址、電話的頁，跟縣市名單裡那一列沒有差別，改 noindex。
  if (!catList(e).some((k) => EVAL_CATS.test(k)) && !sfaaRecords(e).length) {
    return '沒有社家署登記的服務內容（只有名稱、類型、地址、電話）';
  }
  return null;
}

/**
 * 2026-12-07 用戶當面決定（bansik.tw 與另一站同步）：11/01、11/15 兩次「收斂」只是為了 Google
 * 核心更新降低薄頁比例，不是頁面本身不該被找到；結果連 Bing／Yahoo／ChatGPT 的收錄一起砍掉，
 * 而這段期間非 Google 的搜尋進站反而是大宗。所以收斂出來的 noindex 改成只對 Google（meta googlebot），
 * 其他引擎照常收錄；對 Google 完全等效，2026-12 試點／對照的判讀不受影響。
 * 下面這幾個理由屬於收斂；其餘理由（沒門牌、沒電話、只在篩檢名單上的一般診所、學校療育時段）
 * 是頁面本身沒有可回答的內容，對所有引擎都 noindex（meta robots）。
 */
export const GOOGLE_ONLY_REASONS = new Set([
  '篩檢診所或小兒科（只收錄療育類機構）',
  '非療育類機構（只收錄療育類機構）',
  '沒有社家署登記的服務內容（只有名稱、類型、地址、電話）',
]);

/**
 * 頁面的收錄範圍：null＝全部引擎收錄；'googlebot'＝只對 Google noindex；'all'＝所有引擎 noindex。
 * 主 sitemap（給 Google）兩種都排除；sitemap-bing.xml（scripts/sitemap-bing.mjs）只排除 'all'。
 */
export function noindexScope(e) {
  const r = noindexReason(e);
  if (!r) return null;
  return GOOGLE_ONLY_REASONS.has(r) ? 'googlebot' : 'all';
}

/**
 * 標題上的服務關鍵字，照家長的搜尋寫法：「語言治療・早療」「兒童發展評估」。
 * 只用名錄類別與名稱裡已經寫出來的東西，不替機構加它沒登記的服務。
 */
export function serviceWords(e) {
  const cats = catList(e);
  const words = [];
  for (const t of SERVICE_TYPES) {
    if (['screening', 'pediatrics', 'early-intervention'].includes(t.slug)) continue;
    if (t.match(e)) words.push(t.label);
  }
  // 「予泰心理暨職能聯合治療所」這種合寫的名稱，類型頁的比對（要連著寫「職能治療」）抓不到，
  // 標題另外從名稱裡的治療類別字補上。只看名稱裡寫出來的字。
  if (cats.some((k) => /療育/.test(k)) && /治療/.test(e.name)) {
    for (const [re, w] of [[/語言/, '語言治療'], [/職能/, '職能治療'], [/物理/, '物理治療'], [/心理/, '心理治療']]) {
      if (re.test(e.name)) words.push(w);
    }
  }
  if (cats.some((k) => /療育|早療機構/.test(k))) words.push('早療');
  if (cats.some((k) => /通報轉介|個案管理/.test(k))) words.push('早療通報與個案管理');
  if (cats.includes('兒童發展篩檢院所')) words.push('兒童發展篩檢');
  if (cats.some((k) => /新生兒聽力/.test(k))) words.push('新生兒聽力篩檢');
  // 社家署早期療育資源名錄裡的社福單位與學前特教單位，名錄本身就是早療資源
  if (cats.some((k) => k === '其他社福單位' || k === '服務-教育單位')) words.push('早療資源');
  return [...new Set(words)].slice(0, 3);
}

/** schema.org 型別。醫院 → Hospital；醫療類名單 → MedicalClinic；其他 → LocalBusiness */
export function schemaType(e) {
  const cats = catList(e);
  if (/醫院/.test(e.name)) return 'Hospital';
  if (cats.some((k) => /醫療單位|篩檢院所|評估|聽力確診/.test(k)) || /診所|治療所|衛生所/.test(e.name)) {
    return 'MedicalClinic';
  }
  return 'LocalBusiness';
}

// 名錄全名前後常掛著法人別與登記註記：「社團法人全腦科學教育協會(時段)」「財團法人…(日間、時段)」。
// 搜尋結果標題只顯示前二十多個字，家長搜的是中間那段本名，所以 <title> 與 description 把本名放前面。
// 只拿掉「法人別」與「服務型態／健保特約／核可日期」這類註記；委託經營、院區、服務區域等括號
// 是在區分不同單位，一律保留。H1、內文、JSON-LD 仍用名錄全名（站規：不改機構名稱）。
const LEGAL_PREFIX = /^(社團法人|財團法人)(?=.{2,})/;
const NOTE_WORD = '(?:時段|日間|到宅|健保特約|專辦|走動式|\\d{2,3}\\.\\d{1,2}\\.\\d{1,2}核可)';
const TRAILING_NOTE = new RegExp(`\\s*[(（]${NOTE_WORD}(?:[、,，]\\s*${NOTE_WORD})*[)）]\\s*$`);

/** 單一名稱的本名：去掉開頭法人別與結尾註記。去完少於兩個字就回傳原名。 */
export function coreName(name) {
  const s = name.replace(TRAILING_NOTE, '').replace(LEGAL_PREFIX, '').trim();
  return s.length >= 2 ? s : name;
}

/**
 * 這個縣市每一家在標題用的名稱：Map(entity_key → 名稱)。
 * 同縣市兩家去掉註記後同名（「某中心(日間)」與「某中心(時段)」），兩家都改回全名，免得標題重複。
 */
export function titleNames(c) {
  const core = new Map(c.entities.map((e) => [e.entity_key, coreName(e.name)]));
  const count = new Map();
  for (const e of c.entities) {
    const k = core.get(e.entity_key);
    if (k !== e.name) count.set(k, (count.get(k) || 0) + 1);
  }
  const full = new Set(c.entities.map((e) => e.name));
  const out = new Map();
  for (const e of c.entities) {
    const k = core.get(e.entity_key);
    out.set(e.entity_key, k === e.name || (count.get(k) === 1 && !full.has(k)) ? k : e.name);
  }
  return out;
}
