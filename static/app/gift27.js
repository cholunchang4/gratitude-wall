// 6.8 小螢的新年禮物（GDD r2、文案、美術 design/新年禮物/prototype.html）：
// 禮盒彈窗（①第一畫面 ②～⑤開盒與在場揭曉 ⑦已拆再看 ⑧過期）、版頭小禮盒、「先放著」提示、背景領取（bankClaim）。
// app.js 只在 1/1～1/10（或網址有 #gift）才動態載入這支；期間外完全不載入。
// - 儀式不等函式：禮物內容固定，前台直接演；領取在背景跑（先讀帳本，沒有才呼叫；00:00～00:02 開頁的人分散 0～120 秒；
//   失敗 30 秒／2 分／10 分退避，每台裝置每天最多自動呼叫 3 次）。
// - 有沒有在場：讀自己的 ny27p（規則只讓本人讀）；徽章會不會自動戴上：看自己的徽章格（伺服器同一條規則）。
import { ref, get } from '../vendor/firebase-sdk.js';
import * as L from './gift27-logic.js';
import { GIFT_BOX, GIFT_ICON_CLOSED, GIFT_ICON_OPEN, BADGE_DAWN_L, DAWN_ICON } from './gift27-art.js';
import { STAMP_MINI } from './gift27-stamp.js';
import { makeCallable } from './shop/shop-api.js';

const TX = {
  title: '小螢的新年禮物', sub: '2027 的第一份光，給你。', open: '拆開', later: '先放著',
  greet1: '新年快樂。', greet2: '這一年的光，從你這裡開始。',
  row1: (n) => `光效「初光」${n} 次，放進你的抽屜`,
  row2a: '1/10 前寫的第一張卡，', row2b: '會蓋上「2027 第一張」',
  pending: '初光會在一兩分鐘內放進抽屜。',
  more: '還有一份……', bname: '2027 一起跨年', bdesc1: '跨年那一刻，這面牆在你那裡開著。', bdesc2: '和大家一起，跨進了 2027。',
  wornOn: '戴在你的名字旁了，想取下到抽屜就好。', wornOff: '先收進抽屜了，想戴時換上就好。', wear: '戴上', wearing: '已戴上', wearFail: '沒戴上，請到小舖的抽屜換戴',
  ask: '這道初光，想先寫給誰？', keep: '收好了', write: '去寫',
  title3: '你收到的新年禮物', li1: (n) => `光效「初光」${n} 次`, li2: '「2027 第一張」印記', replay: '再看一次', ok: '好',
  exp1: '小螢的新年禮物在 1 月 10 日收起來了。', exp2: '想謝謝誰，這面牆隨時都在。',
  tip: '禮物收在上方的小禮盒裡，到 1/10 都能拆。',
  hdClosedAria: '你有一份新年禮物，到 1 月 10 日都能拆開', hdClosedTip: '小螢的新年禮物｜到 1/10 都能拆',
  hdOpenAria: '你收到的新年禮物，已經拆開', hdOpenTip: '你收到的新年禮物',
  close: '關閉', miniTo: 'To: 王小明',
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * d = { db, meId, nowMs, K, user, emulator（或直接給 call(name, data)）, shop（SHOP，可為 null）, slot（popup-slot）, afterMoment(fn),
 *       tools（.tools）, focusComposer(), isStill() → 只看靜態／減少動態／全站靜態, crossedMidnight（開頁時還在 1/1 前） }
 */
export function createGift27(d) {
  const c = L.cfgOf(d.K);
  if (!c || !d.db || !d.meId) return null;
  const me = d.meId, now = () => d.nowMs();
  const call = d.call || makeCallable({ user: d.user, emulator: !!d.emulator });
  const lsKey = (k) => `${k}:${me}`;
  const lsGet = (k) => { try { return localStorage.getItem(lsKey(k)); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(lsKey(k), v); } catch (e) { /* 無痕模式：只記在這次開頁 */ } };

  const st = { gift: false, together: false, present: false, worn: null, loaded: false, opened: false, claimOk: false, claiming: false, fails: 0, shown: false };
  let hd = null, ov = null, gf = null, lastFocus = null, tipEl = null, tipT = 0, askTimer = 0, endTimer = 0;
  const $ = (sel) => gf && gf.querySelector(sel);

  // ---------------------------------------------------------------- 資料：帳本兩筆＋自己的在場紀錄
  async function load() {
    const rd = (p) => get(ref(d.db, p)).then((s) => s.val()).catch(() => null);
    const [g, t, p] = await Promise.all([rd(`ledger/${me}/${c.keyGift}`), rd(`ledger/${me}/${c.keyTogether}`), rd(`${c.path}/${me}`)]);
    st.gift = !!g; st.together = !!t; st.present = L.isPresent(p, c); st.loaded = true;
    st.claimOk = st.gift && (!st.present || st.together);
    st.opened = L.openedOf(lsGet(L.SEEN_KEY), st.gift);
  }

  // ---------------------------------------------------------------- 背景領取
  function scheduleClaim(openAt) {
    if (L.phaseOf(now(), c) !== 'on' || !L.needClaim(st)) return;
    setTimeout(claim, L.claimDelay(openAt, c));
  }
  async function claim() {
    if (st.claiming || st.claimOk || L.phaseOf(now(), c) !== 'on') return;
    const ts = L.tryState(lsGet(L.TRY_KEY), now());
    if (!L.canTry(ts)) return;   // 這台裝置今天已經試過 3 次：等明天或換裝置
    lsSet(L.TRY_KEY, JSON.stringify(L.nextTry(ts)));
    st.claiming = true;
    try {
      const r = await call('bankClaim', { ev: 'ny27', code: 'gift' });
      st.gift = true;
      if (r && r.together && r.together.ok) { st.together = true; st.worn = !!r.together.worn; }
      st.claimOk = !st.present || st.together;
      paintPending();
      paintWear();
    } catch (e) {
      const code = e && e.code;
      st.fails += 1;
      if (!L.isFinalError(code)) { const w = L.retryDelay(st.fails); if (w > 0) setTimeout(claim, w); }
    } finally { st.claiming = false; }
  }

  // ---------------------------------------------------------------- 版頭小禮盒
  function mountHeader() {
    const s = L.headerState(now(), c, st.opened);
    if (s === 'none') { if (hd) { hd.remove(); hd = null; } return; }
    if (!hd && d.tools) {
      hd = document.createElement('button');
      hd.type = 'button'; hd.className = 'gf-hd gf-root'; hd.id = 'gf27Hd';
      hd.addEventListener('click', () => openModal(st.opened ? 'p3' : 'p1'));
      d.tools.insertBefore(hd, d.tools.firstChild);
      if (!st.opened) hd.classList.add('is-new');
    }
    if (!hd) return;
    hd.classList.toggle('is-open', s === 'open');
    hd.innerHTML = s === 'open' ? GIFT_ICON_OPEN : GIFT_ICON_CLOSED + '<span class="dot" aria-hidden="true"></span>';
    hd.setAttribute('aria-label', s === 'open' ? TX.hdOpenAria : TX.hdClosedAria);
    hd.dataset.tip = s === 'open' ? TX.hdOpenTip : TX.hdClosedTip;
  }

  // ---------------------------------------------------------------- 彈窗 DOM（照 prototype.html；id 加 gf27 前綴）
  function build() {
    if (ov) return;
    ov = document.createElement('div');
    ov.className = 'gf-ov gf-root'; ov.id = 'gf27Ov'; ov.hidden = true;
    ov.innerHTML = `<div class="gf" id="gf27" role="dialog" aria-modal="true" aria-labelledby="gf27Title">
  <button type="button" class="gf-x" data-act="x" aria-label="${TX.close}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
  <div class="gf-stage" aria-hidden="true"><div class="gf-hzl"></div>
    <div class="gf-boxwrap">${GIFT_BOX('g27')}<div class="gf-light"></div><i class="gf-mote m1"></i><i class="gf-mote ice m2"></i><i class="gf-mote m3"></i></div>
    <div class="gf-badge">${BADGE_DAWN_L('g27b')}</div></div>
  <div class="gf-body">
    <section class="gf-pane p1" data-p="p1"><h2 id="gf27Title">${TX.title}</h2><p class="gf-sub">${TX.sub}</p>
      <div class="gf-acts"><button type="button" class="gf-ghost" data-act="later">${TX.later}</button><button type="button" class="gf-pri" data-act="open">${TX.open}</button></div></section>
    <section class="gf-pane p2" data-p="p2" hidden>
      <div class="gf-greet-w"><h2 class="gf-greet" id="gf27Greet" tabindex="-1"><span>${TX.greet1}</span><span>${TX.greet2}</span></h2></div>
      <ul class="gf-rows">
        <li><span class="ic" aria-hidden="true">${DAWN_ICON}</span><span class="tx"><span>${esc(TX.row1(c.fxCount))}</span><small>${esc(L.fxUntilText(c))}</small></span></li>
        <li><span class="ic st" aria-hidden="true">${STAMP_MINI}</span><span class="tx"><span>${TX.row2a}<span class="nw">${TX.row2b}</span></span></span></li>
      </ul>
      <p class="gf-pending" hidden>${TX.pending}</p>
      <div class="gf-reveal"><p class="gf-more">${TX.more}</p>
        <div class="gf-rv-w"><div class="gf-rv">
          <p class="gf-bname"><span aria-hidden="true">${BADGE_DAWN_L('g27n')}</span>${TX.bname}</p>
          <p class="gf-bdesc"><span>${TX.bdesc1}</span><span>${TX.bdesc2}</span></p>
          <p class="gf-wear"></p></div></div></div>
      <div class="gf-ask-w"><div class="gf-ask"><div class="gf-ask-in">
        <div class="gf-askq"><div class="gf-mini lx lx-dawn" aria-hidden="true"><span class="lx-layer" aria-hidden="true">${'<i></i>'.repeat(7)}</span><div class="to">${TX.miniTo}</div><div class="ln"></div><div class="ln s"></div></div><p>${TX.ask}</p></div>
        <div class="gf-acts"><button type="button" class="gf-ghost" data-act="keep">${TX.keep}</button><button type="button" class="gf-pri" data-act="write">${TX.write}</button></div>
      </div></div></div>
    </section>
    <section class="gf-pane p3" data-p="p3" hidden><h2 id="gf27Title3">${TX.title3}</h2><ul class="gf-list"></ul>
      <div class="gf-acts"><button type="button" class="gf-ghost" data-act="replay">${TX.replay}</button><button type="button" class="gf-pri" data-act="close">${TX.ok}</button></div></section>
    <section class="gf-pane p4" data-p="p4" hidden><p class="gf-exp" id="gf27Title4"><span>${TX.exp1}</span><span>${TX.exp2}</span></p>
      <div class="gf-acts"><button type="button" class="gf-pri" data-act="close">${TX.ok}</button></div></section>
  </div></div>`;
    document.body.appendChild(ov);
    gf = ov.querySelector('.gf');
    gf.addEventListener('click', onClick);
    ov.addEventListener('click', (e) => { if (e.target === ov) closeModal(st.opened ? '' : 'later'); });
    document.addEventListener('keydown', onKey);
  }
  function showPane(n) {
    gf.querySelectorAll('.gf-pane').forEach((p) => { p.hidden = p.dataset.p !== n; });
    gf.setAttribute('aria-labelledby', { p1: 'gf27Title', p2: 'gf27Greet', p3: 'gf27Title3', p4: 'gf27Title4' }[n]);
    gf.classList.toggle('is-quiet', n === 'p3' || n === 'p4');
    $('.gf-boxwrap').style.display = n === 'p4' ? 'none' : '';
  }
  function paintPending() { const p = $('.gf-pending'); if (p) p.hidden = st.gift; }
  function paintWear() {
    const w = $('.gf-wear'); if (!w) return;
    const eq = d.shop && d.shop.api && d.shop.api.st && (d.shop.api.st.equip || {})[me];
    const worn = st.worn !== null ? st.worn : L.badgeSlotFree(eq && eq.bd, now(), c.badgeSku);
    const already = !!(eq && eq.bd && eq.bd.g === c.badgeSku);
    w.innerHTML = (worn || already) ? `<span>${TX.wornOn}</span>` : `<span>${TX.wornOff}</span><button type="button" data-act="wear">${TX.wear}</button>`;
  }
  function fillList() {
    $('.gf-list').innerHTML = `<li><span class="ic" aria-hidden="true">${DAWN_ICON}</span>${esc(TX.li1(c.fxCount))}</li><li><span class="ic st" aria-hidden="true">${STAMP_MINI}</span>${TX.li2}</li>`
      + (st.present ? `<li><span class="ic" aria-hidden="true">${BADGE_DAWN_L('g27l')}</span>${TX.bname}</li>` : '');
  }
  function openModal(pane, { anim = true } = {}) {
    try { if (d.beforeOpen) d.beforeOpen(); } catch (e) { console.error('[ny27]', e); }   // 6.8 疊 6.7.12：先收起小舖泡泡（禮盒優先）
    build();
    clearTip();
    document.documentElement.classList.toggle('gf-rm', !!(d.isStill && d.isStill()));
    lastFocus = document.activeElement;
    gf.className = 'gf' + (st.present ? ' present' : '');
    showPane(pane);
    if (pane === 'p3') { gf.classList.add('done'); fillList(); }
    if (pane === 'p2') paintWear();
    ov.hidden = false; ov.classList.toggle('is-in', anim);
    const f = gf.querySelector(`[data-p="${pane}"] .gf-pri`);
    if (f) f.focus({ preventScroll: true });
    if (pane === 'p1' && !st.opened) lsSet(L.SEEN_KEY, '0');   // 跳出過但還沒拆：換裝置前都以這台的紀錄為準
  }
  function closeModal(after) {
    if (!ov || ov.hidden) return;
    ov.hidden = true; gf.classList.remove('go', 'done'); clearTimeout(askTimer);
    mountHeader();
    if (after === 'later') showTip();
    const back = lastFocus && document.contains(lastFocus) ? lastFocus : hd;
    if (back && back.focus) back.focus({ preventScroll: true });
  }
  function startOpen() {
    st.opened = true; lsSet(L.SEEN_KEY, '1');
    showPane('p2'); paintPending(); paintWear();
    gf.classList.remove('done'); void gf.offsetWidth; gf.classList.add('go');
    const mini = $('.gf-mini'); mini.classList.remove('lx-enter');
    const rm = document.documentElement.classList.contains('gf-rm');
    const askAt = rm ? (st.present ? 6.4 : 0.3) : (st.present ? 6.5 : 1.6);
    clearTimeout(askTimer);
    if (!rm) askTimer = setTimeout(() => mini.classList.add('lx-enter'), askAt * 1000 + 150);
    setTimeout(() => { const g = $('#gf27Greet'); if (g) g.focus({ preventScroll: true }); }, 50);
    mountHeader();
  }
  function finishSeq() {   // 點一下或按鍵：所有動畫直接跳到最後一格
    if (!gf.classList.contains('go') || gf.classList.contains('done')) return;
    gf.getAnimations({ subtree: true }).forEach((a) => { try { a.finish(); } catch (e) { /* 無限循環的不能 finish */ } });
    gf.classList.add('done');
    clearTimeout(askTimer);
  }
  async function wearBadge(b) {
    if (!d.shop || !d.shop.api || !d.shop.api.setEquip) return;
    b.disabled = true;
    try {
      await d.shop.api.setEquip('bd', { g: c.badgeSku, u: -1 });
      b.textContent = TX.wearing;
      if (d.shop.equip && d.shop.api.st) { d.shop.api.st.equip = { ...(d.shop.api.st.equip || {}), [me]: { ...((d.shop.api.st.equip || {})[me] || {}), bd: { g: c.badgeSku, u: -1 } } }; }
    } catch (e) { b.disabled = false; b.textContent = TX.wear; if (d.toast) d.toast(TX.wearFail); }
  }
  function onClick(e) {
    const b = e.target.closest('button');
    const act = b && b.dataset.act;
    if (!act) { finishSeq(); return; }
    if (act === 'open') return startOpen();
    if (act === 'later') return closeModal('later');
    if (act === 'replay') { gf.classList.remove('done', 'is-quiet'); return startOpen(); }
    if (act === 'wear') return wearBadge(b);
    if (act === 'write') {
      closeModal();
      try { if (d.shop && d.shop.picker) d.shop.picker.set(c.giftSku); } catch (err) { /* 初光還沒進抽屜：撰寫區照常 */ }
      if (d.focusComposer) d.focusComposer();
      return;
    }
    if (act === 'x') return closeModal(st.opened ? '' : 'later');
    closeModal();
  }
  function onKey(e) {
    if (!ov || ov.hidden) return;
    const running = gf.classList.contains('go') && !gf.classList.contains('done') && gf.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && !(a.effect && a.effect.getTiming && a.effect.getTiming().iterations === Infinity));
    if (running && e.key !== 'Tab') { finishSeq(); if (e.key === 'Escape') e.preventDefault(); return; }
    if (e.key === 'Escape') { e.preventDefault(); closeModal(st.opened ? '' : 'later'); return; }
    if (e.key === 'Tab') {   // 焦點圈在彈窗裡
      const f = [...gf.querySelectorAll('button:not([disabled])')].filter((x) => x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  }

  // ---------------------------------------------------------------- 「先放著」後的提示（4.5 秒；滑過停住）
  function clearTip() { clearTimeout(tipT); if (tipEl) { tipEl.remove(); tipEl = null; } }
  function showTip() {
    clearTip();
    if (!hd || !hd.getClientRects().length) return;
    const r = hd.getBoundingClientRect();
    tipEl = document.createElement('div'); tipEl.className = 'gf-tip gf-root is-in'; tipEl.setAttribute('role', 'status');
    tipEl.textContent = TX.tip;
    document.body.appendChild(tipEl);
    const w = tipEl.offsetWidth, left = Math.max(12, Math.min(innerWidth - w - 12, r.right - w + 8));
    tipEl.style.left = left + 'px'; tipEl.style.top = (r.bottom + 12) + 'px';
    tipEl.style.setProperty('--ar', Math.max(10, (left + w) - (r.left + r.width / 2) - 8) + 'px');
    const el = tipEl;
    const arm = () => { tipT = setTimeout(() => { el.classList.add('is-out'); setTimeout(() => { el.remove(); if (tipEl === el) tipEl = null; }, 320); }, 4500); };
    el.addEventListener('mouseenter', () => clearTimeout(tipT)); el.addEventListener('mouseleave', arm);
    arm();
  }

  // ---------------------------------------------------------------- 啟動
  // 6.8 畫面被佔住的判斷（和 yp26 每日浮卡、nudge 同一套）
  const BUSY = '#onboardingOverlay.active, .pc-overlay, .me-menu, .sk-overlay, .sk-modal, .ln-scene, .lab-drawer, .k1000-sky, #luScrim, #rvScrim, '
    + '#yp26Page:not([hidden]), .yp-modal, #yp26Invite:not([hidden]), .sh-overlay, .tr-ov, #imgViewer:not([hidden]), #themePicker:not([hidden]), '
    + '.focus-overlay.active, .message-card.focused, .lm-focus:not([hidden]), #psLayer:not([hidden]), .exp-card, .lxp, .modal-overlay.active, .lb-pop:not([hidden]), '
    + '#snCard, #fcLayer:not([hidden]), .fc-modal';   // 6.8 疊 6.7.12：使用者正在看送出前小卡（#snCard）就等它關掉；6.7.11 車隊視窗也算
  const typingNow = () => { const a = document.activeElement; return !!(a && a.closest && a.closest('#composerWrap') && a.value && String(a.value).trim()); };
  async function start({ hash = false } = {}) {
    const openAt = now(), ph = L.phaseOf(openAt, c);
    if (ph === 'on') await load();
    mountHeader();
    if (ph === 'on') {
      scheduleClaim(openAt);
      // 1/10 23:59:59.999 過了還開著：版頭小禮盒收起來
      endTimer = setTimeout(function chk() { if (L.phaseOf(now(), c) === 'on') { endTimer = setTimeout(chk, Math.min(60000, c.end + 1 - now())); return; } mountHeader(); }, Math.min(60000, Math.max(1000, c.end + 1 - now())));
    }
    // 自己跳出來時，畫面正被佔住（放大的卡、別的彈窗、正在打字）就先保留名額，等使用者忙完再開，不蓋在他正在看的東西上
    const free = () => !(document.querySelector(BUSY) || typingNow());
    // 等待中在 <html> 掛 gf-wait：6.7.12 送出前小卡、小舖泡泡看到它就這次不出現（同一時間只出一個，禮盒優先）
    const html = document.documentElement;
    const whenFree = (fn) => { if (free()) { fn(); return; } html.classList.add('gf-wait'); const t = setInterval(() => { if (free()) { clearInterval(t); html.classList.remove('gf-wait'); fn(); } }, 800); };
    const show = (now0) => { if (st.shown) return false; st.shown = true; const go = () => openModal(L.paneFor(now(), c, st.opened)); if (now0) go(); else whenFree(go); return true; };
    const pass = () => { if (d.slot && d.slot.pass) d.slot.pass('ny27'); };
    if (hash) { pass(); d.afterMoment(() => show(true)); return; }   // #gift：期間內照狀態，期間外顯示過期提示（不經過開頁名額，是本人點進來的）
    if (!L.shouldAutoPopup(now(), c, st.opened, st.shown)) { pass(); return; }
    // 跨年那一刻開著頁面的人：那一刻結束後禮盒直接出現（GDD 2.4）；其他人排進開頁名額（優先 1.5：新同事歡迎之後、星空之前）
    if (d.crossedMidnight) { pass(); d.afterMoment(() => show()); }
    else d.afterMoment(() => { const r = d.slot ? d.slot.request('ny27', 1.5, show) : show(); return r; });
  }
  return { start, open: (p) => openModal(p || L.paneFor(now(), c, st.opened)), state: () => ({ ...st }), cfg: c, _claim: claim };
}
