// 感謝牆「車隊」頁（《放手的那一圈》社交層在感謝牆這一側；release-fsl，程式設計 22）。
// 設計：firebase版/design/車隊/（mockup、fsl-wall.css）、design-v5/美術規格-社交層.md B、F 部；文字：fsl-text.js（GDD v0.4.1、P&C 定稿）。
// 資料：fsl-data.js（感謝牆資料庫 fslboard、遊戲資料庫 empowerment-game-ad184、fsl* callable）。這支只管畫面與互動。
// 原則：沒有倒數、計時條、勝負顏色；不顯示時間；車隊榜沒有分享、截圖、匯出；婉拒和過期在發起人這邊一模一樣（期限到才顯示「這場沒有成局」）。
import { T, MODE, GAMES, REVIEW, errText, errOf, FEEDBACK_MAIL } from './fsl-text.js';
import { PERSONA, personaOf } from './fsl-persona.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 86_400_000, TPE = 8 * 3_600_000;
const GAME_URL = 'https://cholunchang4.github.io/empowerment-game/';
const MQ = '(max-width: 768px)';
const collator = (() => { try { return new Intl.Collator('zh-Hant-TW-u-co-stroke'); } catch (e) { return new Intl.Collator('zh-Hant'); } })();
const byName = (a, b) => collator.compare(a, b);

// ---------------------------------------------------------------- 圖示（和設計稿 build.py 同一套，24 格、線寬 1.8）
const SYM = {
  car: '<path d="M2.5 14.5V12l3-4h9l4.5 4 2.5.8v1.7z"/><circle cx="7" cy="15.5" r="2"/><circle cx="17" cy="15.5" r="2"/><path d="M8 8.2V12h7"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h14v9H5"/><path d="M5 4h4.7v4.5H5zM14.3 4H19v4.5h-4.7zM9.7 8.5h4.6V13H9.7z" fill="currentColor" stroke="none"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c.6-3.4 3-5 6-5s5.4 1.6 6 5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.6c2.3.2 4 1.6 4.5 4.4"/>',
  lamp: '<circle cx="12" cy="10" r="5"/><path d="M9.5 18h5M10.5 21h3M12 15v3"/>',
  up: '<path d="M4 17l5-5 4 3 7-8"/><path d="M15 7h5v5"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  turn: '<path d="M5 19c0-7 4-10 9-10h5"/><path d="m16 6 3 3-3 3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  send: '<path d="M21 3 10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
  pin: '<path d="M12 21s-6-5.2-6-10a6 6 0 0 1 12 0c0 4.8-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/>',
  book: '<path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z"/><path d="M12 6v13.5"/>',
  hourglass: '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><path d="M12 19.5h.01"/><path d="M3 3l18 18"/>',
  pit: '<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-7h10v7"/>',
  swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  finish: '<path d="M19 3v18"/><path d="M19 3h2.5v4H19zM19 11h2.5v4H19z" fill="currentColor" stroke="none"/><path d="M2 15.5v-2l2.5-3.5h7l3.5 3.5v2z"/><circle cx="6" cy="16" r="1.6"/><circle cx="12" cy="16" r="1.6"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  ext: '<path d="M14 4h6v6"/><path d="M20 4 10.5 13.5"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',   // 外連（會開新分頁）
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5v1.5A3 3 0 0 0 8 10.5M16 6h3v1.5a3 3 0 0 1-3 3"/><path d="M12 13v4M8.5 20h7M9.5 17h5"/>',
  medal: '<circle cx="12" cy="14" r="5"/><path d="M8.5 3 11 9.5M15.5 3 13 9.5"/><path d="m12 12 .9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z" fill="currentColor" stroke="none"/>',
};
const I = (n, cls = 'fc-ico') => `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="#fc-${n}"/></svg>`;
const CAR_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${SYM.car}</svg>`;
const KFLAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4"/><path d="M6 4c4-2 8 2 13 0v9c-5 2-9-2-13 0z"/></svg>';
const CLEAN = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 32c0-12 6-20 16-20h8"/><path d="m28 8 5 4-5 4"/></svg>';
const AGAIN = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 32c0-12 6-20 16-20h8"/></svg>';
const JAR = '<span class="fc-jar" aria-hidden="true"><svg viewBox="0 0 34 40"><rect x="10" y="2" width="14" height="5" rx="2" fill="#B7791F"/>'
  + '<path d="M8 9h18c2 3 4 6 4 12v9a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8v-9c0-6 2-9 4-12z" fill="#FFF8E6" stroke="#E0B252" stroke-width="2"/>'
  + '<circle class="fc-jar-light" cx="17" cy="26" r="7" fill="#FFC24A"/><circle cx="17" cy="26" r="13" fill="#FFC24A" opacity=".18" class="fc-jar-light"/></svg></span>';
const FLAG = '<svg class="fc-flag" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 15V2" stroke="#1D2350" stroke-width="1.6"/><path d="M3 2h10v7H3z" fill="#fff" stroke="#1D2350" stroke-width="1.2"/><path d="M3 2h3.3v3.5H3zM9.7 2H13v3.5H9.7zM6.3 5.5h3.4V9H6.3z" fill="#1D2350"/></svg>';
const PENNANT = '<svg class="fc-pennant" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 16.5V1.5" stroke="#1D2350" stroke-width="1.6" stroke-linecap="round"/><path d="M4.8 2.2 16 6 4.8 9.8z" fill="#F4A86B" stroke="#9A5220" stroke-width="1.1" stroke-linejoin="round"/></svg>';
const PCMARK = '<span class="fc-pcmark"><svg viewBox="0 0 26 18" aria-hidden="true"><path d="M1 6.5V5l2-2.5h6l3 2.5v1.5z M1 15.5V14l2-2.5h6l3 2.5v1.5z" fill="#1D2350"/>'
  + `<path d="M14 6.5V5l2-2.5h6l3 2.5v1.5z M14 15.5V14l2-2.5h6l3 2.5v1.5z" fill="#1D2350" opacity=".55"/></svg>${T.pcMark}</span>`;
const TURN_ART = '<svg class="fc-week__art" viewBox="0 0 110 70" aria-hidden="true"><path d="M8 62 C10 30 30 14 60 14 H98" fill="none" stroke="#2B59C3" stroke-width="4" stroke-linecap="round"/>'
  + '<path d="M90 6 l10 8 -10 8" fill="none" stroke="#2B59C3" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="22" cy="34" r="5" fill="#F4A86B"/></svg>';
const AVC = ['#0f766e', '#9f1239', '#1d4ed8', '#a16207', '#6d28d9', '#be123c', '#047857', '#b45309', '#1e40af', '#7c2d12'];

// ---------------------------------------------------------------- 純計算（測試用 export）
// 選錯時要不要加固定一句「很多人第一次也這樣選。」（P&C bank4 E，12-23）：只有「再看一次」才加；
// 說明的第一句（到第一個「。」或「；」）已經有「很正常／很自然／很常見」就不重複，免得連兩句安慰。
const EASE_SEEN = /很正常|很自然|很常見/;
export function needEase(rv) {
  if (!rv || rv.k) return false;
  return !EASE_SEEN.test(String(rv.explain || '').split(/[。；]/)[0]);
}

/** 台灣時間 ISO 週（和伺服器 core.js weekKey 同一個公式） */
export function weekKey(ms) {
  const d = new Date(ms + TPE);
  const day = (d.getUTCDay() + 6) % 7;
  const thu = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day + 3));
  const y = thu.getUTCFullYear();
  const w1 = new Date(Date.UTC(y, 0, 4));
  const wk = 1 + Math.round(((thu - w1) / DAY - 3 + ((w1.getUTCDay() + 6) % 7)) / 7);
  return `${y}${String(wk).padStart(2, '0')}`;
}
/** 加 n 個工作天（只跳週末；國定假日由伺服器判斷，畫面只用來決定按鈕要不要出現） */
export function addWorkdaysApprox(ms, n) {
  let t = ms, left = n;
  while (left > 0) { t += DAY; const wd = new Date(t + TPE).getUTCDay(); if (wd !== 0 && wd !== 6) left--; }
  return t;
}
/** 一場的結果（站在 me 的角度）：ch＝/ch/{cid}、sum＝/cha/{cid}/{ch.opp}（對手跑完才有完整結果） */
export function resultFor(me, ch, sum) {
  if (!ch || !sum) return null;
  if (sum.void || ch.st === 'void') return { void: true };
  const host = me === ch.by;
  const myC = Number(host ? sum.hc : sum.c) || 0, opC = Number(host ? sum.c : sum.hc) || 0;
  const res = sum.res == null ? null : (host ? -sum.res : sum.res);
  const practice = !!sum.pr || ch.rk === 'practice';
  return { host, myC, opC, res, practice, lit: sum.lit, coop: ch.m === 'C', pc: !!ch.pc, m: ch.m, day: ch.day || null, oppName: host ? (sum.n || '') : (ch.n || '') };
}
/**
 * 發起人看到的那一場狀態：'wait'｜'nogame'｜'done'｜'void'。
 * 婉拒不留痕（GDD 5.4、P&C T3）：原期限（t1）以前，不論伺服器提早寫了什麼（例如 nogame），一律「等待」；
 * 期限到了才統一「這場沒有成局」（婉拒、沒看到、過期同一句、同一個時間點）。跑完（done／void）照實顯示。
 */
export function hostState(ch, now) {
  if (ch.st === 'done' || ch.st === 'void') return ch.st;
  return now >= Number(ch.t1 || 0) ? 'nogame' : 'wait';
}
const VIAS = ['avail', 'lounge', 'card'];   // 和伺服器 core.js validateCreate 的 via 清單同一份（game.fsl.avail.vias）
const UIDRE = /^[A-Za-z0-9_-]{1,128}$/;
/**
 * 從遊戲（小名片、交誼廳）過來的網址片段（GDD 社交層 5.18.4；用 # 是為了不讓主機紀錄留下誰點了誰）：
 *   #fsl=duel&with=<遊戲 uid>[&via=avail|lounge|card][&coop=1]   → { kind:'duel', with, via, coop, mode:null, pub:false }
 *   #fsl=duel&m=C&pub=1[&via=lounge]                            → { kind:'duel', with:null, via, coop:false, mode:'C', pub:true }（掛並肩邀請）
 *   #fsl=duel&via=lounge                                        → { kind:'duel', with:null, via:'lounge', … }（第 1 步照常、選指定同事時先列板上的人）
 *   #fsl=open&cid=<邀請代號>                                     → { kind:'open', cid }（並肩卡〔一起跑這一圈〕）
 * 不是車隊的片段回 null；with／cid 只收 Firebase 代碼的字元；via 不在清單內就當沒帶；coop 只有帶 with 才算。
 */
export function parseFslHash(hash) {
  const p = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const k = p.get('fsl');
  if (k === 'open') { const c = p.get('cid') || ''; return { kind: 'open', cid: UIDRE.test(c) ? c : null }; }
  if (k !== 'duel') return null;
  const w = p.get('with') || '', v = p.get('via') || '';
  const withG = UIDRE.test(w) ? w : null;
  return { kind: 'duel', with: withG, via: VIAS.includes(v) ? v : null, coop: !!withG && p.get('coop') === '1', mode: p.get('m') === 'C' ? 'C' : null, pub: p.get('pub') === '1' };
}
/** 徽記階：乾淨過彎累計 30／100／250（5.10.0；伺服器常數 honor.cb 同一份） */
export const BADGE_AT = Object.freeze([30, 100, 250]);
export const badgeTier = (cb) => BADGE_AT.filter((x) => Number(cb) >= x).length;
/**
 * 結果卡的榮耀行（5.20.5）：這一場讓徽記升階 → { t: 句子, tier: 1|2|3 }（畫面加 data-tier，CSS 換成三階圖示）；五個彎都乾淨 → { t }。
 * cb＝跑完後卡上的乾淨過彎累計，clean＝這一場乾淨過了幾個彎
 */
export function honorList(cb, clean, text) {
  const out = [], now = badgeTier(cb);
  if (now > badgeTier(cb - clean)) out.push({ t: text.resBadge(now), tier: now });
  if (clean === 5) out.push({ t: text.resPerfect });
  return out;
}
/** 在線中：fslon/{w} 存在而且 t 在 5 分鐘內（5.19.6；勿擾＝節點不存在） */
export const ON_MS = 5 * 60_000;
export const isOnline = (on, now) => !!on && Number(on.t) > 0 && now - Number(on.t) < ON_MS && Number(on.t) - now < 10 * 60_000;
/**
 * 車隊卡上的數字（5.19.4；勝率只算最近 20 場、並排算半場、滿 5 場才亮、四捨五入）。card＝fslcard/{w}
 * 回傳的 rate 在暖胎中是 null；recent 是由舊到新最後 5 場（暖胎中是空的）。
 */
export function cardStats(c) {
  c = c || {};
  const int = (v) => Math.max(0, Math.floor(Number(v) || 0));
  const rc = String(c.rc || '').replace(/[^WTL]/g, '').slice(-20);
  const cnt = (ch) => [...rc].filter((x) => x === ch).length;
  const w = cnt('W'), t = cnt('T'), l = cnt('L'), m = rc.length, k = int(c.k);
  const warm = k < 5 || m === 0;
  return { d: Math.min(5, int(c.d)), cup: c.c === 1 || c.c === true, n: int(c.n), k, warm, m, w, t, l, rc,
    rate: warm ? null : Math.round(((w + t * 0.5) / m) * 100), wa: int(c.wa), st: int(c.st), lit: int(c.lit), pal: int(c.pal),
    cb: int(c.cb), pf: int(c.pf), bs: int(c.bs), recent: warm ? [] : rc.slice(-5).split(''), hn: c.hn && typeof c.hn === 'object' ? c.hn : {}, lk: c.lk == null ? null : c.lk };
}
/** 今天可以約的板（遊戲 /avail）：濾掉過期、自己、公開檔對不到名字的；每天用同一個種子排一次（不依進度、名次、勝率、在線；5.18.1） */
export function availBoard(avail, now, me, pub) {
  const day = Math.floor((now + TPE) / DAY);
  const h = (str) => { let x = 2166136261 ^ day; for (const ch of str) { x ^= ch.codePointAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };
  return Object.entries(avail || {}).filter(([g, v]) => g !== me && v && Number(v.until) > now && pub && pub[g] && pub[g].n)
    .map(([g, v]) => ({ g, n: pub[g].n, coop: v.coop === 1 || v.coop === true }))
    .sort((a, b) => h(a.g) - h(b.g) || (a.g < b.g ? -1 : 1));
}
/** 便條可以選哪幾句（GDD 5.17.3；伺服器 noteAllowed 同一套） */
export function noteChoices({ m, winner, reviewed }) {
  return ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8'].filter((k) => {
    if ((k === 'n3' || k === 'n8') && m === 'B2') return false;
    if (k === 'n6' && m !== 'C') return false;
    if (k === 'n4' && !reviewed) return false;
    if ((k === 'n5' || k === 'n7') && winner) return false;
    return true;
  });
}
/** 揮旗收到的句子（GDD 5.17.5 三種人數句型） */
export function kudoLine(names, what) {
  const n = names.length;
  if (n === 1) return T.kudo1(names[0], what);
  if (n === 2) return T.kudo2(names[0], names[1], what);
  return T.kudoN(names[0], names[1], n - 2, what);
}
/** eid → 揮旗的事（{uid}_day_{N}／{uid}_cup／{cid}_lamp5） */
export function kudoWhat(eid) {
  let m = /_day_([1-5])$/.exec(eid);
  if (m) return T.kudoWhat.day(Number(m[1]));
  if (/_cup$/.test(eid)) return T.kudoWhat.cup;
  if (/_lamp5$/.test(eid)) return T.kudoWhat.lamp5;
  return null;
}

/**
 * deps = {
 *   wall: createFslWall(...) 的結果；uid（遊戲＝登入 uid）；meW（通訊錄編號）；meName()；
 *   people(): [{ user_id, display_name }]（通訊錄 active）；avatar(w, name, size) → html（感謝牆 .pav）；
 *   openViewer(w, from)；closeProfiles()；writeTo(name)；nowMs()；tools、mobileBar（版頭）；ext（資料卡掛勾 SKY_EXT）；gameStart（社交層開放日）；
 *   cssHref（fsl-wall.css）；gameUrl? }
 */
export function createFslUI(deps) {
  const W = deps.wall, me = deps.uid, doc = document;
  const gameUrl = deps.gameUrl || GAME_URL;
  const mq = window.matchMedia ? window.matchMedia(MQ) : { matches: false, addEventListener() {} };
  const lsKey = (k) => `fsl_${k}_${deps.meW}`;
  const lsGet = (k) => { try { return localStorage.getItem(lsKey(k)); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(lsKey(k), v); } catch (e) { /* 無痕模式 */ } };

  // ------------------------------------------------------------ 資料
  const S = { member: null, status: undefined, lamp: undefined, pub: null, inbox: null, chpub: null, runs: null, ch: {}, cha: {}, note: {}, kudos: null, ob: null,
    wk: undefined, wkAgg: null, boards: {}, cheer: null, feed: null, ledger: {}, avail: undefined, myCard: undefined, online: undefined };
  const subs = new Map();
  const sub = (key, fn) => { if (subs.has(key)) return; subs.set(key, fn()); };
  const unsubAll = (prefix) => { for (const [k, u] of subs) if (k.startsWith(prefix)) { try { u && u(); } catch (e) { /* ignore */ } subs.delete(k); } };
  const set = (k, v) => { S[k] = v; changed(); };

  sub('st', () => W.watchWall('fslboard/status', (v) => { S.status = v; gate(); changed(); if (U.redraw) U.redraw(); }));   // 停損開關變了：開著的車隊區跟著收起來／展開
  sub('lamp', () => W.watchWall('fslboard/lamp', (v) => { S.lamp = v; gate(); changed(); }));
  sub('mem', () => W.client.watchMe((v) => { S.member = v; gate(); if (v) watchMember(); else unsubAll('m:'); changed(); }));
  function watchMember() {
    sub('m:pub', () => W.client.watchPub((v) => set('pub', v || {})));
    sub('m:inbox', () => W.client.watchInbox((v) => { S.inbox = v || {}; for (const cid of Object.keys(S.inbox)) if (!cid.startsWith('n_')) watchCh(cid); paintDot(); changed(); }));
    sub('m:chpub', () => W.client.watchOpenInvites((v) => { S.chpub = v || {}; for (const cid of Object.keys(S.chpub)) watchCh(cid); changed(); }));   // ch：比不比節奏（V2 的鍵盤說明要用）
    sub('m:runs', () => W.client.watchMyRuns((v) => { S.runs = v || {}; for (const cid of Object.keys(S.runs)) if (!cid.startsWith('wk_')) watchCh(cid); changed(); }));
    sub('m:card', () => W.watchWall(`fslcard/${deps.meW}`, (v) => set('myCard', v)));   // 自己的車隊卡：結果卡那一行、自己的卡
    sub('m:kudo', () => W.client.watchKudos((v) => set('kudos', v || {})));
    sub('m:ob', () => W.client.watchOnboarding((v) => set('ob', v || {})));
    sub('m:feed', () => W.client.watchFeed((v) => set('feed', v || {})));
    const wk = weekKey(deps.nowMs());
    sub('m:wk', () => W.client.watchWeek(wk, (v) => set('wk', v)));
    sub('m:wkagg', () => W.watchGame(`agg/wk/${wk}`, (v) => set('wkAgg', v)));
  }
  /** 今天可以約的板（遊戲 /avail）：只有成員讀得到；開車隊頁或打開別人的車隊卡才監聽（平常不佔連線） */
  function ensureAvail() { if (S.member === true) sub('m:avail', () => W.watchAvail((v) => set('avail', v || {}))); }
  function watchCh(cid) {
    sub(`m:ch:${cid}`, () => W.client.watchChallenge(cid, (ch) => {
      S.ch[cid] = ch;
      if (ch && ch.opp && (ch.by === me || ch.opp === me)) {          // 別人接走的公開邀請：讀不到結果，不監聽
        const other = ch.by === me ? ch.opp : ch.by;
        sub(`m:cha:${cid}`, () => W.client.watchResult(cid, ch.opp, (v) => { S.cha[cid] = v; changed(); }));
        sub(`m:nt:${cid}:${other}`, () => W.client.watchNote(cid, other, (v) => { (S.note[cid] = S.note[cid] || {})[other] = v; changed(); }));
        sub(`m:nt:${cid}:${me}`, () => W.client.watchNote(cid, me, (v) => { (S.note[cid] = S.note[cid] || {})[me] = v; changed(); }));
      }
      changed();
    }));
  }
  function watchLedger(key) { sub(`m:lg:${key}`, () => W.watchWall(`ledger/${deps.meW}/${key}`, (v) => { S.ledger[key] = v || 0; changed(); })); }
  function watchBoards() {
    const m = W.view.defaultMonth(deps.nowMs());
    for (const t of W.tabs) { const p = t.period === 'all' ? 'all' : m; sub(`b:${p}:${t.b}`, () => W.watchWall(`fslboard/${p}/${t.b}`, (v) => { S.boards[`${p}:${t.b}`] = v || {}; changed(); })); }
    sub(`b:cheer:${m}`, () => W.watchWall(`fslboard/cheer/${m}`, (v) => set('cheer', v)));
  }

  // 通訊錄姓名 → 通訊錄編號（名字唯一才對應；遊戲公開檔只有名字，名字來自同一份通訊錄）
  function nameIndex() {
    const map = new Map(), dup = new Set();
    for (const p of deps.people() || []) { const n = p.display_name; if (map.has(n)) dup.add(n); else map.set(n, p.user_id); }
    for (const n of dup) map.delete(n);
    return map;
  }
  const wOfName = (n) => (n ? nameIndex().get(n) || null : null);
  const nameOfG = (g) => (g === me ? deps.meName() : (S.pub && S.pub[g] && S.pub[g].n) || T.someone);
  const myPub = () => (S.pub && S.pub[me]) || {};
  const myDay = () => Number(myPub().d) || 0;
  /** 通訊錄編號 → 遊戲 uid（找公開檔裡同名的那一位；同名有兩位以上就不對應） */
  function gOfW(w) {
    if (!S.pub || !w) return null;
    const name = (deps.people() || []).find((p) => p.user_id === w);
    if (!name || !nameIndex().has(name.display_name)) return null;
    const hits = Object.entries(S.pub).filter(([, p]) => p && p.n === name.display_name);
    return hits.length === 1 ? hits[0][0] : null;
  }

  // ------------------------------------------------------------ 入口（只在有車隊資料、或自己是成員時出現）
  let mounted = false, btnD = null, btnM = null, unread = false;
  function gate() {
    const on = S.member === true || (S.status != null && S.status !== undefined) || (S.lamp != null && S.lamp !== undefined);
    if (on && !mounted) mount();
    if (!on && mounted && S.member === false && S.status === null && S.lamp === null) unmount();
  }
  function ensureAssets() {
    if (deps.cssHref && !doc.querySelector('link[data-fsl-css]')) {
      const l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = deps.cssHref; l.setAttribute('data-fsl-css', ''); doc.head.appendChild(l);
    }
    if (!doc.getElementById('fcSprite')) {
      const d = doc.createElement('div'); d.id = 'fcSprite'; d.hidden = true;
      d.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(SYM).map(([k, v]) => `<symbol id="fc-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('')}</svg>`;
      doc.body.appendChild(d);
    }
  }
  const mkEntry = (cls) => {
    const b = doc.createElement('button');
    b.type = 'button'; b.className = cls; b.title = T.entry;
    b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', 'fcLayer');
    b.innerHTML = `${CAR_SVG}<span class="fc-dot" aria-hidden="true" hidden></span>`;
    b.addEventListener('click', () => (U.open ? close() : open(b)));
    return b;
  };
  function mount() {
    mounted = true;
    ensureAssets();
    if (deps.tools) {
      btnD = mkEntry('tool fc-entry');
      const ps = deps.tools.querySelector('.ps-btn'), vs = deps.tools.querySelector('.view-switch');
      if (ps) ps.after(btnD); else if (vs) vs.after(btnD); else deps.tools.prepend(btnD);
    }
    if (deps.mobileBar) {
      btnM = mkEntry('fc-entry-m');
      const ps = deps.mobileBar.querySelector('.ps-btn-m'), vs = deps.mobileBar.querySelector('.view-switch');
      if (ps) ps.after(btnM); else if (vs) vs.after(btnM); else deps.mobileBar.appendChild(btnM);
      deps.mobileBar.classList.add('has-fc');
    }
    paintDot();
  }
  function unmount() {
    if (U.open) close();
    mounted = false;
    for (const b of [btnD, btnM]) if (b) b.remove();
    btnD = btnM = null;
    if (deps.mobileBar) deps.mobileBar.classList.remove('has-fc');
  }
  function paintDot() {
    unread = S.member === true && W.hasUnread(S.inbox);
    for (const b of [btnD, btnM]) {
      if (!b) continue;
      b.setAttribute('aria-label', unread ? T.entryDot : T.entry);
      b.querySelector('.fc-dot').hidden = !unread;
    }
    if (U.open) { const t = layer.querySelector('#fcTab-duel .fc-dot'); if (t) t.hidden = !hasNewInvite(); }
  }
  const hasNewInvite = () => Object.entries(S.inbox || {}).some(([cid, m]) => m && m.r === false && !cid.startsWith('n_'));

  // ------------------------------------------------------------ 外框
  const U = { open: false, tab: 'duel', view: 'home', wiz: null, run: null, res: null, err: null, net: !navigator.onLine, invOpts: {}, boardTab: 'pal', bq: '', rq: '',
    compact: false, whyOpen: false, kudoDone: new Set(), marked: new Set(), returnTo: null, toastT: 0, hnoteAll: false, busy: false, note: null, rematch: new Set(), liveT: 0, liveIdle: 0, liveAt: 0, hlCid: null };
  const layer = doc.createElement('div');
  layer.className = 'fc-overlay'; layer.id = 'fcLayer'; layer.hidden = true;
  layer.innerHTML = `<div class="fc-box" role="dialog" aria-modal="true" aria-labelledby="fcTitle">
      <header class="fc-head"><h2 class="fc-title" id="fcTitle" tabindex="-1"><span class="fc-badge">${I('car')}</span><span>${esc(T.title)}<small>${esc(T.titleSub)}</small></span></h2>
        <button class="fc-close" type="button" data-act="close" aria-label="${esc(T.close)}">${I('close')}</button>
        <div class="fc-tabs" role="tablist" aria-label="${esc(T.title)}">${['duel', 'board', 'roster'].map((k) => `<button class="fc-tab" role="tab" type="button" id="fcTab-${k}" data-tab="${k}" aria-controls="fcPanel">${esc(T.tabs[k])}${k === 'duel' ? `<span class="fc-dot" aria-hidden="true" hidden></span><span class="fc-sr" data-tabsr>${esc(T.tabDotSr)}</span>` : ''}</button>`).join('')}</div>
      </header>
      <div class="fc-body" id="fcPanel" role="tabpanel"><div class="fc-wrap"></div></div>
      <div class="fc-toastwrap" aria-live="polite"><p class="fc-toast" role="status" hidden></p></div>
    </div>`;
  const body = layer.querySelector('.fc-body'), wrap = layer.querySelector('.fc-wrap'), toastEl = layer.querySelector('.fc-toast');
  let layerAdded = false;

  function open(from, opts = {}) {
    if (!mounted) return;
    if (!layerAdded) { doc.body.appendChild(layer); layerAdded = true; }
    U.returnTo = from || btnD || btnM; U.open = true; layer.hidden = false;
    doc.body.classList.add('fc-lock');
    for (const b of [btnD, btnM]) if (b) b.setAttribute('aria-expanded', 'true');
    U.tab = opts.tab || 'duel'; U.view = opts.view || 'home'; U.err = null; U.hlCid = opts.hlCid || null;
    ensureAvail();
    if (opts.wiz) startWiz(opts.wiz); else if (U.view === 'home') U.wiz = null;
    watchBoards();
    render(true);
    layer.querySelector('#fcTitle').focus({ preventScroll: true });
    if (U.tab === 'roster') startLive();
    if (U.hlCid) setTimeout(() => { const el = wrap.querySelector('[data-hl]'); if (el) { el.scrollIntoView({ block: 'center' }); const b = el.querySelector('button'); if (b) b.focus({ preventScroll: true }); } }, 60);
  }
  function close() {
    if (!U.open) return;
    if (U.note) closeNote();
    U.open = false; layer.hidden = true; stopLive();
    doc.body.classList.remove('fc-lock');
    for (const b of [btnD, btnM]) if (b) b.setAttribute('aria-expanded', 'false');
    if (!lsGet('intro')) lsSet('intro', '1');
    if (U.hnoteAll && S.ob && !S.ob.x) { W.setOb('x').catch(() => {}); }
    if (U.run && !U.run.revealed && U.view === 'run') { /* 中途離開：期限內回來從同一個彎接著跑（伺服器記著） */ }
    U.view = 'home'; U.run = null; U.wiz = null; U.res = null;
    const r = U.returnTo && U.returnTo.isConnected && U.returnTo.getClientRects().length ? U.returnTo : (mq.matches ? btnM : btnD);
    if (r) r.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------ 畫面重畫（保留捲動位置與焦點）
  let raf = 0;
  function changed() { if (!U.open || raf) return; raf = requestAnimationFrame(() => { raf = 0; if ((U.view === 'run' && !(U.run && U.run.revealed)) || U.view === 'wiz' || U.note) return; render(false); }); }   // 作答中、精靈、便條小窗：不被資料更新打斷
  function render(reset) {
    for (const t of layer.querySelectorAll('.fc-tab')) {
      const on = t.dataset.tab === U.tab;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
    }
    layer.querySelector('#fcPanel').setAttribute('aria-labelledby', `fcTab-${U.tab}`);
    const dot = layer.querySelector('#fcTab-duel .fc-dot'), sr = layer.querySelector('[data-tabsr]');
    const nd = hasNewInvite(); if (dot) dot.hidden = !nd; if (sr) sr.hidden = !nd;
    const key = `${U.tab}:${U.view}:${U.res || ''}`;
    const top = reset || wrap.dataset.key !== key ? 0 : body.scrollTop;
    const fk = doc.activeElement && layer.contains(doc.activeElement) ? doc.activeElement.getAttribute('data-fk') : null;
    const selStart = fk && doc.activeElement.selectionStart;
    wrap.dataset.key = key;
    wrap.innerHTML = (U.tab === 'board' ? boardHtml() : U.tab === 'roster' ? rosterHtml() : duelHtml()) + (U.tab !== 'duel' || U.view === 'home' ? feedbackHtml() : '');
    body.scrollTop = top;
    if (fk) { const el = wrap.querySelector(`[data-fk="${CSS.escape(fk)}"]`); if (el) { el.focus({ preventScroll: true }); if (selStart != null && el.setSelectionRange) try { el.setSelectionRange(selStart, selStart); } catch (e) { /* ignore */ } } }
    afterRender();
  }
  function afterRender() {
    if (U.tab === 'duel' && U.view === 'home' && S.member) {
      for (const [id, m] of Object.entries(S.inbox || {})) if (m && m.r === false && !U.marked.has(id)) { U.marked.add(id); W.markRead(id).catch(() => U.marked.delete(id)); }
    }
    if (U.tab === 'roster' && S.member && S.ob && !S.ob.r && !U.marked.has('ob:r')) { U.marked.add('ob:r'); W.setOb('r').catch(() => {}); }
    if (U.tab === 'board') onBoardScroll();
  }

  // ------------------------------------------------------------ 共用小元件
  function av(w, name, size = 36) {
    if (w && deps.avatar) return deps.avatar(w, name, size);
    const n = String(name || '?');
    const t = n.charCodeAt(0) > 0x2E80 ? n.slice(0, 1) : n.replace(/-/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
    let h = 0; for (const c of n) h += c.codePointAt(0);
    return `<span class="fc-av" style="--av-bg:${AVC[h % AVC.length]}" aria-hidden="true">${esc(t || '?')}</span>`;
  }
  const avG = (g, size) => { const n = nameOfG(g); return av(g === me ? deps.meW : wOfName(n), n, size); };
  const empty = (kind, icon, h, p, act = '') => `<div class="fc-empty" data-kind="${kind}" role="${kind === 'err' ? 'alert' : 'status'}">${I(icon)}<h4>${esc(h)}</h4>${p ? `<p>${esc(p)}</p>` : ''}${act}</div>`;
  const skel = (n = 4) => `<div class="fc-skel" aria-busy="true" aria-label="${esc(T.loading)}">${'<i></i>'.repeat(n)}</div>`;
  const modeName = (m) => (MODE[m] || MODE.A).name;
  function errCard(e) {
    if (!e) return '';
    if (e.code === 'NETWORK') return empty('err', 'wifi', T.netH, T.netP, e.retry ? `<button class="fc-btn fc-btn--line" type="button" data-act="retry">${esc(T.retry)}</button>` : '');
    if (e.code === 'INTERNAL') return empty('err', 'hourglass', T.busyH, T.busyP, e.retry ? `<button class="fc-btn fc-btn--line" type="button" data-act="retry">${esc(T.retry)}</button>` : '');
    if (e.code === 'LOCK') return empty('', 'lock', T.lockH, T.lockP);
    return empty('err', 'hourglass', errText(e.code, e.why, e.a), '');
  }
  function toast(text) {
    clearTimeout(U.toastT);
    toastEl.innerHTML = `${I('info')}${esc(text)}`; toastEl.hidden = false;
    U.toastT = setTimeout(() => { toastEl.hidden = true; }, 4500);
  }
  /** 呼叫 callable：錯誤轉成 { code, why, a }；斷線時記下來（畫面顯示「網路好像斷了」） */
  async function act(fn, { why = null, retry = null, banner = true } = {}) {
    try { const r = await fn(); if (U.err && (U.err.code === 'NETWORK' || U.err.code === 'INTERNAL')) U.err = null; return r; }
    catch (e) {
      const x = errOf(e); if (!x.why && why) x.why = why;
      if (banner && (x.code === 'NETWORK' || x.code === 'INTERNAL')) U.err = { ...x, retry };
      throw x;
    }
  }
  window.addEventListener('online', () => { U.net = false; if (U.err && U.err.code === 'NETWORK') U.err = null; changed(); });
  window.addEventListener('offline', () => { U.net = true; changed(); });

  // ------------------------------------------------------------ 對練分頁
  function duelHtml() {
    if (U.view === 'wiz') return wizHtml();
    if (U.view === 'run') return runHtml();
    if (U.view === 'res') return resHtml(U.res);
    const lit = Number(S.lamp && S.lamp.lit) || 0;
    const lampLine = lit >= 1 ? `<p class="fc-lampline"><i aria-hidden="true"></i>${esc(T.lampLine(lit))}</p>` : '';
    const firstTime = !lsGet('intro');
    const intro = firstTime || S.member !== true
      ? `<section class="fc-intro" aria-labelledby="fcIntroT"><div><h2 id="fcIntroT">${esc(T.introH)}</h2><p>${esc(T.introP1)}</p><p>${esc(T.introP2)}</p>`
        + `<div class="fc-acts"><button class="fc-btn fc-btn--go" type="button" data-act="wiz" data-fk="wiz">${I('flag')}${esc(T.goDuel)}</button><button class="fc-btn fc-btn--line" type="button" data-act="see-open" data-fk="see-open">${esc(T.seeOpen)}</button></div></div>`
        + `<figure><img src="${esc(deps.artBase || 'static/app/fsl/art/')}consent-art.svg" alt=""></figure></section>`
      : `<div class="fc-acts"><button class="fc-btn fc-btn--go" type="button" data-act="wiz" data-fk="wiz">${I('flag')}${esc(T.goDuel)}</button><button class="fc-btn fc-btn--line" type="button" data-act="see-open" data-fk="see-open">${esc(T.seeOpen)}</button></div>`;
    const net = U.net && !(U.err && U.err.code === 'NETWORK') ? errCard({ code: 'NETWORK' }) : '';
    if (S.member !== true) return (S.member === null ? skel(3) : '') + intro + lampLine + (U.err ? errCard(U.err) : '') + net;
    return hnoteHtml() + weekHtml() + intro + lampLine + (U.err ? errCard(U.err) : '') + net + inboxHtml() + openHtml() + mineHtml() + recordsHtml();
  }
  function hnoteHtml() {
    const ob = S.ob, p = myPub();
    if (!ob || ob.x || !p.j || deps.nowMs() - p.j > 14 * DAY) return '';
    const done = [!!ob.r, !!ob.d, !!ob.w];
    if (done.every(Boolean)) {
      U.hnoteAll = true;
      return `<section class="fc-hnote" aria-labelledby="fcHnT"><h4 id="fcHnT">${esc(T.hnoteH)}</h4><p>${esc(T.hnoteAll)}</p><button class="fc-btn fc-btn--quiet" type="button" data-act="hnote-hide">${esc(T.hnoteHide)}</button></section>`;
    }
    return `<section class="fc-hnote" aria-labelledby="fcHnT"><h4 id="fcHnT">${esc(T.hnoteH)}</h4><p>${esc(T.hnoteP)}</p><ul>`
      + T.hnote.map((t, i) => `<li${done[i] ? ' data-done' : ''}>${esc(t)}</li>`).join('') + `</ul><button class="fc-btn fc-btn--quiet" type="button" data-act="hnote-hide" data-fk="hnote">${esc(T.hnoteHide)}</button></section>`;
  }
  function weekHtml() {
    if (myDay() < 1 || S.wk === undefined) return '';
    const w = S.wk, n = Number(S.wkAgg && S.wkAgg.n) || 0;
    const agg = n >= 5 ? `<p class="fc-week__agg">${esc(T.wkAgg(n))}</p>` : '';
    if (w && w.k !== undefined) return `<section class="fc-week" data-st="done" aria-labelledby="fcWkT"><div><h4 id="fcWkT">${esc(T.wkH)}</h4><p>${esc(T.wkDone)}</p></div>${TURN_ART}${agg}</section>`;
    const why = U.whyOpen && w ? `<p class="fc-why">${esc(w.why === 1 ? T.wkWhy1 : T.wkWhy2(U.whyDay || '?'))}</p>` : '';
    return `<section class="fc-week" aria-labelledby="fcWkT"><div><h4 id="fcWkT">${esc(T.wkH)}</h4><p>${esc(T.wkP)}</p></div>${TURN_ART}`
      + `<div class="fc-acts"><button class="fc-btn fc-btn--go" type="button" data-act="week" data-fk="week">${esc(T.wkGo)}</button>`
      + `<button class="fc-btn fc-btn--quiet" type="button" data-act="why" data-fk="why" aria-expanded="${U.whyOpen}">${esc(T.wkWhy)}</button></div>${why}${agg}</section>`;
  }
  function inviteSub(m, day) {
    if (m === 'B2') return MODE.B2.sub;
    return T.invSub(day, MODE[m] && m !== 'A' ? MODE[m].sub : MODE.A.invSub);   // 單圈對練：「五個彎，只看過得乾不乾淨」（5.20.1）
  }
  function inboxHtml() {
    if (S.inbox == null) return skel(2);
    const now = deps.nowMs();
    const list = W.inboxView(Object.fromEntries(Object.entries(S.inbox).filter(([cid, m]) => !cid.startsWith('n_') && m && !m.ty)), 999).shown
      .filter((x) => { const ch = S.ch[x.cid]; return ch && ch.st === 'open' && now < ch.t1; });
    const head = `<h3>${I('mail')}${esc(T.inboxH)}${list.length ? `<span class="fc-count">${esc(T.count(list.length))}</span>` : ''}</h3>`;
    if (!list.length) return `<section class="fc-sec">${head}${empty('', 'mail', T.noInvH, T.noInvP)}</section>`;
    const card = (x) => {
      const ch = S.ch[x.cid], o = U.invOpts[x.cid] || {};
      const lockSp = ch.sp === false && (ch.m === 'A' || ch.m === 'B1'), lockPr = ch.rk === 'practice';
      const sw = (k, on, locked, t, sub) => `<div class="fc-opt" role="switch" tabindex="0" data-act="opt" data-k="${k}" data-cid="${esc(x.cid)}" data-fk="opt-${k}-${esc(x.cid)}" aria-checked="${on}"${locked ? ' aria-disabled="true"' : ''}><span class="fc-switch" aria-hidden="true"></span><span>${esc(t)}<small>${esc(sub)}</small></span></div>`;
      const opts = [];
      if (ch.m === 'A' || ch.m === 'B1') opts.push(sw('sp', lockSp || !!o.sp, lockSp, T.optSpeed, T.optSpeedWhy));
      if (ch.rk === 'board' || ch.rk === 'practice') opts.push(sw('pr', lockPr || !!o.pr, lockPr, T.optPractice, T.optWhy2));
      const name = x.n || nameOfG(x.by);
      const recLine = (ch.m === 'A' || ch.m === 'B1') && ch.rk === 'board' ? `<p class="fc-invcard">${esc(T.invCard)}</p>` : '';   // 戰績公開以後，被邀請的人最重要的控制權（9.3 第 21 列）
      return `<li class="fc-card fc-inv">${avG(x.by)}<h4>${esc((ch.re ? T.invRe : T.invH)(name, ch.m === 'B1' || ch.m === 'B2' ? null : ch.day, modeName(ch.m)))}</h4><p>${esc(inviteSub(ch.m, ch.m === 'B1' ? null : ch.day))}</p>`
        + `<div>${recLine}${opts.length ? `<div class="fc-opts">${opts.join('')}</div>` : ''}<div class="fc-acts"><button class="fc-btn fc-btn--even" type="button" data-act="accept" data-cid="${esc(x.cid)}" data-fk="acc-${esc(x.cid)}">${esc(T.go)}</button>`
        + `<button class="fc-btn fc-btn--even" type="button" data-act="decline" data-cid="${esc(x.cid)}" data-fk="dec-${esc(x.cid)}">${esc(T.notNow)}</button></div><p class="fc-fine">${esc(T.invFine(name))}</p></div></li>`;
    };
    const shown = list.slice(0, 10), folded = list.slice(10);
    return `<section class="fc-sec">${head}<p class="fc-calm">${I('lamp')}${esc(T.calm)}</p><ul class="fc-list">${shown.map(card).join('')}</ul>`
      + (folded.length ? `<details class="fc-older"><summary>${esc(T.olderInv)}</summary><ul class="fc-list">${folded.map(card).join('')}</ul></details>` : '') + '</section>';
  }
  function openHtml() {
    if (S.chpub == null) return '';
    const now = deps.nowMs(), d = myDay();
    const list = Object.entries(S.chpub).map(([cid, x]) => ({ cid, ...x })).filter((x) => x.by !== me && x.t1 > now && (x.m === 'B2' || d >= (x.maxd || 1)))
      .sort((a, b) => (b.pc ? 1 : 0) - (a.pc ? 1 : 0) || byName(a.n || '', b.n || ''));
    const items = list.map((x) => {
      const name = x.n || nameOfG(x.by), day = x.m === 'B2' ? (GAMES[x.game] || '') : x.m === 'B1' ? '' : T.plateDay(x.maxd).replace('跑到', '');
      const hl = U.hlCid && U.hlCid === x.cid ? ' data-hl' : '';
      if (x.pc) return `<li class="fc-card fc-pub fc-pub--pc"${hl}>${avG(x.by)}<div><b>${esc(T.pcH(name, x.maxd))}</b><span>${PCMARK}　${esc(T.pcSub)}</span></div><button class="fc-btn fc-btn--go" type="button" data-act="take" data-cid="${esc(x.cid)}" data-fk="take-${esc(x.cid)}">${esc(T.pcGo)}</button></li>`;
      return `<li class="fc-card fc-pub"${hl}>${avG(x.by)}<div><b title="${esc(name)}">${esc(name)}</b><span><span class="fc-mode">${esc(modeName(x.m))}</span>　${esc(day ? `${day}・` : '')}${esc(T.openTag)}</span></div>`
        + `<button class="fc-btn fc-btn--go" type="button" data-act="take" data-cid="${esc(x.cid)}" data-fk="take-${esc(x.cid)}">${esc(T.go)}</button></li>`;
    });
    return `<section class="fc-sec" id="fcOpen" tabindex="-1"><h3>${I('users')}${esc(T.openH)}<span class="fc-count">${esc(T.openCount)}</span></h3>`
      + (items.length ? `<ul class="fc-list">${items.join('')}</ul>` : `<p class="fc-note">${esc(T.noOpen)}</p>`)
      + (list.some((x) => x.pc) ? `<p class="fc-coachline">${av(null, '葉', 28)}${esc(T.coach)}</p>` : '') + '</section>';
  }
  /** 我發起的、我跑過的每一場（my/{uid}/runs 有紀錄＝自己跑完了五個彎） */
  function myMatches() {
    return Object.entries(S.runs || {}).filter(([cid]) => !cid.startsWith('wk_')).map(([cid, r]) => ({ cid, r, ch: S.ch[cid] })).filter((x) => x.ch);
  }
  const stateOf = hostState;
  /** 等待中的邀請到期那一刻自動重畫（不用重新整理就換成「這場沒有成局」） */
  let expT = 0;
  function armExpiry(list, now) {
    clearTimeout(expT);
    const next = Math.min(...list.map((x) => Number(x.ch.t1) || Infinity).filter((t) => t > now));
    if (Number.isFinite(next)) expT = setTimeout(changed, Math.min(next - now + 200, 2 ** 31 - 1));
  }
  function mineHtml() {
    const now = deps.nowMs();
    const list = myMatches().filter((x) => x.ch.by === me && stateOf(x.ch, now) !== 'done' && stateOf(x.ch, now) !== 'void').sort((a, b) => b.ch.t0 - a.ch.t0);
    armExpiry(list, now);
    if (!list.length) return '';
    const items = list.map(({ cid, ch }) => {
      const st = stateOf(ch, now), d = ch.m === 'B1' ? null : ch.m === 'B2' ? null : ch.day, m = modeName(ch.m);
      const toName = ch.to ? nameOfG(ch.to) : null;
      if (st === 'wait') {
        if (ch.pc) return `<li class="fc-card fc-mine" data-st="wait">${`<span class="fc-st">${I('lamp')}</span>`}<div><b>${esc(T.pcWaitH(ch.day))}</b><span>${esc(T.pcWaitP)}</span></div></li>`;
        return `<li class="fc-card fc-mine" data-st="wait"><span class="fc-st">${I('hourglass')}</span><div><b>${esc(toName ? T.waitH(toName, d, m) : T.waitOpenH(d, m))}</b><span>${esc(toName ? T.waitP(toName) : T.waitOpenP)}</span></div></li>`;
      }
      return `<li class="fc-card fc-mine" data-st="nogame"><span class="fc-st">${I('pause')}</span><div><b>${esc(ch.pc ? T.pcWaitH(ch.day) : toName ? T.waitH(toName, d, m) : T.waitOpenH(d, m))}</b><span>${esc(ch.pc ? T.pcNogame : T.nogame)}</span></div>`
        + `<button class="fc-btn fc-btn--line" type="button" data-act="${ch.pc ? 'wiz-pc' : 'wiz-pub'}" data-fk="hang-${esc(cid)}">${esc(ch.pc ? T.whoPc : T.hangOpen)}</button></li>`;
    });
    return `<section class="fc-sec"><h3>${I('send')}${esc(T.mineH)}</h3><ul class="fc-list">${items.join('')}</ul></section>`;
  }
  function recordsHtml() {
    const now = deps.nowMs();
    const list = myMatches().filter((x) => { const s = stateOf(x.ch, now); return s === 'done' || s === 'void'; }).sort((a, b) => (b.ch.te || b.r.t) - (a.ch.te || a.r.t));
    const items = list.map(({ cid, ch }) => {
      const other = ch.by === me ? ch.opp : ch.by, oname = nameOfG(other);
      const d = ch.m === 'B1' || ch.m === 'B2' ? null : ch.day;
      if (ch.st === 'void') return `<li class="fc-card fc-mine" data-st="nogame"><span class="fc-st">${I('pause')}</span><div><b>${esc(T.doneH(oname, d, modeName(ch.m)))}</b><span>${esc(T.voidP)}</span></div></li>`;
      const nt = S.note[cid] && S.note[cid][other];
      const got = nt && T.notes[nt.k] ? `<p class="fc-recv fc-recv--note">${I('pin')}${esc(T.gotNote(oname, T.notes[nt.k].replace('{d}', nt.d || '＿')))}</p>` : '';
      return `<li class="fc-card fc-mine" data-st="done"><span class="fc-st">${I('flag')}</span><div><b>${esc(T.doneH(oname, d, modeName(ch.m)))}</b><span>${esc(T.doneP)}</span>${got}</div>`
        + `<button class="fc-btn fc-btn--line" type="button" data-act="res" data-cid="${esc(cid)}" data-fk="res-${esc(cid)}">${esc(T.seeRes)}</button></li>`;
    });
    // 收到的揮旗（不顯示時間、不顯示數量以外的東西）
    const kd = Object.entries(S.kudos || {}).map(([eid, froms]) => ({ eid, froms: Object.entries(froms || {}).sort((a, b) => a[1] - b[1]), t: Math.max(0, ...Object.values(froms || {})) }))
      .filter((x) => x.froms.length && kudoWhat(x.eid)).sort((a, b) => b.t - a.t)
      .map((x) => `<li class="fc-card fc-mine" data-st="done"><span class="fc-st">${KFLAG.replace('<svg', '<svg class="fc-ico"')}</span><div><p class="fc-recv fc-recv--kudo">${esc(kudoLine(x.froms.map(([g]) => nameOfG(g)), kudoWhat(x.eid)))}</p></div></li>`);
    if (!items.length && !kd.length) return '';
    return `<section class="fc-sec"><h3>${I('book')}${esc(T.recH)}</h3><ul class="fc-list">${kd.join('')}${items.join('')}</ul></section>`;
  }

  // ------------------------------------------------------------ 發起精靈（B4）
  /**
   * o = { who:'pub'|'named'|'pc', to（遊戲 uid）, via（avail｜lounge｜card，送給 fslInvite）, coop（對方只想並肩：直接跳並肩一圈，不能選其他） }
   * 第一波（12-20）：預選〔只比過彎〕（5.20.3）；第 2 步不列手感賽（5.20.2）。
   */
  function startWiz(o = {}) {
    const first = !Object.keys(S.runs || {}).some((k) => !k.startsWith('wk_'));
    const coopTo = o.coop && o.to ? o.to : null;
    U.wiz = { step: 1, who: o.who || 'pub', to: o.to || null, mode: o.who === 'pc' || coopTo ? 'C' : (first ? 'C' : 'A'), day: null, game: null, rk: 'board', speed: false, rid: null, err: null, q: '', sending: false,
      via: o.via || null, viaUrl: o.via || null, coopTo };
    if (o.who === 'pc' || coopTo) U.wiz.step = 3;
    U.view = 'wiz'; U.err = null;
  }
  const isCoopEntry = (v) => !!v && (v.coop === 1 || v.coop === true) && Number(v.until) > deps.nowMs();
  /** 這位同事這次只想並肩（板上選了「只想並肩一圈」，或網址帶 coop=1）→ 精靈只能跑並肩一圈；伺服器 fslInvite 也擋 */
  const coopOnly = (z) => z.who === 'named' && !!z.to && (z.to === z.coopTo || isCoopEntry(S.avail && S.avail[z.to]));
  const hostedOpen = () => myMatches().filter((x) => x.ch.by === me && stateOf(x.ch, deps.nowMs()) === 'wait');
  const pair7 = (g) => myMatches().some((x) => x.ch.by === me && x.ch.to === g && deps.nowMs() - x.ch.t0 < 7 * DAY);
  const bothDay = () => { const z = U.wiz; if (z.who === 'named' && z.to) return Math.min(myDay(), Number((S.pub[z.to] || {}).d) || 0); return myDay(); };
  function wizSteps(cur) {
    return `<ol class="fc-steps" aria-label="${esc(T.stepsLabel)}">${T.steps.map((t, i) => `<li${i + 1 < cur ? ' data-done' : ''}${i + 1 === cur ? ' aria-current="step"' : ''}>${i + 1}. ${esc(t)}</li>`).join('')}</ol>`;
  }
  const pick = (grp, val, icon, b, s, on, dis = false, fk = '') => `<button class="fc-pick" type="button" role="radio" data-act="pick" data-g="${grp}" data-v="${esc(val)}" data-fk="${fk || `${grp}-${esc(val)}`}" aria-checked="${on}"${dis ? ' aria-disabled="true"' : ''}>${icon ? `<span class="fc-pi">${I(icon)}</span>` : ''}<b>${esc(b)}</b><span>${esc(s)}</span></button>`;
  function wizHtml() {
    const z = U.wiz; if (!z) return '';
    const lastStep = z.mode === 'C' || z.mode === 'B2' ? 3 : 4;
    let inner = '', canNext = true, go = T.next, note = '';
    if (z.step === 1) {
      const pcBusy = hostedOpen().some((x) => x.ch.pc);
      inner = `<p class="fc-q">${esc(T.q1)}</p><div class="fc-picks fc-picks--2" role="radiogroup" aria-label="${esc(T.q1)}">`
        + pick('who', 'pub', 'users', T.whoPub, T.whoPubSub, z.who === 'pub') + pick('who', 'named', 'car', T.whoNamed, T.whoNamedSub, z.who === 'named')
        + pick('who', 'pc', 'lamp', T.whoPc, pcBusy ? T.pcBusy : T.whoPcSub, z.who === 'pc', pcBusy) + '</div>';
      if (z.who === 'named') {
        const q = z.q.trim();
        const board = availBoard(S.avail, deps.nowMs(), me, S.pub);
        const whoBtn = (g, name, src, tag = '') => `<button type="button" class="fc-whoopt" role="radio" data-act="who-pick" data-g="${esc(g)}" data-src="${src}" data-fk="who-${src}-${esc(g)}" aria-checked="${z.to === g}">${av(wOfName(name), name)}<span>${esc(name)}</span>${tag}</button>`;
        const cands = Object.entries(S.pub || {}).filter(([g, p]) => g !== me && p && p.n && (!q || p.n.includes(q))).sort((a, b) => byName(a[1].n, b[1].n)).slice(0, 8);
        // 今天可以約：板上的人先列（只給成員看；每天隨機排一次、當天固定；5.18.1）。下面才是搜尋其他同事
        inner += `<section class="fc-avail" aria-labelledby="fcAvH"><h4 id="fcAvH">${I('lamp')}${esc(T.availH)}</h4>`
          + (board.length ? `<div class="fc-whores fc-whores--avail" role="radiogroup" aria-label="${esc(T.availH)}">${board.map((x) => whoBtn(x.g, x.n, 'avail', x.coop ? `<em class="fc-coop">${esc(T.availCoop)}</em>` : '')).join('')}</div>` : `<p class="fc-note" data-k="availEmpty">${esc(T.availEmpty)}</p>`)
          + `</section><p class="fc-more">${esc(T.availMore)}</p>`
          + `<label class="fc-who">${I('search')}<input type="search" data-act="who-q" data-fk="who-q" value="${esc(z.q)}" placeholder="${esc(T.whoSearch)}" aria-label="${esc(T.whoSearch)}" autocomplete="off"></label>`
          + `<div class="fc-whores" role="radiogroup" aria-label="${esc(T.whoNamed)}">${cands.length ? cands.map(([g, p]) => whoBtn(g, p.n, 'q')).join('') : `<p class="fc-note">${esc(T.whoNone)}</p>`}</div>`;
        if (z.to) {
          const n = nameOfG(z.to);
          if (pair7(z.to)) { note = `<p class="fc-note" data-k="pair7">${esc(T.pair7(n))}</p>`; canNext = false; }
          else if (bothDay() < 1) { note = `<p class="fc-note" data-k="nocommon">${esc(T.noCommon)}</p>`; canNext = false; }
          else if (coopOnly(z)) note = `<p class="fc-note" data-k="coop">${esc(T.coopOnly(n))}</p>`;
        } else canNext = false;
      } else if (z.who === 'pc' && pcBusy) canNext = false;
      if (myDay() < 1) { note = `<p class="fc-note" data-k="nocommon">${esc(T.noCommon)}</p>`; canNext = false; }
    } else if (z.step === 2) {
      inner = `<p class="fc-q">${esc(T.q2)}</p><div class="fc-picks fc-picks--2" role="radiogroup" aria-label="${esc(T.q2)}">`
        + pick('mode', 'A', 'flag', MODE.A.name, MODE.A.sub, z.mode === 'A') + pick('mode', 'C', 'lamp', MODE.C.name, MODE.C.sub, z.mode === 'C')
        + pick('mode', 'B1', 'book', MODE.B1.name, MODE.B1.sub, z.mode === 'B1') + (deps.showB2 ? pick('mode', 'B2', 'pit', MODE.B2.name, MODE.B2.sub, z.mode === 'B2') : '') + '</div>';   // 第一波不列手感賽（後台 soc.b 預設關，5.20.2）；第二波打開時傳 deps.showB2
    } else if (z.step === 3 && z.mode === 'B2') {
      inner = `<p class="fc-q">${esc(T.q3game)}</p><div class="fc-days" role="radiogroup" aria-label="${esc(T.q3game)}">${Object.entries(GAMES).map(([g, n]) => pick('game', g, '', n, '', z.game === g)).join('')}</div><p class="fc-note">${esc(T.gameNote)}</p>`;
      canNext = !!z.game;
    } else if (z.step === 3) {
      const both = bothDay(), named = z.who === 'named';
      inner = `<p class="fc-q">${esc(T.q3)}</p><div class="fc-days" role="radiogroup" aria-label="${esc(T.q3)}">`
        + [1, 2, 3, 4, 5].map((d) => pick('day', String(d), '', T.plateDay(d).replace('跑到', ''), d <= both ? (named ? T.dayBoth : T.dayMine) : (named ? T.dayNot : T.dayNotMine), z.day === d, d > both)).join('')
        + `</div><p class="fc-note">${esc(named ? T.dayNote : T.dayNoteOpen)}</p>`;
      canNext = !!z.day && z.day <= both;
    } else {
      inner = `<p class="fc-q">${esc(T.q4)}</p><div class="fc-picks fc-picks--2" role="radiogroup" aria-label="${esc(T.q4)}">`
        + pick('rk', 'board', 'flag', T.rkBoard, T.rkBoardSub, z.rk === 'board') + pick('rk', 'practice', 'swap', T.rkPractice, T.rkPracticeSub, z.rk === 'practice') + '</div>'
        + `<p class="fc-note">${esc(T.rkNote)}</p>`;
      if (z.mode === 'A' || z.mode === 'B1') inner += `<p class="fc-q fc-q--sub">${esc(T.q4b)}</p><div class="fc-picks fc-picks--2" role="radiogroup" aria-label="${esc(T.q4b)}">`
        + pick('sp', '0', 'eye', T.spOff, T.spOffSub, !z.speed) + pick('sp', '1', 'turn', T.spOn, T.spOnSub, z.speed) + '</div>';   // 預選〔只比過彎〕（5.20.3）
    }
    if (z.step === lastStep || (z.step === 3 && z.who === 'pc')) {
      go = T.depart;
      inner += `<p class="fc-note">${esc(z.who === 'pc' ? T.goLastPc : z.mode === 'B2' ? T.goLastB2 : T.goLast)}</p>`;
    }
    const err = z.err ? errCard(z.err) : '';
    const backAct = z.step === 1 ? 'wiz-cancel' : 'wiz-back';
    return `<div class="fc-wiz">${wizSteps(z.step)}${inner}${note}${err}<div class="fc-wiz__foot"><button class="fc-btn fc-btn--quiet" type="button" data-act="${backAct}" data-fk="wiz-back">${esc(z.step === 1 ? T.cancel : T.back)}</button>`
      + `<button class="fc-btn fc-btn--go" type="button" data-act="wiz-next" data-fk="wiz-next"${canNext && !z.sending ? '' : ' disabled'}>${esc(go)}</button></div></div>`;
  }
  function wizNext() {
    const z = U.wiz;
    if (z.step === 1) { const c = z.who === 'pc' || coopOnly(z); z.step = c ? 3 : 2; if (c) z.mode = 'C'; }
    else if (z.step === 2) z.step = z.mode === 'B1' ? 4 : 3;
    else if (z.step === 3 && (z.mode === 'C' || z.mode === 'B2' || z.who === 'pc')) return depart();
    else if (z.step === 3) z.step = 4;
    else return depart();
    z.err = null; render(false); focusFirst();
  }
  function wizBack() {
    const z = U.wiz;
    if (z.step === 4) z.step = z.mode === 'B1' ? 2 : 3;
    else if (z.step === 3) z.step = z.who === 'pc' || coopOnly(z) ? 1 : 2;
    else if (z.step === 2) z.step = 1;
    z.err = null; render(false); focusFirst();
  }
  function focusFirst() { const q = wrap.querySelector('.fc-q, .fc-turn__n, h2'); if (q) { q.tabIndex = -1; q.focus({ preventScroll: true }); } body.scrollTop = 0; }
  async function depart() {
    const z = U.wiz; if (z.sending) return;
    z.rid = z.rid || W.newRid(); z.sending = true; z.err = null; render(false);
    const opts = { mode: z.mode, rid: z.rid };
    if (z.mode === 'A' || z.mode === 'C') opts.day = z.day;
    if (z.mode === 'B2') opts.game = z.game;
    if (z.mode === 'A' || z.mode === 'B1') { opts.speed = z.speed; opts.rk = z.rk; }
    if (z.mode === 'B2') opts.rk = z.rk;
    if (z.who === 'named' && z.to) opts.to = z.to;
    if (z.who === 'pc') opts.pc = true;
    if (z.via) opts.via = z.via;   // 從交誼廳（lounge）、可約板（avail）、車隊卡（card）過來的：伺服器只記總數，不連到人
    let made = null;
    try {
      const r = await act(() => W.client.invite(opts), { retry: depart, banner: false });
      made = r.cid;
      const s = await act(() => W.client.start(r.cid, { big: false, sp: z.mode === 'A' || z.mode === 'B1' ? z.speed : false }), { banner: false });
      beginRun(r.cid, s, { host: true, mode: z.mode, day: z.day, speed: (z.mode === 'A' || z.mode === 'B1') && z.speed, to: opts.to || null, pc: !!opts.pc });
    } catch (x) {
      z.sending = false;
      if (x.code === 'ALREADY' && made) { U.wiz = null; U.view = 'res'; U.res = made; return render(true); }   // 這一場早就跑完了（另一個分頁或裝置）：直接看結果
      // CAP 的情況（open／pc／pair_day／pair_7d）由伺服器 details.why 帶；沒帶就用通用句，不用猜的（猜錯會寫錯規則，P&C V5）
      if (x.code === 'CAP' && x.why === 'pair_7d' && !x.a && z.to) x.a = nameOfG(z.to);
      if (x.code === 'NOT_ELIGIBLE' && z.mode === 'B2') x.why = 'b2';
      z.err = { ...x, retry: x.code === 'NETWORK' || x.code === 'INTERNAL' };
      render(false);
      const e = wrap.querySelector('.fc-empty[role=alert]'); if (e) e.scrollIntoView({ block: 'nearest' });
    }
  }

  // ------------------------------------------------------------ 作答（B5）：沒有倒數、沒有計時條；選了就揭曉，揭曉後捲到判定
  function beginRun(cid, s, ctx) {
    if (s && s.game) { U.run = { cid, b2: s.game, ...ctx }; U.view = 'run'; render(true); focusFirst(); return; }
    U.run = { cid, q: s.q, revealed: null, done: false, out: null, ...ctx }; U.view = 'run'; U.wiz = null;
    render(true); focusFirst();
  }
  const easeLine = (rv) => (needEase(rv) ? `<p class="fc-verdict__ease">${esc(T.againEase)}</p>` : '');
  function runHtml() {
    const r = U.run; if (!r) return '';
    if (r.b2) {
      const href = `${gameUrl}?duel=${encodeURIComponent(r.cid)}`;
      return `<section class="fc-res fc-b2"><p class="fc-res__k">${esc(MODE.B2.name)}${GAMES[r.b2] ? `・${esc(GAMES[r.b2])}` : ''}</p><h2>${esc(T.b2Open)}</h2>`
        + `<div class="fc-acts"><a class="fc-btn fc-btn--go" href="${esc(href)}" target="_blank" rel="noopener">${I('pit')}${esc(T.b2Go)}</a><button class="fc-btn fc-btn--quiet" type="button" data-act="home">${esc(T.btnBack)}</button></div></section>`;
    }
    if (r.end) return runEndHtml(r);
    const q = r.q, n = q.n || 5, i = q.i;
    const weekly = !!r.weekly;
    const top = weekly ? `<div class="fc-run__top"><span class="fc-run__k">${esc(T.wkTop(r.day || '?'))}</span></div>`
      : `<div class="fc-run__top"><span class="fc-run__k">${esc(T.runK(r.mode === 'B1' ? null : r.day, modeName(r.mode), r.oppName || null))}</span>${r.speed ? `<span class="fc-run__pace">${I('turn')}${esc(T.runPace)}</span>` : ''}`
        + `<ol class="fc-lap" aria-label="${esc(T.lapLabel)}">${Array.from({ length: n }, (_, k) => `<li${k < i || (k === i && r.revealed) ? ' data-done' : ''}${k === i ? ' aria-current="step"' : ''} aria-label="${esc(T.turnN(k + 1))}${k < i ? esc(T.turnDone) : k === i ? esc(T.turnNow) : ''}">${k + 1}</li>`).join('')}</ol></div>`;
    const scene = Array.isArray(q.card) && q.card.length ? `<p class="fc-scene">${q.card.map(esc).join('<br>')}</p>` : '';
    const ask = q.ask ? `<p class="fc-stem">${esc(q.stem)}</p>${scene}<p class="fc-ask">${esc(q.ask)}</p>` : `${scene}<p class="fc-ask">${esc(q.stem)}</p>`;
    const rv = r.revealed;
    const ans = q.opts.map((o, k) => `<li><button class="fc-ans" type="button" data-act="ans" data-i="${k}" data-fk="ans-${k}" aria-pressed="${!!rv && rv.choice === k}"${rv || r.sending ? ' disabled' : ''}><kbd aria-hidden="true">${k + 1}</kbd><span>${esc(o)}</span></button></li>`).join('');
    const verdict = rv ? `<div class="fc-verdict" data-k="${rv.k ? 'clean' : 'again'}" role="status"><span class="fc-verdict__mark">${rv.k ? CLEAN : AGAIN}</span><div><b>${esc(weekly ? (rv.k ? T.wkClean : T.wkAgain) : (rv.k ? T.clean : T.again))}</b>${easeLine(rv)}${rv.explain ? `<p>${esc(rv.explain)}</p>` : ''}</div></div>` : '';
    const wkMore = rv && weekly ? (rv.k ? '' : reviewBlock(rv.review || [], null)) + glowHtml(r.answeredAt, r.ledgerKey) : '';
    const foot = rv ? `<div class="fc-run__foot"><button class="fc-btn fc-btn--go" type="button" data-act="${weekly ? 'home' : 'next'}" data-fk="next">${esc(weekly ? T.backFleet : rv.done ? T.seeResult : T.nextTurn)}${weekly ? '' : I('turn')}</button></div>`
      : `<p class="fc-keys">${esc(r.speed ? T.keysSpeed : T.keysCalm)}</p>`;
    const err = U.err ? errCard(U.err) : '';
    return `<div class="fc-run">${top}<section class="fc-turn" aria-labelledby="fcTurnN"><h3 class="fc-turn__n" id="fcTurnN" tabindex="-1">${esc(weekly ? T.wkH : T.turnN(i + 1))}</h3>${ask}`
      + `<ul class="fc-opts2" aria-label="${esc(T.pick)}">${ans}</ul>${verdict}${wkMore}</section>${err}${foot}</div>`;
  }
  function runEndHtml(r) {
    if (r.out && r.out.result && r.out.result.void) return `<article class="fc-res"><p class="fc-res__k">${esc(T.runK(r.day, modeName(r.mode)))}</p><h2>${esc(T.voidH)}</h2><div class="fc-acts"><button class="fc-btn fc-btn--quiet" type="button" data-act="home">${esc(T.btnBack)}</button></div></article>`;
    return `<article class="fc-res"><p class="fc-res__k">${esc(T.runK(r.mode === 'B1' ? null : r.day, modeName(r.mode)))}</p><h2>${esc(r.to || !r.pc ? (r.to ? T.hostDone : T.hostDonePub) : T.pcWaitP)}</h2>`
      + `<div class="fc-acts"><button class="fc-btn fc-btn--go" type="button" data-act="home" data-fk="home">${esc(T.btnBack)}</button></div></article>`;
  }
  async function answer(k) {
    const r = U.run; if (!r || r.revealed || r.sending) return;
    r.sending = true; render(false);
    const call = () => W.client.answer(r.cid, r.q.i, k);
    try {
      const out = await act(call, { retry: () => answer(k), why: r.weekly ? 'weekly' : null });
      r.sending = false;
      r.revealed = { choice: k, k: !!out.k, explain: out.explain, review: out.review || [], done: !!out.done };
      if (!out.k) { const keys = JSON.parse(lsGet(`rv_${r.cid}`) || '[]'); for (const x of out.review || []) if (!keys.includes(x)) keys.push(x); lsSet(`rv_${r.cid}`, JSON.stringify(keys.slice(0, 6))); }
      r.out = out;
      if (r.weekly) { r.answeredAt = deps.nowMs(); r.ledgerKey = `g_wk_${weekKey(deps.nowMs())}`; watchLedger(r.ledgerKey); }
      render(false);
      const f = wrap.querySelector('.fc-run__foot'); if (f) f.scrollIntoView({ block: 'end' });
      const v = wrap.querySelector('.fc-verdict'); if (v) { v.tabIndex = -1; }
      const nb = wrap.querySelector('[data-act="next"], [data-act="home"]'); if (nb) nb.focus({ preventScroll: true });
    } catch (x) {
      r.sending = false;
      if (x.code === 'ALREADY' && !r.weekly) { U.run = null; U.view = 'res'; U.res = r.cid; U.err = null; return render(true); }   // 這一場在別的分頁或裝置已經跑完：直接看結果
      if (x.code === 'ALREADY' || x.code === 'ORDER') U.err = { ...x, why: r.weekly ? 'weekly' : x.why };
      render(false);
    }
  }
  function nextTurn() {
    const r = U.run, out = r.out;
    if (out && out.q) { r.q = out.q; r.revealed = null; r.out = null; U.err = null; render(false); focusFirst(); return; }
    if (out && out.result) {
      if (out.result.host) { r.end = true; render(true); focusFirst(); return; }
      U.view = 'res'; U.res = r.cid; U.run = null; render(true); focusFirst();
    }
  }

  // ------------------------------------------------------------ 結果卡（B6）
  function reviewBlock(keys, cid) {
    const links = keys.map((k) => REVIEW[k]).filter(Boolean);
    if (!links.length) return '';
    const pinK = links.find((x) => x.game.startsWith('lesson:')) || links[0];
    return `<div class="fc-review"><h3>${I('turn')}${esc(T.reviewH)}</h3><ul><li>${links.map((x) => `<a href="${esc(`${gameUrl}?open=${encodeURIComponent(x.game)}`)}" target="_blank" rel="noopener" data-act="rv-link"${cid ? ` data-cid="${esc(cid)}"` : ''}>${esc(x.label)}</a>`).join('')}</li></ul>`
      + `<a class="fc-btn fc-btn--quiet" href="${esc(`${gameUrl}?pin=${encodeURIComponent(pinK.game)}`)}" target="_blank" rel="noopener">${I('pin')}${esc(T.pin)}</a></div>`;
  }
  /** 光點亮起：讀自己的帳本（ledger/{我}/{key}）。since＝成局（或作答）時間：帳本晚一點才寫，15 秒內還沒有就先不寫，避免把「還在入帳」誤寫成上限 */
  function glowHtml(since, ...keys) {
    const same = U.glowSame; U.glowSame = null;                         // 再戰一圈：同一位對手這週亮過了，就寫 5.20.5 那句（resHtml 在呼叫前設）
    if (deps.nowMs() < (deps.gameStart || 0)) return '';                // 社交層開放日前：光點排隊，不寫數字
    const ks = keys.filter(Boolean); if (!ks.length) return '';
    if (ks.some((k) => S.ledger[k] === undefined)) return '';
    const a = ks.reduce((s, k) => s + (Number(S.ledger[k] && S.ledger[k].a) || 0), 0);
    const wait = 15000 - (deps.nowMs() - (since || 0));
    if (a <= 0 && wait > 0) { setTimeout(changed, wait + 50); return ''; }
    return `<p class="fc-glow">${JAR}<span>${a > 0 ? esc(T.glow(a)) : ''}${a > 0 ? '' : `<small>${esc(same ? T.glowSame(same) : T.glowCap)}</small>`}</span></p>`;
  }
  function cars(r) {
    const ahead = r.res > 0, behind = r.res < 0;
    const g1 = behind ? '18px' : '0px', g2 = ahead ? '18px' : '0px';
    const art = deps.artBase || 'static/app/fsl/art/';
    return `<div class="fc-cars" role="img" aria-label="${esc(T.carsLabel)}"><div class="fc-carrow"><span>${esc(T.you)}</span><div class="fc-track"><img src="${esc(art)}car-1.svg" alt="" style="--gap:${g1}"></div></div>`
      + `<div class="fc-carrow"><span title="${esc(r.oppName)}">${esc(r.oppName)}</span><div class="fc-track"><img src="${esc(art)}car-2.svg" alt="" style="--gap:${g2}"></div></div></div>`;
  }
  function resHtml(cid) {
    const ch = S.ch[cid], sum = S.cha[cid];
    const back = `<div class="fc-acts"><button class="fc-btn fc-btn--quiet" type="button" data-act="home" data-fk="home">${esc(T.btnBack)}</button></div>`;
    if (!ch) return skel(3);
    const r = resultFor(me, ch, sum);
    const k = `<p class="fc-res__k">${esc(T.runK(ch.m === 'B1' || ch.m === 'B2' ? null : ch.day, modeName(ch.m)))}</p>`;
    if (!r) {
      if (ch.st === 'done' || ch.st === 'void') return `<article class="fc-res">${k}${skel(2)}</article>`;
      if (ch.by === me && hostState(ch, deps.nowMs()) === 'nogame') return `<article class="fc-res">${k}<h2>${esc(ch.pc ? T.pcNogame : T.nogame)}</h2>${back}</article>`;   // 和「你約的」同一句、同一個時間點
      return `<article class="fc-res">${k}<h2>${esc(T.resWait(ch.to ? nameOfG(ch.to) : T.someone))}</h2>${back}</article>`;
    }
    if (r.void) return `<article class="fc-res">${k}<h2>${esc(T.voidH)}</h2>${back}</article>`;
    const myKeys = JSON.parse(lsGet(`rv_${cid}`) || '[]');
    const myRun = S.runs && S.runs[cid];
    const missed = myRun && Array.isArray(myRun.q) ? myRun.q.filter((x) => !x.k).length > 0 : r.myC < 5;
    watchLedger(`g_ch_${cid}`); watchLedger(`g_win_${cid}`); watchLedger(`g_rv_${cid}`);
    const other = ch.by === me ? ch.opp : ch.by, oname = r.oppName || nameOfG(other);
    U.glowSame = ch.re ? oname : null;
    const glow = glowHtml(ch.te, `g_ch_${cid}`, `g_win_${cid}`);
    let h, extra = '', nums = '';
    if (r.coop) {
      const lit = Number(r.lit) || 0;
      const mine = myRun && Array.isArray(myRun.q) ? myRun.q.map((x) => !!x.k) : [];
      const on = Array.from({ length: 5 }, (_, i) => !!mine[i]);
      let left = lit - on.filter(Boolean).length;
      for (let i = 0; i < 5 && left > 0; i++) if (!on[i]) { on[i] = true; left--; }
      const lamps = `<ol class="fc-lamps" aria-label="${esc(T.lampsLabel(lit))}">${on.map((x, i) => `<li${x ? ' data-on' : ''}><i></i>${esc(T.lampN(i + 1))}${x ? '' : esc(T.lampOff)}</li>`).join('')}</ol>`;
      h = r.pc ? `<h2 id="fcResT">${esc(T.pcRes(oname))}</h2><p class="fc-nums">${esc(T.lampsH(lit))}</p>` : `<h2 id="fcResT">${esc(T.lampsH(lit))}</h2>`;
      extra = lamps + (lit < 5 && myKeys.length ? reviewBlock(myKeys, cid).replace(esc(T.reviewH), esc(T.lampsReview)) : '');
    } else if (r.practice || r.res == null) {
      h = `<h2 id="fcResT">${T.resPlain}</h2>`;
      extra = r.practice ? `<p class="fc-practice">${esc(T.practice)}</p>` : '';
      nums = r.m === 'B2' ? T.b2Nums(r.myC, oname, r.opC) : r.myC === 0 ? T.numsZero : r.myC === r.opC ? T.numsTie(r.myC, oname) : T.numsWin(r.myC, oname, r.opC);
    } else {
      h = `<h2 id="fcResT">${r.res > 0 ? T.resWin : r.res < 0 ? T.resLose(esc(oname)) : T.resTie}</h2>`;
      extra = cars(r);
      nums = r.m === 'B2' ? T.b2Nums(r.myC, oname, r.opC) : r.myC === 0 ? T.numsZero : r.myC === r.opC ? T.numsTie(r.myC, oname) : T.numsWin(r.myC, oname, r.opC);
    }
    const pace = !r.coop && !r.practice && r.m !== 'B2' && ch.sp === true && r.myC === r.opC && r.res ? `<p class="fc-pace">${esc(r.res > 0 ? T.paceMe : T.paceOpp(oname))}</p>` : '';
    const clean5 = !r.coop && r.m !== 'B2' && r.myC === 5 ? `<p class="fc-clean5">${I('flag')}${esc(T.clean5)}</p>` : '';
    // 車隊卡一行、榮耀一行（5.20.5）。車隊卡那一行是「你現在的卡」（讀 fslcard/{我}），不分這一場有沒有記進去、也不點出原因（9.3 第 25 列）
    const gl = (k) => Number(S.ledger[k] && S.ledger[k].a) || 0, inPool = gl(`g_ch_${cid}`) + gl(`g_win_${cid}`) > 0;
    const cs = S.myCard && !cardPaused() ? cardStats(S.myCard) : null;
    const ranked = !r.coop && (r.m === 'A' || r.m === 'B1') && !r.practice && r.res != null;
    const cardLine = cs && ranked && cs.k > 0
      ? `<p class="fc-cardline">${I('car')}<span>${esc(cs.warm ? T.tc.resWarm(Math.min(cs.k, 5)) : T.tc.resRate(cs.rate, cs.st))}${cs.warm && cs.k <= 3 ? `<small>${esc(T.tc.resWarmSub)}</small>` : ''}</span></p>` : '';
    const myClean = r.coop ? (myRun && Array.isArray(myRun.q) ? myRun.q.filter((x) => x.k).length : 0) : r.myC;
    const fresh = deps.nowMs() - (ch.te || 0) < 30 * 60_000;   // 榮耀只在剛跑完的當下講（之後看紀錄就不重複了）
    const honors = cs && fresh && inPool && r.m !== 'B2' ? honorList(cs.cb, myClean, T.tc) : [];
    const honorLine = honors.map((h) => `<p class="fc-cardline fc-cardline--honor"${h.tier ? ` data-tier="${h.tier}"` : ''}>${I('medal')}<span>${esc(h.t)}</span></p>`).join('');
    const rematchOk = ranked && r.res < 0 && ch.rk === 'board' && ch.st === 'done' && !U.rematch.has(cid) && !lsGet(`re_${cid}`);   // 只給後過線的人；並排、練練、並肩不出現；每場一次
    const rematchBtn = rematchOk ? `<button class="fc-btn fc-btn--go" type="button" data-act="rematch" data-cid="${esc(cid)}" data-fk="rematch">${I('turn')}${esc(T.rematch)}</button>` : '';
    const rv = !r.coop && missed && r.m !== 'B2' ? reviewBlock(myKeys, cid) : '';
    // 便條：3 個工作天內、這一場分先後時先過線的人不出現 n5、n7
    const mineNote = S.note[cid] && S.note[cid][me];
    const noteOpen = ch.st === 'done' && ch.opp && deps.nowMs() < addWorkdaysApprox(ch.te || 0, 3);
    const noteBtn = mineNote ? `<button class="fc-btn fc-btn--done" type="button" disabled>${I('pin')}${esc(T.btnNoted)}</button>`
      : noteOpen ? `<button class="fc-btn fc-btn--line" type="button" data-act="note" data-cid="${esc(cid)}" data-fk="note">${I('pin')}${esc(T.btnNote)}</button>` : '';
    // 有〔再比一圈〕時它是唯一的主按鈕：〔回去翻一下〕降成次要，也不出〔再約一場〕（卓倫 12-20 定）
    const rvBtn = missed && !r.coop && r.m !== 'B2' ? `<button class="fc-btn ${rematchBtn ? 'fc-btn--line' : 'fc-btn--go'}" type="button" data-act="review" data-cid="${esc(cid)}" data-fk="review">${I('book')}${esc(T.btnReview)}</button>` : '';
    const againBtn = rematchBtn ? '' : `<button class="fc-btn fc-btn--line" type="button" data-act="again" data-g="${esc(other)}" data-fk="again">${esc(T.btnAgain)}</button>`;
    const btns = `<div class="fc-acts">${rematchBtn}${rvBtn}${againBtn}${noteBtn}`
      + `<button class="fc-btn fc-btn--line" type="button" data-act="thanks" data-name="${esc(oname)}" data-fk="thanks">${I('send')}${esc(T.btnThanks(oname))}</button>`
      + `<a class="fc-btn fc-btn--line fc-btn--ext" href="${esc(`${gameUrl}?go=lounge`)}" target="_blank" rel="noopener" data-fk="lounge">${esc(T.btnLounge)}${I('ext')}<span class="fc-sr">${esc(T.extLabel)}</span></a>`   // 外連：開遊戲交誼廳（新分頁，感謝牆這一頁留著）
      + `<button class="fc-btn fc-btn--quiet" type="button" data-act="home" data-fk="home">${esc(T.btnBack)}</button></div>`;
    return `<article class="fc-res" aria-labelledby="fcResT">${k}${h}${extra}${nums ? `<p class="fc-nums">${esc(nums)}</p>` : ''}${pace}${cardLine}${honorLine}${clean5}${rv}${glow}${btns}</article>`;
  }

  // ------------------------------------------------------------ 便條小窗（F3）
  function openNote(cid, from) {
    const ch = S.ch[cid], r = resultFor(me, ch, S.cha[cid]); if (!ch || !r) return;
    const winner = !r.practice && !r.coop && r.m !== 'B2' && r.res > 0 && ch.rk === 'board';
    const reviewed = !!(S.ledger[`g_rv_${cid}`]) || lsGet(`rvd_${cid}`) === '1';
    const choices = noteChoices({ m: ch.m, winner, reviewed });
    const other = ch.by === me ? ch.opp : ch.by, oname = r.oppName || nameOfG(other);
    U.note = { cid, k: null, d: null, choices, oname, from, sending: false };
    const el = doc.createElement('div');
    el.className = 'fc-modal'; el.id = 'fcNote';
    el.innerHTML = noteHtml();
    layer.appendChild(el);
    const f = el.querySelector('.fc-noteopt'); if (f) f.focus();
  }
  function noteHtml() {
    const n = U.note;
    const digits = (k) => `<span class="fc-digits" role="radiogroup" aria-label="${esc(T.noteTurn)}">${[1, 2, 3, 4, 5].map((d) => `<button class="fc-digit" type="button" role="radio" data-act="note-d" data-d="${d}" aria-checked="${n.k === k && n.d === d}">${d}</button>`).join('')}</span>`;
    const txt = (k) => esc(T.notes[k]).replace('{d}', `<span class="fc-blank">${n.k === k && n.d ? n.d : '＿'}</span>`);
    const ok = n.k && (!['n3', 'n8'].includes(n.k) || n.d);
    return `<div class="fc-modal__box" role="dialog" aria-modal="true" aria-labelledby="fcNtT"><h3 id="fcNtT">${esc(T.noteH(n.oname))}</h3><p>${esc(T.noteP(n.oname))}</p>`
      + `<ul class="fc-notes" role="radiogroup" aria-label="${esc(T.noteLabel)}">${n.choices.map((k) => `<li><div class="fc-noteopt" role="radio" tabindex="${n.k === k || (!n.k && k === n.choices[0]) ? 0 : -1}" data-act="note-k" data-k="${k}" aria-checked="${n.k === k}"><span>${txt(k)}</span>${n.k === k && ['n3', 'n8'].includes(k) ? digits(k) : ''}</div></li>`).join('')}</ul>`
      + (n.err ? errCard(n.err) : '')
      + `<div class="fc-modal__foot"><button class="fc-btn fc-btn--quiet" type="button" data-act="note-no">${esc(T.noteNo)}</button><button class="fc-btn fc-btn--go" type="button" data-act="note-go"${ok && !n.sending ? '' : ' disabled'}>${esc(T.noteGo)}</button></div></div>`;
  }
  function paintNote(focusSel) { const el = layer.querySelector('#fcNote'); if (!el) return; el.innerHTML = noteHtml(); const f = focusSel && el.querySelector(focusSel); if (f) f.focus(); }
  function closeNote() { const el = layer.querySelector('#fcNote'); if (el) el.remove(); const from = U.note && U.note.from; U.note = null; render(false); const b = from && wrap.querySelector('[data-act="note"], .fc-btn--done'); if (b) b.focus(); }
  async function sendNote() {
    const n = U.note; if (!n || n.sending) return;
    n.sending = true; n.err = null; paintNote();
    try {
      await act(() => W.client.note(n.cid, n.k, ['n3', 'n8'].includes(n.k) ? n.d : null), { why: 'note', banner: false });
      (S.note[n.cid] = S.note[n.cid] || {})[me] = { k: n.k, d: n.d, t: deps.nowMs() };
      closeNote(); toast(T.noteSent);
    } catch (x) { n.sending = false; n.err = { ...x, retry: false }; paintNote(); }
  }

  // ------------------------------------------------------------ 車隊榜（B7）
  const tabMeta = { prog: 'flag', gain: 'up', pal: 'users', lamp: 'lamp', win: 'finish' };
  function boardHtml() {
    const joined = S.member === true;
    const st = W.view.boardState(S.status);
    const about = `<p class="fc-about">${esc(T.about)}</p>`;
    const foot = `<div class="fc-foot"><p>${esc(T.foot1)}</p></div>`;   // 反映管道那一行（寫信給 Empowerment 團隊）每個分頁的頁尾都有：feedbackHtml()
    if (S.status === undefined) return `<div class="fc-board">${about}${skel(5)}</div>`;
    if (st.state === 'paused') return `<div class="fc-board">${about}${empty('pause', 'pause', T.pausedH, T.pausedP)}${foot}</div>`;
    if (st.state !== 'open') return `<div class="fc-board">${about}${empty('pause', 'users', T.membersH, T.membersP)}${foot}</div>`;
    const m = W.view.defaultMonth(deps.nowMs());
    const period = (b) => (b === 'prog' ? 'all' : m);
    const ranked = (b) => { const rows = S.boards[`${period(b)}:${b}`]; return rows ? W.view.rankBoard(rows) : null; };
    const cur = U.boardTab, rk = ranked(cur);
    // 正向小卡（依姓名、只放名字、最多 12 位；沒有人那張不顯示）
    const cheer = (key, icon, title) => {
      const names = Object.values((S.cheer && S.cheer[key]) || {}).map(String).filter(Boolean).sort(byName);
      if (!names.length) return '';
      const shown = names.slice(0, 12).join('、') + (names.length > 12 ? T.cheerMore(names.length) : '');
      return `<section class="fc-cheer"><h4>${I(icon)}${esc(title)}</h4><p>${esc(shown)}</p></section>`;
    };
    const cheers = [cheer('cup', 'flag', T.cheerCup), cheer('first', 'car', T.cheerFirst)].filter(Boolean);
    let meCard;
    if (joined) {
      const places = W.tabs.map((t) => { const r = ranked(t.b); return { b: t.b, p: r ? W.view.myPlace(r, deps.meW) : null }; });
      const curP = places.find((x) => x.b === cur).p;
      meCard = `<section class="fc-me${U.compact ? ' is-compact' : ''}" aria-label="${esc(T.meT)}">${av(deps.meW, deps.meName(), 44)}<p class="fc-me__t">${esc(T.meT)}</p><ul class="fc-me__ranks">`
        + places.map(({ b, p }) => `<li${b === cur ? ' data-cur' : ''}>${esc(T.boards[b])} <b>${p ? esc(T.rank(p.rk)) : '—'}</b>${p && p.tie ? esc(T.tie) : ''}</li>`).join('') + '</ul>'
        + (curP && curP.v > 0 && curP.same > 0 ? `<p class="fc-me__with">${esc(T.meWith(curP.same))}</p>` : '') + '</section>';
    } else meCard = `<section class="fc-me fc-me--out">${I('info')}<p>${esc(T.meOut)}</p></section>`;
    const tabs = `<div class="fc-btabs" role="tablist" aria-label="${esc(T.boardsLabel)}">${W.tabs.map((t) => `<button class="fc-btab" role="tab" type="button" data-act="btab" data-b="${t.b}" data-fk="btab-${t.b}" aria-selected="${t.b === cur}" tabindex="${t.b === cur ? 0 : -1}" aria-controls="fcRows">${I(tabMeta[t.b])}${esc(T.boards[t.b])}</button>`).join('')}</div>`;
    const mm = Number(String(m).slice(4)), live = m === W.view.monthKey(deps.nowMs());
    const tools = `<div class="fc-btools"><p class="fc-period">${esc(cur === 'prog' ? T.periodAll : T.period(mm, live))}</p>`
      + (joined ? `<label class="fc-search">${I('search')}<input type="search" data-act="bq" data-fk="bq" value="${esc(U.bq)}" placeholder="${esc(T.search)}" aria-label="${esc(T.searchBoard)}" autocomplete="off"></label>` : '') + '</div>';
    let rows;
    if (!rk) rows = skel(6);
    else if (!rk.length) rows = `<p class="fc-note">${esc(T.emptyBoard)}</p>`;
    else {
      const z = W.view.zeroFrom(rk), q = joined ? U.bq.trim() : '';
      const hit = q ? (rk.find((r) => r.n.includes(q)) || null) : null;
      const out = [];
      rk.forEach((r, i) => {
        if (i === z) out.push(`<li class="fc-zero" id="fcZero" role="presentation">${esc(cur === 'prog' ? T.zeroProg : T.zero)}</li>`);
        out.push(`<li class="fc-row"${r.u === deps.meW ? ' data-me' : ''}${hit && hit.u === r.u ? ' data-hit' : ''} data-u="${esc(r.u)}"><span class="fc-rank">${r.rk === 1 ? FLAG : ''}${esc(T.rank(r.rk))}${r.tie ? `<small>${esc(T.tie)}</small>` : ''}</span>`
          + `${av(r.u, r.n)}<span class="fc-name" title="${esc(r.n)}">${esc(r.n)}${r.u === deps.meW ? `<span class="fc-sr">${esc(T.youTag)}</span>` : ''}</span><span class="fc-val">${r.v}<small>${esc(T.units[cur])}</small></span></li>`);
      });
      rows = `<ol class="fc-rows" id="fcRows" aria-label="${esc(T.rowsLabel(T.boards[cur]))}">${out.join('')}</ol>` + (q && !hit ? `<p class="fc-note" role="status">${esc(T.searchNone)}</p>` : '');
    }
    return `<div class="fc-board">${about}${cheers.length ? `<div class="fc-cheers">${cheers.join('')}</div>` : ''}${meCard}${tabs}${tools}${rows}${foot}</div>`;
  }
  function onBoardScroll() {
    if (U.tab !== 'board' || mq.matches) return;
    const meEl = wrap.querySelector('.fc-me:not(.fc-me--out)'), tabs = wrap.querySelector('.fc-btabs');
    if (!meEl || !tabs) return;
    const c = body.scrollTop > tabs.offsetTop - 24;
    if (c !== U.compact) { U.compact = c; meEl.classList.toggle('is-compact', c); }
  }
  body.addEventListener('scroll', onBoardScroll, { passive: true });
  function boardSearch() {
    const q = U.bq.trim();
    const rows = [...wrap.querySelectorAll('.fc-row')];
    let hit = null;
    for (const r of rows) { const on = !!q && !hit && r.querySelector('.fc-name').textContent.includes(q); r.toggleAttribute('data-hit', on); if (on) hit = r; }
    let none = wrap.querySelector('[data-k="bnone"]');
    if (q && !hit) { if (!none) { none = doc.createElement('p'); none.className = 'fc-note'; none.setAttribute('role', 'status'); none.dataset.k = 'bnone'; none.textContent = T.searchNone; const ol = wrap.querySelector('.fc-rows'); if (ol) ol.after(none); } }
    else if (none) none.remove();
    if (hit) hit.scrollIntoView({ block: 'center' });
  }

  // ------------------------------------------------------------ 名冊（B8）
  function rosterHtml() {
    const joined = S.member === true;
    const kudoable = new Map();
    for (const f of Object.values(S.feed || {})) if (f && f.k === 'cup' && f.eid && Array.isArray(f.u)) for (const u of f.u) kudoable.set(u, f.eid);
    let list;
    if (joined) {
      if (!S.pub) return skel(6);
      list = Object.entries(S.pub).filter(([, p]) => p && p.n).map(([g, p]) => ({ g, n: p.n, w: g === me ? deps.meW : wOfName(p.n), d: Number(p.d) || 0, c: !!p.c, hn: p.hn || {}, sh: Object.values(p.sh || {}).filter((x) => T.stickers[x]).slice(0, 3) }));
    } else {
      const st = W.view.boardState(S.status);
      const rows = S.boards['all:prog'];
      if (st.state !== 'open') return empty('pause', 'users', T.rosterOutH, T.rosterOutP);
      if (!rows) return skel(6);
      list = Object.entries(rows).map(([w, r]) => ({ w, n: (r && r.n) || '', d: null, c: false, hn: {}, sh: [] })).filter((x) => x.n);
    }
    list.sort((a, b) => byName(a.n, b.n) || (a.w || '').localeCompare(b.w || ''));
    const q = joined ? U.rq.trim() : '';
    const shown = q ? list.filter((x) => x.n.includes(q)) : list;
    const plate = (x) => {
      const hn = [x.hn.plate || x.c ? `<span title="${esc(T.hnCupT)}" role="img" aria-label="${esc(T.hnCup)}">${FLAG}</span>` : '',
        x.hn.lights ? `<span title="${esc(T.hnLampT)}" role="img" aria-label="${esc(T.hnLamp)}" class="fc-hn-lamp">${I('lamp')}</span>` : '',
        x.hn.flag ? `<span title="${esc(T.hnFlagT)}" role="img" aria-label="${esc(T.hnFlag)}">${PENNANT}</span>` : ''].join('');
      const eid = x.g && x.g !== me ? kudoable.get(x.g) : null;
      const done = eid && U.kudoDone.has(eid);
      const kb = eid && joined ? `<button class="fc-kudo" type="button" data-act="kudo" data-eid="${esc(eid)}" data-name="${esc(x.n)}" data-fk="kudo-${esc(eid)}" aria-pressed="${!!done}" aria-label="${esc(T.kudoAria(x.n))}">${KFLAG}${esc(T.kudoBtn)}</button>` : '';
      const sub = x.d ? `${T.plateDay(x.d)}${x.c ? T.plateCup : ''}` : '';
      const nameEl = x.w ? `<button class="fc-plate__name" type="button" data-act="pc" data-w="${esc(x.w)}" data-fk="pl-${esc(x.w)}" title="${esc(x.n)}">${esc(x.n)}</button>` : `<b title="${esc(x.n)}">${esc(x.n)}</b>`;
      return `<li class="fc-plate">${av(x.w, x.n, 44)}${nameEl}${sub ? `<span>${esc(sub)}</span>` : ''}${x.sh.length ? `<span class="fc-stripes">${x.sh.map((s) => `<span class="fc-stripe">${esc(T.stickers[s])}</span>`).join('')}</span>` : ''}${hn ? `<span class="fc-hn">${hn}</span>` : ''}${kb}</li>`;
    };
    return liveHtml() + `<section class="fc-sec"><h3>${I('users')}${esc(T.rosterH)}<span class="fc-count">${esc(T.rosterCount(list.length))}</span></h3>`
      + (joined ? `<label class="fc-search fc-search--roster">${I('search')}<input type="search" data-act="rq" data-fk="rq" value="${esc(U.rq)}" placeholder="${esc(T.search)}" aria-label="${esc(T.searchRoster)}" autocomplete="off"></label>` : '')
      + (shown.length ? `<ul class="fc-roster">${shown.map(plate).join('')}</ul>` : `<p class="fc-note">${esc(list.length ? T.whoNone : T.rosterEmpty)}</p>`)
      + `<p class="fc-note">${esc(T.rosterNote)}</p></section>`;
  }

  // ------------------------------------------------------------ 頁尾反映管道、現在在線的車手（5.11.5、5.19.5、5.19.8）
  /** 反映管道（卓倫 12-16）：沒加入車隊的人也看得到、也可以寫；不加「信只有收件人看得到」 */
  const feedbackHtml = () => `<div class="fc-foot fc-foot--fb"><p>${esc(T.foot2a)}<a href="mailto:${esc(FEEDBACK_MAIL)}" data-fk="fb-mail">${esc(T.footContact)}</a>${esc(T.foot2b)}</p></div>`;
  const LIVE_EVERY = 90_000, LIVE_IDLE = 15 * 60_000;   // 開頁讀一次、前景每 90 秒重讀、15 分鐘沒操作就停（不監聽整包 fslon）
  function loadLive() { W.getOnline().then((v) => { S.online = v && typeof v === 'object' ? v : {}; if (U.open && U.tab === 'roster') render(false); }); }
  function startLive() {
    stopLive(); U.liveIdle = Date.now(); loadLive();
    U.liveT = setInterval(() => { if (doc.hidden) return; if (Date.now() - U.liveIdle > LIVE_IDLE) return stopLive(); loadLive(); }, LIVE_EVERY);
  }
  function stopLive() { if (U.liveT) clearInterval(U.liveT); U.liveT = 0; }
  const touchLive = () => { U.liveIdle = Date.now(); if (!U.liveT && U.open && U.tab === 'roster') startLive(); };
  layer.addEventListener('pointerdown', touchLive); layer.addEventListener('keydown', touchLive);
  /** 名冊最上面一列：現在在線的車手（最多 12 位、依姓名排；0 位整列不出現，不寫 0；開勿擾的人沒有 fslon 所以不會列） */
  function liveHtml() {
    const now = deps.nowMs();
    const people = new Map((deps.people() || []).map((x) => [x.user_id, x.display_name]));
    const list = Object.entries(S.online || {}).filter(([w, v]) => w !== deps.meW && people.has(w) && isOnline(v, now)).map(([w]) => ({ w, n: people.get(w) })).sort((a, b) => byName(a.n, b.n)).slice(0, 12);
    if (!list.length) return '';
    return `<section class="fc-live" aria-labelledby="fcLiveT"><h3 id="fcLiveT">${I('car')}${esc(T.tc.liveStrip)}</h3><ul class="fc-live__list">`
      + list.map((x) => `<li>${av(x.w, x.n, 36)}<button type="button" class="fc-live__name" data-act="pc" data-w="${esc(x.w)}" data-fk="lv-${esc(x.w)}" title="${esc(x.n)}">${esc(x.n)}</button><span class="fc-on"><i aria-hidden="true"></i>${esc(T.tc.online)}</span></li>`).join('') + '</ul></section>';
  }

  // ------------------------------------------------------------ 事件
  layer.addEventListener('click', async (e) => {
    if (e.target === layer) { close(); return; }
    const b = e.target.closest('[data-act], [data-tab]'); if (!b || !layer.contains(b)) return;
    if (b.dataset.tab) { setTab(b.dataset.tab); return; }
    const a = b.dataset.act;
    if (b.getAttribute('aria-disabled') === 'true' && a !== 'rv-link') { e.preventDefault(); return; }
    switch (a) {
      case 'close': return close();
      case 'retry': { const r = (U.wiz && U.wiz.err && U.wiz.err.retry) ? depart : (U.err && U.err.retry); U.err = null; if (typeof r === 'function') return r(); return render(false); }
      case 'home': U.view = 'home'; U.run = null; U.res = null; U.err = null; render(true); return;
      case 'wiz': if (S.member !== true) { U.err = { code: 'LOCK' }; render(false); const el = wrap.querySelector('.fc-empty'); if (el) el.scrollIntoView({ block: 'nearest' }); return; } startWiz(); render(true); return focusFirst();
      case 'wiz-pub': startWiz({ who: 'pub' }); render(true); return focusFirst();
      case 'wiz-pc': startWiz({ who: 'pc' }); render(true); return focusFirst();
      case 'see-open': { if (S.member !== true) { U.err = { code: 'LOCK' }; render(false); return; } const s = wrap.querySelector('#fcOpen'); if (s) { s.scrollIntoView({ block: 'start', behavior: 'smooth' }); s.focus({ preventScroll: true }); } return; }
      case 'wiz-cancel': U.view = 'home'; U.wiz = null; render(true); return;
      case 'wiz-back': return wizBack();
      case 'wiz-next': return wizNext();
      case 'pick': {
        const z = U.wiz; const g = b.dataset.g, v = b.dataset.v;
        if (g === 'who') { z.who = v; if (v !== 'named') { z.to = null; z.via = z.viaUrl === 'lounge' ? 'lounge' : null; } if (v === 'pc') z.mode = 'C'; z.rid = null; }
        if (g === 'mode') { z.mode = v; z.day = null; z.game = null; z.rid = null; }
        if (g === 'day') z.day = Number(v);
        if (g === 'game') z.game = v;
        if (g === 'rk') z.rk = v;
        if (g === 'sp') z.speed = v === '1';
        z.err = null; z.rid = g === 'day' || g === 'game' || g === 'rk' || g === 'sp' ? null : z.rid;
        return render(false);
      }
      case 'who-pick': { const z = U.wiz; z.to = b.dataset.g; z.via = b.dataset.src === 'avail' ? 'avail' : (z.viaUrl === 'lounge' ? 'lounge' : null); z.err = null; z.rid = null; return render(false); }
      case 'opt': { const cid = b.dataset.cid, k = b.dataset.k; const o = U.invOpts[cid] = U.invOpts[cid] || {}; o[k] = !o[k]; b.setAttribute('aria-checked', String(o[k])); return; }
      case 'accept': case 'take': return accept(b.dataset.cid, a === 'take', b);
      case 'decline': return decline(b.dataset.cid);
      case 'ans': return answer(Number(b.dataset.i));
      case 'next': return nextTurn();
      case 'res': U.view = 'res'; U.res = b.dataset.cid; render(true); return focusFirst();
      case 'week': return startWeek();
      case 'why': return toggleWhy();
      case 'hnote-hide': W.setOb('x').catch(() => {}); S.ob = { ...(S.ob || {}), x: true }; return render(false);
      case 'review': return doReview(b.dataset.cid);
      case 'rv-link': if (b.dataset.cid) doReview(b.dataset.cid, false); return;
      case 'again': { const g = b.dataset.g; const named = g && S.pub && S.pub[g]; startWiz(named ? { who: 'named', to: g } : {}); render(true); return focusFirst(); }
      case 'rematch': return rematch(b.dataset.cid, b);
      case 'note': return openNote(b.dataset.cid, b);
      case 'note-k': { U.note.k = b.dataset.k; if (!['n3', 'n8'].includes(U.note.k)) U.note.d = null; return paintNote(`[data-k="${U.note.k}"]`); }
      case 'note-d': e.stopPropagation(); U.note.d = Number(b.dataset.d); return paintNote(`[data-d="${U.note.d}"]`);
      case 'note-no': return closeNote();
      case 'note-go': return sendNote();
      case 'thanks': { const n = b.dataset.name; close(); if (deps.closeProfiles) deps.closeProfiles(); deps.writeTo(n); return; }
      case 'btab': U.boardTab = b.dataset.b; render(false); { const t = wrap.querySelector(`[data-b="${U.boardTab}"]`); if (t) t.focus(); } return;
      case 'pc': { const w = b.dataset.w; if (w && deps.openViewer) deps.openViewer(w, b); return; }
      case 'kudo': return doKudo(b);
      default:
    }
  });
  layer.addEventListener('input', (e) => {
    const t = e.target; const a = t.dataset && t.dataset.act;
    if (a === 'who-q') { U.wiz.q = t.value; U.wiz.to = null; render(false); }
    else if (a === 'bq') { U.bq = t.value; boardSearch(); }
    else if (a === 'rq') { U.rq = t.value; render(false); }
  });
  layer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); if (U.note) return closeNote(); return close(); }
    if (e.key === 'Tab') return trap(e);
    const t = e.target;
    if (t.classList && t.classList.contains('fc-tab') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      const ks = ['duel', 'board', 'roster']; let i = ks.indexOf(t.dataset.tab);
      i = e.key === 'Home' ? 0 : e.key === 'End' ? ks.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + ks.length) % ks.length;
      e.preventDefault(); setTab(ks[i]); layer.querySelector(`#fcTab-${ks[i]}`).focus(); return;
    }
    if (t.classList && t.classList.contains('fc-btab') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      const ks = W.tabs.map((x) => x.b); let i = ks.indexOf(t.dataset.b);
      i = e.key === 'Home' ? 0 : e.key === 'End' ? ks.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + ks.length) % ks.length;
      e.preventDefault(); U.boardTab = ks[i]; render(false); const nb = wrap.querySelector(`[data-b="${ks[i]}"]`); if (nb) nb.focus(); return;
    }
    if ((e.key === ' ' || e.key === 'Enter') && t.getAttribute && (t.getAttribute('role') === 'switch' || t.classList.contains('fc-noteopt'))) { e.preventDefault(); t.click(); return; }
    if (U.view === 'run' && U.run && !U.note && !(t.tagName === 'INPUT')) {
      const r = U.run;
      if (!r.revealed && /^[1-9]$/.test(e.key) && r.q && Number(e.key) <= r.q.opts.length) { e.preventDefault(); answer(Number(e.key) - 1); return; }
      if (r.revealed && e.key === 'Enter' && !(t.tagName === 'BUTTON' || t.tagName === 'A')) { e.preventDefault(); if (r.weekly) { U.view = 'home'; U.run = null; render(true); } else nextTurn(); }
    }
  });
  function trap(e) {
    const scope = U.note ? layer.querySelector('#fcNote') : layer.querySelector('.fc-box');
    const f = [...scope.querySelectorAll('button:not([disabled]), [href], input, [tabindex]:not([tabindex="-1"]), summary')].filter((x) => x.getClientRects().length && !x.closest('#fcNote') === !U.note);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function setTab(k) { U.tab = k; if (U.view !== 'home' && k !== 'duel') { /* 切走時保留精靈／作答狀態，回來接著看 */ } if (k === 'roster') startLive(); else stopLive(); render(true); }

  async function accept(cid, isPub, btn) {
    if (U.busy) return; U.busy = true;
    const o = U.invOpts[cid] || {};
    const ch = S.ch[cid] || (S.chpub && S.chpub[cid]) || {};
    const opts = { big: false };
    if (o.sp || ch.sp === false) opts.sp = false;
    if (o.pr) opts.rk = 'practice';
    if (btn) btn.disabled = true;
    try {
      const s = await act(() => W.client.start(cid, opts), { retry: () => accept(cid, isPub), why: ch.m === 'B2' ? 'b2' : null });
      U.busy = false;
      const full = S.ch[cid] || ch;
      beginRun(cid, s, { host: false, mode: full.m, day: full.day || full.maxd, speed: (full.m === 'A' || full.m === 'B1') && full.sp === true && !opts.sp, oppName: full.n || nameOfG(full.by), pc: !!full.pc });
    } catch (x) {
      U.busy = false; if (btn) btn.disabled = false;
      if (x.code === 'TAKEN') { toast(T.taken); return render(false); }
      if (x.code === 'CLOSED') { toast(T.closedInv); return render(false); }
      if (x.code === 'ALREADY') { U.view = 'res'; U.res = cid; return render(true); }
      if (x.code !== 'NETWORK' && x.code !== 'INTERNAL') { toast(errText(x.code, x.why, x.a)); return render(false); }
      render(false);
    }
  }
  /** 再戰一圈（5.20.5）：後過線的人，直接送一張同一模式、同一天的指定邀請給對方（帶 re＝上一場；伺服器擋「不是後過線」「這場用過了」） */
  async function rematch(cid, btn) {
    const ch = S.ch[cid]; if (!ch || U.busy || U.rematch.has(cid)) return;
    U.busy = true; if (btn) btn.disabled = true;
    const other = ch.by === me ? ch.opp : ch.by, sp = (ch.m === 'A' || ch.m === 'B1') && ch.sp === true;
    const opts = { mode: ch.m, rid: W.newRid(), to: other, rk: 'board', speed: sp, re: cid };
    if (ch.m === 'A') opts.day = ch.day;
    try {
      const r = await act(() => W.client.invite(opts), { banner: false, why: 're' });
      lsSet(`re_${cid}`, '1'); U.rematch.add(cid);
      const s2 = await act(() => W.client.start(r.cid, { big: false, sp }), { banner: false });
      U.busy = false;
      beginRun(r.cid, s2, { host: true, mode: ch.m, day: ch.day, speed: sp, to: other, pc: false });
    } catch (x) {
      U.busy = false; if (btn) btn.disabled = false;
      if (x.code === 'ALREADY') { lsSet(`re_${cid}`, '1'); U.rematch.add(cid); }
      toast(errText(x.code, x.why || 're', x.a)); render(false);
    }
  }
  async function decline(cid) {
    try { await act(() => W.client.decline(cid), { retry: () => decline(cid) }); if (S.inbox) delete S.inbox[cid]; render(false); }
    catch (x) { if (x.code !== 'NETWORK' && x.code !== 'INTERNAL') toast(errText(x.code, x.why, x.a)); render(false); }
  }
  async function startWeek() {
    try {
      const r = await act(() => W.client.weekly(), { retry: startWeek, why: 'weekly' });
      if (r.done) { S.wk = { ...(S.wk || {}), k: r.k }; return render(false); }
      U.whyDay = r.day;
      U.run = { cid: r.cid, q: r.q, weekly: true, day: r.day, revealed: null }; U.view = 'run';
      render(true); focusFirst();
    } catch (x) { if (x.code !== 'NETWORK' && x.code !== 'INTERNAL') toast(errText(x.code, x.why || 'weekly', x.a)); render(false); }
  }
  async function toggleWhy() {
    if (!U.whyOpen && !(S.wk && S.wk.why)) {
      try { const r = await act(() => W.client.weekly(), { why: 'weekly' }); S.wk = { ...(S.wk || {}), why: r.why }; U.whyDay = r.day; }
      catch (x) { if (x.code !== 'NETWORK' && x.code !== 'INTERNAL') toast(errText(x.code, x.why || 'weekly', x.a)); return render(false); }
    } else if (!U.whyDay && S.wk) { try { const r = await W.client.weekly(); U.whyDay = r.day; } catch (e) { /* 只是說明句 */ } }
    U.whyOpen = !U.whyOpen; render(false);
    const b = wrap.querySelector('[data-act="why"]'); if (b) b.focus();
  }
  async function doReview(cid, open = true) {
    lsSet(`rvd_${cid}`, '1');
    if (open) {
      const keys = JSON.parse(lsGet(`rv_${cid}`) || '[]'); const x = keys.map((k) => REVIEW[k]).find(Boolean);
      window.open(x ? `${gameUrl}?open=${encodeURIComponent(x.game)}` : gameUrl, '_blank', 'noopener');
    }
    try { await act(() => W.client.review(cid), { banner: false }); } catch (e) { /* 回去翻一下的光點：失敗時下次再按一樣會算（冪等），不打擾 */ }
  }
  async function doKudo(b) {
    const eid = b.dataset.eid, n = b.dataset.name;
    if (U.kudoDone.has(eid)) return;
    try {
      await act(() => W.client.kudo(eid), { why: 'kudo', banner: false });
      U.kudoDone.add(eid); b.setAttribute('aria-pressed', 'true'); toast(T.kudoDone(n));
    } catch (x) {
      if (x.code === 'CAP' && !x.why) x.why = 'kudo';
      toast(errText(x.code, x.why || 'kudo', x.a));
    }
  }

  // ------------------------------------------------------------ 資料卡（B9）：季前測試一行＋〔約一場對練〕
  /** 「季前測試：跑到第 N 天」：讀感謝牆 fslday/{w}（所有同事都讀得到、停損暫停時照樣在）；伺服器還沒寫 fslday 時，成員改用遊戲公開檔 */
  function paintPcLine(el, d) {
    const old = el.querySelector('.fc-pcline');
    if (!(Number(d) >= 1)) { if (old) old.remove(); return; }
    const txt = T.pcLine(Math.min(5, Math.floor(Number(d))));
    if (old) { if (old.textContent !== txt) old.innerHTML = `${CAR_SVG}${esc(txt)}`; return; }
    const line = doc.createElement('p'); line.className = 'fc-pcline';
    line.innerHTML = `${CAR_SVG}${esc(txt)}`;
    const host = el.querySelector('.pc-id-txt') || el.querySelector('.pc-empty .pc-name');
    if (host) { if (host.classList.contains('pc-name')) host.after(line); else host.appendChild(line); }
  }
  // ------------------------------------------------------------ 車隊卡（C3；GDD 5.19）：加入車隊的人，資料卡上方多一條「車隊區」，九格不動
  // 沒有 fslcard（沒加入、清除過紀錄、離開通訊錄）＝卡片完全不變（沿用上面的「季前測試」一行與〔約一場對練〕）。
  const cardPaused = () => !!(S.status && S.status.card === false);   // 後台 soc.card 停損：只留人設、進度、在線、合作數字（5.19.2、5.19.10）
  const artBase = () => deps.artBase || 'static/app/fsl/art/';
  const faceHtml = (lk, w, name, size) => {
    const code = personaOf(lk);
    return code ? `<span class="fc-face" style="--d:${size}px;--sig:${PERSONA[code].sig}"><img src="${esc(artBase())}persona/player-${code}-driver.svg" alt="" width="${size}" height="${size}" decoding="async"></span>` : av(w, name, size);
  };
  const REC = { W: '▲', T: '●', L: '▽' };
  function bandHtml(w, name, card, on) {
    const st = cardStats(card), paused = cardPaused() || !!(card && card.ps), self = w === deps.meW, member = S.member === true, now = deps.nowMs();
    const code = personaOf(st.lk), pe = code ? PERSONA[code] : null;
    const g = self ? me : gOfW(w);
    const online = isOnline(on, now);
    const avail = member && g && S.avail && S.avail[g] && Number(S.avail[g].until) > now;
    const prog = st.cup ? T.tc.cup : st.d >= 1 ? T.tc.day(st.d) : '';
    const coop = T.tc.coop(st.lit, st.pal);
    // 戰績（停損時整塊收起，不寫原因）
    let rec = '';
    if (!paused) {
      rec = st.warm
        ? `<p class="fc-cb-rate" data-k="warm"><b>${esc(T.tc.warm(Math.min(st.k, 5)))}</b></p><p class="fc-cb-sub">${esc(T.tc.warmSub(Math.max(1, 5 - Math.min(st.k, 5))))}</p>`
        : `<p class="fc-cb-rate" data-k="rate"><b>${esc(T.tc.rate(st.rate))}</b>${st.st >= 3 ? `<span class="fc-streak"><span aria-hidden="true">${esc(T.tc.streak(st.st))}</span><span class="fc-sr">${esc(T.tc.streakAria(st.st))}</span></span>` : ''}</p>`
          + `<p class="fc-cb-sub">${T.tc.rateSegs(st.m, st.w, st.t, st.l, st.wa).map((x) => `<span class="fc-nw">${esc(x)}</span>`).join('・')}</p>`;   // 每段不折行（美術 7.2）
    }
    const recent = !paused && st.recent.length
      ? `<div class="fc-recent-row"><span class="fc-recent-k" aria-hidden="true">${esc(T.tc.recentK(st.recent.length))}</span>`
        + `<ul class="fc-recent" role="img" aria-label="${esc(T.tc.recentAria(st.recent.map((x) => T.tc.recent[x]).join('、')))}">${st.recent.map((x) => `<li data-r="${x}" title="${esc(T.tc.recent[x])}"><span aria-hidden="true">${REC[x]}</span></li>`).join('')}</ul></div>` : '';
    // 榮耀（F12）：完賽名牌、並肩車隊燈、本月小旗、過彎徽記（階）、完美一圈、最佳連過
    const hn = [];
    if (st.hn.plate || st.cup) hn.push(`<li title="${esc(T.tc.honorCup)}">${FLAG}<span>${esc(T.hnCupT)}</span></li>`);
    if (st.hn.lights) hn.push(`<li title="${esc(T.tc.honorLamp)}">${I('lamp')}<span>${esc(T.hnLampT)}</span></li>`);
    if (st.hn.flag) hn.push(`<li title="${esc(T.tc.honorFlag)}">${PENNANT}<span>${esc(T.hnFlagT)}</span></li>`);
    if (!paused) {
      if (badgeTier(st.cb) > 0) hn.push(`<li data-hn="badge" data-tier="${badgeTier(st.cb)}" title="${esc(T.tc.badgeAria(badgeTier(st.cb)))}">${I('medal')}<span aria-hidden="true">${esc(T.tc.badge(badgeTier(st.cb)))}</span><span class="fc-sr">${esc(T.tc.badgeAria(badgeTier(st.cb)))}</span></li>`);
      if (st.pf > 0) hn.push(`<li data-hn="perfect">${I('trophy')}<span>${esc(T.tc.perfect(st.pf))}</span></li>`);
      if (st.bs >= 3) hn.push(`<li data-hn="best">${I('up')}<span>${esc(T.tc.bestStreak(st.bs))}</span></li>`);
    }
    // 按鈕（只有成員看別人的卡；沒有共同跑過的天時變淡）
    let act = '';
    if (member && !self && g) {
      const can = myDay() >= 1 && st.d >= 1;
      const noDayTxt = T.tc.noDay0;   // 雙方都跑過第 1 天就有共同的天，所以按鈕變淡只剩「有一方一天都沒跑」，只用總括句。T.tc.noDay(d, 名字)（copy1220 T20）備用：以後規則要求同一天更高才用得到
      act = `<button class="fc-btn fc-btn--go fc-cb-duel${can ? '' : ' is-dim'}" type="button" data-fc="duel"${can ? '' : ' aria-disabled="true" aria-describedby="fcNoDay"'}>${I('flag')}${esc(T.tc.duel)}</button>${can ? '' : `<small class="fc-cb-noday" id="fcNoDay">${esc(noDayTxt)}</small>`}`;
    }
    const what = !member && !self
      ? `<button class="fc-cb-whatbtn" type="button" data-fc="what" aria-expanded="false" aria-controls="fcWhat">${I('info')}${esc(T.tc.what)}</button>` : '';
    const whatCard = what ? `<div class="fc-what" id="fcWhat" role="region" aria-labelledby="fcWhatT" hidden><h4 id="fcWhatT">${esc(T.tc.whatT)}</h4><ul>`
      + T.tc.whatBody(name).map((t, i) => `<li><span class="fc-what__ico">${I(['car', 'finish', 'pit'][i])}<small>${esc(T.tc.whatIcons[i])}</small></span><span>${esc(t)}</span></li>`).join('')
      + `</ul><div class="fc-acts"><a class="fc-btn fc-btn--line fc-btn--ext" href="${esc(gameUrl)}" target="_blank" rel="noopener">${esc(T.tc.whatGo)}${I('ext')}<span class="fc-sr">${esc(T.extLabel)}</span></a><button class="fc-btn fc-btn--quiet" type="button" data-fc="what-ok">${esc(T.tc.whatOk)}</button></div></div>` : '';
    const selfFoot = self ? `<div class="fc-cb-self"><p>${esc(T.tc.self)}</p><a class="fc-btn fc-btn--line fc-btn--ext" href="${esc(`${gameUrl}?go=lounge`)}" target="_blank" rel="noopener">${esc(T.tc.selfGo)}${I('ext')}<span class="fc-sr">${esc(T.extLabel)}</span></a></div>` : '';
    return `<section class="fc-card-band" data-fc-band data-fc-w="${esc(w)}"${paused ? ' data-paused' : ''} aria-labelledby="fcCbT">`
      + `<header class="fc-cb-head"><span class="fc-cb-flag" aria-hidden="true">${FLAG}</span><h3 id="fcCbT">${esc(T.tc.head)}</h3>${what}</header>`
      + `<div class="fc-cb-body"><div class="fc-cb-who">${faceHtml(st.lk, w, name, 56)}<span class="fc-cb-persona">${pe ? `<b>${esc(pe.name)}</b><small>${esc(pe.tag)}</small>` : ''}</span></div>`
      + `<div class="fc-cb-stats">${prog ? `<p class="fc-cb-day">${esc(prog)}</p>` : ''}${!paused && st.n > 0 ? `<p class="fc-cb-n">${esc(T.tc.n(st.n))}</p>` : ''}${rec}${coop ? `<p class="fc-cb-coop">${esc(coop)}</p>` : ''}</div>`
      + `<div class="fc-cb-side">${online ? `<p class="fc-on fc-cb-on"><i aria-hidden="true"></i>${esc(T.tc.online)}</p>` : ''}${avail ? `<p class="fc-cb-avail">${I('lamp')}${esc(T.tc.avail)}</p>` : ''}${act}</div></div>`
      + `${recent}${hn.length ? `<ul class="fc-cb-hn">${hn.join('')}</ul>` : ''}${whatCard}${selfFoot}</section>`;
  }
  const mqSmall = window.matchMedia ? window.matchMedia('(max-width: 767px)') : { matches: false, addEventListener() {} };
  /** 車隊區放哪裡：≥768 九宮格（8 格都填）放在九宮格上面；其他（手機、流排）接在姓名列下面；空卡接在姓名下面 */
  function placeBand(el, band) {
    const grid = el.querySelector('.pc-grid'), id = el.querySelector('.pc-id'), nm = el.querySelector('.pc-empty .pc-name');
    if (grid) { if (grid.classList.contains('is-full') && !mqSmall.matches) grid.before(band); else if (id) id.after(band); else grid.prepend(band); }
    else if (nm) nm.after(band);
    else el.querySelector('.pc-box') && el.querySelector('.pc-box').prepend(band);
  }
  mqSmall.addEventListener && mqSmall.addEventListener('change', () => { for (const b of doc.querySelectorAll('.fc-card-band')) { const o = b.closest('.pc-overlay'); if (o) placeBand(o, b); } });
  const cardCache = new Map();   // w → { card, t }（同一次開啟內重畫不重讀；60 秒；null＝這位沒有車隊卡）
  let dayUnsub = null, onUnsub = null, decorTok = 0;
  function decorViewer(el, w) {
    if (!mounted || !w) return;
    const tok = ++decorTok;
    const g = S.pub ? gOfW(w) : null, p = g ? S.pub[g] : null;
    for (const u of [dayUnsub, onUnsub]) if (u) { try { u(); } catch (e) { /* ignore */ } }
    dayUnsub = onUnsub = null;
    ensureAvail();
    const nameOf = () => (w === deps.meW ? deps.meName() : (deps.people() || []).find((x) => x.user_id === w)?.display_name || (p && p.n) || '');
    // ① 舊路：沒有車隊卡時的「季前測試」一行＋〔約一場對練〕。先畫出來（沒有車隊卡的人就是這樣），車隊卡讀到了再換成車隊區
    const legacy = () => {
      dayUnsub = W.watchWall(`fslday/${w}`, (v) => { if (el.isConnected && !el.querySelector('[data-fc-band]')) paintPcLine(el, v != null ? v : p && p.d); });
      if (p && !el.querySelector('[data-fc-band]')) paintPcLine(el, p.d);
      if (w === deps.meW || !g || !p) return;
      const acts = el.querySelector('.pc-actions') || null;
      const write = el.querySelector('[data-pc="write"]');
      if (S.member === true && write && !el.querySelector('[data-fc="duel"]')) {
        const btn = doc.createElement('button'); btn.type = 'button'; btn.className = 'fc-btn fc-btn--line'; btn.dataset.fc = 'duel'; btn.dataset.legacy = '';
        btn.innerHTML = `${I('flag')}${esc(T.goDuel)}`;
        btn.addEventListener('click', (ev) => { ev.stopPropagation(); if (deps.closeProfiles) deps.closeProfiles(); open(btnD || btnM, { wiz: { who: 'named', to: g } }); });
        if (acts && acts.contains(write)) write.before(btn); else write.before(btn);
      }
      if (p.n) el.setAttribute('data-fc-member', '');
    };
    // ② 車隊卡
    let lastCard = null, lastOn = null;
    U.redraw = () => { if (el.isConnected && tok === decorTok && lastCard) draw(lastCard, lastOn); };
    const draw = (card, on) => {
      if (!el.isConnected || tok !== decorTok) return;
      lastCard = card; lastOn = on;
      const old = el.querySelector('[data-fc-band]');
      const open0 = old && old.querySelector('.fc-what') && !old.querySelector('.fc-what').hidden;
      const band = doc.createRange().createContextualFragment(bandHtml(w, nameOf(), card, on)).firstElementChild;
      if (old) old.replaceWith(band); else placeBand(el, band);
      if (open0) { const wc = band.querySelector('.fc-what'), wb = band.querySelector('[data-fc="what"]'); if (wc && wb) { wc.hidden = false; wb.setAttribute('aria-expanded', 'true'); } }
      for (const x of el.querySelectorAll('.fc-pcline, [data-fc="duel"][data-legacy]')) x.remove();   // 舊的一行與舊按鈕讓位給車隊區
      el.querySelector('.pc-box')?.classList.add('fc-cardbox');
      const d = band.querySelector('[data-fc="duel"]');
      if (d && g) d.addEventListener('click', (ev) => { ev.stopPropagation(); if (d.getAttribute('aria-disabled') === 'true') return; if (deps.closeProfiles) deps.closeProfiles(); open(btnD || btnM, { wiz: { who: 'named', to: g } }); });
      const wb = band.querySelector('[data-fc="what"]'), wc = band.querySelector('.fc-what');
      if (wb && wc) {
        wb.addEventListener('click', (ev) => { ev.stopPropagation(); const o = wc.hidden; wc.hidden = !o; wb.setAttribute('aria-expanded', String(o)); if (o) { const f = wc.querySelector('a, button'); if (f) f.focus({ preventScroll: false }); } });
        band.querySelector('[data-fc="what-ok"]')?.addEventListener('click', (ev) => { ev.stopPropagation(); wc.hidden = true; wb.setAttribute('aria-expanded', 'false'); wb.focus(); });
      }
    };
    const watchOn = (card) => { onUnsub = W.watchOn(w, (v) => { if (el.isConnected && tok === decorTok) draw(card, v); }); };   // 卡開著才監聽那一位的 fslon（關卡就取消，5.19.8）
    const hit = cardCache.get(w);
    if (hit && Date.now() - hit.t < 60_000) { if (hit.card) { draw(hit.card, null); watchOn(hit.card); } else legacy(); return; }
    legacy();
    W.getCard(w).then((card) => {
      if (tok !== decorTok || !el.isConnected) return;
      cardCache.set(w, { card: card && typeof card === 'object' ? card : null, t: Date.now() });
      if (card && typeof card === 'object') { draw(card, null); watchOn(card); }
    });
  }
  if (deps.ext) {
    // release-fsl2：6.7 小燈盒（lightbox.js）把 viewerDecor 改成 getter／setter 串接。直接指定會經過它的 setter，
    // 讓小燈盒的右上角星形燈每次被畫兩次；改成同樣用 getter／setter 包一層：讀＝先跑原本那一串、再畫車隊；寫＝交給原本的那一層。
    const d0 = Object.getOwnPropertyDescriptor(deps.ext, 'viewerDecor');
    let own = d0 && !d0.get ? d0.value : null;
    const prev = () => (d0 && d0.get ? d0.get.call(deps.ext) : own);
    Object.defineProperty(deps.ext, 'viewerDecor', {
      configurable: true, enumerable: true,
      get: () => (el, uid) => {
        const p = prev();
        if (typeof p === 'function') { try { p(el, uid); } catch (e) { console.error(e); } }
        try { decorViewer(el, uid); } catch (e) { console.error('[fsl] 資料卡', e); }
      },
      set: (fn) => { if (d0 && d0.set) d0.set.call(deps.ext, fn); else own = typeof fn === 'function' ? fn : null; },
    });
  }

  // ------------------------------------------------------------ 從遊戲過來：#fsl=duel&with=<遊戲 uid>&via=…、#fsl=duel&m=C&pub=1、#fsl=open&cid=…（5.18.4）
  // 用 # 是為了不讓主機紀錄留下誰點了誰；讀完立刻用 replaceState 清掉（不留在網址列、上一頁也回不去）。
  // 未登入：登入流程會把片段吃掉，所以先把讀到的存進 sessionStorage，登入後（車隊頁準備好）接著開同一步、對象還在（開工包事前驗屍 1）。
  // 對得到車隊公開檔（自己是成員、對方也是）→ 開精靈預選那位；沒加入或查不到 → 只打開車隊頁，不報錯。
  const PEND = `fsl_pending_${deps.meW}`;
  let deep = parseFslHash(window.location.hash);
  if (deep) {
    try { history.replaceState(history.state, '', window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
    try { sessionStorage.setItem(PEND, JSON.stringify(deep)); } catch (e) { /* 無痕模式：只剩這一次載入有效 */ }
  } else {
    try { deep = JSON.parse(sessionStorage.getItem(PEND) || 'null'); } catch (e) { deep = null; }
  }
  if (deep) {
    const t0 = Date.now();
    const done = () => { try { sessionStorage.removeItem(PEND); } catch (e) { /* ignore */ } };
    const tryOpen = () => {
      if (U.open) return done();
      const ready = mounted && S.member !== null && (S.member !== true || (S.pub && S.runs && S.chpub));
      if (!ready) { if (Date.now() - t0 < 20000) setTimeout(tryOpen, 200); else done(); return; }
      done();
      if (deps.closeProfiles) deps.closeProfiles();
      const from = mq.matches ? btnM : btnD;
      if (deep.kind === 'open') {   // 並肩卡〔一起跑這一圈〕：開到公開邀請那一區、那張卡亮框；已經被接走或收起來就說一聲
        const x = S.member === true && deep.cid && S.chpub && S.chpub[deep.cid];
        open(from, { hlCid: x ? deep.cid : null });
        if (S.member === true && deep.cid && !x) toast(T.openGone);
        return;
      }
      if (S.member !== true) return open(from, {});
      const g = deep.with, ok = g && g !== me && S.pub && S.pub[g] && S.pub[g].n && wOfName(S.pub[g].n);
      if (deep.mode === 'C' && deep.pub) return open(from, { wiz: { who: 'pc', via: deep.via } });   // 掛一張並肩邀請
      if (ok) return open(from, { wiz: { who: 'named', to: g, via: deep.via, coop: deep.coop } });
      if (deep.via) return open(from, { wiz: { who: 'pub', via: deep.via } });   // 交誼廳〔約一場對練〕：第 1 步照常，選指定同事時先列板上的人
      open(from, {});
    };
    tryOpen();
  }

  return {
    open, close, get isOpen() { return U.open; }, get mounted() { return mounted; }, state: S, ui: U,
    _render: () => render(false),
  };
}
