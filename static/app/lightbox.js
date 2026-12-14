// 6.7「我的小燈盒」（單向收藏常找的同事；卓倫 11/04 定：單向、不通知、上限 30、只有自己讀寫、不顯示數量或排行）。
// 設計：design/小燈盒/設計規格.md、lightbox.css（美術總監 11-20）；GDD：game-design/好友系統-v1.md 第 2 部、4.2 節。
// 資料：fav/{我的 uid}（一個字串，見 lightbox-logic.js）；只讀寫自己的節點。說明書更新小星只用這台電腦的 localStorage，不寫回伺服器。
// 掛在既有畫面上的位置（app.js／people-search.js 只加最少的掛勾，見 tools/apply_t114.py）：
//   找同事每一列的星形燈（people-search deps.rowExtra）、找同事面板沒打字時的小燈盒區塊（deps.favSection）、
//   資料卡右上角（profile-ui.js 既有的 ext.viewerDecor，和小舖的說明書背景串在一起）、撰寫區「感謝誰」的名牌。
// 讀不到 fav（例如規則還沒部署）時整個功能自己隱藏，其他畫面照常。
import { ref, onValue, get } from '../vendor/firebase-sdk.js';
import { LB, parseFav, serializeFav, visibleOf, mergeForSave, footOf, hasNews, receiverTokens, pickReceiver } from './lightbox-logic.js';

export { LB };

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const SEEN_KEY = 'lb_seen_v1';          // { uid: 上次打開他說明書的時間（伺服器時間） }
const CHIPNOTE_KEY = 'lb_chipnote_v1';  // 撰寫區第一次提示出現過幾次（'done'＝點過名牌）
const PC_REFRESH_MS = 60_000;           // 打開找同事時，最多每分鐘重讀一次小燈盒裡的人的說明書更新時間
const MOBILE_MQ = '(max-width: 768px)';

// ---------------------------------------------------------------- 文案（定稿：設計規格.md 第 1～5 節；小陳 11-20：不寫「只有你看得到」）
export const T = Object.freeze({
  title: '我的小燈盒',
  arrange: '整理', done: '完成', arrangeTitle: '整理小燈盒',
  arrangeNote: '拖曳左邊的把手，或按上下箭頭排順序。',
  emptyBody: '每個人心裡都有幾盞常常想起的燈。找到他們的時候，按一下名字旁的 {star}，就收進來了。',
  fewNote: '看到常找的人，按名字旁的 {star} 就收進來。',
  room: (n) => `還放得下 ${n} 盞`,
  full: '小燈盒滿了，拿出一盞再放新的吧。',
  starAdd: '收進小燈盒', starIn: '在小燈盒裡',
  starAria: (n) => `收進小燈盒：${n}`,
  starTipOff: '收進小燈盒', starTipOn: '在小燈盒裡（再按一下拿出來）',
  toastFirst: (n) => `收好了。這是你自己的小燈盒，想找 ${n} 的時候，打開就在。`,
  toastAdd: '收進小燈盒了',
  toastOut: '從小燈盒拿出來了',
  toastFail: '沒有存成功，請檢查網路後再試一次。',
  toastWait: '小燈盒還在打開，稍等一下再按。',
  undo: '復原', goArrange: '去整理',
  newTip: '他的說明書有新的一格',
  newSr: '（說明書有新的一格）',
  tileAria: (n) => `打開 ${n} 的使用說明書`,
  handleAria: (n, i, all) => `移動 ${n}，第 ${i} 個，共 ${all} 個`,
  up: (n) => `把 ${n} 往前移`, down: (n) => `把 ${n} 往後移`,
  moved: (n, i) => `${n} 移到第 ${i} 個`,
  out: (n) => `拿出：${n}`,
  outDone: (n) => `${n} 已拿出，按「完成」前可以再放回去`,
  chipsLabel: '從小燈盒選收件人', chipsTag: '小燈盒', more: '更多',
  chipNote: '小燈盒裡的人在這裡，點一下就填進「感謝誰」。',
  chipAria: (n) => `寫給 ${n}`,
  replaced: (n) => `原本的收件人已換成 ${n}`,
});

// ---------------------------------------------------------------- 圖示（設計稿 lightbox-mock.js）
function starPath(cx, cy, R, r) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R;
    d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(2) + ' ' + (cy + rr * Math.sin(a)).toFixed(2);
  }
  return d + 'Z';
}
const SP = starPath(12, 13, 8.6, 3.9);
const STAR = `<svg class="lb-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="ray" d="M12 .9v1.8M4.3 3.1l1.1 1.3M19.7 3.1l-1.1 1.3"/><path class="st" d="${SP}"/>`
  + '<circle class="plus" cx="19.3" cy="18.8" r="4.1"/><path class="plus-l" d="M19.3 16.9v3.8M17.4 18.8h3.8"/></svg>';
const STAR_ON = STAR.replace('class="lb-ico"', 'class="lb-ico is-on"');
const SPARKS = [0, 60, 120, 180, 240, 300].map(a => `<i class="lb-spk" style="--a:${a}deg" aria-hidden="true"></i>`).join('');
const NEW = '<svg class="lb-new" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 1.2C8.6 5.6 10.4 7.4 14.8 8 10.4 8.6 8.6 10.4 8 14.8 7.4 10.4 5.6 8.6 1.2 8 5.6 7.4 7.4 5.6 8 1.2Z"/></svg>';
const BOXICO = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M7.2 6.3C7.2 3.6 12.8 3.6 12.8 6.3" fill="none" stroke="#b45309" stroke-width="1.5" stroke-linecap="round"/>'
  + '<rect x="2.8" y="6.2" width="14.4" height="11.4" rx="2.6" fill="#ffe7b3" stroke="#b45309" stroke-width="1.5"/>'
  + '<rect x="5.6" y="9" width="8.8" height="6" rx="1.4" fill="#fff8e6" stroke="#e0a548" stroke-width="1"/>'
  + `<path d="${starPath(10, 12.2, 2.6, 1.15)}" fill="#f59e0b" stroke="#b45309" stroke-width=".7" stroke-linejoin="round"/></svg>`;
const HANDLE = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="5.5" cy="3.5" r="1.4"/><circle cx="10.5" cy="3.5" r="1.4"/><circle cx="5.5" cy="8" r="1.4"/><circle cx="10.5" cy="8" r="1.4"/><circle cx="5.5" cy="12.5" r="1.4"/><circle cx="10.5" cy="12.5" r="1.4"/></svg>';
const UP = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 15l6-6 6 6"/></svg>';
const DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>';
const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4.4 8.2l2.4 2.4 4.8-5"/></svg>';
const ART = `<svg class="lb-art" viewBox="0 0 92 80" aria-hidden="true" focusable="false">
  <defs><radialGradient id="lbArtGlow" cx="50%" cy="55%" r="50%"><stop offset="0" stop-color="#fcd34d" stop-opacity=".55"/><stop offset="1" stop-color="#fcd34d" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="46" cy="50" rx="44" ry="30" fill="url(#lbArtGlow)"/>
  <ellipse cx="46" cy="75.5" rx="27" ry="3" fill="#b45309" opacity=".12"/>
  <path d="M30 22c3-6 9-4 7 1" fill="none" stroke="#e7b15c" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="1.5 3"/>
  <path d="${starPath(28, 30, 7, 3.1)}" fill="#fbbf24" stroke="#b45309" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="${starPath(50, 15, 5.4, 2.4)}" fill="#fde68a" stroke="#b45309" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="${starPath(68, 27, 4.2, 1.9)}" fill="none" stroke="#c07a1a" stroke-width="1.2" stroke-linejoin="round" stroke-dasharray="2 1.6"/>
  <circle cx="40" cy="6" r="1.3" fill="#f59e0b"/><circle cx="76" cy="16" r="1.1" fill="#f59e0b"/><circle cx="16" cy="18" r="1" fill="#f59e0b"/>
  <g transform="rotate(-14 20 44)"><rect x="17" y="38.5" width="58" height="8" rx="3" fill="#ffd98f" stroke="#b45309" stroke-width="1.5"/></g>
  <path d="M38 45.5c0-5 16-5 16 0" fill="none" stroke="#b45309" stroke-width="1.5" stroke-linecap="round"/>
  <rect x="19" y="46" width="54" height="29" rx="6" fill="#ffe7b3" stroke="#b45309" stroke-width="1.5"/>
  <rect x="27" y="52" width="38" height="17" rx="3.5" fill="#fff8e6" stroke="#e0a548" stroke-width="1.1"/>
  <path d="${starPath(46, 61, 4.4, 1.95)}" fill="#f59e0b" stroke="#b45309" stroke-width="1" stroke-linejoin="round"/>
  <path d="M27 69h38" stroke="#f3cf8a" stroke-width="1"/></svg>`;
const STAR_INLINE = `<svg class="lb-ico is-on" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="st" d="${SP}" style="fill:#fbbf24;stroke:#b45309"/></svg><span class="lb-sr">星形燈</span>`;

function lsGet(k, fallback) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? fallback : v; } catch (e) { return fallback; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 無痕模式等：這次不記 */ } }

/**
 * deps = {
 *   db, meId, write(updates) → Promise（BACKEND.write：多路徑寫入，失敗丟錯）, nowMs()（伺服器時間）
 *   isActive(uid), nameOf(uid), validNames() → Set（通訊錄 active 的姓名）
 *   avatar(uid, name, size) → html（.pav）, onAvatar?(fn)
 *   openViewer(uid, fromEl), closeViewers()
 *   ext: object（profile-ui 的掛勾 SKY_EXT；這裡把 viewerDecor 串起來）
 *   composer, receiverInput, msgInput: Element（撰寫區）
 *   canMultiTag(): boolean, toast?(text)（一般提示）, onReceiverChange?()
 * }
 * 回傳 { rowExtra, favSection, attachSearch(PS), ... }
 */
export function createLightbox(deps) {
  const doc = document;
  const mq = window.matchMedia ? window.matchMedia(MOBILE_MQ) : { matches: false, addEventListener() {} };
  const mobile = () => mq.matches;
  const S = {
    loaded: false, unavailable: false, exists: false,
    list: [],                     // 存的完整順序（含不顯示的人）
    editing: false, edit: [], out: new Set(),
    pcT: new Map(), pcAt: 0, seen: lsGet(SEEN_KEY, {}),
    writes: 0, dirty: false,
  };
  if (!S.seen || typeof S.seen !== 'object') S.seen = {};
  const nameOf = (u) => deps.nameOf(u) || '';
  const visible = () => visibleOf(S.list, { meId: deps.meId, isActive: deps.isActive });
  const inFav = (u) => visible().includes(u);
  const ready = () => S.loaded && !S.unavailable;
  let PS = null;

  // ---------------------------------------------------------------- 讀寫
  const favRef = ref(deps.db, `fav/${deps.meId}`);
  onValue(favRef, (snap) => {
    const v = snap.val();
    S.loaded = true; S.unavailable = false; S.exists = snap.exists();
    S.list = parseFav(typeof v === 'string' ? v : '');
    refreshAll();
  }, (err) => {
    S.loaded = true; S.unavailable = true;
    console.warn('[lb] 小燈盒讀不到，先隱藏（規則還沒部署或已不在通訊錄）', err && err.code);
    refreshAll();
  });
  function save(next) {
    const prev = S.list, prevExists = S.exists;
    const str = serializeFav(next);
    S.list = parseFav(str); S.exists = true;
    refreshAll();
    S.writes++;
    return deps.write({ [`fav/${deps.meId}`]: str }).then(() => true, (e) => {
      console.warn('[lb] 小燈盒存不進去', e);
      if (serializeFav(S.list) === str) { S.list = prev; S.exists = prevExists; refreshAll(); }
      toast(T.toastFail, { ms: 5000 });
      return false;
    });
  }

  // ---------------------------------------------------------------- 讀屏、提示訊息
  const live = doc.createElement('p'); live.className = 'lb-sr'; live.setAttribute('aria-live', 'polite'); doc.body.appendChild(live);
  const say = (t) => { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); };
  let toastTimer = 0;
  // 6.7-on661 整合：通知 6.6.1 的使用率提醒（nudge.js）先收起浮在撰寫區上方的提示和小卡，不疊在一起
  function announce() { try { doc.dispatchEvent(new CustomEvent('lb:show')); } catch (e) { /* 略 */ } }
  function toast(text, { action, onAction, ms = 2200 } = {}) {
    let el = doc.getElementById('lbToast');
    if (!el) { el = doc.createElement('div'); el.id = 'lbToast'; el.className = 'pc-toast lb-toast'; el.setAttribute('role', 'status'); doc.body.appendChild(el); }
    el.innerHTML = `${STAR_ON}<span>${esc(text)}</span>` + (action ? `<button type="button" class="lb-toast-act">${esc(action)}</button>` : '');
    el.hidden = false;
    announce();
    el.style.bottom = '';   // 先還原，避免上一次的位置留著
    el.classList.toggle('is-low', mobile() && (!!doc.querySelector('.pc-overlay') || !!(PS && PS.isOpen)));   // 手機全螢幕面板、資料卡開著：放最下面
    // 全螢幕說明書有 sticky 底列〔寫感謝卡給…〕：提示碰到底列就移到它上方 12px，不蓋按鈕（美術比對必修 1）
    const foot = doc.querySelector('.pc-overlay .pc-foot');
    if (foot) {
      const f = foot.getBoundingClientRect(), t = el.getBoundingClientRect();
      if (f.height && t.bottom > f.top - 8) el.style.bottom = Math.round((doc.defaultView || window).innerHeight - f.top + 12) + 'px';
    }
    if (action) el.querySelector('.lb-toast-act').onclick = (e) => { e.stopPropagation(); el.hidden = true; clearTimeout(toastTimer); onAction(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }

  // ---------------------------------------------------------------- 星形燈按鈕
  function starBtn(uid, size) {
    const on = inFav(uid), n = nameOf(uid);
    if (size === 'lg') {
      return `<button type="button" class="lb-star-lg" data-lb="star" data-uid="${esc(uid)}" aria-pressed="${on}" title="${esc(on ? T.starTipOn : T.starTipOff)}">`
        + `${STAR}${SPARKS}<span class="lb-lbl">${esc(on ? T.starIn : T.starAdd)}</span></button>`;
    }
    return `<button type="button" class="lb-star" data-lb="star" data-uid="${esc(uid)}" aria-pressed="${on}" aria-label="${esc(T.starAria(n))}" title="${esc(on ? T.starTipOn : T.starTipOff)}">${STAR}${SPARKS}</button>`;
  }
  function syncStars(animUid) {
    doc.querySelectorAll('[data-lb="star"][data-uid]').forEach(b => {
      const uid = b.dataset.uid, on = inFav(uid);
      if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
      b.title = on ? T.starTipOn : T.starTipOff;
      const l = b.querySelector('.lb-lbl'); if (l) l.textContent = on ? T.starIn : T.starAdd;
      if (uid === animUid) {
        b.classList.remove('is-popping', 'is-dropping'); void b.offsetWidth;
        b.classList.add(on ? 'is-popping' : 'is-dropping');
        setTimeout(() => b.classList.remove('is-popping', 'is-dropping'), 500);
      }
    });
  }
  function toggle(uid) {
    if (!ready()) { if (!S.unavailable) toast(T.toastWait); return; }
    if (!uid || uid === deps.meId || !deps.isActive(uid)) return;
    const n = nameOf(uid), vis = visible();
    if (vis.includes(uid)) {
      const at = vis.indexOf(uid);
      save(mergeForSave(vis.filter(u => u !== uid), S.list, opts()));
      syncStars(uid);
      toast(T.toastOut, { action: T.undo, ms: 5000, onAction: () => {
        const v = visible();
        if (v.includes(uid) || v.length >= LB.MAX) return;
        v.splice(Math.min(at, v.length), 0, uid);
        save(mergeForSave(v, S.list, opts())); syncStars(uid);
      } });
      return;
    }
    if (vis.length >= LB.MAX) {
      toast(T.full, { action: T.goArrange, ms: 6000, onAction: goArrange });
      return;
    }
    const first = !S.exists;
    save(mergeForSave([...vis, uid], S.list, opts()));
    syncStars(uid);
    if (first) toast(T.toastFirst(n), { ms: 4500 }); else toast(T.toastAdd, { ms: 1800 });
  }
  const opts = () => ({ meId: deps.meId, isActive: deps.isActive });
  function goArrange() {
    if (deps.closeViewers) deps.closeViewers();
    if (!PS) return;
    const inp = PS.el.querySelector('#psInput'); if (inp) inp.value = '';
    startEdit(false);
    PS.open(); PS.refresh();
    focusIn('[data-lb="handle"]');
  }

  // ---------------------------------------------------------------- 小燈盒區塊（找同事面板沒打字時）
  const box = doc.createElement('section');
  box.className = 'lb-box'; box.setAttribute('aria-labelledby', 'lbTitle');
  const panelShowsBox = () => !!(PS && PS.isOpen && box.isConnected && !box.closest('[hidden]'));
  function favSection() {
    if (!ready()) return null;                    // 讀不到：照原本「輸入名字，找找想認識的同事。」
    renderBox();
    loadNews();
    return box;
  }
  function focusKeyOf(el) {
    const r = el.closest('[data-uid]'); const k = el.dataset.lb || '';
    if (!k) return null;
    return r ? `[data-uid="${CSS.escape(r.dataset.uid)}"][data-lb="${k}"], [data-uid="${CSS.escape(r.dataset.uid)}"] [data-lb="${k}"]` : `[data-lb="${k}"]`;
  }
  function renderBox() {
    if (doc.querySelector('.pc-overlay') && box.isConnected && !S.editing) { S.dirty = true; watchOverlay(); return; }   // 資料卡開著：關掉後再重畫（焦點要回到原來那一格）
    S.dirty = false;
    const a = doc.activeElement, key = a && box.contains(a) ? focusKeyOf(a) : null;
    const vis = visible();
    if (S.editing && !vis.length && !S.edit.length) S.editing = false;
    box.classList.toggle('is-edit', S.editing);
    box.innerHTML = S.editing ? editHtml() : vis.length ? gridHtml(vis) : emptyHtml();
    if (key) { const el = box.querySelector(key) || box.querySelector('[data-lb="tile"], [data-lb="handle"], [data-lb="arrange"]'); if (el) el.focus({ preventScroll: true }); }
  }
  let overlayObs = null;
  function watchOverlay() {
    if (overlayObs) return;
    overlayObs = new MutationObserver(() => {
      if (doc.querySelector('.pc-overlay')) return;
      overlayObs.disconnect(); overlayObs = null;
      setTimeout(() => { if (S.dirty) { renderBox(); } refreshCompose(); }, 0);   // 等資料卡把焦點還給原來那一格
    });
    overlayObs.observe(doc.body, { childList: true });
  }
  function emptyHtml() {
    return `<div class="lb-empty">${ART}<p><b id="lbTitle">${esc(T.title)}</b>${esc(T.emptyBody).replace('{star}', STAR_INLINE)}</p></div>`;
  }
  // 頭像格的名字：中文最多兩行；英文名第一個字一行、其餘一行，各自超出就「…」（不在字中間斷行）
  function tileName(name) {
    const w = name.trim().split(/\s+/);
    if (/\p{Script=Han}/u.test(name) || w.length < 2) return `<span class="lb-nm" title="${esc(name)}">${esc(name)}</span>`;
    return `<span class="lb-nm is-latin" title="${esc(name)}"><span class="w">${esc(w[0])}</span><span class="w">${esc(w.slice(1).join(' '))}</span></span>`;
  }
  const isNew = (uid) => hasNews(S.pcT.get(uid), S.seen[uid]);
  function gridHtml(vis) {
    const n = vis.length;
    const tiles = vis.map(uid => {
      const name = nameOf(uid), dot = isNew(uid);
      return `<li><button type="button" class="lb-tile" data-lb="tile" data-uid="${esc(uid)}" aria-label="${esc(T.tileAria(name))}${dot ? esc(T.newSr) : ''}"${dot ? ` title="${esc(T.newTip)}"` : ''}>`
        + `<span class="lb-av">${deps.avatar(uid, name, 44)}${dot ? NEW : ''}</span>${tileName(name)}</button></li>`;
    }).join('');
    const f = footOf(n);
    const foot = f === 'full' ? `<div class="lb-room is-full" role="note"><span>${esc(T.full)}</span><button type="button" class="lb-text-btn" data-lb="arrange">${esc(T.arrange)}</button></div>`
      : f === 'room' ? `<div class="lb-room" role="note">${esc(T.room(LB.MAX - n))}</div>`
      : f === 'few' ? `<p class="lb-note">${esc(T.fewNote).replace('{star}', STAR_INLINE)}</p>` : '';
    return `<div class="lb-head"><h3 id="lbTitle">${BOXICO}${esc(T.title)}</h3>`
      + (n >= 2 ? `<button type="button" class="lb-text-btn" data-lb="arrange">${esc(T.arrange)}</button>` : '') + `</div>`
      + `<ul class="lb-grid" aria-labelledby="lbTitle">${tiles}</ul>${foot}`;
  }
  function editHtml() {
    const all = S.edit.length;
    const rows = S.edit.map((uid, i) => {
      const name = nameOf(uid), out = S.out.has(uid), dot = isNew(uid);
      return `<li class="lb-erow${out ? ' is-out' : ''}" data-uid="${esc(uid)}">`
        + `<button type="button" class="lb-handle" data-lb="handle" aria-label="${esc(T.handleAria(name, i + 1, all))}" aria-describedby="lbArrNote">${HANDLE}</button>`
        + `<span class="lb-av">${deps.avatar(uid, name, 32)}${dot ? NEW : ''}</span><span class="lb-enm">${esc(name)}</span>`
        + `<button type="button" class="lb-mv" data-lb="up" aria-label="${esc(T.up(name))}" aria-disabled="${i === 0}">${UP}</button>`
        + `<button type="button" class="lb-mv" data-lb="down" aria-label="${esc(T.down(name))}" aria-disabled="${i === all - 1}">${DOWN}</button>`
        + `<button type="button" class="lb-star" data-lb="out" aria-pressed="${!out}" aria-label="${esc(T.out(name))}" title="${esc(out ? T.starTipOff : T.starTipOn)}">${STAR}</button></li>`;
    }).join('');
    return `<div class="lb-head"><h3 id="lbTitle">${BOXICO}${esc(T.arrangeTitle)}</h3>`
      + `<button type="button" class="lb-text-btn is-primary" data-lb="done">${esc(T.done)}</button></div>`
      + `<p class="lb-note" id="lbArrNote">${esc(T.arrangeNote)}</p><ul class="lb-elist">${rows}</ul>`;
  }
  function focusIn(sel) { const el = box.querySelector(sel); if (el) el.focus({ preventScroll: true }); }

  // 說明書更新：讀小燈盒裡每個人的 pc/{uid}/t（同事本來就讀得到；只讀時間，不讀內容），和這台電腦記的「上次打開」比
  function loadNews(force = false) {
    const now = Date.now();
    if (!force && now - S.pcAt < PC_REFRESH_MS) return;
    S.pcAt = now;
    const ids = visible();
    Promise.all(ids.map(uid => get(ref(deps.db, `pc/${uid}/t`)).then(s => [uid, Number(s.val()) || 0], () => [uid, S.pcT.get(uid) || 0])))
      .then(rows => {
        let changed = false;
        for (const [uid, t] of rows) if (S.pcT.get(uid) !== t) { S.pcT.set(uid, t); changed = true; }
        if (changed && panelShowsBox()) renderBox();
      });
  }
  function markSeen(uid) {
    const t = Math.max(Number(deps.nowMs ? deps.nowMs() : Date.now()) || 0, S.pcT.get(uid) || 0);
    S.seen[uid] = t;
    const keepIds = new Set(S.list);                       // 只留小燈盒裡的人＋最近 100 位（不讓 localStorage 一直長）
    const ent = Object.entries(S.seen).sort((a, b) => b[1] - a[1]);
    S.seen = Object.fromEntries(ent.filter(([u], i) => keepIds.has(u) || i < 100));
    lsSet(SEEN_KEY, S.seen);
  }

  // ---------------------------------------------------------------- 整理模式
  function startEdit(render = true) {
    S.editing = true; S.edit = visible(); S.out = new Set();
    if (render) { renderBox(); focusIn('[data-lb="handle"]'); }
  }
  function finishEdit(render = true) {
    if (!S.editing) return;
    const finalVis = S.edit.filter(u => !S.out.has(u) && deps.isActive(u));
    const removed = S.edit.filter(u => S.out.has(u));
    S.editing = false; S.edit = []; S.out = new Set();
    const next = mergeForSave(finalVis, S.list, opts());
    if (serializeFav(next) !== serializeFav(S.list)) save(next);   // 按〔完成〕（或關掉面板）才一次寫入；沒變就不寫
    else refreshAll();
    removed.forEach(u => syncStars(u));
    if (render && panelShowsBox()) {
      renderBox(); focusIn('[data-lb="arrange"]');
      if (!box.contains(doc.activeElement) && PS) { const i = PS.el.querySelector('#psInput'); if (i) i.focus({ preventScroll: true }); }
    }
  }
  function move(uid, d) {
    const i = S.edit.indexOf(uid), j = i + d;
    if (i < 0 || j < 0 || j >= S.edit.length) return false;
    [S.edit[i], S.edit[j]] = [S.edit[j], S.edit[i]];
    say(T.moved(nameOf(uid), j + 1));
    return true;
  }
  function renderKeep(uid, act) { renderBox(); const el = box.querySelector(`[data-uid="${CSS.escape(uid)}"] [data-lb="${act}"]`); if (el) el.focus({ preventScroll: true }); }

  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lb]'); if (!b || !box.contains(b)) return;
    const k = b.dataset.lb, uid = b.dataset.uid || (b.closest('[data-uid]') || {}).dataset?.uid;
    if (k === 'tile') { deps.openViewer(uid, b); return; }
    if (k === 'arrange') { startEdit(); return; }
    if (k === 'done') { finishEdit(); return; }
    if (k === 'up' || k === 'down') { if (b.getAttribute('aria-disabled') === 'true') return; if (move(uid, k === 'up' ? -1 : 1)) renderKeep(uid, k); return; }
    if (k === 'out') { if (S.out.has(uid)) S.out.delete(uid); else { S.out.add(uid); say(T.outDone(nameOf(uid))); } renderKeep(uid, 'out'); }
  });
  box.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t.dataset && t.dataset.lb === 'handle' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault(); const uid = t.closest('[data-uid]').dataset.uid;
      if (move(uid, e.key === 'ArrowUp' ? -1 : 1)) renderKeep(uid, 'handle');
      return;
    }
    if (t.dataset && t.dataset.lb === 'tile' && /^(Arrow(Up|Down|Left|Right)|Home|End)$/.test(e.key)) {   // 頭像格：方向鍵在格子間移動
      const all = [...box.querySelectorAll('[data-lb="tile"]')], i = all.indexOf(t);
      const li = all[0].closest('li'), grid = box.querySelector('.lb-grid');
      const cols = Math.max(1, Math.round(grid.clientWidth / Math.max(1, li.offsetWidth)));
      const j = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols, Home: 0, End: all.length - 1 }[e.key];
      e.preventDefault();
      if (j < 0) { const inp = PS && PS.el.querySelector('#psInput'); if (inp) inp.focus(); }
      else if (all[j]) all[j].focus();
      else if (e.key === 'ArrowDown' && Math.floor(i / cols) < Math.floor((all.length - 1) / cols)) all[all.length - 1].focus();   // 下一列不滿：到最後一格
    }
  });
  // 拖曳排序（滑鼠、觸控、筆；只從把手開始，捲動不受影響）
  (() => {
    let st = null;
    box.addEventListener('pointerdown', (e) => {
      const h = e.target.closest && e.target.closest('.lb-handle'); if (!h || !S.editing) return;
      if (e.button != null && e.button !== 0) return;
      const row = h.closest('.lb-erow'), list = row.parentElement;
      e.preventDefault();
      try { h.setPointerCapture(e.pointerId); } catch (err) { /* 略 */ }
      const r = row.getBoundingClientRect();
      const slot = doc.createElement('li'); slot.className = 'lb-erow is-slot'; slot.style.height = r.height + 'px'; slot.innerHTML = '<span></span>';
      row.after(slot);
      const top0 = row.offsetTop;
      Object.assign(row.style, { position: 'absolute', left: '0', right: '0', top: top0 + 'px', height: r.height + 'px' });
      row.classList.add('is-drag');
      st = { h, row, list, slot, y0: e.clientY, top0, uid: row.dataset.uid, moved: false };
    });
    box.addEventListener('pointermove', (e) => {
      if (!st) return;
      const dy = e.clientY - st.y0; if (Math.abs(dy) > 3) st.moved = true;
      const maxTop = st.list.clientHeight - st.row.offsetHeight;
      st.row.style.top = Math.max(-8, Math.min(maxTop + 8, st.top0 + dy)) + 'px';
      const mid = st.top0 + dy + st.row.offsetHeight / 2;
      const others = [...st.list.children].filter(x => x !== st.row && x !== st.slot);
      const before = others.find(x => x.offsetTop + x.offsetHeight / 2 > mid);
      if (before) st.list.insertBefore(st.slot, before); else st.list.appendChild(st.slot);
    });
    const end = () => {
      if (!st) return;
      const seq = [...st.list.children].filter(x => x !== st.row).map(x => (x === st.slot ? st.uid : x.dataset.uid)).filter(Boolean);
      const uid = st.uid, moved = st.moved; st = null;
      if (seq.length === S.edit.length) {
        const changed = seq.join(',') !== S.edit.join(',');
        S.edit = seq;
        if (changed || moved) say(T.moved(nameOf(uid), seq.indexOf(uid) + 1));
      }
      renderKeep(uid, 'handle');
    };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('lostpointercapture', end);
  })();

  // ---------------------------------------------------------------- 找同事：每一列的星形燈、面板
  function rowExtra(uid) {
    if (!ready() || uid === deps.meId) return '';
    return starBtn(uid, 'sm');
  }
  function attachSearch(ps) {
    PS = ps;
    if (!PS || !PS.el) return;
    PS.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lb="star"]');
      if (b && PS.el.contains(b) && !box.contains(b)) { e.stopPropagation(); toggle(b.dataset.uid); }
    });
    // 關掉面板＝整理完成
    new MutationObserver(() => {
      if (!PS.el.hidden) return;
      if (S.editing) finishEdit(false);
      S.pcAt = 0;                                        // 下次打開面板時重讀一次說明書更新時間
    }).observe(PS.el, { attributes: true, attributeFilter: ['hidden'] });
  }

  // ---------------------------------------------------------------- 資料卡右上角（profile-ui.js 的 ext.viewerDecor；和小舖的說明書背景串在一起）
  function decorViewer(el, uid) {
    if (!el || !uid) return;
    if (uid !== deps.meId) markSeen(uid);                       // 打開了說明書：更新小星消失
    if (!ready() || uid === deps.meId || !deps.isActive(uid)) return;
    const pcBox = el.querySelector('.pc-box'); if (!pcBox || pcBox.querySelector('.pc-top-act')) return;
    const act = doc.createElement('div'); act.className = 'pc-top-act'; act.innerHTML = starBtn(uid, 'lg');
    act.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); toggle(uid); });
    pcBox.prepend(act); pcBox.classList.add('has-lb');
    if (panelShowsBox() && isNewRendered(uid)) { S.dirty = true; watchOverlay(); }   // 關掉資料卡後拿掉那一格的更新小星
  }
  const isNewRendered = (uid) => !!box.querySelector(`[data-uid="${CSS.escape(uid)}"] .lb-new`);
  if (deps.ext) {
    let inner = deps.ext.viewerDecor || null;
    Object.defineProperty(deps.ext, 'viewerDecor', {
      configurable: true, enumerable: true,
      get: () => (el, uid) => { if (inner) { try { inner(el, uid); } catch (e) { console.error(e); } } decorViewer(el, uid); },
      set: (fn) => { inner = typeof fn === 'function' ? fn : null; },
    });
  }

  // ---------------------------------------------------------------- 撰寫區捷徑（手機：「感謝誰」正下方橫捲；桌機：聚焦才從上方彈出）
  const C = { composer: deps.composer, rcv: deps.receiverInput, strip: null, pop: null, expanded: false };
  const chipNoteOn = () => { const v = lsGet(CHIPNOTE_KEY, 0); return v !== 'done' && Number(v) < LB.CHIPNOTE_TIMES; };
  function chipNoteSeen() { const v = lsGet(CHIPNOTE_KEY, 0); if (v !== 'done') lsSet(CHIPNOTE_KEY, Math.min(LB.CHIPNOTE_TIMES, (Number(v) || 0) + 1)); }
  const picked = () => new Set(receiverTokens(C.rcv ? C.rcv.value : ''));
  function chipsHtml(limit, noteShown) {
    const vis = visible(), on = picked();
    const list = limit ? vis.slice(0, limit) : vis;
    const chips = list.map((uid, i) => { const n = nameOf(uid); return `<button type="button" class="lb-chip" data-lb="chip" data-uid="${esc(uid)}" aria-pressed="${on.has(n)}" aria-label="${esc(T.chipAria(n))}" tabindex="${i ? -1 : 0}">`
      + `${deps.avatar(uid, n, 30)}<span class="lb-chk">${CHECK}</span><span class="lb-cn">${esc(n)}</span></button>`; }).join('');
    const more = limit && vis.length > limit ? `<button type="button" class="lb-chip is-more" data-lb="more" tabindex="-1">${esc(T.more)}</button>` : '';
    return (noteShown ? `<p class="lb-first">${esc(T.chipNote)}</p>` : '') + `<div class="lb-chips" role="toolbar" aria-label="${esc(T.chipsLabel)}">${chips}${more}</div>`;
  }
  const TAG = `<span class="lb-tag">${STAR_ON}<span>${esc(T.chipsTag)}</span></span>`;
  function keepRove(container, fn) {   // 重畫名牌時，焦點和 roving tabindex 留在同一位
    const a = doc.activeElement, uid = a && container && container.contains(a) ? (a.dataset.uid || a.dataset.lb) : null;
    fn();
    if (uid) { const el = container.querySelector(`[data-uid="${CSS.escape(uid)}"]`) || container.querySelector(`[data-lb="${CSS.escape(uid)}"]`); if (el) rove(el); }
  }
  function renderStrip() {
    if (!C.composer || !C.rcv) return;
    const show = ready() && visible().length > 0;
    if (!C.strip) {
      if (!show) return;
      const rw = C.composer.querySelector('.receiver-wrapper'); if (!rw) return;
      C.strip = doc.createElement('div'); C.strip.className = 'lb-strip'; C.strip.hidden = true;
      rw.after(C.strip);
      C.strip.addEventListener('click', onChip); C.strip.addEventListener('keydown', onChipKey);
    }
    if (!show) { C.strip.hidden = true; C.strip.innerHTML = ''; return; }
    const expanded = C.composer.classList.contains('expanded');
    if (mobile() && expanded && !C.expanded && chipNoteOn()) { C.stripNote = true; chipNoteSeen(); }
    if (!chipNoteOn() && lsGet(CHIPNOTE_KEY, 0) === 'done') C.stripNote = false;
    C.expanded = expanded;
    C.strip.hidden = false;
    keepRove(C.strip, () => { C.strip.innerHTML = `${C.stripNote && mobile() ? `<p class="lb-first">${esc(T.chipNote)}</p>` : ''}<div class="lb-row">${TAG}${chipsHtml(0, false)}</div>`; });
  }
  function popWanted() {
    const a = doc.activeElement;
    if (mobile() || !ready() || !visible().length || !C.rcv || !(a === C.rcv || (C.pop && C.pop.contains(a)))) return false;
    const raw = C.rcv.value, last = raw.split(',').pop().trim();
    if (!last) return true;                                           // 沒有正在打的名字
    return receiverTokens(raw).every(n => deps.validNames().has(n));   // 欄位裡都是完整的名字（例如剛點了名牌）
  }
  function showPop() {
    if (!popWanted()) { hidePop(); return; }
    if (!C.pop) {
      const rw = C.rcv.closest('.receiver-wrapper'); if (!rw) return;
      C.pop = doc.createElement('div'); C.pop.className = 'lb-pop'; C.pop.hidden = true;
      C.pop.setAttribute('role', 'group'); C.pop.setAttribute('aria-label', T.chipsLabel);
      rw.appendChild(C.pop);
      C.pop.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-lb]')) e.preventDefault(); });   // 點名牌時游標留在「感謝誰」
      C.pop.addEventListener('click', onChip); C.pop.addEventListener('keydown', onChipKey);
      C.pop.addEventListener('focusout', () => setTimeout(() => { const a = doc.activeElement; if (C.pop && !C.pop.contains(a) && a !== C.rcv) hidePop(); }, 0));
    }
    const wasHidden = C.pop.hidden;
    if (wasHidden) { C.popNote = chipNoteOn(); if (C.popNote) chipNoteSeen(); announce(); }
    if (!chipNoteOn() && lsGet(CHIPNOTE_KEY, 0) === 'done') C.popNote = false;
    C.pop.hidden = false;
    keepRove(C.pop, () => { C.pop.innerHTML = TAG + chipsHtml(LB.COMPOSE_MAX_DESKTOP, C.popNote); });
  }
  function hidePop() { if (C.pop && !C.pop.hidden) { C.pop.hidden = true; } }
  function refreshCompose() { renderStrip(); if (C.pop && !C.pop.hidden) showPop(); }
  function pick(uid) {
    const name = nameOf(uid); if (!name || !C.rcv) return;
    const r = pickReceiver(C.rcv.value, name, { multi: !!deps.canMultiTag(), validNames: deps.validNames() });
    C.rcv.value = r.value;
    try { C.rcv.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) { /* 略 */ }
    if (deps.onReceiverChange) deps.onReceiverChange();
    if (r.replaced && deps.toast) deps.toast(T.replaced(name));
    lsSet(CHIPNOTE_KEY, 'done'); C.stripNote = false; C.popNote = false;
    refreshCompose();
  }
  function onChip(e) {
    const b = e.target.closest('[data-lb]'); if (!b) return;
    if (b.dataset.lb === 'chip') {
      pick(b.dataset.uid);
      const host = C.pop && !C.pop.hidden && C.pop.contains(b) ? C.pop : C.strip;
      const n = host && host.querySelector(`[data-uid="${CSS.escape(b.dataset.uid)}"]`);
      if (n && host === C.strip) rove(n); else if (n) { host.querySelectorAll('[data-lb]').forEach(x => (x.tabIndex = x === n ? 0 : -1)); if (doc.activeElement !== C.rcv && host.contains(doc.activeElement)) n.focus({ preventScroll: true }); }
      return;
    }
    if (b.dataset.lb === 'more') {
      hidePop();
      if (PS) { const inp = PS.el.querySelector('#psInput'); if (inp) inp.value = ''; PS.open(C.rcv); }
    }
  }
  function rove(el) { const bar = el.closest('.lb-chips'); if (!bar) return; bar.querySelectorAll('[data-lb]').forEach(x => (x.tabIndex = x === el ? 0 : -1)); el.focus({ preventScroll: true }); }
  function onChipKey(e) {
    const t = e.target; if (!t.closest || !t.closest('.lb-chips')) return;
    if (e.key === 'Escape' && C.pop && C.pop.contains(t)) { e.preventDefault(); e.stopPropagation(); hidePop(); C.escHold = true; C.rcv.focus({ preventScroll: true }); return; }
    const all = [...t.closest('.lb-chips').querySelectorAll('[data-lb]')], i = all.indexOf(t);
    const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (j == null) return;
    e.preventDefault(); if (all[j]) rove(all[j]);
  }
  if (C.rcv) {
    C.rcv.addEventListener('focus', () => { if (!C.escHold) showPop(); });   // 按 Esc 收起後回到欄位：不馬上又彈出
    C.rcv.addEventListener('input', () => { C.escHold = false; showPop(); renderStrip(); });
    C.rcv.addEventListener('change', () => { if (C.pop && !C.pop.hidden) showPop(); renderStrip(); });
    C.rcv.addEventListener('blur', () => setTimeout(() => { const a = doc.activeElement; if (a !== C.rcv && (!C.pop || !C.pop.contains(a))) { hidePop(); C.escHold = false; } }, 0));
    C.rcv.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && C.pop && !C.pop.hidden) { hidePop(); C.escHold = true; return; }
      const ac = doc.getElementById('autocompleteList');
      const acOpen = ac && ac.style.display === 'flex' && ac.children.length > 0;
      if (e.key === 'ArrowUp' && C.pop && !C.pop.hidden && !acOpen) { e.preventDefault(); const f = C.pop.querySelector('.lb-chips [tabindex="0"]'); if (f) f.focus(); }   // 彈出框在欄位上方：↑ 進去
    });
  }
  if (C.composer) {
    let wasExpanded = C.composer.classList.contains('expanded');
    new MutationObserver(() => {   // 只在展開／收合真的改變時重畫（app.js 每次 focusin 都會 classList.add('expanded')，不擋會一直重畫）
      const ex = C.composer.classList.contains('expanded');
      if (ex !== wasExpanded) { wasExpanded = ex; renderStrip(); }
    }).observe(C.composer, { attributes: true, attributeFilter: ['class'] });
    C.composer.addEventListener('focusin', (e) => {   // 例如從資料卡「寫感謝卡給」帶入收件人：名牌的已選狀態跟著更新（焦點在名牌上時不重畫，否則會一直重畫）
      if ((C.strip && C.strip.contains(e.target)) || (C.pop && C.pop.contains(e.target))) return;
      renderStrip();
    });
  }
  if (mq.addEventListener) mq.addEventListener('change', () => { hidePop(); renderStrip(); });

  // ---------------------------------------------------------------- 全部重畫（收進、拿出、別的分頁改了、通訊錄變動）
  function refreshAll() {
    syncStars(null);
    if (panelShowsBox() && !S.editing) renderBox();
    else if (panelShowsBox() && S.editing) { /* 整理中：照本人正在排的順序，不被打斷 */ }
    else if (PS && PS.isOpen && !box.isConnected) PS.refresh();   // 剛讀到（或讀不到）：面板空白時換成小燈盒／原本的提示
    refreshCompose();
  }
  let avTimer = 0;
  if (deps.onAvatar) deps.onAvatar(() => { clearTimeout(avTimer); avTimer = setTimeout(() => { if (panelShowsBox() && !doc.querySelector('.lb-erow.is-drag')) renderBox(); refreshCompose(); }, 120); });
  // 通訊錄（people）讀到或有人離開／回來：重新決定誰要顯示。和 backend.js 監聽同一個路徑（SDK 共用同一份資料，不會多下載）；
  // 等 backend 先把通訊錄更新完再重畫
  let pplTimer = 0;
  onValue(ref(deps.db, 'people'), () => { clearTimeout(pplTimer); pplTimer = setTimeout(() => { if (S.loaded) refreshAll(); }, 50); }, () => {});

  const api = {
    rowExtra, favSection, attachSearch, toggle,
    refresh: refreshAll,
    get state() { return { loaded: S.loaded, unavailable: S.unavailable, exists: S.exists, list: [...S.list], visible: visible(), editing: S.editing, writes: S.writes }; },
  };
  return api;
}
