// 6.8 小螢的新年禮物：純函式（不碰 DOM、不連資料庫；tools/tests/gift27.test.mjs 測）。
// 時間一律傳伺服器時間 nowMs()；期間、時間窗、到期日全部從 K.BANK.events.ny27 讀（rules/bank-constants.json 產生）。

export const SEEN_KEY = 'ny27_seen';        // localStorage：'1' 拆過、'0' 跳出過但還沒拆（換裝置沒有這個值時以帳本為準）
export const TRY_KEY = 'ny27_try';          // localStorage：{ d: 台灣日, n: 今天這台裝置自動呼叫 bankClaim 的次數 }
export const RETRY_MS = [30000, 120000, 600000];   // 失敗退避：30 秒、2 分、10 分
export const MAX_TRIES_PER_DAY = 3;
export const BURST_MS = 120000;             // 00:00～00:02 開頁的人：隨機延遲 0～120 秒才呼叫
export const PRESENCE_JITTER_MS = 8000;     // 在場寫入：時間窗開始後 0～8 秒抖動
export const PRESENCE_LEAD_MS = 10 * 60000; // 時間窗前 10 分鐘才載入在場模組
export const PRESENCE_RETRY_MS = 10000;

const DAY = 86400000, TPE = 8 * 3600000;
export const tpeDay = (ms) => Math.floor((ms + TPE) / DAY);

/** 從 K（fb/constants.js）取出活動設定；沒有這個活動回 null */
export function cfgOf(K) {
  const ev = K && K.BANK && K.BANK.events && K.BANK.events.ny27;
  if (!ev || !ev.codes || !ev.codes.gift || !ev.codes.together) return null;
  const tg = ev.codes.together, items = ev.items || {};
  const fx = items[ev.codes.gift.give] || {};
  return {
    start: Number(ev.start), end: Number(ev.end),
    from: Number(tg.from), to: Number(tg.to), path: tg.path || 'ny27p',
    giftSku: ev.codes.gift.give, badgeSku: tg.give,
    fxUntil: Number(fx.x) || 0, fxCount: Number(fx.c) || 3,
    keyGift: 'ev_ny27_gift', keyTogether: 'ev_ny27_together',
  };
}

/** 'pre'（1/1 前）｜'on'（1/1～1/10）｜'after'（1/11 起） */
export function phaseOf(now, c) { return !c ? 'off' : now < c.start ? 'pre' : now <= c.end ? 'on' : 'after'; }

/** 伺服器寫的在場值在時間窗內才算 */
export function isPresent(v, c) { return !!c && typeof v === 'number' && v >= c.from && v < c.to; }
export function inWindow(now, c) { return !!c && now >= c.from && now < c.to; }

/** 在場模組什麼時候要載入：時間窗前 10 分鐘～時間窗結束；回傳「還要等幾毫秒」，已經過了回 -1 */
export function presenceLoadIn(now, c) {
  if (!c || now >= c.to) return -1;
  return Math.max(0, c.from - PRESENCE_LEAD_MS - now);
}
/** 這台裝置第一次寫在場的時間點：時間窗開始＋抖動（已在窗內就馬上） */
export function presenceFireAt(now, c, rnd = Math.random()) {
  if (!c || now >= c.to) return -1;
  const at = c.from + Math.floor(Math.max(0, Math.min(1, rnd)) * PRESENCE_JITTER_MS);
  return now >= c.from ? now : Math.min(at, c.to - 1);
}

/** 第一次呼叫 bankClaim 前要等多久：00:00～00:02 開頁的人分散到 120 秒內，其他人不等 */
export function claimDelay(openAt, c, rnd = Math.random()) {
  if (!c || openAt < c.start || openAt >= c.start + BURST_MS) return 0;
  return Math.floor(Math.max(0, Math.min(1, rnd)) * BURST_MS);
}

/** 要不要呼叫 bankClaim：還沒有禮物那筆，或在場但還沒有在場那筆（auto_after 在 dup 時也會補） */
export function needClaim({ gift, together, present }) { return !gift || (!!present && !together); }

/** 這台裝置今天還能不能自動呼叫（每天最多 3 次）；回傳新的計數物件 */
export function tryState(raw, now) {
  const d = tpeDay(now);
  let v = null; try { v = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { v = null; }
  return v && v.d === d && Number.isInteger(v.n) ? { d, n: v.n } : { d, n: 0 };
}
export const canTry = (st) => st.n < MAX_TRIES_PER_DAY;
export const nextTry = (st) => ({ d: st.d, n: st.n + 1 });
/** 第 n 次失敗後等多久（n 從 1 起）；超過退避表就不再自動重試（回 -1） */
export const retryDelay = (n) => (n >= 1 && n <= RETRY_MS.length ? RETRY_MS[n - 1] : -1);

/** 不重試的錯誤（條件不符、活動結束、暫停）：等下次開頁 */
const FINAL = new Set(['NOT_OPEN', 'EVENT_CLOSED', 'NOT_ELIGIBLE', 'NOT_MEMBER', 'PAUSED', 'BAD_CODE', 'BAD_EVENT']);
export const isFinalError = (code) => FINAL.has(String(code || ''));

/** 拆過沒：這台裝置有紀錄就照紀錄；沒有就看開頁時帳本有沒有禮物那筆（換裝置） */
export function openedOf(seenRaw, giftAtLoad) {
  if (seenRaw === '1') return true;
  if (seenRaw === '0') return false;
  return !!giftAtLoad;
}

/** 版頭小禮盒：'none'｜'closed'｜'open'（1/1～1/10 才有） */
export function headerState(now, c, opened) { return phaseOf(now, c) !== 'on' ? 'none' : opened ? 'open' : 'closed'; }

/** 徽章格空著（沒戴、已到期、本來就戴這枚）：伺服器會自動戴上在場徽章 */
export function badgeSlotFree(bd, now, g = 'bd_together27') {
  if (!bd || !bd.g) return true;
  if (bd.g === g) return true;
  const u = Number(bd.u);
  return u !== -1 && Number.isFinite(u) && u < now;
}

/** 打開彈窗時顯示哪一頁：期間內沒拆＝p1、拆過＝p3；期間外（#gift 連結進來）＝p4 */
export function paneFor(now, c, opened) { return phaseOf(now, c) === 'on' ? (opened ? 'p3' : 'p1') : 'p4'; }

/** 自動跳彈窗：期間內、還沒拆、這次開頁還沒跳過；期間外一律不自動跳 */
export function shouldAutoPopup(now, c, opened, shownThisLoad) { return phaseOf(now, c) === 'on' && !opened && !shownThisLoad; }

/** 1/31 前可用（顯示用；過了就改發放日起 14 天，那是後台補發的事） */
export function fxUntilText(c) {
  if (!c || !c.fxUntil) return '';
  const d = new Date(c.fxUntil + TPE);
  return `${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日前都能用`;
}
