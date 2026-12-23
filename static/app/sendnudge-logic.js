// 6.7.12 送出前「冬夜小燈」提醒（.sn）＋送出後「小舖泡泡」（.spb）：純函式（不碰畫面、不碰 Firebase），前台與單元測試共用。
// 設計：design/送出前提醒/設計規格.md（v2）；卓倫 12-23 最終決定（和規格不同時以決定為準）：
//   1. 送出前提醒沒有「連續 N 天直接送出就停」：只在 勾不再提醒／用過一次光效／手動選過模板並送出 時永久停；每人每天最多 1 次
//   2. 小舖泡泡沒有總次數上限：只有「買過一次就永久停」；每天最多 1 次；補發、開戶禮不算買過
//   3. 光效不能用時（額度用完、管理員模板、後台停用、季節過了）不跳（規格的「樣式版」不做）
//   4. 光效提醒、小舖泡泡、T113 樣式小提示，同一天只出現其中一個
//   6. 管理員：送出前提醒照一般邏輯；小舖泡泡不顯示
//
// 紀錄都在本人 prefs（換裝置也算；規則格式見 rules/build_rules.py）：
//   sn  = 'day,kind,fxOff,shopN,shopDone,bubDay,bubLow,bubClick,buy7'
//         day＝最後一次出現任何一種提醒的台灣日期 yyyymmdd；kind＝那次是 f（光效）或 s（小舖）；
//         fxOff＝0 照常／1 勾了不再提醒／2 用過光效或手動選過模板；shopN＝泡泡出現過幾次（統計用，不再當上限）；
//         shopDone＝1 買過；bubDay＝最後一次泡泡日期；bubLow＝其中光點不夠版幾次；bubClick＝泡泡開著時進小舖幾次；buy7＝最後一次泡泡後 7 天內第一次買
//   snc = 'shown.frost.pick.pickSent.pickTpl.direct.close.closeSent.optout'（送出前提醒的事件次數，每格上限 999）
import { dayOf, daysBetween } from './nudge-logic.js';

export { dayOf, daysBetween };
export const CAP = 999;
export const SNC_KEYS = Object.freeze(['shown', 'frost', 'pick', 'pickSent', 'pickTpl', 'direct', 'close', 'closeSent', 'optout']);
// 和 database.rules.json、fb/writes.js buildPref 同一套格式
export const SN_RE = /^([0-9]{8})?,[fs]?,[0-2],[0-9]{1,3},[01],([0-9]{8})?,[0-9]{1,3},[0-9]{1,3},[01]$/;
export const SNC_RE = /^[0-9]{1,3}([.][0-9]{1,3}){8}$/;
export const BUBBLE_MS = 6000;       // 泡泡停留時間（滑鼠移上去暫停，至少再留 1.2 秒）
export const BUBBLE_MIN_LEFT = 1200;
export const GUARD_MS = 500;         // 小卡剛出現 0.5 秒內不接受點擊

const int = (v, max = CAP) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.min(max, Math.floor(n)) : 0; };
const ymd = (v) => { const s = String(v ?? ''); return /^[0-9]{8}$/.test(s) ? Number(s) : 0; };

/** sn 字串 → 物件（壞掉的值一律當 0／空，不會讓提醒卡住或狂跳；超過上限截斷） */
export function parseSn(s) {
  const p = String(s ?? '').split(',');
  const kind = p[1] === 'f' || p[1] === 's' ? p[1] : '';
  const fxOff = int(p[2], 2);
  return { day: ymd(p[0]), kind, fxOff, shopN: int(p[3]), shopDone: int(p[4], 1), bubDay: ymd(p[5]),
    bubLow: int(p[6]), bubClick: int(p[7]), buy7: int(p[8], 1) };
}
/** 物件 → sn 字串（一定符合 SN_RE） */
export function formatSn(o) {
  const g = parseSn('');
  Object.assign(g, o || {});
  const d = (v) => (ymd(v) ? String(ymd(v)) : '');
  return [d(g.day), g.kind === 'f' || g.kind === 's' ? g.kind : '', int(g.fxOff, 2), int(g.shopN), int(g.shopDone, 1), d(g.bubDay),
    int(g.bubLow), int(g.bubClick), int(g.buy7, 1)].join(',');
}
/** snc 字串 → { shown, frost, ... }（缺的格當 0） */
export function parseCt(s) {
  const p = String(s ?? '').split('.');
  const o = {};
  SNC_KEYS.forEach((k, i) => { o[k] = int(p[i]); });
  return o;
}
export const formatCt = (o) => SNC_KEYS.map(k => int((o || {})[k])).join('.');
/** 某一格 +n（上限 999） */
export function bumpCt(s, key, n = 1) {
  if (!SNC_KEYS.includes(key)) return formatCt(parseCt(s));
  const o = parseCt(s); o[key] = Math.min(CAP, o[key] + n); return formatCt(o);
}

// ---------------------------------------------------------------- 狀態變化（都回傳新的 sn 字串）
export const markNudgeShown = (s, today) => formatSn({ ...parseSn(s), day: today, kind: 'f' });
/** 用過光效或手動選過模板並送出：永久停（勾過不再提醒的維持 1） */
export function markUsed(s) { const g = parseSn(s); if (g.fxOff === 0) g.fxOff = 2; return formatSn(g); }
export const markOptout = (s) => formatSn({ ...parseSn(s), fxOff: 1 });
export function markBubbleShown(s, today, low) {
  const g = parseSn(s);
  g.day = today; g.kind = 's'; g.shopN = Math.min(CAP, g.shopN + 1); g.bubDay = today;
  if (low) g.bubLow = Math.min(CAP, g.bubLow + 1);
  return formatSn(g);
}
export function markBubbleClick(s) { const g = parseSn(s); g.bubClick = Math.min(CAP, g.bubClick + 1); return formatSn(g); }
/** 買過（buyDay＝第一次買的台灣日期；不知道就用 0）：shopDone＝1；最後一次泡泡後 7 天內買 → buy7＝1 */
export function markBought(s, buyDay) {
  const g = parseSn(s);
  if (g.shopDone === 1) return formatSn(g);
  g.shopDone = 1;
  if (g.bubDay && buyDay) { const k = daysBetween(g.bubDay, buyDay); if (k >= 0 && k <= 7) g.buy7 = 1; }
  return formatSn(g);
}

// ---------------------------------------------------------------- 判斷
/**
 * 小舖泡泡「今天有沒有資格」（不含這次送出才知道的條件：送出前有沒有跳過小卡、送出後小卡 .mn、入口在不在畫面上）。
 * c = { sn, today, tipDay, admin, enabled, bought（true／false／null＝還不知道）, shopOpen, openedToday }
 */
export function bubbleEligible(c) {
  const g = parseSn(c.sn);
  if (c.enabled === false) return { ok: false, why: 'off' };
  if (c.admin) return { ok: false, why: 'admin' };
  if (g.shopDone === 1 || c.bought === true) return { ok: false, why: 'bought' };
  if (c.bought !== false) return { ok: false, why: 'unknown' };       // 帳本還沒讀到／讀不到：當作已停
  if (g.day === c.today) return { ok: false, why: 'today' };
  if (c.tipDay === c.today) return { ok: false, why: 'tip' };
  if (!c.shopOpen) return { ok: false, why: 'closed' };
  if (c.openedToday) return { ok: false, why: 'opened' };
  return { ok: true, why: '' };
}

/**
 * 送出前提醒：要不要跳。回傳 { kind: 'frost'|null, why }（設計規格第 2 節，順序照抄；第 10 步「不能用就不跳」）
 * c = { ready, enabled, sn, today, tipDay, bubbleOk（bubbleEligible().ok）, manual, fx（撰寫區已選的光效）,
 *       adminTheme, perkTheme, rcShown（這次送出跳過收件人確認）, busy, frostOk（冬夜小燈這一刻能用） }
 */
export function shouldNudge(c) {
  const no = (why) => ({ kind: null, why });
  if (!c.ready) return no('not-ready');
  if (c.enabled === false) return no('off');
  const g = parseSn(c.sn);
  if (g.fxOff !== 0) return no(g.fxOff === 1 ? 'optout' : 'used');
  if (g.day === c.today) return no('today');
  if (c.tipDay === c.today) return no('tip');
  if (c.bubbleOk && g.kind === 'f') return no('turn-shop');          // 輪流：上次是光效、今天也符合泡泡 → 今天讓給小舖
  if (c.manual) return no('manual');
  if (c.fx) return no('has-fx');
  if (c.adminTheme || c.perkTheme) return no('theme');
  if (c.rcShown) return no('rc');
  if (c.busy) return no('busy');
  if (!c.frostOk) return no('frost-unavailable');
  return { kind: 'frost', why: '' };
}

/**
 * 小舖泡泡：送出成功後要不要出現。c＝bubbleEligible 的欄位＋{ nudged（這次送出跳過送出前小卡）, mn（.mn 這次要出現）, bal, cheapest }
 * 回傳 { ok, low（光點不夠版）, why }
 */
export function shouldBubble(c) {
  const e = bubbleEligible(c);
  if (!e.ok) return { ok: false, low: false, why: e.why };
  if (c.nudged) return { ok: false, low: false, why: 'nudged' };
  if (c.mn) return { ok: false, low: false, why: 'mn' };
  const low = !(Number.isFinite(c.cheapest) && Number(c.bal) >= c.cheapest);
  return { ok: true, low, why: '' };
}

/** 帳本裡第一筆購買的台灣日期（沒有買過回 0）。只看 r === 'buy'（之後被退回 refund 也算買過）；補發 give、開戶禮 open、千光 k1000、回溯 retro 都不算 */
export function firstBuyDay(ledger) {
  let t = Infinity;
  for (const v of Object.values(ledger && typeof ledger === 'object' ? ledger : {})) {
    if (v && v.r === 'buy') { const x = Number(v.t); t = Math.min(t, Number.isFinite(x) && x > 0 ? x : 0); }
  }
  return t === Infinity ? 0 : (t > 0 ? dayOf(t) : 0);
}
export const hasBuy = (ledger) => Object.values(ledger && typeof ledger === 'object' ? ledger : {}).some(v => v && v.r === 'buy');

/**
 * 小舖現在能買的最低價（上架中、在檔期內、沒賣完、自己還沒永久擁有的買法）。沒有就回 Infinity。
 * items＝shop-api st.items（normItems 過的）；check＝shop-logic offerCheck（傳進來，這支不 import 小舖）
 */
export function cheapestPrice(items, { inv = {}, sold = {}, now, check }) {
  let min = Infinity;
  for (const it of Object.values(items || {})) {
    if (!it || !(Number(it.p) > 0)) continue;
    const r = check ? check(it, { inv, bal: Infinity, sold, now }) : { ok: !!it.on };
    if (r && r.ok) min = Math.min(min, Number(it.p));
  }
  return min;
}

/** 季節免費光效裡「現在能用」的那一款（fxChoices 的結果）；沒有回 null。不要另外寫一套判斷（規格第 2 節） */
export function freeFxOf(choices) {
  const o = choices && Array.isArray(choices.opts) ? choices.opts.find(x => x && x.free && !x.disabled) : null;
  return o || null;
}

/** 台灣日期 M/D（「到 2/28」用；從 K.BANK.fx.free.fx_frost.end 換算，不寫死） */
export function mdOf(ms) {
  const d = new Date(Number(ms) + 8 * 3_600_000);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

// ---------------------------------------------------------------- 文案（設計規格第 6、9.6 節，推薦 A 版，逐字）
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const TXT = Object.freeze({
  kicker: '冬夜小燈',
  title: '幫這張卡點一盞小燈？',
  go: (name) => `加上${name || '冬夜小燈'}送出`,
  pick: '回去挑樣式',
  direct: '直接送出',
  optout: '不再提醒',
  close: '關閉，回到撰寫區（不送出）',
  pvSr: '預覽：這張卡四周會多一圈冰藍色的光和四角雪花。',
  pvCap: '預覽',
  sent: '送出了！這張卡帶著冬夜小燈上牆了',
  bubble: '小舖在這裡，光點可以換東西喔',
  bubbleLow: '小舖在這裡，寫卡會亮起光點',
  bubbleWhere: (mobile) => `（拾光小舖入口在${mobile ? '畫面右上角' : '畫面左下角'}）`,
});
/** 說明文字（HTML；end＝「到 2/28」的 M/D） */
export const descHtml = (end) => `小螢這個冬天送大家的，<b>不用光點</b>，匿名也能用<span class="nw">（到 ${esc(end)}）</span>。`;
