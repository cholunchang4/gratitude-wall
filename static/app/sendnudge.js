// 6.7.12 送出前「冬夜小燈」提醒（.sn）＋送出後「小舖泡泡」（.spb）。設計：design/送出前提醒/（設計規格.md v2、mockup.html、sendnudge.css）。
// 判斷與次數紀錄在 sendnudge-logic.js（純函式）；這支只管畫面、事件和「什麼時候寫 prefs」。
// 不直接寫資料庫：狀態與統計次數透過 deps.savePref 寫本人 prefs（sn、snc）；只讀 fxd／fxw（上線補判斷）與 ledger（買過沒）各一次。
// 任何一步出錯都只在主控台記錄：送出照常（判斷出錯＝不跳）。
import * as L from './sendnudge-logic.js';
import { fxLayer, fxBadge, xiaoying, ensureDefs } from './shop/shop-art.js';
import { fxChoices, offerCheck, ADMIN_THEMES } from './shop/shop-logic.js';
import { ref, get } from '../vendor/firebase-sdk.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const I = {
  lamp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5v2.2" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><rect x="7" y="4.7" width="10" height="3" rx="1.2" fill="currentColor"/><path d="M7.6 7.7h8.8l-.6 9.6a2.6 2.6 0 0 1-2.6 2.4h-2.4a2.6 2.6 0 0 1-2.6-2.4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10.6c1.3 1.4 1.6 2.6.9 3.7a1.1 1.1 0 0 1-1.8 0c-.7-1.1-.4-2.3.9-3.7z" fill="currentColor"/><path d="M9.5 21.5h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.4-9.2C1.2 8.3 3.4 5 6.9 5c2 0 3.4 1.1 5.1 3 1.7-1.9 3.1-3 5.1-3 3.5 0 5.7 3.3 4.3 6.8C19.5 16.4 12 21 12 21z" fill="currentColor"/></svg>',
};
function stars() {
  let s = '';
  for (let i = 0; i < 22; i++) { const x = (i * 47 + 13) % 176, y = (i * 29 + 7) % 92; s += `<circle cx="${x}" cy="${y}" r="${i % 5 ? 0.7 : 1.3}" fill="#fff6e0" opacity="${i % 3 ? 0.45 : 0.85}"/>`; }
  return `<svg class="stars" viewBox="0 0 176 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;
}
// 有這些東西開著：送出前小卡、小舖泡泡都不出現（不疊在別的視窗上；規格第 2 節第 9 步、第 9.2 節）
const BUSY = '#onboardingOverlay.active, .pc-overlay, .me-menu, .sk-overlay, .sk-modal, .ln-scene, .lab-drawer, .k1000-sky, #luScrim, #rvScrim, '
  + '#yp26Page:not([hidden]), .yp-modal, #yp26Invite:not([hidden]), .sh-overlay, .tr-ov, #imgViewer:not([hidden]), #themePicker:not([hidden]), '
  + '.focus-overlay.active, .lm-focus:not([hidden]), #psLayer:not([hidden]), .exp-card, .lxp, .modal-overlay.active, .lb-pop:not([hidden]), '
  + '#rcOverlay.active, .ytg-ov, .ny-ov:not([hidden]), body.ny-moment, #fcLayer:not([hidden]), .fc-modal, '   // 6.7.11 車隊（fsl）的視窗
  + 'html.gf-wait, #gf27Ov:not([hidden]), .gf-tip, .st27-toast, '
  + 'body.ny2-pre';   // 6.8.1 跨年那一刻 v2 的鋪陳期（23:59:30～49）也不出現（那一刻優先；23:59:50 起由 body.ny-moment 擋）   // 6.8 新年禮物：禮盒開著／排到了在等、先放著的提示、「蓋上了」提示 → 這次不出現（禮盒優先）
const isMobile = () => window.innerWidth <= 768;
const LS = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 私密模式：略 */ } },
};

/**
 * deps = {
 *   meId, isAdmin, db（Firebase database；只讀 fxd／fxw／ledger 各一次）, nowMs(), prefs() → ME.prefs（還沒讀到是 null）,
 *   savePref(k, v) → Promise, setLocalPref(k, v)（先改本機的 ME.prefs）, els: { composerWrap, sendBtn, msgInput },
 *   draft() → { to, text, anon, author, initials, color, themeCls, decor（模板的特效層 HTML） },
 *   fxCtx() → 小舖光效判斷用的 ctx（shop-app sendFields().fxCtx ＋ anon、theme）；冬夜小燈能不能用＝fxChoices 裡的季節免費款沒被停用
 *   manual() → 這張卡手動選過模板, fxValue() → 撰寫區已選的光效, setFx(g), theme(), isPerkTheme(),
 *   openPicker(), tipDay() → T113 樣式小提示最後一天（yyyymmdd）, settings() → { fx, shop }（後台開關，沒設定＝都開）,
 *   shop() → shop-app（api、ui）或 null
 *   測試可以換掉：readFxUsed() → Promise<boolean>、readLedger() → Promise<ledger>、reduced()
 * }
 */
export function createSendNudge(deps) {
  const E = deps.els;
  const readFxUsed = deps.readFxUsed || (() => Promise.all([get(ref(deps.db, `fxd/${deps.meId}`)), get(ref(deps.db, `fxw/${deps.meId}`))]).then(([a, b]) => a.exists() || b.exists()));
  const readLedger = deps.readLedger || (() => get(ref(deps.db, `ledger/${deps.meId}`)).then(s => s.val() || {}));
  const reduced = deps.reduced || (() => { const c = document.body.classList; return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || c.contains('lx-rm') || c.contains('lx-static') || c.contains('lx-off-anim'); });
  /** 冬夜小燈（這一季的免費光效）這一刻能不能用：{ g, name, end } 或 null */
  function frost() {
    const ctx = deps.fxCtx(); if (!ctx) return null;
    const o = L.freeFxOf(fxChoices(ctx)); if (!o) return null;
    const w = (ctx.free || {})[o.g] || {};
    return { g: o.g, name: o.name, end: Number(w.end) || 0 };
  }
  /** 小舖現況：營業中、光點、最低價、帳本（打開過小舖才有）、入口 */
  function shopInfo() {
    const sh = deps.shop(); if (!sh || !sh.api) return null;
    const st = sh.api.st, now = deps.nowMs();
    return { shopOpen: !!sh.api.shopOpen && !(sh.ui && sh.ui.isPreview && sh.ui.isPreview()), bal: Number(sh.api.balance) || 0,
      cheapest: L.cheapestPrice(st.items, { inv: st.invRaw || st.inv, sold: st.sold, now, check: offerCheck }),
      ledger: st.ledgerOk ? st.ledger : null, entries: sh.ui && sh.ui.state ? [sh.ui.state.ent, sh.ui.state.entM] : [],
      open: (t) => sh.ui.open(t) };
  }
  const S = {
    sn: null, snc: null,                 // 本機最新值（prefs 寫回來之前先用這份）
    fxReady: false, fxFail: false,       // 上線補判斷（第一次沒有 sn 時讀 fxd／fxw）
    bought: null,                        // 買過沒：null＝還不知道（不出泡泡）
    card: null, guardT: 0, guard: false, pending: null, nudgedSend: false, why: '', bubWhy: '',
    bub: null, bubT: 0, bubLeft: 0, bubStart: 0, bubSeq: 0, bubOpen: false, openedDay: 0,
  };
  const today = () => L.dayOf(deps.nowMs());
  const pref = (k) => { const p = deps.prefs() || {}; return String(p[k] ?? ''); };
  const snNow = () => (S.sn !== null ? S.sn : pref('sn'));
  const sncNow = () => (S.snc !== null ? S.snc : pref('snc'));
  const settings = () => { try { return deps.settings() || {}; } catch (e) { return {}; } };
  const busy = () => !!document.querySelector(BUSY);
  function save(k, v) {
    S[k] = v;
    try { if (deps.setLocalPref) deps.setLocalPref(k, v); } catch (e) { /* 略 */ }
    Promise.resolve().then(() => deps.savePref(k, v)).catch(() => { /* 離線：這次照樣運作，下次照舊值判斷（最多多看一次） */ });
  }
  /** 一次動作只寫一次：sn、snc 有變才寫 */
  function commit(sn, snc) {
    if (sn !== undefined && sn !== snNow()) save('sn', sn);
    if (snc !== undefined && snc !== sncNow()) save('snc', snc);
  }

  // live region：小舖泡泡念一次（不搶焦點）
  const live = document.createElement('p');
  live.className = 'sn-sr'; live.id = 'snLive'; live.setAttribute('aria-live', 'polite');
  document.body.appendChild(live);
  const announce = (t) => { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 40); };

  // ------------------------------------------------------------ 開頁資料到了：上線補判斷、帳本（各讀一次）
  let started = false;
  function onMe() {
    if (started || !deps.prefs()) return;
    started = true;
    const me = deps.meId, sn = L.parseSn(snNow());
    if (snNow() !== '') S.fxReady = true;
    else {
      Promise.resolve().then(() => readFxUsed())
        .then((used) => { if (used && snNow() === '') commit(L.markUsed('')); })   // 以前送過光效卡：不再問
        .catch(() => { S.fxFail = true; })                                        // 讀不到：這次開頁當作「已停」
        .finally(() => { S.fxReady = true; });
    }
    if (deps.isAdmin || sn.shopDone === 1) { S.bought = true; return; }
    if (LS.get(`sn_lg:${me}`) === String(today())) { S.bought = false; return; }   // 這台裝置今天已經查過帳本：沒有買過
    Promise.resolve().then(() => readLedger())
      .then((lg) => {
        if (L.hasBuy(lg)) { S.bought = true; commit(L.markBought(snNow(), L.firstBuyDay(lg))); }
        else { S.bought = false; LS.set(`sn_lg:${me}`, String(today())); }
      })
      .catch(() => { S.bought = null; });
  }
  // 小舖：打開過（今天就不出泡泡）；買東西（帳本監聽有新的 buy）→ 永久停
  window.addEventListener('shop:open', () => { S.openedDay = today(); LS.set(`sn_shop:${deps.meId}`, String(today())); hideBubble(true); });
  window.addEventListener('shop:ledger', () => {
    try {
      const sh = shopInfo(); const lg = sh && sh.ledger;
      if (!lg || !L.hasBuy(lg)) return;
      S.bought = true;
      if (L.parseSn(snNow()).shopDone !== 1) commit(L.markBought(snNow(), L.firstBuyDay(lg)));
    } catch (e) { console.error('[sendnudge]', e); }
  });
  const openedToday = () => S.openedDay === today() || LS.get(`sn_shop:${deps.meId}`) === String(today());

  function bubbleBase() {
    const sh = shopInfo();
    return { sn: snNow(), today: today(), tipDay: deps.tipDay(), admin: !!deps.isAdmin, enabled: settings().shop !== false,
      bought: S.bought, shopOpen: !!(sh && sh.shopOpen), openedToday: openedToday() };
  }

  // ------------------------------------------------------------ 送出前小卡
  /** app.js 送出鍵：所有既有檢查都過了（含收件人確認）、真正送出之前。回傳 true＝小卡打開了（這次先不送） */
  function maybeOpen({ rcShown = false, send }) {
    try {
      const fr = frost();
      const c = L.shouldNudge({ ready: !!deps.prefs() && S.fxReady && !S.fxFail, enabled: settings().fx !== false, sn: snNow(), today: today(),
        tipDay: deps.tipDay(), bubbleOk: L.bubbleEligible(bubbleBase()).ok, manual: !!deps.manual(), fx: deps.fxValue(),
        adminTheme: ADMIN_THEMES.has(deps.theme()), perkTheme: !!deps.isPerkTheme(), rcShown, busy: busy() || !!S.card, frostOk: !!fr });
      S.why = c.why;
      if (!c.kind) return false;
      open(fr, send);
      return true;
    } catch (e) { console.error('[sendnudge]', e); return false; }
  }

  function previewHtml(fr) {
    const d = deps.draft();
    const av = `<i class="av" style="background:${d.anon ? '#5b5470' : esc(d.color || '#7c3aed')}" aria-hidden="true">${esc(d.anon ? '?' : d.initials || '')}</i>`;
    return stars() + `<span class="cap">${esc(L.TXT.pvCap)}</span>`
      + `<div class="message-card card ${esc(d.themeCls)} lx lx-frost${reduced() ? '' : ' lx-enter'}" aria-hidden="true">${fxLayer('frost')}${fxBadge('frost')}${d.decor || ''}`
      + `<div class="card-to">To: ${esc(d.to || '大家')}</div><p class="card-text">${esc(d.text)}</p>`
      + `<div class="card-foot"><span class="author">${av}<span>${esc(d.anon ? '匿名' : d.author)}</span></span><span class="like">${I.heart}0</span></div></div>`;
  }
  function open(fr, send) {
    const el = document.createElement('section');
    el.className = 'sn is-guard'; el.id = 'snCard'; el.tabIndex = -1;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'snT'); el.setAttribute('aria-describedby', 'snD snPvSr');
    el.innerHTML = '<span class="sn-arrow" aria-hidden="true"></span>'
      + `<div class="sn-body"><div class="sn-pv" aria-hidden="true">${previewHtml(fr)}</div>`
      + `<div class="sn-txt"><p class="sn-k">${I.lamp}${esc(L.TXT.kicker)}</p><h3 id="snT">${esc(L.TXT.title)}</h3><p class="sn-d" id="snD">${L.descHtml(L.mdOf(fr.end))}</p><p class="sn-sr" id="snPvSr">${esc(L.TXT.pvSr)}</p></div></div>`
      + `<button class="sn-go" type="button" data-sn="go">${I.lamp}<span>${esc(L.TXT.go(fr.name))}</span></button>`
      + `<div class="sn-row"><button class="sn-alt" type="button" data-sn="pick">${esc(L.TXT.pick)}</button><button class="sn-alt" type="button" data-sn="direct">${esc(L.TXT.direct)}</button></div>`
      + `<div class="sn-foot"><label class="sn-off"><input type="checkbox" data-sn="off">${esc(L.TXT.optout)}</label></div>`
      + `<button class="sn-x" type="button" data-sn="x" aria-label="${esc(L.TXT.close)}">${I.x}</button>`;
    document.body.appendChild(el);
    S.card = { el, fr, send };
    S.nudgedSend = true; S.pending = 'shown';
    hideBubble(true);
    if (isMobile() && document.activeElement === E.msgInput) { try { E.msgInput.blur(); } catch (e) { /* 略 */ } }   // 手機：先收起鍵盤，撰寫區回到底部
    place();
    [120, 360].forEach(ms => setTimeout(() => { if (S.card && S.card.el === el) place(); }, ms));   // 手機收起鍵盤、撰寫區縮回去之後再對一次位置
    S.guard = true; clearTimeout(S.guardT);
    S.guardT = setTimeout(() => { S.guard = false; if (S.card && S.card.el === el) el.classList.remove('is-guard'); }, L.GUARD_MS);
    void el.offsetWidth; el.classList.add('is-in');          // 先強制排版再加 class（不用雙層 rAF：WebKit rAF 沒跑時會停在透明）
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    const pv = el.querySelector('.sn-pv .lx-frost');
    if (pv) setTimeout(() => pv.classList.remove('lx-enter'), 1200);
    const replay = () => { if (!pv || reduced()) return; pv.classList.remove('lx-enter'); void pv.offsetWidth; pv.classList.add('lx-enter'); clearTimeout(pv._t); pv._t = setTimeout(() => pv.classList.remove('lx-enter'), 1200); };
    const go = el.querySelector('[data-sn="go"]');
    go.addEventListener('pointerenter', replay); go.addEventListener('focus', replay);
    el.addEventListener('click', onCardClick);
    el.addEventListener('keydown', onCardKey);
    setTimeout(() => document.addEventListener('pointerdown', onOutside, true), 0);
    // 出現當下：記今天＋出現次數
    commit(L.markNudgeShown(snNow(), today()), L.bumpCt(sncNow(), 'shown'));
  }
  function place() {
    const c = S.card; if (!c) return;
    const el = c.el, wrap = E.composerWrap.getBoundingClientRect(), mob = isMobile();
    el.style.bottom = `${Math.max(8, Math.round(window.innerHeight - wrap.top + (mob ? 8 : 14)))}px`;
    if (mob) { el.style.left = ''; return; }
    const r = E.sendBtn.getBoundingClientRect(), w = el.offsetWidth;
    const left = Math.max(12, Math.min(window.innerWidth - w - 12, r.right + 6 - w));
    el.style.left = `${Math.round(left)}px`;
    el.style.setProperty('--sn-ax', `${Math.round(Math.max(18, Math.min(w - 18, r.left + r.width / 2 - left)))}px`);
  }
  /** 收起小卡。why＝'go'｜'pick'｜'direct'｜'close'；勾了「不再提醒」和這一下一起生效 */
  function close(why) {
    const c = S.card; if (!c) return;
    S.card = null; clearTimeout(S.guardT); S.guard = false;
    document.removeEventListener('pointerdown', onOutside, true);
    const off = c.el.querySelector('[data-sn="off"]');
    let sn = snNow(), snc = sncNow();
    if (off && off.checked) { sn = L.markOptout(sn); snc = L.bumpCt(snc, 'optout'); }
    if (why === 'pick' || why === 'close') snc = L.bumpCt(snc, why);
    S.pending = why === 'go' ? 'frost' : why;
    commit(sn, snc);
    const el = c.el;
    el.classList.remove('is-in', 'is-guard');
    if (reduced()) el.remove(); else setTimeout(() => el.remove(), 200);
  }
  function backToComposer() {
    close('close');
    try { E.msgInput.focus({ preventScroll: true }); } catch (e) { /* 略 */ }
  }
  function onCardClick(e) {
    const b = e.target.closest('[data-sn]'); if (!b || !S.card) return;
    const k = b.dataset.sn, c = S.card;
    if (k === 'off') return;
    if (k === 'x') return backToComposer();
    if (S.guard) return;                                       // 0.5 秒保護（CSS 也擋 pointer-events；鍵盤一樣擋）
    if (k === 'go') { close('go'); try { deps.setFx(c.fr.g); } catch (err) { console.error('[sendnudge]', err); } c.send(); }
    else if (k === 'direct') { close('direct'); c.send(); }
    else if (k === 'pick') { close('pick'); setTimeout(() => deps.openPicker(), 0); }   // 等這一下點擊冒泡完（app.js 的 document click 會收起樣式選單）
  }
  function onCardKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); backToComposer(); return; }
    if (e.key !== 'Tab' || !S.card) return;
    const f = [...S.card.el.querySelectorAll('button, input')].filter(x => !x.disabled && x.getClientRects().length);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[i < 0 ? 0 : 0].focus(); }
  }
  function onOutside(e) {
    if (!S.card || S.card.el.contains(e.target) || e.target.closest('#sendBtn')) return;
    backToComposer();
  }
  /** 小卡開著時按原本的送出鍵（或 Enter）：＝直接送出；剛出現 0.5 秒內忽略 */
  function fromSendBtn() {
    const c = S.card; if (!c || S.guard) return;
    close('direct'); c.send();
  }
  // Esc：焦點不在小卡上（例如點了撰寫區之外又回來）也一樣收起、不送出
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.card && !S.card.el.contains(document.activeElement)) { e.preventDefault(); e.stopImmediatePropagation(); backToComposer(); } }, true);
  window.addEventListener('resize', () => { place(); placeBubble(); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { place(); placeBubble(); });
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => place()).observe(E.composerWrap);

  // ------------------------------------------------------------ 送出成功之後
  /**
   * res＝api 回應；body＝送出的內容（fx＝這張卡的光效）；o = { manual（送出那一刻手動選過模板）, mn（T113 送出後小卡這次要出現） }
   * 寫 fxOff＝2、統計次數；決定小舖泡泡。
   */
  function afterSend(res, body, o = {}) {
    try {
      const fxUsed = !!((res && res.message && res.message.fx) || (body && body.fx && !(res && res.fx_dropped)));
      let sn = snNow(), snc = sncNow();
      const p = S.pending;
      if (p === 'frost') snc = L.bumpCt(snc, fxUsed ? 'frost' : 'direct');
      else if (p === 'direct') snc = L.bumpCt(snc, 'direct');
      else if (p === 'pick') { snc = L.bumpCt(snc, 'pickSent'); if (o.manual) snc = L.bumpCt(snc, 'pickTpl'); }
      else if (p === 'close') snc = L.bumpCt(snc, 'closeSent');
      if (fxUsed || o.manual) sn = L.markUsed(sn);
      S.pending = null;
      const nudged = S.nudgedSend; S.nudgedSend = false;
      commit(sn, p ? snc : undefined);
      scheduleBubble({ nudged, mn: !!o.mn });
    } catch (e) { console.error('[sendnudge]', e); }
  }

  // ------------------------------------------------------------ 小舖泡泡
  function entry() {
    const sh = shopInfo(); if (!sh) return null;
    const e = (sh.entries || []).find(x => x && !x.hidden && x.getClientRects().length && getComputedStyle(x).display !== 'none' && getComputedStyle(x).visibility !== 'hidden');
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth && r.width > 0 ? e : null;
  }
  function bubbleCheck(x) {
    const sh = shopInfo();
    return L.shouldBubble({ ...bubbleBase(), nudged: x.nudged, mn: x.mn || !!document.getElementById('mnCard'), bal: sh ? sh.bal : 0, cheapest: sh ? sh.cheapest : Infinity });
  }
  function scheduleBubble(x) {
    const first = bubbleCheck(x);
    S.bubWhy = first.why;
    if (!first.ok) return;
    const seq = ++S.bubSeq, t0 = Date.now();
    const toastUp = () => !!document.querySelector('#wallToast.show, #yp26Hint:not([hidden]), .bt-fly');
    const tick = () => {
      if (seq !== S.bubSeq) return;
      if (Date.now() - t0 < 1200 || (toastUp() && Date.now() - t0 < 9000)) return setTimeout(tick, 200);
      setTimeout(() => {
        if (seq !== S.bubSeq) return;
        if (busy() || S.card) { S.bubWhy = 'busy'; return; }    // 開了視窗：這次放棄、不算次數
        const c = bubbleCheck(x);
        if (!c.ok) { S.bubWhy = c.why; return; }
        const ent = entry(); if (!ent) { S.bubWhy = 'no-entry'; return; }
        showBubble(ent, c.low);
      }, 600);
    };
    setTimeout(tick, 200);
  }
  function showBubble(ent, low) {
    hideBubble(true);
    ensureDefs(document);
    const el = document.createElement('div');
    el.className = 'spb'; el.id = 'spBubble'; el.setAttribute('aria-hidden', 'true');
    const txt = low ? L.TXT.bubbleLow : L.TXT.bubble;
    el.innerHTML = `<span class="spb-xf">${xiaoying('point', '', '')}</span><span class="spb-t">${esc(txt)}</span><span class="spb-arrow"></span>`;
    el.dataset.low = low ? '1' : '0';
    document.body.appendChild(el);
    S.bub = { el, ent }; S.bubOpen = true; S.bubWhy = 'shown';
    placeBubble();
    void el.offsetWidth; el.classList.add('is-in');
    ent.classList.add('is-call'); setTimeout(() => ent.classList.remove('is-call'), 2400);
    announce(`小螢：${txt}${L.TXT.bubbleWhere(isMobile())}`);
    el.addEventListener('pointerenter', pauseTimer);
    el.addEventListener('pointerleave', () => { if (S.bubOpen) startTimer(); });
    el.addEventListener('click', () => { onBubbleClick(); hideBubble(); const sh = shopInfo(); if (sh) sh.open('shop'); });
    S.bubLeft = L.BUBBLE_MS; startTimer();
    setTimeout(() => document.addEventListener('pointerdown', onBubbleOutside, true), 0);
    commit(L.markBubbleShown(snNow(), today(), low));
  }
  function onBubbleClick() { commit(L.markBubbleClick(snNow())); }
  function startTimer() { clearTimeout(S.bubT); S.bubStart = Date.now(); S.bubT = setTimeout(() => hideBubble(), S.bubLeft); }
  function pauseTimer() { if (!S.bubOpen) return; clearTimeout(S.bubT); S.bubLeft = Math.max(L.BUBBLE_MIN_LEFT, S.bubLeft - (Date.now() - S.bubStart)); }
  function onBubbleOutside(e) {
    const b = S.bub; if (!b || b.el.contains(e.target)) return;
    if (e.target.closest('.ent, .ent-bt')) onBubbleClick();   // 點入口：照原本的入口行為打開小舖（泡泡開著時才算一次）
    hideBubble();                                              // 不吃掉這一下點擊
  }
  function hideBubble(now) {
    const b = S.bub; if (!b) return;
    S.bub = null; S.bubOpen = false; clearTimeout(S.bubT);
    document.removeEventListener('pointerdown', onBubbleOutside, true);
    b.ent.classList.remove('is-call');
    if (now || reduced()) { b.el.remove(); return; }
    b.el.classList.remove('is-in'); b.el.classList.add('is-out');
    setTimeout(() => b.el.remove(), 450);
  }
  function placeBubble() {
    const b = S.bub; if (!b) return;
    const el = b.el, r = b.ent.getBoundingClientRect(), w = el.offsetWidth, W = window.innerWidth;
    if (isMobile()) {   // 入口在上方切換列：泡泡在入口下方、靠右，箭頭朝上
      const right = Math.max(8, W - r.right);
      el.dataset.dir = 'up';
      el.style.top = `${Math.round(r.bottom + 12)}px`; el.style.bottom = ''; el.style.left = ''; el.style.right = `${Math.round(right)}px`;
      const left = W - right - w;
      el.style.setProperty('--ax', `${Math.round(Math.max(18, Math.min(w - 18, r.left + 20 - left)))}px`);
    } else {            // 牆角燈籠：泡泡在燈籠上方、左緣對齊，箭頭朝下
      const left = Math.max(12, Math.min(W - w - 12, r.left - 8));
      el.dataset.dir = 'down';
      el.style.left = `${Math.round(left)}px`; el.style.right = ''; el.style.top = ''; el.style.bottom = `${Math.round(window.innerHeight - r.top + 12)}px`;
      el.style.setProperty('--ax', `${Math.round(Math.max(18, Math.min(w - 18, r.left + Math.min(28, r.width / 2) - left)))}px`);
    }
  }
  // 打開任何視窗／選單：泡泡立刻收起
  const mo = typeof MutationObserver === 'function' ? new MutationObserver(() => { if (S.bub && busy()) hideBubble(); }) : null;
  if (mo) mo.observe(document.body, { childList: true });

  return {
    onMe, maybeOpen, fromSendBtn, afterSend,
    isOpen: () => !!S.card,
    /** 這次送出有沒有跳過送出前小卡（T113 .mn 用：一次送出最多一個東西） */
    nudgedThisSend: () => S.nudgedSend,
    /** T113 canShowTip：今天出現過送出前小卡或小舖泡泡 */
    shownToday: () => L.parseSn(snNow()).day === today(),
    hideAll() { if (S.card) close('close'); hideBubble(true); },
    _s: S,
  };
}
