// 6.6.5 年度稱號：純函式（沒有 Firebase I/O，前台、後台、測試共用）。
// 資料（database.rules.json）：
//   ytpub/{年}                    ＝公開時間（只有管理員寫；寫入後同事才讀得到那一年的 yt）
//   yt/{年}/{通訊錄編號}/{key}     ＝{ n 稱號名稱, at 頒發時間, by? 頒發的管理員 }
//   ytp/{通訊錄編號}               ＝{ off? true＝本人關閉顯示, y?＋k? 主稱號 }（本人寫，同事讀得到）
// 顯示規則（卓倫 12-03）：永久、標年份；名字旁一次只顯示 1 個主稱號（本人選；沒選或選的被撤銷→最新一個）；本人關閉後別人完全看不到。
// 匿名、假面卡一律不顯示（呼叫端只拿具名卡的作者編號來查）。和等級、隱藏等級、至尊徽章無關。
import { K } from './constants.js';

const CATALOG = (K.YEAR_TITLES && K.YEAR_TITLES.catalog) || [];
const BY_KEY = new Map(CATALOG.map(c => [c.k, c]));
export const YEAR_RE = /^20[2-9][0-9]$/;
export const KEY_RE = /^[a-z0-9_]{1,24}$/;

export function catalog() { return CATALOG.slice(); }
export function catalogOf(k) { return BY_KEY.get(k) || null; }
export function enOf(k) { const c = BY_KEY.get(k); return (c && c.en) || ''; }
export function tierOf(k) { const c = BY_KEY.get(k); return c && c.tier === 2 ? 2 : 1; }

/** 公開了的年份（新到舊） */
export function publicYears(pub) {
  return Object.keys(pub || {}).filter(y => YEAR_RE.test(y) && Number(pub[y]) > 0).sort().reverse();
}

const ORDER = new Map(CATALOG.map((c, i) => [c.k, i]));
const orderOf = (k) => (ORDER.has(k) ? ORDER.get(k) : 999);
/** 某人所有（已讀到的）稱號。排序（美術總監 2 規格 v2）：年份新的在前 → 同一年第二階（感謝之王、星河之心）在前 → 目錄順序 → 頒得晚的在前。
 *  第一個就是「沒選過主稱號時」的預設主稱號。 */
export function titlesOf(uid, yt) {
  const out = [];
  if (!uid || !yt) return out;
  for (const [y, byUid] of Object.entries(yt)) {
    if (!YEAR_RE.test(y) || !byUid || typeof byUid !== 'object') continue;
    const mine = byUid[uid];
    if (!mine || typeof mine !== 'object') continue;
    for (const [k, v] of Object.entries(mine)) {
      if (!KEY_RE.test(k) || !v || typeof v !== 'object' || typeof v.n !== 'string' || !v.n) continue;
      out.push({ y, k, n: v.n, at: Number(v.at) || 0, tier: tierOf(k) });
    }
  }
  return out.sort((a, b) => (b.y.localeCompare(a.y)) || (b.tier - a.tier) || (orderOf(a.k) - orderOf(b.k)) || (b.at - a.at) || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
}

/** 本人選的主稱號（還在就用它），否則最新一個；沒有稱號回 null。不管 off（呼叫端決定） */
export function mainOf(uid, yt, ytp) {
  const list = titlesOf(uid, yt);
  if (!list.length) return null;
  const p = ytp && ytp[uid];
  if (p && typeof p.y === 'string' && typeof p.k === 'string') {
    const hit = list.find(t => t.y === p.y && t.k === p.k);
    if (hit) return hit;
  }
  return list[0];
}

export function isOff(uid, ytp) { return !!(ytp && ytp[uid] && ytp[uid].off === true); }

/** 別人的畫面（卡片、清單、說明書）上要顯示的稱號：本人關閉就是 null */
export function shownOf(uid, yt, ytp) { return isOff(uid, ytp) ? null : mainOf(uid, yt, ytp); }

/** 卡片指紋用：稱號變了（公開、撤銷、換主稱號、關閉）卡片才會重畫 */
export function sigOf(uid, yt, ytp) { const t = shownOf(uid, yt, ytp); return t ? `${t.y}/${t.k}/${t.n}` : ''; }

/** 寫入（本人）：設定主稱號／關閉或打開顯示。回傳多路徑更新內容 */
export function prefUpdate(me, { main, off } = {}) {
  const up = {};
  if (main !== undefined) {
    if (main === null) { up[`ytp/${me}/y`] = null; up[`ytp/${me}/k`] = null; }
    else {
      if (!YEAR_RE.test(main.y) || !KEY_RE.test(main.k)) throw new Error('BAD_TITLE');
      up[`ytp/${me}/y`] = main.y; up[`ytp/${me}/k`] = main.k;
    }
  }
  if (off !== undefined) up[`ytp/${me}/off`] = off ? true : null;
  return up;
}

/** 台灣時間的年份（後台預設年份） */
export function tpeYear(ms) { return String(new Date(ms + 8 * 3600000).getUTCFullYear()); }
