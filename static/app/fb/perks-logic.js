// 6.6.6 得獎人專屬模板＋專屬光效（卓倫 12-08）：純函式（沒有 Firebase I/O，前台、測試共用）。
// 規則（rules/build_rules.py「6.6.6」段，常數 rules/wall-constants.json year_titles.perks）：
//   - 持有任何一年「已公開」的該稱號 key（yt/{年}/{我}/{key}）才能用；卡片帶 py＝用哪一年的稱號，規則用它去查。
//   - 只能用在具名卡（匿名、假面會洩漏作者）。
//   - 專屬光效不佔每天 1／7 天 4 的光效格、不扣光點；「同時在動上限」「別人的光效只看靜態」照舊（fx.js）。
//   - 沒手動選模板時，預設套用自己的專屬模板，排在活動預設（千光）前面；兩款都有→正在戴的稱號那款，沒戴→king 優先。管理員不適用。
//   - 撤銷稱號 → 新卡不能選；舊卡畫面改用一般模板、不顯示光效（displayOk）。
// 前台讀得到的 yt 只有已公開的年份（titles.js 只監聽 ytpub 裡的年份，規則也不讓讀），所以這裡看到的稱號都是已公開的。
import { K } from './constants.js';
import * as TL from './titles-logic.js';

const RAW = (K.YEAR_TITLES && K.YEAR_TITLES.perks) || {};
/** [{ k, theme, fx }]，順序＝常數檔順序（king 在前＝預設優先） */
export const PERKS = Object.freeze(Object.entries(RAW).map(([k, p]) => Object.freeze({ k, theme: p.theme, fx: p.fx })));
const BY_THEME = new Map(PERKS.map(p => [p.theme, p.k]));
const BY_FX = new Map(PERKS.map(p => [p.fx, p.k]));
export const PERK_THEMES = new Set(BY_THEME.keys());
export const PERK_FXS = new Set(BY_FX.keys());

// 畫面上的名稱（定稿：創意總監「金銀一對」，命名與文案.md 第 1、2 節；改名只改這裡和 shop/shop-text.js fxNames）
export const PERK_TEXT = Object.freeze({
  king: { tpl: '金冠', fx: '金芒', style: 'crown', title: '感謝之王' },
  collector: { tpl: '銀心', fx: '銀潮', style: 'galaxy', title: '星河之心' },
});
export const PERK_STYLES = Object.freeze(Object.fromEntries(PERKS.map(p => [p.fx, (PERK_TEXT[p.k] || {}).style || p.k])));   // fx g → 光效樣式（fx.js／CSS lx-*）

export const perkOfTheme = (th) => BY_THEME.get(th) || '';
export const perkOfFx = (g) => BY_FX.get(g) || '';
export const isPerkTheme = (th) => BY_THEME.has(th);
export const isPerkFx = (g) => BY_FX.has(g);

/** 某人持有的專屬（key → 年份，新到舊）。yt＝已公開年份的稱號資料 */
export function heldOf(uid, yt) {
  const out = {};
  for (const t of TL.titlesOf(uid, yt)) {
    if (!RAW[t.k]) continue;
    (out[t.k] = out[t.k] || []).push(t.y);
  }
  for (const k of Object.keys(out)) out[k] = [...new Set(out[k])].sort().reverse();
  return out;
}
export const holds = (held, k) => !!(held && Array.isArray(held[k]) && held[k].length);

/**
 * 預設模板（pickAutoTheme 的第 0 順位）。o = { held, main（正在戴的主稱號 {y,k} 或 null）, off（全部隱藏）, isAdmin, anonymous }
 * 回傳 theme 或 null
 */
export function defaultTheme({ held, main = null, off = false, isAdmin = false, anonymous = false } = {}) {
  if (isAdmin || anonymous) return null;
  const ks = PERKS.filter(p => holds(held, p.k));
  if (!ks.length) return null;
  const worn = !off && main && ks.find(p => p.k === main.k);
  return (worn || ks[0]).theme;
}

/**
 * 撰寫區能選的專屬光效（fx-picker 的選項）：[{ g, style, name, k }]
 */
export function fxOptions(held) {
  return PERKS.filter(p => holds(held, p.k)).map(p => ({ g: p.fx, k: p.k, style: PERK_STYLES[p.fx], name: (PERK_TEXT[p.k] || {}).fx || p.fx }));
}

/**
 * 發文時：決定 py（稱號年份）、專屬模板能不能用、專屬光效要不要帶。
 * a = { theme, fx, held, anonymous }
 * 回傳 { py: '2026' | '', error: '' | 'PERK_ANON' | 'PERK_NONE', fxOk: bool（fx 是專屬光效時才有意義）, fxDropped: bool }
 * - 專屬模板：匿名 → PERK_ANON；沒有持有 → PERK_NONE（模板是使用者主動選的，不默默換掉，和小舖模板同一個做法）
 * - 專屬光效：匿名或沒有持有 → 不帶（fxDropped），卡片照樣送出
 * - 模板和光效都是專屬、但沒有共同年份（例如 2026 只有 king、2027 只有 collector）：模板優先，光效不帶
 */
export function planCreate({ theme, fx, held, anonymous = false } = {}) {
  const tk = perkOfTheme(theme), fk = perkOfFx(fx);
  const out = { py: '', error: '', fxOk: false, fxDropped: false };
  let years = null;
  if (tk) {
    if (anonymous) { out.error = 'PERK_ANON'; return out; }
    if (!holds(held, tk)) { out.error = 'PERK_NONE'; return out; }
    years = held[tk];
  }
  if (fk) {
    const fy = !anonymous && holds(held, fk) ? held[fk] : [];
    const both = years ? fy.filter(y => years.includes(y)) : fy;
    if (both.length) { out.fxOk = true; years = both; }
    else out.fxDropped = true;
  }
  if (years && years.length) out.py = years[0];
  return out;
}
export const PERK_ERRORS = Object.freeze({
  PERK_ANON: '匿名卡不能用得獎人專屬模板（大家會認出是你），請換一款樣式，或取消匿名。',
  PERK_NONE: '這款是年度得獎人的專屬模板，你現在不能使用，請換一款樣式。',
});

/**
 * 牆面、清單顯示：這張卡的專屬模板／光效現在還有效嗎（作者仍持有該稱號）。
 * msg = { theme, fx, authorKey, author, anonymous }；yt＝目前讀到的已公開稱號；ready＝稱號資料已經讀完（沒讀完前照卡片原樣顯示，避免一閃）
 * 回傳 { theme: bool, fx: bool }（不是專屬的那一項一律 true）
 */
export function displayOk(msg, yt, ready = true) {
  const tk = perkOfTheme(msg && msg.theme), fk = perkOfFx(msg && msg.fx);
  if (!tk && !fk) return { theme: true, fx: true };
  if (!ready) return { theme: true, fx: true };
  const uid = msg && !msg.anonymous && msg.author ? msg.authorKey : '';
  const held = uid ? heldOf(uid, yt) : {};
  return { theme: !tk || holds(held, tk), fx: !fk || holds(held, fk) };
}
/** 卡片指紋用（撤銷、公開時要重畫） */
export function displaySig(msg, yt, ready = true) {
  if (!perkOfTheme(msg && msg.theme) && !perkOfFx(msg && msg.fx)) return '';
  const d = displayOk(msg, yt, ready);
  return `${d.theme ? 1 : 0}${d.fx ? 1 : 0}`;
}

/** 恭喜小卡要講的稱號（本人持有的專屬，key 順序；每個 key 只講最新年份） */
export function giftsOf(held) {
  return PERKS.filter(p => holds(held, p.k)).map(p => ({ k: p.k, y: held[p.k][0], ...(PERK_TEXT[p.k] || {}) }));
}
