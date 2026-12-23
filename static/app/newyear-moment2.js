/* ==========================================================================
   感謝牆 6.8.1 跨年那一刻 v2〈一起升空〉（23:59:30～00:00:16，伺服器時間）
   ・概念：創意總監 design/跨年那一刻-v2/概念.md 方向 A；畫面規格與時間軸：美術總監 報告-美術.md＋prototype.html（本檔照原型移植，數字都照原型）。
   ・newyear.js 在 12/31 23:00 起動態載入這支（期間外、平常日子完全不載入）；載入失敗或來不及時，newyear.js 照舊播 v1（23:59:50 起 26 秒）。
   ・時間軸：e＝伺服器時間距離 00:00:00 的秒數。畫面上每個元件都是 e 的函數（原型同一套），所以中途開頁、切回分頁都直接跳到該在的那一格。
       −30～−10 鋪陳：背景暗 30%、每張卡上緣亮一顆光、−20 回顧句（不蓋牆、不攔 Esc、照常可以寫卡）
       −10～0  倒數遮罩（v1 同款）；光點隔著遮罩還看得到
       0       翻牌 2026→2027；0.4～1.6 牆上的光一起起飛、卡片同時淡去；1.6 起牆面換成 1 月（每月換新，照舊）
       1.6～3.5 三股光依序升空綻放 → 4～8.5 煙火 → 9～11.5 金色垂柳 → 11～13 一顆冰白光落下，13 展開成空牆邀請卡 → 16 結束
   ・對外：createMoment2(opts) → { start(), end(byUser), destroy(), e(), running(), stats() }
     opts：clock()（伺服器毫秒）、still()（減少動態／只看靜態）、recap()（回顧句的數字，23:59:30 讀一次後凍結）、
           onStep(step, info)：'countdown'(−10)｜'newyear'(0)｜'lift'(0)｜'flip'(1.6；靜態版 0)｜'reveal'(13.05；靜態版 15)｜'end'
           sound（newyear-sound.js 的控制器）、labels（v1 字卡文字）
   ・效能：兩張畫布＝畫布像素預算 220 萬（同 v1）；粒子上限 2600；鋪陳期每秒最多 30 格、那一刻 60 格（大螢幕 45）；
     分頁看不到就停（聲音同時靜音）；減少動態不建立畫布。只在 23:59:30、捲動／改視窗大小（鋪陳期）、23:59:49.9 讀卡片位置。
   ・閃光：新綻放間隔 ≥ 0.5 秒、任何 1 秒內最多 2 朵（buildShow 的 blooms，單元測試檢查）；沒有全畫面白光。
   ・不讀寫 Firebase、不連外部。
   ========================================================================== */
import { T } from './newyear-time.js';
import { buildCues } from './newyear-sound.js';

const root = typeof window !== 'undefined' ? window : globalThis;

/* ---------- 文字（創意總監定稿 C 節案 1；備用句＝文案.md 5.2 備選副標） ---------- */
export const RECAP = Object.freeze({
  lead: '這一年，',
  tail: (n) => ['感謝牆亮起了 ', n, ' 道光'],
  fallback: ['這一年寫下的每一道光，', '都還亮著'],
});
export const SND_TEXT = Object.freeze({
  idle: '開聲音，一起倒數', short: '開聲音', on: '聲音開著', off: '開聲音', again: '再按一次，開聲音',
  hint: '預設靜音・手機請先關閉靜音模式', toastPre: '聲音開好了，23:59:50 一起倒數', toast: '聲音開好了', aria: '跨年聲音',
});
export const Y2026 = Date.UTC(2025, 11, 31, 16, 0, 0);   // 2026-01-01 00:00 台灣
/** 回顧句的數字：2026 年（台灣時間）寫的卡（全部未刪除的卡裡 created_at 在 2026 年的；含匿名、假面）。
 *  只用畫面已經讀到的卡片時間（不多讀資料、不看內容）。0 或讀不到 → null（顯示備用句） */
export function recapCount(timestamps) {
  if (!timestamps) return null;
  let n = 0;
  for (const t of timestamps) if (t >= Y2026 && t < T.MIDNIGHT) n++;
  return n > 0 ? n : null;
}
export const fmtN = (v) => Number(v).toLocaleString('en-US');

/* ---------- 小工具 ---------- */
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const cl = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const seg = (e, a, b) => cl((e - a) / (b - a));
const lerp = (a, b, u) => a + (b - a) * u;
const eOut = (u) => 1 - Math.pow(1 - u, 3);
const eOutQ = (u) => 1 - Math.pow(1 - u, 5);
const eIO = (u) => u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
const eIn = (u) => u * u * u;
const eBack = (u) => { const c1 = 1.70158 * .9, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };

/**
 * 演出編排（純函式，W×H＝視窗大小）：三股的匯流點／綻放點、火箭、垂柳、倒數小光；blooms＝所有「新綻放」的時間（閃光檢查用）
 */
export function buildShow(W, H) {
  const phone = W <= 768, big = W >= 2400, base = Math.min(W, H);
  const K = big ? 1.35 : phone ? 0.7 : 1, CNT = big ? 110 : phone ? 52 : 84, SZK = big ? 1.7 : 1;
  const streams = phone
    ? [{ m: [.25, .23], b: [.27, .11], rise: 1.6, tb: 2.5 }, { m: [.75, .23], b: [.73, .09], rise: 2.1, tb: 3.0 }]
    : [{ m: [.21, .40], b: [.19, .19], rise: 1.6, tb: 2.5 }, { m: [.79, .40], b: [.81, .18], rise: 2.1, tb: 3.0 }, { m: [.50, .24], b: [.50, .09], rise: 2.6, tb: 3.5 }];
  const R = mulberry(2027), ev = [];
  [-3, -2, -1].forEach((t, i) => ev.push({ at: t, kind: 'small', x: [.18, .82, .5][i], y: .2 }));
  const times = phone ? [3.7, 4.4, 5.1, 5.8, 6.5, 7.2, 7.9, 8.5] : [4.05, 4.6, 5.15, 5.7, 6.25, 6.8, 7.35, 7.9, 8.45];
  times.forEach((tb, i) => {
    const side = i % 3, x = side === 0 ? lerp(.08, .3, R()) : side === 1 ? lerp(.7, .92, R()) : lerp(.35, .65, R());
    const y = side === 2 ? lerp(.08, .15, R()) : lerp(.14, .36, R());
    const dur = lerp(.95, 1.2, R());
    ev.push({ at: tb - dur, kind: 'rocket', tb, dur, x, y, sx: x + (R() - .5) * .08, R: base * lerp(.12, .18, R()) * K, ring: R() < .3 });
  });
  const wx = phone ? [.15, .38, .62, .85] : [.1, .26, .42, .58, .74, .9], wt = phone ? [9.0, 9.5, 10.0, 10.5] : [9.0, 9.5, 10.0, 10.5, 11.0, 11.5];
  wx.forEach((x, i) => ev.push({ at: wt[i], kind: 'willow', x, y: lerp(.07, .12, R()) }));
  ev.sort((a, b) => a.at - b.at);
  const blooms = ev.filter((e) => e.kind !== 'small').map((e) => e.kind === 'rocket' ? e.tb : e.at).concat(streams.map((s) => s.tb)).sort((a, b) => a - b);
  return { phone, big, base, K, CNT, SZK, streams, events: ev, blooms };
}

/* 時間點（秒）：步驟與 DOM 節點 */
export const STEP_AT = Object.freeze({ countdown: -10, newyear: 0, lift: 0, flip: 1.6, reveal: 13.05, end: 16 });
export const STEP_AT_STILL = Object.freeze({ countdown: -10, newyear: 0, lift: 0, flip: 0, reveal: 15, end: 16 });
const STEPS = ['countdown', 'newyear', 'lift', 'flip', 'reveal', 'end'];

const HTML_SND = '<button type="button" class="ny2-snd" aria-pressed="false">'
  + '<svg class="ico-off" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>'
  + '<svg class="ico-on" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>'
  + '<span class="t"><span class="t-long"></span><span class="t-short"></span></span></button>'
  + '<p class="ny2-hint"></p><p class="ny2-toast" role="status" hidden></p>';

export function createMoment2(opts) {
  const doc = document, body = doc.body;
  const clock = opts.clock;
  const still = opts.still || (() => false);
  const onStep = opts.onStep || (() => {});
  const snd = opts.sound || null;
  const labels = opts.labels || {};
  const E = () => (clock() - T.MIDNIGHT) / 1000;

  let W = root.innerWidth, H = root.innerHeight, show = buildShow(W, H), cues = buildCues(show);
  let started = false, ended = false, raf = 0, lastFrame = 0, fired = {}, N = null, els = null, revealed = false, scrolledFor = false;
  const st = { frames: 0, busyMs: 0, peak: 0, jumps: 0, steps: [] };

  /* ---------- DOM ---------- */
  function mk(tag, cls, html) { const n = doc.createElement(tag); n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function tiles(a, b) {
    let h = '';
    for (let i = 0; i < a.length; i++) {
      const x = a[i], y = b[i] || x, flip = x !== y;
      h += '<span class="ny-tile' + (flip ? ' is-flip' : '') + '"><span class="ny-half ny-top"><b>' + (flip ? y : x) + '</b></span><span class="ny-half ny-bot"><b>' + x + '</b></span>'
        + (flip ? '<span class="ny-half ny-top ny-flap-a"><b>' + x + '</b></span><span class="ny-half ny-bot ny-flap-b"><b>' + y + '</b></span>' : '') + '</span>';
    }
    return h;
  }
  function build() {
    const amb = body.querySelector(':scope > .ambient');
    const dim = mk('div', 'ny2-dim'), hz = mk('div', 'ny2-hz');
    dim.setAttribute('aria-hidden', 'true'); hz.setAttribute('aria-hidden', 'true');
    if (amb) amb.after(dim, hz); else body.prepend(dim, hz);
    const recap = mk('div', 'ny2-recap', '<div class="ny2-recap-in"><span class="ny2-dot"></span><p></p></div>');
    recap.setAttribute('aria-hidden', 'true');
    const recapSr = mk('p', 'ny-sr ny2-recap-sr'); recapSr.setAttribute('role', 'status'); recapSr.setAttribute('aria-live', 'polite');
    const sbox = mk('div', 'ny2-snd-box', HTML_SND);
    const scrim = mk('div', 'ny-scrim ny2-drive'); scrim.setAttribute('aria-hidden', 'true'); scrim.style.display = 'none';
    const stage = mk('div', 'ny-stage ny2-drive',
      '<div class="ny-count-wrap" aria-hidden="true"><p class="ny-eyebrow">' + esc(labels.countdownEyebrow || '2026 倒數') + '</p><p class="ny-num"><span>10</span></p></div>'
      + '<div class="ny-board" aria-hidden="true">' + tiles(labels.yearFrom || '2026', labels.yearTo || '2027') + '</div>'
      + '<div class="ny-caption"><p class="ny-l1">' + esc(labels.line1 || '') + '</p><p class="ny-l2">' + esc(labels.line2 || '') + '</p>'
      + '<p class="ny-note">' + esc(labels.note || '') + '</p>' + (labels.en ? '<p class="ny-en" lang="en">' + esc(labels.en) + '</p>' : '') + '</div>'
      + '<p class="ny-sr" role="status" aria-live="polite"></p><button type="button" class="ny-close">' + esc(labels.close || '回到感謝牆') + '</button>');
    stage.style.display = 'none';
    const bloom = mk('div', 'ny2-bloom'), fall = mk('div', 'ny2-fall');
    bloom.setAttribute('aria-hidden', 'true'); fall.setAttribute('aria-hidden', 'true');
    body.append(recap, recapSr, sbox, scrim, stage, bloom, fall);
    stage.querySelector('.ny-close').addEventListener('click', () => end(true));
    const q = (s) => stage.querySelector(s);
    els = { dim, hz, recap, recapP: recap.querySelector('p'), recapSr, sbox, scrim, stage, bloom, fall,
      countWrap: q('.ny-count-wrap'), numEl: q('.ny-num span'), board: q('.ny-board'), caption: q('.ny-caption'), note: q('.ny-note'), sr: q('.ny-sr'),
      flapA: q('.ny-flap-a'), flapB: q('.ny-flap-b'), flipTile: q('.ny-tile.is-flip'), recapNum: null, fx: null, dots: null };
    // 回顧句：23:59:30（開始）讀一次數字後凍結；兩段各自不拆，放不下一行時在「，」後斷
    N = null; try { const v = opts.recap ? opts.recap() : null; N = Number.isFinite(v) && v > 0 ? Math.round(v) : null; } catch (e) { N = null; }
    if (N) {
      const t = RECAP.tail(N);
      els.recapP.innerHTML = '<span class="ny2-seg">' + esc(RECAP.lead) + '</span><span class="ny2-seg">' + esc(t[0]) + '<span class="ny2-n">0</span>' + esc(t[2]) + '</span>';
      els.recapNum = els.recapP.querySelector('.ny2-n');
      els.recapNum.style.minWidth = (fmtN(N).length * 0.6) + 'em';
    } else els.recapP.innerHTML = RECAP.fallback.map((s) => '<span class="ny2-seg">' + esc(s) + '</span>').join('');
    buildSound();
    layout();
  }
  function layout() {
    W = root.innerWidth; H = root.innerHeight; show = buildShow(W, H); cues = buildCues(show);
    els.recap.style.setProperty('--ny2-recap-y', show.phone ? '33%' : '27%');
    if (show.phone) { const tb = doc.querySelector('.topbar'); const bt = tb ? Math.max(0, tb.getBoundingClientRect().bottom) : 56; els.sbox.style.setProperty('--ny2-snd-top', Math.round(bt + 8) + 'px'); }
    else els.sbox.style.removeProperty('--ny2-snd-top');
    if (els.fx) sizeCanvases();
  }

  /* ---------- 聲音鈕（右上角；狀態跟著共用的聲音控制器） ---------- */
  let toastT = 0, unsub = null;
  function buildSound() {
    const box = els.sbox, b = box.querySelector('.ny2-snd');
    b.setAttribute('aria-label', SND_TEXT.aria);
    box.querySelector('.ny2-hint').textContent = SND_TEXT.hint;
    if (!snd || !snd.available()) { box.hidden = true; return; }   // 瀏覽器不支援 Web Audio：不出現按鈕
    b.addEventListener('click', () => { snd.toggle(); });
    unsub = snd.subscribe((s, x) => paintSnd(s, x && x.justOn));
    paintSnd(snd.state(), false);
    snd.armAuto(doc);
  }
  function paintSnd(s, justOn) {
    if (!els) return;
    const box = els.sbox, b = box.querySelector('.ny2-snd'), on = s === 'on';
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    box.querySelector('.t-long').textContent = on ? SND_TEXT.on : s === 'off' ? SND_TEXT.off : s === 'again' ? SND_TEXT.again : SND_TEXT.idle;
    box.querySelector('.t-short').textContent = on ? SND_TEXT.on : SND_TEXT.short;
    box.querySelector('.ny2-hint').hidden = !(s === 'idle' || s === 'again');
    const toast = box.querySelector('.ny2-toast');
    clearTimeout(toastT);
    if (on && justOn) {
      toast.textContent = E() < -10 ? SND_TEXT.toastPre : SND_TEXT.toast; toast.hidden = false;
      toastT = setTimeout(() => { toast.hidden = true; }, 3000);
    } else toast.hidden = true;
  }

  /* ---------- 畫布 ---------- */
  let fx = null, dc = null, scale = 1;
  const SPR = {};
  const PAL = ['#ffcf73', '#ffe3a3', '#fff2d6', '#ffb75e', '#d9ecff'];
  function hexA(hex, a) { const v = parseInt(hex.slice(1), 16); return 'rgba(' + (v >> 16 & 255) + ',' + (v >> 8 & 255) + ',' + (v & 255) + ',' + a + ')'; }
  function makeSprite(c, k) {
    const s = doc.createElement('canvas'), R = 32; s.width = s.height = R * 2;
    const g = s.getContext('2d'), gr = g.createRadialGradient(R, R, 0, R, R, R);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(k || .18, c); gr.addColorStop(.45, hexA(c, .35)); gr.addColorStop(1, hexA(c, 0));
    g.fillStyle = gr; g.fillRect(0, 0, R * 2, R * 2); return s;
  }
  function makeDotSprite() {   // 光點：芯 #fff2d6 → 內圈 #ffe3a3 → 暖金 #ffcf73 → 外暈（128px 預先畫好）
    const s = doc.createElement('canvas'), R = 64; s.width = s.height = R * 2;
    const g = s.getContext('2d'), gr = g.createRadialGradient(R, R, 0, R, R, R);
    gr.addColorStop(0, 'rgba(255,250,240,1)'); gr.addColorStop(.12, 'rgba(255,242,214,1)'); gr.addColorStop(.24, 'rgba(255,227,163,.95)');
    gr.addColorStop(.38, 'rgba(255,207,115,.55)'); gr.addColorStop(.62, 'rgba(255,183,94,.16)'); gr.addColorStop(1, 'rgba(255,183,94,0)');
    g.fillStyle = gr; g.fillRect(0, 0, R * 2, R * 2); return s;
  }
  function ensureCanvases() {
    if (els.fx) return true;
    const a = mk('canvas', 'ny2-fx'), b = mk('canvas', 'ny2-dots');
    a.setAttribute('aria-hidden', 'true'); b.setAttribute('aria-hidden', 'true');
    els.hz.after(a, b);
    els.fx = a; els.dots = b;
    fx = a.getContext('2d'); dc = b.getContext('2d');
    if (!fx || !dc) { dropCanvases(); return false; }
    PAL.forEach((c, i) => { SPR[i] = makeSprite(c); });
    SPR.dot = makeDotSprite();
    sizeCanvases();
    S = null;
    return true;
  }
  function sizeCanvases() {
    scale = Math.min(lowRes ? 1 : root.devicePixelRatio || 1, 1.5, Math.sqrt(2.2e6 / Math.max(1, W * H)));
    [els.fx, els.dots].forEach((c) => { c.width = Math.round(W * scale); c.height = Math.round(H * scale); });
    fx.setTransform(scale, 0, 0, scale, 0, 0); dc.setTransform(scale, 0, 0, scale, 0, 0);
    S = null;
  }
  function dropCanvases() { if (els.fx) { els.fx.remove(); els.dots.remove(); } els.fx = els.dots = null; fx = dc = null; S = null; }

  /* ---------- 光點（每張卡上緣中間一顆） ---------- */
  let dots = [], hdots = [], frozen = false;
  function sampleDots() {
    if (frozen) return;
    const R = mulberry(11), list = [];
    const cards = doc.querySelectorAll('#wall .message-card');
    for (let i = 0; i < cards.length; i++) {
      const r = cards[i].getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const cx = r.left + r.width / 2, cy = r.top + 1;
      if (cx < 0 || cx > W || cy < 4 || cy > H - 4) continue;
      const hit = doc.elementFromPoint(cx, Math.min(H - 1, r.top + 8));   // 被版頭、撰寫區、票根擋住的卡不亮
      if (!hit || !cards[i].contains(hit)) continue;
      list.push({ x: cx, y: cy, d: Math.max(10, Math.min(r.width, r.height) * 0.12), ph: R() * 3, horizon: false });
    }
    dots = list;
    hdots = horizonDots();
  }
  function horizonDots() {   // 可見光點少於 8 顆：地平線補光（代表畫面外的卡）
    const out = [], target = show.phone ? 12 : show.big ? 22 : 16, need = dots.length < 8 ? target - dots.length : 0, R = mulberry(23);
    for (let i = 0; i < need; i++) {
      const u = (i + .5) / need;
      out.push({ x: W * (0.05 + 0.9 * u) + (R() - .5) * W * 0.03, y: H * (show.phone ? 0.935 : 0.95) - Math.sin(u * Math.PI) * H * 0.012 + (R() - .5) * 8,
        d: show.phone ? 7 : show.big ? 11 : 8, ph: R() * 3, horizon: true });
    }
    return out;
  }
  let scT = 0;
  function onScroll() { if (scT || frozen) return; scT = root.requestAnimationFrame(() => { scT = 0; if (!frozen && E() < -10) sampleDots(); }); }
  let rzT = 0;
  function onResize() { clearTimeout(rzT); rzT = setTimeout(() => { if (!els) return; layout(); if (!frozen) sampleDots(); else hdots = horizonDots(); }, 150); }

  /* ---------- 粒子模擬（固定步長 1/60 秒；可以快轉到任一時間：中途開頁、切回分頁都跟原型同一格） ---------- */
  const DT = 1 / 60, CAP = 2600;
  const px = new Float32Array(CAP), py = new Float32Array(CAP), vx = new Float32Array(CAP), vy = new Float32Array(CAP), life = new Float32Array(CAP), maxL = new Float32Array(CAP),
    sz = new Float32Array(CAP), drg = new Float32Array(CAP), grv = new Float32Array(CAP), al = new Float32Array(CAP), cc = new Uint8Array(CAP);
  let S = null, trailIdle = 0;
  function simReset() { S = { t: -3.4, n: 0, ev: 0, rockets: [], lights: null, fired: {}, rng: mulberry(5) }; trailIdle = 0; if (fx) fx.clearRect(0, 0, W, H); }
  function add(x, y, ax, ay, L, d, g, s, a, c) {
    if (S.n >= CAP) return; const j = S.n++;
    px[j] = x; py[j] = y; vx[j] = ax; vy[j] = ay; life[j] = L; maxL[j] = L; drg[j] = d; grv[j] = g; sz[j] = s; al[j] = a; cc[j] = c;
    if (S.n > st.peak) st.peak = S.n;
  }
  function burst(x, y, o) {
    const R = o.R, k = o.count | 0, kind = o.kind || 'peony', rr = S.rng;
    if (k >= 30 && st.blooms) st.blooms.push(+S.t.toFixed(3));
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2 + (rr() - .5) * .16;
      let sp, L, g, dr, s;
      if (kind === 'ring') { sp = R * 2.0; dr = 2.0; L = lerp(1.3, 1.7, rr()); g = 18; s = lerp(2, 2.6, rr()); }
      else if (kind === 'willow') { sp = R * lerp(1.2, 1.7, rr()); dr = 1.25; L = lerp(2.6, 3.4, rr()); g = 46; s = lerp(1.8, 2.4, rr()); }
      else { sp = R * 2.2 * (.55 + .45 * Math.sqrt(rr())); dr = 2.2; L = lerp(1.5, 2.2, rr()); g = 30; s = lerp(2, 2.8, rr()); }
      const c = o.col != null ? (rr() < .85 ? o.col : 1) : (rr() < .82 ? 0 : (rr() * PAL.length) | 0);
      add(x, y, Math.cos(a) * sp, Math.sin(a) * sp, L, dr, g, s * (o.sizeK || show.SZK), o.alpha || 1, c);
    }
  }
  function sparks(x, y, n, a) {
    for (let i = 0; i < n; i++) add(x + (S.rng() - .5) * 4, y + (S.rng() - .5) * 4, (S.rng() - .5) * 24, lerp(10, 40, S.rng()), lerp(.3, .6, S.rng()), 2.5, 30, lerp(1.2, 1.8, S.rng()) * show.SZK, a, S.rng() < .7 ? 0 : 1);
  }
  function streamOf(x) { return show.phone ? (x < W / 2 ? 0 : 1) : (x < W * 0.36 ? 0 : x > W * 0.64 ? 1 : 2); }
  function makeLights() {   // 起飛的光：從光點出發，三次貝茲曲線匯到所屬那一股的匯流點
    const R = mulberry(31), all = dots.concat(hdots);
    return all.map((d) => {
      const k = streamOf(d.x), M = show.streams[k].m, mx = M[0] * W, my = M[1] * H, below = d.y > my;
      return { d, k, ts: .40 + R() * .08, ta: 1.48 + R() * .14,
        p0: [d.x, d.y], p1: [d.x + (mx - d.x) * .08, d.y - H * (below ? .2 : .1)], p2: [mx + (d.x - mx) * .3, my + H * (below ? .12 : -.08)], p3: [mx, my] };
    });
  }
  function bez(L, u) {
    const a = L.p0, b = L.p1, c = L.p2, d = L.p3, v = 1 - u;
    return [v * v * v * a[0] + 3 * v * v * u * b[0] + 3 * v * u * u * c[0] + u * u * u * d[0], v * v * v * a[1] + 3 * v * v * u * b[1] + 3 * v * u * u * c[1] + u * u * u * d[1]];
  }
  function lightU(L, t) { const p = cl((t - L.ts) / (L.ta - L.ts)); return 1 - Math.pow(1 - p, 2.4); }
  function streamPos(s, t) {
    const mx = s.m[0] * W, my = s.m[1] * H;
    if (t < s.rise) return [mx, my + Math.sin(t * 5) * 2];
    const p = cl((t - s.rise) / (s.tb - s.rise)), e = 1 - Math.pow(1 - p, 2.2);
    return [lerp(mx, s.b[0] * W, e) + Math.sin(p * 9) * 2, lerp(my, s.b[1] * H, e)];
  }
  function streamFill(si, t) {
    const L = S.lights; if (!L) return 0; let tot = 0, got = 0;
    for (let i = 0; i < L.length; i++) if (L[i].k === si) { tot++; if (t >= L[i].ta - .08) got++; }
    return tot ? got / tot : 0;
  }
  function rocketPos(r, t) { const p = cl((t - r.at) / r.dur), e = 1 - Math.pow(1 - p, 2.2); return [lerp(r.sx * W, r.x * W, e), lerp(H + 10, r.y * H, e)]; }
  function step() {
    const t = S.t + DT; S.t = t;
    const SH = show.events, base = show.base, K = show.K, CNT = show.CNT;
    while (S.ev < SH.length && SH[S.ev].at <= t) {
      const e = SH[S.ev++];
      if (e.kind === 'small') burst(e.x * W, e.y * H, { R: base * .05, count: 18, alpha: .55 });
      else if (e.kind === 'rocket') S.rockets.push(e);
      else if (e.kind === 'willow') burst(e.x * W, e.y * H, { R: base * (show.phone ? .28 : .2) * K, count: Math.round(CNT * 1.2), kind: 'willow', col: 0, alpha: .9 });
    }
    if (t >= 0 && !S.lights) S.lights = makeLights();
    for (let r = S.rockets.length - 1; r >= 0; r--) {
      const rk = S.rockets[r];
      if (t >= rk.tb) { S.rockets.splice(r, 1); burst(rk.x * W, rk.y * H, { R: rk.R, count: CNT, kind: rk.ring ? 'ring' : 'peony' }); continue; }
      const q = rocketPos(rk, t); sparks(q[0], q[1], 1, .45);
    }
    show.streams.forEach((s, i) => {
      if (S.fired[i] || !S.lights) return;
      if (t >= s.tb) {
        S.fired[i] = true; const b = [s.b[0] * W, s.b[1] * H];
        burst(b[0], b[1], { R: base * .19 * K, count: Math.round(CNT * 1.3), kind: 'peony' });
        if (i === 2 || (show.phone && i === 1)) burst(b[0], b[1], { R: base * .1 * K, count: Math.round(CNT * .45), kind: 'ring', col: 4, alpha: .8 });   // 最高的一朵帶一圈冰白（同一刻，算同一朵）
        return;
      }
      if (t >= s.rise - .1) { const p = streamPos(s, t); sparks(p[0], p[1], show.phone ? 2 : 3, .55); }
    });
    let i = 0;
    while (i < S.n) {
      life[i] -= DT;
      if (life[i] <= 0) { const n = --S.n; px[i] = px[n]; py[i] = py[n]; vx[i] = vx[n]; vy[i] = vy[n]; life[i] = life[n]; maxL[i] = maxL[n]; sz[i] = sz[n]; drg[i] = drg[n]; grv[i] = grv[n]; al[i] = al[n]; cc[i] = cc[n]; continue; }
      const f = Math.exp(-drg[i] * DT); vx[i] *= f; vy[i] = vy[i] * f + grv[i] * DT; px[i] += vx[i] * DT; py[i] += vy[i] * DT; i++;
    }
  }
  function smear(spr, a, b, s, alpha) {   // 兩格之間補點：快速移動的光拖成連續的尾巴，不會變成一串珠子
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.max(1, Math.min(12, Math.ceil(Math.sqrt(dx * dx + dy * dy) / Math.max(2, s * .3))));
    fx.globalAlpha = alpha;
    for (let i = 1; i <= n; i++) { const u = i / n; fx.drawImage(spr, a[0] + dx * u - s / 2, a[1] + dy * u - s / 2, s, s); }
  }
  function busy(t) {
    if (S.n || S.rockets.length) return true;
    if (S.lights && t >= .4 && t <= 1.7) return true;
    return show.streams.some((s, k) => !S.fired[k] && t >= 1.25 && streamFill(k, t) > 0);
  }
  /* 拖尾：把舊畫面淡掉 0.0009^dt（約 0.25 秒消失），再用「加亮」疊上這一格；dt＝和上一次畫的間隔 */
  function drawTrail(dt) {
    const t = S.t;
    if (!busy(t)) { if (++trailIdle === 20) fx.clearRect(0, 0, W, H); if (trailIdle >= 20) return; }
    else trailIdle = 0;
    fx.globalCompositeOperation = 'destination-out';
    fx.fillStyle = 'rgba(0,0,0,' + (1 - Math.pow(.0009, dt)).toFixed(4) + ')'; fx.fillRect(0, 0, W, H);
    fx.globalCompositeOperation = 'lighter';
    // 掉格（兩次畫面間隔 > 1.5/60 秒，低階筆電、手機）：每顆粒子沿著速度往回補 1～2 個淡一點的點，畫出來仍是連續的光絲，不會變成一顆一顆
    const sub = dt > 1.5 / 60 ? Math.min(3, Math.round(dt * 60)) : 1;
    for (let i = 0; i < S.n; i++) {
      const q = life[i] / maxL[i], a = al[i] * (q > .85 ? (1 - q) / .15 : Math.pow(q / .85, 1.4));   // 0.15 秒柔和亮起（不閃），再慢慢熄
      if (a < .02) continue; const s = sz[i] * (2.6 + 1.4 * q), spr = SPR[cc[i]];
      fx.globalAlpha = a; fx.drawImage(spr, px[i] - s / 2, py[i] - s / 2, s, s);
      for (let k = 1; k < sub; k++) { const b = dt * k / sub; fx.globalAlpha = a * Math.pow(.0009, b); fx.drawImage(spr, px[i] - vx[i] * b - s / 2, py[i] - vy[i] * b - s / 2, s, s); }
    }
    for (let r = 0; r < S.rockets.length; r++) smear(SPR[0], rocketPos(S.rockets[r], t - dt), rocketPos(S.rockets[r], t), 7, .5);
    if (S.lights) {
      // 起飛的光、三股光頭：沿著曲線分段補點（掉格時每段仍是曲線，不是直線折角）
      const seg = Math.min(6, Math.max(1, Math.round(dt * 60)));
      for (let j = 0; j < S.lights.length; j++) {
        const L = S.lights[j]; if (t < L.ts || t - dt > L.ta) continue;
        const u = lightU(L, t), s2 = L.d.d * (L.d.horizon ? 1.5 : 1.8), A = (L.d.horizon ? .55 : .85) * (1 - cl((u - .9) / .1) * .6);
        let pq = bez(L, lightU(L, Math.max(L.ts, t - dt)));
        for (let g = 1; g <= seg; g++) {
          const pp = bez(L, lightU(L, t - dt + dt * g / seg));
          const n2 = Math.max(1, Math.min(12, Math.ceil(Math.hypot(pp[0] - pq[0], pp[1] - pq[1]) / Math.max(2, s2 * .3))));
          smear(SPR.dot, pq, pp, s2, A * Math.pow(.0009, dt * (seg - g) / seg) / Math.sqrt(n2));
          pq = pp;
        }
      }
      show.streams.forEach((s, k) => {
        if (S.fired[k] || t < 1.25) return; const fill = streamFill(k, t); if (!fill) return;
        let pq = streamPos(s, t - dt);
        for (let g = 1; g <= seg; g++) { const pp = streamPos(s, t - dt + dt * g / seg); smear(SPR.dot, pq, pp, (10 + 14 * fill) * show.SZK, .55); pq = pp; }
      });
    }
    fx.globalAlpha = 1; fx.globalCompositeOperation = 'source-over';
  }
  function simTo(e) {
    if (!fx) return;
    const back = !S || e < S.t - 1e-6;   // 時間往回（第一次、換尺寸後）：從頭算
    if (back) simReset();
    if (e < -3.4) return;
    if (back || e - S.t > 0.5) {   // 快轉（中途開頁、切回分頁、機器太慢掉格）：從目前的狀態往前算，不從頭重算；只畫最後 0.3 秒（拖尾和實際播放一樣）
      st.jumps++;
      const drawFrom = e - .3; let n = 0;
      if (S.t < drawFrom) fx.clearRect(0, 0, W, H);   // 舊的拖尾早就淡掉了
      while (S.t + DT <= e + 1e-9 && n < 6000) { step(); n++; if (S.t >= drawFrom) drawTrail(DT); }
      return;
    }
    const t0 = S.t; let n = 0;
    while (S.t + DT <= e + 1e-9 && n < 60) { step(); n++; }
    if (n) drawTrail(S.t - t0);
  }

  /* ---------- 清晰層：光點、起飛的光芯、三股光頭（每格重畫） ---------- */
  function drawDots(e) {
    dc.clearRect(0, 0, W, H);
    if (e >= 1.7 || e < -30.2) return;
    dc.globalCompositeOperation = 'lighter';
    const mist = e < -10 ? 0 : seg(e, -10, -9.1), lift = seg(e, .2, .38), bright = .8 + .2 * seg(e, -20, -11);
    let Y0 = 1e9, Y1 = -1e9; dots.forEach((d) => { Y0 = Math.min(Y0, d.y); Y1 = Math.max(Y1, d.y); });
    const one = (d, isH) => {
      const dl = (Y1 - d.y) / Math.max(1, Y1 - Y0) * 2.4, appear = isH ? seg(e, -10, -8) : seg(e, -30 + dl, -30 + dl + .6);   // 由下往上：最低那顆 23:59:30 先亮
      if (appear <= 0) return;
      const breathe = .86 + .14 * Math.sin(2 * Math.PI * (e + d.ph) / 3);   // 週期 3 秒、亮度 ±14%，不閃
      let a = appear * bright * breathe * lerp(1, isH ? .5 : .62, mist);
      a = lerp(a, isH ? .7 : 1, lift);
      const s = d.d * 2.6 * lerp(1, 1.25, mist) * lerp(1, 1.15, lift);
      dc.globalAlpha = cl(a); dc.drawImage(SPR.dot, d.x - s / 2, d.y - s / 2, s, s);
    };
    const L = S && S.lights, t = S ? S.t : e;
    if (e < .4 || !L) { dots.forEach((d) => one(d, false)); if (e >= -10) hdots.forEach((d) => one(d, true)); }
    else {
      L.forEach((l) => {
        if (t < l.ts) { one(l.d, l.d.horizon); return; }
        if (t > l.ta) return;
        const u = lightU(l, t), p = bez(l, u), s = l.d.d * 1.25;
        dc.globalAlpha = (l.d.horizon ? .7 : 1) * (1 - cl((u - .88) / .12));
        dc.drawImage(SPR.dot, p[0] - s / 2, p[1] - s / 2, s, s);
      });
    }
    if (L) show.streams.forEach((s, k) => {
      if (S.fired[k] || t < 1.25) return; const fill = streamFill(k, t); if (!fill) return;
      const p = streamPos(s, t), sz2 = (14 + 18 * fill) * show.SZK;
      dc.globalAlpha = .55 + .45 * fill; dc.drawImage(SPR.dot, p[0] - sz2 / 2, p[1] - sz2 / 2, sz2, sz2);
    });
    dc.globalAlpha = 1; dc.globalCompositeOperation = 'source-over';
  }

  /* ---------- 步驟（依時間依序觸發；中途開頁會一次補齊前面的步驟） ---------- */
  function fireSteps(e, rm) {
    const at = rm ? STEP_AT_STILL : STEP_AT;
    for (const k of STEPS) {
      if (fired[k] || e < at[k]) continue;
      fired[k] = true; st.steps.push(k);
      if (k === 'countdown') { frozen = false; sampleDotsBeforeScrim(); frozen = true; body.classList.add('ny-moment', 'ny2-m'); body.classList.remove('ny2-pre'); doc.addEventListener('keydown', onKey, true); }
      if (k === 'reveal') doReveal(rm);
      if (k === 'end') { finish(false); return; }
      try { onStep(k, { revealed }); } catch (er) { console.error('[ny2]', er); }
    }
  }
  function sampleDotsBeforeScrim() { if (!rmNow) sampleDots(); else { dots = []; hdots = []; } }
  function doReveal(rm) {
    revealed = true;
    if (rm) return;
    body.classList.add('ny2-reveal');
    doc.querySelectorAll('.month-empty-card').forEach((c) => c.classList.add('ny2-me-in'));
    doc.querySelectorAll('.me-slots, .me-slots-m').forEach((c) => c.classList.add('ny2-sl-in'));
  }
  function onKey(ev) { if (ev.key === 'Escape' && started && !ended && E() >= -10) { ev.preventDefault(); ev.stopImmediatePropagation(); end(true); } }

  /* ---------- 時間軸：畫面上所有 DOM 元件都是時間的函數（原型 frame(e) 移植） ---------- */
  const show_ = (el, v) => { const d = v ? '' : 'none'; if (el.style.display !== d) el.style.display = d; };
  let srRecap = false, srCap = false, rmNow = false;
  function frame(e) {
    const rm = rmNow;
    const x = els;
    body.classList.toggle('ny2-pre', e < -10);
    // 背景暗下 30%（不是遮罩，牆面照常可以點）＋地平線暖光
    x.dim.style.opacity = rm ? 0 : seg(e, -30, -27) * (1 - seg(e, 13, 14.6));
    x.hz.style.opacity = rm ? 0 : (e < 0 ? lerp(.15, .75, seg(e, -30, 0)) * seg(e, -30, -28) : lerp(.75, 1, seg(e, 0, 12))) * (1 - seg(e, 13, 15.5));
    // 回顧句 23:59:40～49（數字 0→N 跑 1.5 秒，停在凍結的 N；減少動態直接出現）
    const ra = rm ? (e >= -20 && e < -11 ? 1 : 0) : seg(e, -20, -19.2) * (1 - seg(e, -11, -10.4));
    x.recap.style.opacity = ra; x.recap.style.visibility = ra > 0 ? 'visible' : 'hidden';   // CSS 預設 hidden：一定要寫 visible，不能清成 ''
    x.recap.style.transform = 'translate(-50%, calc(-50% + ' + (rm ? 0 : (1 - eOutQ(seg(e, -20, -19.2))) * 10) + 'px))';
    if (x.recapNum && ra > 0) { const v = fmtN(rm ? N : Math.round(N * eOut(seg(e, -19.8, -18.3)))); if (x.recapNum.textContent !== v) x.recapNum.textContent = v; }
    if (e >= -20 && e < -10 && !srRecap) { srRecap = true; x.recapSr.textContent = N ? RECAP.lead + RECAP.tail(fmtN(N)).join('') : RECAP.fallback.join(''); }
    // 遮罩與舞台（23:59:50 起）
    const inM = e >= -10 && e < 16;
    show_(x.scrim, inM); show_(x.stage, inM);
    if (inM) {
      x.scrim.style.opacity = rm ? (e < 15 ? 1 : 0) : seg(e, -10, -9.1) * (1 - seg(e, 13, 14.6));
      const sa = rm ? (e < 15 ? 1 : 0) : seg(e, -10, -9.3) * (1 - seg(e, 12.3, 13));
      x.stage.style.opacity = sa; x.stage.style.pointerEvents = sa > .5 ? 'auto' : 'none';
      x.stage.classList.toggle('is-count', e < 0); x.stage.classList.toggle('is-flip', e >= 0);
      x.stage.classList.toggle('is-caption', e >= (rm ? 0 : 2)); x.stage.classList.toggle('is-out', e >= (rm ? 15 : 12.3));
      show_(x.countWrap, e < 0); x.countWrap.style.opacity = 1;
      if (e < 0) {
        const num = Math.min(10, Math.ceil(-e)), ep = eOutQ(seg(e, -num, -num + .55));
        if (x.numEl.textContent !== String(num)) x.numEl.textContent = num;
        x.numEl.style.opacity = rm ? 1 : ep; x.numEl.style.transform = rm ? 'none' : 'scale(' + lerp(.9, 1, ep) + ') translateY(' + lerp(4, 0, ep) + '%)';
      }
      const bv = e >= 0;
      x.board.style.opacity = rm ? (bv ? 1 : 0) : seg(e, 0, .45);
      x.board.style.transform = rm ? 'none' : 'scale(' + lerp(.94, 1, eOutQ(seg(e, 0, .6))) + ')';
      if (rm) { x.flapA.style.display = bv ? 'none' : ''; x.flapA.style.transform = ''; x.flapB.style.transform = bv ? 'none' : 'rotateX(90deg)'; x.flipTile.style.boxShadow = ''; }
      else {
        x.flapA.style.display = '';
        x.flapA.style.transform = 'rotateX(' + (-90 * eIn(seg(e, .45, .77))) + 'deg)'; x.flapA.style.visibility = e >= .77 ? 'hidden' : '';
        x.flapB.style.transform = 'rotateX(' + (90 * (1 - eBack(seg(e, .77, 1.13)))) + 'deg)';
        const gw = seg(e, 1.05, 2.65), g = gw < .35 ? gw / .35 : lerp(1, .4, (gw - .35) / .65);
        x.flipTile.style.boxShadow = gw > 0 ? '0 .06em .16em rgba(0,0,0,.45), 0 0 0 1px rgba(255,222,170,' + (.22 + .48 * g).toFixed(3) + '), 0 0 ' + (.5 * g).toFixed(3) + 'em rgba(255,190,90,' + (.45 * g).toFixed(3) + ')' : '';
      }
      // 字卡：主行與次行 00:00:02；第三行 00:00:10.4（落光前讀得到）
      x.caption.style.opacity = rm ? (bv ? 1 : 0) : eOut(seg(e, 2, 2.8));
      x.caption.style.transform = 'translateY(' + (rm ? 0 : (1 - eOutQ(seg(e, 2, 2.9))) * 10) + 'px)';
      x.note.style.opacity = rm ? 1 : eOut(seg(e, 10.4, 11.2));
      if (e >= (rm ? 0 : 1.7) && !srCap) { srCap = true; x.sr.textContent = labels.srAnnounce || ''; }
    }
    // 牆上的卡：0.4～1.6 隨光點起飛淡去（CSS 1.2 秒）；之後到結束都維持淡掉（換月後才寫的 1 月卡，結束時才出現）。靜態版不淡，00:00 直接換月
    body.classList.toggle('ny2-lift', !rm && e >= .4);
    // 落光 00:00:11～13 → 落地展開成邀請卡
    if (!rm && e >= 11 && e < 14) {
      const card = doc.querySelector('.month-empty-card');
      let tr = card ? card.getBoundingClientRect() : null;
      if (tr && show.phone && !scrolledFor && (tr.top < 0 || tr.bottom > H)) { scrolledFor = true; root.scrollTo(0, 0); tr = card.getBoundingClientRect(); }
      const tx = tr ? tr.left + tr.width / 2 : W / 2, ty = tr ? tr.top + tr.height / 2 : H * .55;
      const x0 = W * (show.phone ? .5 : .47), y0 = H * (show.phone ? .16 : .2), u = eIO(seg(e, 11, 13));
      const fxp = lerp(x0, tx, u) + Math.sin(u * Math.PI * 2) * (1 - u) * W * (show.phone ? .05 : .035), fyp = lerp(y0, ty, u);
      const fs = lerp(.55, 1, seg(e, 11, 11.4)) * (1 + 2.2 * eOut(seg(e, 13, 13.6)));
      x.fall.style.opacity = seg(e, 11, 11.35) * (1 - seg(e, 13.05, 13.6));
      x.fall.style.transform = 'translate(' + fxp.toFixed(1) + 'px,' + fyp.toFixed(1) + 'px) scale(' + fs.toFixed(3) + ')';
      if (tr) {
        const bo = seg(e, 12.85, 13.15) * (1 - seg(e, 13.2, 13.95));
        x.bloom.style.cssText = 'left:' + (tr.left - 30) + 'px;top:' + (tr.top - 30) + 'px;width:' + (tr.width + 60) + 'px;height:' + (tr.height + 60) + 'px;opacity:' + bo.toFixed(3) + ';transform:scale(' + lerp(.7, 1.08, eOut(seg(e, 12.85, 13.9))).toFixed(3) + ')';
      } else x.bloom.style.opacity = 0;
    } else { if (x.fall.style.opacity !== '0') x.fall.style.opacity = 0; if (x.bloom.style.opacity !== '0') x.bloom.style.opacity = 0; }
    // 聲音鈕：手機 13.0～13.5 淡出（不蓋住邀請卡標題）、桌機 14.0～14.6
    const so = rm ? (e < 15 ? 1 : 0) : show.phone ? 1 - seg(e, 13, 13.5) : 1 - seg(e, 14, 14.6);
    x.sbox.style.opacity = so; x.sbox.style.visibility = so <= 0 ? 'hidden' : '';
    const toast = x.sbox.querySelector('.ny2-toast'); if (!toast.hidden && e >= -10 && toast.textContent !== SND_TEXT.toast) toast.textContent = SND_TEXT.toast;
    // 畫布
    if (!rm && fx) { simTo(e); drawDots(e); }
  }

  /* ---------- 迴圈 ---------- */
  function fps(e) { return rmNow ? 12 : e < -10.5 ? 30 : show.big ? 45 : 60; }
  let slowN = 0, lowRes = false;
  function loop(ts) {
    raf = 0;
    if (!started || ended || doc.hidden) return;
    raf = root.requestAnimationFrame(loop);
    const e = E();
    if (lastFrame && ts - lastFrame < 1000 / fps(e) - 1.5) return;
    // 機器跟不上（那一刻連續 12 格都超過 50 ms）：畫布解析度降到 1 倍一次（拖尾重畫，模擬狀態不變），減輕低階筆電、手機的負擔
    if (!lowRes && lastFrame && e > -10 && e < 12) { slowN = ts - lastFrame > 50 ? slowN + 1 : 0; if (slowN >= 12 && scale > 1.01 && els.fx) { lowRes = true; const keep = S; sizeCanvases(); S = keep; } }
    lastFrame = ts;
    tick(e);
  }
  let failed = false;
  function tick(e) {
    try { tick0(e); } catch (er) { console.error('[ny2] 跨年那一刻 v2 出錯，收起來', er); failed = true; finish(true); }
  }
  function tick0(e) {
    const t0 = performance.now();
    const rm = !!still();
    if (rm !== rmNow) { rmNow = rm; if (rm) dropCanvases(); }
    if (!rm && !els.fx && e < 1.7 + 12) { ensureCanvases(); }
    fireSteps(e, rm);
    if (ended) return;
    frame(e);
    if (snd) snd.run(e, cues, rm);
    st.frames++; st.busyMs += performance.now() - t0;
  }
  function onVis() {
    if (!started || ended) return;
    if (snd) snd.hidden(doc.hidden);
    if (doc.hidden) { if (raf) { root.cancelAnimationFrame(raf); raf = 0; } return; }
    const e = E();
    if (e >= 16) { fireSteps(16, rmNow); return; }   // 回來時已經演完：直接結束（邀請卡照常）
    lastFrame = 0; tick(e);
    if (!raf && !ended) raf = root.requestAnimationFrame(loop);
  }

  function start() {
    if (started) return api;
    const e = E();
    if (e >= 16) return api;
    started = true;
    rmNow = !!still();
    build();
    if (!rmNow) { ensureCanvases(); sampleDots(); }
    root.addEventListener('scroll', onScroll, { passive: true, capture: true });
    root.addEventListener('resize', onResize, { passive: true });
    doc.addEventListener('visibilitychange', onVis);
    if (snd) snd.reset();
    tick(e);
    if (!ended && !doc.hidden) raf = root.requestAnimationFrame(loop);
    if (doc.hidden && snd) snd.hidden(true);
    return api;
  }
  function cleanup() {
    if (raf) { root.cancelAnimationFrame(raf); raf = 0; }
    root.removeEventListener('scroll', onScroll, true);
    root.removeEventListener('resize', onResize);
    doc.removeEventListener('visibilitychange', onVis);
    doc.removeEventListener('keydown', onKey, true);
    if (unsub) { unsub(); unsub = null; }
    clearTimeout(toastT); clearTimeout(rzT);
    body.classList.remove('ny2-pre', 'ny2-m', 'ny2-lift', 'ny-moment');
  }
  /** 演完（00:00:16）或提早結束：畫面與聲音一起收掉 */
  function finish(byUser) {
    if (ended) return;
    ended = true;
    const e = E();
    if (snd) snd.finish(byUser);
    cleanup();
    const x = els, keep = [x.scrim, x.stage];
    [x.dim, x.hz, x.recap, x.recapSr, x.bloom, x.fall, x.sbox].forEach((n) => n.remove());
    dropCanvases();
    keep.forEach((n) => { n.classList.remove('ny2-drive'); n.style.transition = 'opacity .5s ease'; n.style.opacity = 0; n.style.pointerEvents = 'none'; });
    setTimeout(() => { keep.forEach((n) => n.remove()); body.classList.remove('ny2-reveal'); }, byUser ? 520 : 200);
    // 提早結束：00:00 以後還沒換月的，現在換（給 app）；邀請卡已經浮上來的，app 不再播一次 ny-reveal
    if (byUser && e >= 0 && !fired.flip) { fired.flip = true; try { onStep('flip', { revealed }); } catch (er) { console.error('[ny2]', er); } }
    fired.end = true; st.steps.push('end');
    try { onStep('end', { revealed, byUser: !!byUser && !failed, flipped: !!fired.flip, error: failed }); } catch (er) { console.error('[ny2]', er); }
  }
  function end(byUser) { if (started && !ended) finish(!!byUser); return api; }

  const api = {
    start, end,
    destroy() { if (started && !ended) finish(true); },
    e: E,
    running: () => started && !ended,
    stats: () => ({ frames: st.frames, busyMs: Math.round(st.busyMs), peak: st.peak, jumps: st.jumps, steps: st.steps.slice(), N, dots: dots.length, horizon: hdots.length,
      canvas: els && els.fx ? els.fx.width + 'x' + els.fx.height : 'none', lowRes, running: !!raf, blooms: st.blooms ? st.blooms.slice() : null }),
    /** 測試用：記錄每一朵新綻放的模擬時間 */
    logBlooms() { st.blooms = []; return api; },
  };
  return api;
}
