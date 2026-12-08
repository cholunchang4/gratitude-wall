// 6.6.6 得獎人專屬模板＋專屬光效（前台）：樣式選單的專屬色票、預設模板、撰寫區光效選項、牆面顯示（撤銷後舊卡改一般模板）、恭喜小卡。
// 規則與純函式見 fb/perks-logic.js；稱號資料來自 titles.js（只讀得到已公開的年份，所以公開前什麼都不會出現）。
// 出錯時只是沒有專屬模板與光效，主牆照常（app.js 用 try 包起來）。
import * as P from './fb/perks-logic.js';
import { slot as defaultSlot } from './popup-slot.js';

const SEEN_KEY = 'yt_gift_seen';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 恭喜小卡文字（定稿：創意總監 派對頒獎/得獎禮/命名與文案.md 第 4 節 A；兩張同句型、不提張數。改文字只改這裡）
export const GIFT_TEXT = {
  king: { h: '恭喜你，{y} 感謝之王', p: '稱號已經戴在你的卡片上。另外送你一款專屬模板「{tpl}」和專屬光效「{fx}」，寫下一張卡時就能選。' },
  collector: { h: '恭喜你，{y} 星河之心', p: '稱號已經戴在你的卡片上。大家的光匯到你這裡，也送你一款專屬模板「{tpl}」和專屬光效「{fx}」，寫下一張卡時就能選。' },
  go: '去寫一張', manual: '到使用說明書看看', close: '關閉',
  swatchOnly: '{y} {title}專屬',   // 樣式選單色票下面第二行（美術設計說明 4-1：「2026 感謝之王專屬」）
};
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));

/**
 * o = {
 *   titles（titles.js）, meId, isAdmin, doc?,
 *   addSwatch(theme, cls, name, capHtml) → btn, removeSwatch(btn),
 *   onChange()（持有變了：app.js 重挑預設、刷新光效選單）,
 *   writeWith(theme)（「去寫一張」：選好模板、打開撰寫區）, openManual()（「到使用說明書看看」）,
 *   canPopup()（現在能不能跳小卡）, slot?（popup-slot，測試可以換）
 * }
 */
export function createYtPerks(o) {
  const doc = o.doc || document;
  const T = o.titles;
  const swatches = new Map();   // theme → btn
  let lastHeldSig = '{}';   // 一開始沒有任何專屬：不用通知（避免非得獎人開頁時多重挑一次預設模板）

  const ready = () => !!(T && T.ready && T.ready());
  const yt = () => (T && T.yt ? T.yt() : {});
  const held = () => (o.meId ? P.heldOf(o.meId, yt()) : {});

  function sync() {
    const h = held();
    const want = new Set(P.PERKS.filter(p => P.holds(h, p.k)).map(p => p.theme));
    for (const [theme, btn] of swatches) if (!want.has(theme)) { swatches.delete(theme); try { o.removeSwatch(btn); } catch (e) { console.error('[yt-perks]', e); } }
    for (const p of P.PERKS) {
      if (!want.has(p.theme) || swatches.has(p.theme)) continue;
      const tx = P.PERK_TEXT[p.k] || {};
      const name = tx.tpl || p.theme;
      const only = fill(GIFT_TEXT.swatchOnly, { y: (h[p.k] || [])[0] || '', title: tx.title || '' }).trim();
      const btn = o.addSwatch(p.theme, 'theme-yt-btn', name, `<span class="yt-swatch-cap"><b>${esc(name)}</b><span class="yt-only">${esc(only)}</span></span>`);
      if (btn) swatches.set(p.theme, btn);
    }
    const sig = JSON.stringify(h);
    if (sig !== lastHeldSig) { lastHeldSig = sig; if (o.onChange) { try { o.onChange(); } catch (e) { console.error('[yt-perks]', e); } } }
    maybeGift(h);
  }

  /** pickAutoTheme 的第 0 順位（沒有就 null）。色票要在選單上才算（保險：sync 還沒跑時不預設） */
  function defaultTheme(anonymous) {
    const t = P.defaultTheme({ held: held(), main: T && T.myMain ? T.myMain() : null, off: T && T.myOff ? T.myOff() : false, isAdmin: !!o.isAdmin, anonymous: !!anonymous });
    return t && swatches.has(t) ? t : null;
  }

  // ---- 恭喜小卡：每個稱號（年份＋key）每台裝置一次；一次開頁最多一個自己跳出來的東西（popup-slot，優先 2）
  let seen;
  try { seen = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch (e) { seen = new Set(); }
  let giftAsked = false, ov = null, lastFocus = null;
  function maybeGift(h) {
    if (giftAsked || !ready() || o.isAdmin) return;
    const gifts = P.giftsOf(h).filter(g => !seen.has(`${g.y}/${g.k}`));
    if (!gifts.length) return;
    giftAsked = true;
    const slot = o.slot || defaultSlot;
    const r = slot.request('yt-gift', 2, () => { if (o.canPopup && !o.canPopup()) return false; show(gifts); return true; });
    if (r === false) giftAsked = false;   // 這次開頁名額被用掉了：下次開頁（或稱號再變時）再試
  }
  function markSeen(gifts) {
    for (const g of gifts) seen.add(`${g.y}/${g.k}`);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-50))); } catch (e) { /* 略 */ }
  }
  function show(gifts) {
    markSeen(gifts);
    const g = gifts[0];   // 兩個都拿到（很少見）：講第一個，另一個在說明書看得到
    const tx = GIFT_TEXT[g.k] || GIFT_TEXT.king;
    lastFocus = doc.activeElement;
    ov = doc.createElement('div');
    ov.className = 'ytg-ov';
    ov.innerHTML = `<div class="ytg-card is-${esc(g.k)}" role="dialog" aria-modal="true" aria-labelledby="ytgH">`
      + `<button type="button" class="ytg-x" data-ytg="close" aria-label="${esc(GIFT_TEXT.close)}">×</button>`
      + `<h2 id="ytgH">${esc(fill(tx.h, g))}</h2><p>${esc(tx.p).replace(/\{(\w+)\}/g, (_, k) => (k === 'tpl' || k === 'fx') ? `<b class="ytg-nm">${esc(g[k] ?? '')}</b>` : esc(g[k] ?? ''))}</p>`   // 專屬名稱不可斷字（美術 12-09）
      + `<div class="ytg-acts"><button type="button" class="ytg-go" data-ytg="go">${esc(GIFT_TEXT.go)}</button><button type="button" data-ytg="manual">${esc(GIFT_TEXT.manual)}</button></div></div>`;
    doc.body.appendChild(ov);
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ytg]');
      if (!b) { if (e.target === ov) close(); return; }
      const act = b.dataset.ytg; close(act !== 'close');
      if (act === 'go' && o.writeWith) o.writeWith(P.PERKS.find(p => p.k === g.k).theme);
      if (act === 'manual' && o.openManual) o.openManual();
    });
    ov.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab') {   // 焦點留在小卡裡
        const f = [...ov.querySelectorAll('button')]; const i = f.indexOf(doc.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    const go = ov.querySelector('.ytg-go'); if (go) go.focus();
  }
  function close(keepFocus) {
    if (!ov) return;
    ov.remove(); ov = null;
    if (!keepFocus && lastFocus && lastFocus.focus) lastFocus.focus();
  }

  if (T && T.on) T.on(sync);
  return {
    sync, held, defaultTheme,
    fxOptions: () => P.fxOptions(held()),
    /** 牆面、清單：這張卡的專屬模板／光效現在有效嗎 */
    display: (msg) => P.displayOk(msg, yt(), ready()),
    sig: (msg) => P.displaySig(msg, yt(), ready()),
    isPerkTheme: P.isPerkTheme,
    get giftOpen() { return !!ov; },
    _swatches: () => [...swatches.keys()],   // 測試用
  };
}
