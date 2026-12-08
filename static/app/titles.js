// 6.6.5 年度稱號（前台）：讀取（公開年份、各年稱號、本人偏好）、產生稱號籤／說明書稱號牌的 HTML、本人切換主稱號與關閉顯示、第一次看到時亮一下。
// 設計：美術總監 2 規格 v2（派對頒獎/稱號徽章/設計規格.md、title-badge.css）：卡片左上角的徽章槽（至尊 > 人氣王 > 稱號 > 節慶 > 隱藏等級 > 感謝大師）、清單小籤、說明書稱號牌與本人設定。規則與資料見 fb/titles-logic.js。
// 公開前（ytpub 沒有那一年）完全不去讀 yt/{年}（規則也不讓讀），所以畫面上什麼都不會出現；後台按「公開」的那一刻，開著的頁面會即時亮起。
// 出錯時（規則還沒部署、網路斷）只是不顯示稱號，主牆照常。
import { ref, onValue, update } from '../vendor/firebase-sdk.js';
import * as TL from './fb/titles-logic.js';

// 圖示（美術總監 2 規格 v2 mockup.html 的 ICO＋star4，原樣）：viewBox 0 0 16 16，currentColor 是主色、.hl 是亮點
const star4 = (x, y, r, cls) => `<path ${cls ? `class="${cls}"` : 'fill="currentColor"'} d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z"/>`;
export const ICO = {
  king: '<path d="M2.4 12.2 2 5.9l3.2 2.5L8 3.9l2.8 4.5L14 5.9l-.4 6.3z" fill="currentColor"/><circle cx="2" cy="5" r="1.15" fill="currentColor"/><circle cx="14" cy="5" r="1.15" fill="currentColor"/><circle class="hl" cx="8" cy="2.9" r="1.3"/><rect x="2.4" y="12.6" width="11.2" height="1.8" rx=".7" fill="currentColor"/><path class="hl" d="M8 7.9l1.3 1.6L8 11.1 6.7 9.5z"/>',
  collector: '<path d="M8 14.6S1.2 10.5 1.2 5.8A3.5 3.5 0 0 1 8 4.2a3.5 3.5 0 0 1 6.8 1.6C14.8 10.5 8 14.6 8 14.6z" fill="currentColor"/>' + star4(5.4, 6.6, 1.7, 'hl') + '<circle class="hl" cx="7.6" cy="8.5" r=".75"/><circle class="hl" cx="9.6" cy="7.2" r=".6"/><circle class="hl" cx="10.6" cy="9.4" r=".85"/><circle class="hl" cx="8.6" cy="10.9" r=".6"/><circle class="hl" cx="11.6" cy="6.3" r=".45"/>',
  _: star4(8, 8, 6.6) + '<circle class="hl" cx="8" cy="8" r="1.5"/>',   // 以後新增、還沒有專屬圖示的稱號
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (k) => `<svg class="yt-ico" viewBox="0 0 16 16" aria-hidden="true">${ICO[k] || ICO._}</svg>`;
const SEEN_KEY = 'yt_seen';

/** o = { db, meId, nameOf(uid), toast(text, bad) } */
export function createTitles(o) {
  const handlers = new Set();
  let pub = {}, yt = {}, ytp = {}, pubLoaded = false;   // 6.6.6 pubLoaded：ytpub 讀到過一次（ready() 用）
  const subs = new Map();                       // 年 → 取消監聽
  let emitTimer = null, lastSig = JSON.stringify([{}, {}, {}, false]);
  function emit() {
    if (emitTimer) return;
    emitTimer = setTimeout(() => {
      emitTimer = null;
      const s = JSON.stringify([pub, yt, ytp, pubLoaded]);
      if (s === lastSig) return;                // 沒有實際變化（例如一開始讀到空的）就不叫畫面重畫
      lastSig = s;
      for (const h of handlers) { try { h(); } catch (e) { console.error('[titles]', e); } }
    }, 30);
  }

  function watchYear(y) {
    if (subs.has(y)) return;
    const off = onValue(ref(o.db, `yt/${y}`), (snap) => { yt = { ...yt, [y]: snap.val() || {} }; emit(); },
      () => {                                   // 讀不到（例如剛好取消公開）：拿掉，之後 ytpub 再變時重來
        subs.delete(y); const n = { ...yt }; delete n[y]; yt = n; emit();
        setTimeout(() => { if (TL.publicYears(pub).includes(y)) watchYear(y); }, 5000);
      });
    subs.set(y, off);
  }
  function syncYears() {
    const want = new Set(TL.publicYears(pub));
    for (const y of want) watchYear(y);
    for (const [y, off] of [...subs]) if (!want.has(y)) { try { off(); } catch (e) { /* 略 */ } subs.delete(y); const n = { ...yt }; delete n[y]; yt = n; }
  }
  function start() {
    onValue(ref(o.db, 'ytpub'), (snap) => { pub = snap.val() || {}; pubLoaded = true; syncYears(); emit(); }, (e) => { pubLoaded = true; emit(); console.warn('[titles] 讀不到 ytpub（規則還沒部署？）', e && e.code); });
    onValue(ref(o.db, 'ytp'), (snap) => { ytp = snap.val() || {}; emit(); }, () => { ytp = {}; emit(); });
  }

  // ------------------------------------------------------------ 讀（HTML 結構照美術總監 2 規格 v2）
  const shown = (uid) => (uid ? TL.shownOf(uid, yt, ytp) : null);
  const mine = () => TL.titlesOf(o.meId, yt);
  // 「2026 稱號：感謝之王（Crown of Gratitude）」
  const label = (t) => { const en = TL.enOf(t.k); return `${t.y} 稱號：${t.n}${en ? `（${en}）` : ''}`; };
  const inner = (t) => `${svg(t.k)}<span class="yt-y">${esc(t.y)}</span><span class="yt-t">${esc(t.n)}</span>`;
  const dataAttr = (uid, t) => ` data-ytu="${esc(uid)}" data-ytk="${esc(`${t.y}/${t.k}`)}"`;

  /** 卡片左上角那一枚徽章（generateCardHTML 的 badge 槽；只給具名卡的作者編號）。沒有、或本人全部隱藏→空字串 */
  function cardBadge(uid) {
    const t = shown(uid); if (!t) return '';
    const l = esc(label(t));
    return `<span class="badge title title-${esc(t.k)}${t.tier === 2 ? ' tier2' : ''}" title="${l}" aria-label="${l}"${dataAttr(uid, t)}>${inner(t)}</span>`;
  }
  /** 小籤（清單列作者名後、說明書其他稱號）。不傳 t＝這個人的主稱號 */
  function chip(uid, t = shown(uid), { icon = false, track = true } = {}) {
    if (!t) return '';
    const l = esc(label(t));
    return `<span class="yt yt-${esc(t.k)}${t.tier === 2 ? ' yt-tier2' : ''}${icon ? ' yt-icon' : ''}" role="img" aria-label="${l}" title="${l}"${track ? dataAttr(uid, t) : ''}>${inner(t)}</span>`;
  }
  function sig(uid) { return uid ? TL.sigOf(uid, yt, ytp) : ''; }

  /** 說明書 .pc-id-txt 裡（姓名和 kicker 之間）：主稱號牌＋其他稱號。本人全部隱藏時，同事看不到；本人看到灰色＋「已全部隱藏」 */
  function titlesBlock(uid, self) {
    const list = TL.titlesOf(uid, yt);
    if (!list.length) return '';
    const off = TL.isOff(uid, ytp);
    if (off && !self) return '';
    const main = TL.mainOf(uid, yt, ytp);
    const others = list.filter(t => !(t.y === main.y && t.k === main.k));
    const en = TL.enOf(main.k);
    return `<div class="yt-titles${off ? ' is-off' : ''}" data-yt-block>`
      + `<div class="yt-plate yt-${esc(main.k)}${main.tier === 2 ? ' yt-tier2' : ''}" role="img" aria-label="${esc('主稱號：' + label(main))}"${dataAttr(uid, main)}>${svg(main.k)}`
      + `<span class="yp-txt"><span class="yp-k">${esc(main.y)} 稱號</span><span class="yp-t">${esc(main.n)}</span>${en ? `<span class="yp-en">${esc(en)}</span>` : ''}</span></div>`
      + (others.length ? `<div class="yt-others"><span class="yo-k">其他稱號</span>${others.map(t => chip(uid, t, { track: false })).join('')}</div>` : '')
      + (off ? '<div><span class="yp-off">已全部隱藏・同事看不到</span></div>' : '') + '</div>';
  }
  /** 本人設定（.pc-grid 的子元素，接在 .pc-id 後面、整列寬）：選主稱號（單選，按了立刻存）＋全部隱藏 */
  let saved = { text: '', at: 0 }, refocus = '';
  function settings(uid) {
    if (uid !== o.meId) return '';
    const list = mine(); if (!list.length) return '';
    const off = TL.isOff(uid, ytp), main = TL.mainOf(uid, yt, ytp);
    const msg = Date.now() - saved.at < 8000 ? saved.text : '';
    return `<div class="yt-set-wrap"><fieldset class="yt-set${off ? ' is-off' : ''}"><legend>我的稱號</legend><p class="ys-sub">主稱號會掛在你每一張具名卡的左上角。</p>`
      + list.map(t => { const on = t.y === main.y && t.k === main.k, v = esc(`${t.y}/${t.k}`);
        return `<label class="yt-opt"><input type="radio" name="ytMain" value="${v}" data-yt-main="${v}"${on ? ' checked' : ''}${off ? ' disabled' : ''}>${chip(uid, t, { track: false })}<span class="yo-state">${on ? '主稱號' : '設為主稱號'}</span></label>`; }).join('')
      + `<label class="yt-switch"><input type="checkbox" class="ys-off" data-yt-off${off ? ' checked' : ''}><span>全部隱藏<small>開啟後，卡片、清單、感謝榜和說明書都不顯示你的稱號</small></span></label>`
      + `<p class="yt-saved" aria-live="polite">${esc(msg)}</p></fieldset></div>`;
  }
  /** 說明書重畫後：焦點回到剛剛按的那個選項（重畫會換掉整個 DOM） */
  function afterPaint(root) {
    if (!refocus || !root) return;
    const el = root.querySelector(refocus); refocus = '';
    if (el) el.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------ 寫（本人）
  async function setPref(p) {
    try { await update(ref(o.db), TL.prefUpdate(o.meId, p)); return true; }
    catch (e) { if (o.toast) o.toast('沒有存成功，可能是網路不穩，請重新整理頁面後再試一次。', true); return false; }
  }
  /** 說明書裡的點擊（本人設定區）：處理了回 true。label 的點擊會再觸發一次 input 的點擊，只處理 input 那一次 */
  function onClick(e) {
    const el = e.target;
    if (!el || el.tagName !== 'INPUT') return !!(el && el.closest && el.closest('.yt-set'));
    if (el.dataset.ytMain !== undefined) {
      const [y, k] = el.dataset.ytMain.split('/');
      const t = mine().find(x => x.y === y && x.k === k);
      refocus = `input[data-yt-main="${CSS.escape(el.dataset.ytMain)}"]`;
      saved = { text: t ? `已設為主稱號：${t.y} ${t.n}` : '', at: Date.now() };
      setPref({ main: { y, k } }).then(ok => { if (!ok) saved = { text: '', at: 0 }; });
      return true;
    }
    if (el.dataset.ytOff !== undefined) {
      const hide = el.checked;   // 開＝全部隱藏
      refocus = 'input[data-yt-off]';
      saved = { text: hide ? '已全部隱藏，同事看不到你的稱號' : '已重新顯示稱號', at: Date.now() };
      setPref({ off: hide }).then(ok => { if (!ok) { el.checked = !hide; saved = { text: '', at: 0 }; } });
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ 第一次看到時亮一下（每位觀看者、每個稱號各一次；減少動態時 CSS 不播）
  let seen;
  try { seen = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch (e) { seen = new Set(); }
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => es.forEach((en) => {
    if (!en.isIntersecting) return;
    const el = en.target; io.unobserve(el);
    const key = `${el.dataset.ytu}/${el.dataset.ytk}`;
    if (seen.has(key)) return;
    seen.add(key);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-300))); } catch (e2) { /* 略 */ }
    el.classList.add('yt-new');
  }), { threshold: 0.6 }) : null;
  let scanQueued = false;
  function scan() {
    if (!io || scanQueued) return;
    scanQueued = true;
    requestAnimationFrame(() => {
      scanQueued = false;
      document.querySelectorAll('.badge.title[data-ytu]:not([data-yto]), .yt-plate[data-ytu]:not([data-yto])').forEach((el) => {
        el.dataset.yto = '1';
        if (!seen.has(`${el.dataset.ytu}/${el.dataset.ytk}`)) io.observe(el);
      });
    });
  }
  if (typeof MutationObserver === 'function') new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });

  return {
    start, on: (fn) => { handlers.add(fn); return () => handlers.delete(fn); },
    count: () => Object.values(yt).reduce((n, byUid) => n + Object.keys(byUid || {}).length, 0),
    cardBadge, chip, sig, titlesBlock, settings, afterPaint, onClick, mine, hasMine: () => mine().length > 0, setPref, scan,
    // 6.6.6 得獎人專屬模板＋光效（fb/perks-logic.js）用：目前讀到的已公開稱號、是不是都讀完了、本人的主稱號與是否全部隱藏
    yt: () => yt,
    ready: () => pubLoaded && TL.publicYears(pub).every(y => Object.prototype.hasOwnProperty.call(yt, y)),
    myMain: () => TL.mainOf(o.meId, yt, ytp), myOff: () => TL.isOff(o.meId, ytp),
    _state: () => ({ pub, yt, ytp, years: [...subs.keys()] }),   // 測試用
  };
}
