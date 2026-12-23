/* ==========================================================================
   感謝牆 6.8.1 跨年那一刻 v2：聲音（全部用 Web Audio 即時合成，不用音檔；預設靜音）
   ・設計：創意總監 design/跨年那一刻-v2/概念.md 第 2 節（情緒曲線、每個聲音的感覺、收尾旋律 F#5 A5 B5 A5 E5 F#5 D5）。
   ・只在使用者按下「開聲音」那一下（點擊當下）才建立 AudioContext（瀏覽器自動播放規定）；記住本人選擇（localStorage ny2-snd-v1）。
     重新整理後瀏覽器不讓網頁自己出聲：按鈕顯示「再按一次，開聲音」；之前選過開聲音的人，在頁面上隨便點一下或按一下鍵也會接上。
   ・時間一律用伺服器時間（e＝距離 00:00:00 的秒數，由 newyear-moment2.js 每一格傳進來），往前看 0.3 秒排程，和畫面對齊。
   ・分頁切走：立刻靜音（暫停 AudioContext，已排好的聲音丟掉）；回來時從該在的段落接著，不補播。
   ・音量保守：所有聲音經過壓縮器，總音量 0.42；同時發聲上限 28 個。
   ・不讀寫任何資料、不連外部網站。
   ========================================================================== */

export const SND_KEY = 'ny2-snd-v1';          // '1'＝本人選了開聲音；'0'＝本人關掉
const LOOKAHEAD = 0.3;
const MASTER = 0.42;
const VOICE_CAP = 28;

/* ---------- 音符 ---------- */
const HZ = { D3: 146.83, A3: 220, Fs4: 369.99, D4: 293.66, A4: 440, D5: 587.33, E5: 659.25, Fs5: 739.99, A5: 880, B5: 987.77,
  D6: 1174.66, E6: 1318.51, Fs6: 1479.98, A6: 1760, B6: 1975.53 };
export const MELODY = [HZ.Fs5, HZ.A5, HZ.B5, HZ.A5, HZ.E5, HZ.Fs5, HZ.D5];   // 原創 7 音（D 大調五聲），最後一音拉長
export const MELODY_STEP = 60 / 84 / 2;                                      // 每分鐘 84 拍的八分音符 ≈ 0.357 秒
export const MELODY_LAND = 13.0;                                             // 最後一音＝落光碰到牆（00:00:13）
const BELLS = [HZ.D6, HZ.E6, HZ.Fs6, HZ.A6, HZ.B6];

/** 襯底音量（e＝距離 00:00:00 的秒數）：23:59:30 淡入 4 秒 → 回顧句後漸強 → 23:59:59.7 收掉 0.3 秒屏息 → 垂柳時回來 → 00:00:13～15 淡出 */
export function padLevel(e) {
  if (e < -30 || e >= 15) return 0;
  if (e < -26) return 0.10 * (e + 30) / 4;
  if (e < -20) return 0.10;
  if (e < -10) return 0.10 + 0.04 * (e + 20) / 10;
  if (e < -0.3) return 0.14;
  if (e < 9) return 0;
  if (e < 10) return 0.10 * (e - 9);
  if (e < 13) return 0.10;
  return 0.10 * (15 - e) / 2;
}

/**
 * 聲音事件表（純函式；e＝秒）。show＝newyear-moment2.js 的 buildShow() 結果（三股、火箭的時間）。
 * kind：ding／tick／heart／flip／chord／bells／whoosh／boom／sizzle／note
 */
export function buildCues(show) {
  const q = [];
  q.push({ e: -20, kind: 'ding' });                                           // 回顧句「叮」
  for (let s = -10; s <= -1; s++) q.push({ e: s, kind: 'tick', step: s >= -3 ? 4 + s : 0 });   // 木頭滴答；3、2、1 音高一階一階往上
  for (const s of [-3, -2, -1]) q.push({ e: s, kind: 'heart' });             // 3、2、1 心跳
  q.push({ e: 0, kind: 'flip' }, { e: 0.02, kind: 'chord' });                // 翻牌「嗒、嗒」＋整點和弦
  q.push({ e: 0.4, kind: 'bells' });                                         // 升空鈴音（0.4～1.6）
  for (const st of show.streams) { q.push({ e: st.rise - 0.05, kind: 'whoosh', dur: st.tb - st.rise }); q.push({ e: st.tb, kind: 'boom', big: true }); }
  for (const ev of show.events) {
    if (ev.kind === 'rocket') { q.push({ e: ev.at, kind: 'whoosh', dur: ev.dur, soft: true }); q.push({ e: ev.tb, kind: 'boom' }); }
  }
  const w = show.events.filter((ev) => ev.kind === 'willow');
  if (w.length) q.push({ e: w[0].at, kind: 'sizzle' });                      // 垂柳「沙——」
  MELODY.forEach((f, i) => q.push({ e: MELODY_LAND - (MELODY.length - 1 - i) * MELODY_STEP, kind: 'note', f, last: i === MELODY.length - 1 }));
  return q.sort((a, b) => a.e - b.e);
}
/** 減少動態：保留滴答、心跳、翻牌、整點和弦、收尾旋律、回顧「叮」；拿掉升空鈴音與煙火聲 */
export const MOTION_ONLY = new Set(['bells', 'whoosh', 'boom', 'sizzle']);

/* ---------- 控制器（全站一份：預告票根上的按鈕、跨年那一刻右上角的按鈕都接這一份） ---------- */
export function createSoundCtl(win = typeof window !== 'undefined' ? window : null) {
  const AC = win && (win.AudioContext || win.webkitAudioContext);
  let ctx = null, master = null, bus = null, comp = null, noise = null;
  let on = false, stored = readStored(), voices = 0;
  let pad = null, padOn = false;
  const done = new Set();
  const subs = new Set();
  let autoArmed = false;

  function readStored() { try { return win ? win.localStorage.getItem(SND_KEY) : null; } catch (e) { return null; } }
  function writeStored(v) { stored = v; try { win.localStorage.setItem(SND_KEY, v); } catch (e) { /* 無痕：只記這次 */ } }
  /** 'idle'（沒選過）｜'again'（選過開聲音，但重新整理後要再按一次）｜'on'｜'off' */
  function state() { return on ? 'on' : stored === '1' ? 'again' : stored === '0' ? 'off' : 'idle'; }
  function emit(extra) { const s = state(); subs.forEach((f) => { try { f(s, extra); } catch (e) { /* 略 */ } }); }

  function ensureCtx() {
    if (ctx || !AC) return !!ctx;
    try { ctx = new AC(); } catch (e) { ctx = null; return false; }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.25;
    master = ctx.createGain(); master.gain.value = 0;
    comp.connect(master); master.connect(ctx.destination);
    newBus();
    const len = Math.round(ctx.sampleRate * 1.2), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let s = 12345; for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }   // 固定亂數白噪音
    noise = buf;
    return true;
  }
  function newBus() {
    if (bus) { try { bus.disconnect(); } catch (e) { /* 略 */ } }
    bus = ctx.createGain(); bus.gain.value = 1; bus.connect(comp);
    if (pad) { try { pad.out.disconnect(); pad.out.connect(bus); } catch (e) { /* 略 */ } }
  }
  function unlockIOS() {   // iPhone：在點擊當下播一段無聲，之後才放得出聲音
    try { const b = ctx.createBuffer(1, 1, ctx.sampleRate), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) { /* 略 */ }
  }
  function goOn(confirm) {
    if (!ensureCtx()) return false;
    unlockIOS();
    try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* 略 */ }
    on = true; writeStored('1');
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(MASTER, t + 0.08);
    if (confirm) ding(t + 0.05, 0.6);
    return true;
  }
  /** 開／關（一定要在點擊的當下呼叫）。回傳新的狀態 */
  function toggle() {
    if (on) {
      on = false; writeStored('0');
      if (ctx) { const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + 0.15); }
      emit();
      return state();
    }
    goOn(true);
    emit({ justOn: true });
    return state();
  }
  /** 選過開聲音的人：重新整理後，頁面上的第一個點擊／按鍵（不是聲音鈕本身）就接上 */
  function armAuto(doc) {
    if (autoArmed || !doc || on || stored !== '1' || !AC) return;
    autoArmed = true;
    const evs = ['pointerdown', 'keydown', 'touchend'];
    const h = (ev) => {
      if (on || stored !== '1') { off(); return; }
      const tg = ev.target;
      if (tg && tg.closest && tg.closest('.ny2-snd, .nyp-snd')) return;   // 按的是聲音鈕：交給按鈕自己的 click
      if (goOn(false)) { off(); emit(); }
    };
    const off = () => evs.forEach((n) => doc.removeEventListener(n, h, true));
    evs.forEach((n) => doc.addEventListener(n, h, true));
  }

  /* ---------- 合成 ---------- */
  function voice(n, stopAt) { voices++; n.onended = () => { voices--; }; n.stop(stopAt); }
  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function osc(type, f, t, a, peak, dec, dest, detune) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (detune) o.detune.value = detune;
    env(g, t, a, peak, dec); o.connect(g); g.connect(dest || bus); o.start(t); voice(o, t + a + dec + 0.05);
    return o;
  }
  function noiseHit(t, dur, peak, type, freq, q, dest) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, t); if (q) f.Q.value = q;
    env(g, t, Math.min(0.006, dur / 4), peak, dur); s.connect(f); f.connect(g); g.connect(dest || bus);
    s.start(t, Math.random() * 0.8); voice(s, t + dur + 0.1);
    return f;
  }
  function ding(t, k = 1) { osc('sine', 1567.98, t, 0.004, 0.16 * k, 2.0); osc('sine', 3135.96, t, 0.003, 0.03 * k, 0.9); }
  function tick(t, step) {
    const f = 1700 + step * 260;                                   // 3、2、1 一階一階往上
    noiseHit(t, 0.035, 0.30, 'bandpass', f, 5);
    osc('triangle', 520 + step * 70, t, 0.002, 0.10, 0.045);
  }
  function heart(t) {
    [0, 0.17].forEach((d, i) => { const o = osc('sine', 62, t + d, 0.008, i ? 0.22 : 0.30, 0.16); o.frequency.exponentialRampToValueAtTime(42, t + d + 0.16); });
  }
  function flipClack(t) { noiseHit(t, 0.028, 0.22, 'highpass', 1500); noiseHit(t + 0.1, 0.028, 0.18, 'highpass', 1700); }
  function chord(t) {
    [HZ.D4, HZ.A4, HZ.D5, HZ.Fs5, HZ.A5].forEach((f, i) => {
      osc('sine', f, t + i * 0.012, 0.006, 0.075, 4.0);
      osc('sine', f * 2.76, t + i * 0.012, 0.004, 0.012, 1.4);    // 鐘聲的泛音（不是報時旋律，只是一個和弦）
    });
  }
  function bells(t) {
    for (let i = 0; i < 14; i++) {
      const at = t + i * 0.085 + Math.random() * 0.03, f = BELLS[Math.min(BELLS.length - 1, Math.floor(i / 3) + (Math.random() < 0.4 ? 1 : 0))];
      osc('sine', f, at, 0.003, 0.045, 0.06 + 0.12);
    }
  }
  function whoosh(t, dur, soft) {
    const f = noiseHit(t, dur, soft ? 0.05 : 0.08, 'bandpass', 380, 1.4);
    f.frequency.exponentialRampToValueAtTime(2200, t + dur);
  }
  function boom(t, big) {
    const far = ctx.createBiquadFilter(); far.type = 'lowpass'; far.frequency.value = 1100; far.connect(bus);   // 遠處的煙火：整體低通
    const o = osc('sine', 96, t, 0.006, big ? 0.34 : 0.26, 0.55, far); o.frequency.exponentialRampToValueAtTime(38, t + 0.5);
    noiseHit(t, 0.8, big ? 0.24 : 0.18, 'lowpass', 320, 0, far);
    for (let i = 0; i < 9; i++) noiseHit(t + 0.22 + Math.random() * 0.8, 0.025, 0.028, 'highpass', 3800 + Math.random() * 2000);   // 細碎火花
  }
  function sizzle(t) { noiseHit(t, 3.0, 0.05, 'highpass', 4200); }
  function note(t, f, last) { osc('sine', f, t, 0.003, 0.12, last ? 2.6 : 1.1); osc('sine', f * 3, t, 0.002, 0.018, last ? 0.9 : 0.4); }

  function padStart(e) {
    if (pad || !ctx) return;
    const out = ctx.createGain(), lp = ctx.createBiquadFilter();
    out.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(out); out.connect(bus);
    const mk = (type, f, det, k) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; g.gain.value = k; o.connect(g); g.connect(lp); o.start(); return { o, g }; };
    pad = { out, parts: [mk('sine', HZ.D3, 0, 0.9), mk('triangle', HZ.A3, 4, 0.55), mk('sine', HZ.Fs4, -5, 0)] };
  }
  function padStop() { if (!pad) return; const p = pad; pad = null; try { p.parts.forEach((x) => x.o.stop()); p.out.disconnect(); } catch (e) { /* 略 */ } }
  function padUpdate(e) {
    if (!pad) return;
    const t = ctx.currentTime, lv = padLevel(e);
    const tc = (e >= -0.4 && e < -0.25) ? 0.01 : 0.12;           // 屏息：0.3 秒內完全收掉
    pad.out.gain.setTargetAtTime(lv, t, tc);
    pad.parts[2].g.gain.setTargetAtTime(e >= -27 ? 0.5 : 0, t, 0.6);   // 第三個音，和聲變暖
  }
  const PLAY = { ding: (c, t) => ding(t), tick: (c, t) => tick(t, c.step), heart: (c, t) => heart(t), flip: (c, t) => flipClack(t), chord: (c, t) => chord(t),
    bells: (c, t) => bells(t), whoosh: (c, t) => whoosh(t, c.dur, c.soft), boom: (c, t) => boom(t, c.big), sizzle: (c, t) => sizzle(t), note: (c, t) => note(t, c.f, c.last) };

  /**
   * 每一格由跨年那一刻呼叫：e＝伺服器時間距離 00:00:00 的秒數；cues＝buildCues()；reduced＝減少動態。
   * 只排「現在到 0.3 秒後」還沒排過的聲音；已經過去的不補播。
   */
  function run(e, cues, reduced) {
    if (!on || !ctx || ctx.state !== 'running') return;
    if (e >= -30 && e < 15) padStart(e); else padStop();
    padUpdate(e);
    const now = ctx.currentTime;
    for (let i = 0; i < cues.length; i++) {
      const c = cues[i];
      if (c.e > e + LOOKAHEAD) break;
      if (done.has(i)) continue;
      done.add(i);
      if (c.e < e - 0.06) continue;                                // 已經過了（切回分頁、開聲音前）：不補播
      if (reduced && MOTION_ONLY.has(c.kind)) continue;
      if (voices > VOICE_CAP && c.kind !== 'note' && c.kind !== 'chord' && c.kind !== 'tick') continue;
      try { PLAY[c.kind](c, now + Math.max(0, c.e - e)); } catch (er) { /* 單一聲音失敗不影響畫面 */ }
    }
  }
  /** 分頁切走：立刻靜音、丟掉已排好的聲音；回來：接著（不補播） */
  function hidden(h) {
    if (!ctx) return;
    if (h) { try { newBus(); ctx.suspend(); } catch (e) { /* 略 */ } }
    else if (on) { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* 略 */ } }
  }
  /** 提早結束（Esc／回到感謝牆）或演完：1 秒內淡出，之後完全靜音 */
  function finish(fast) {
    done.clear();
    if (!ctx) return;
    const t = ctx.currentTime, b = bus;
    if (pad) pad.out.gain.setTargetAtTime(0, t, fast ? 0.15 : 0.5);
    b.gain.setTargetAtTime(0, t, fast ? 0.2 : 0.5);
    setTimeout(() => { padStop(); if (bus === b) newBus(); }, fast ? 1100 : 2600);
  }
  function reset() { done.clear(); }

  return {
    state, toggle, armAuto, run, hidden, finish, reset,
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    available: () => !!AC,
    stats: () => ({ on, ctx: ctx ? ctx.state : 'none', voices, pad: !!pad, stored }),
  };
}

let shared = null;
/** 全站共用的一份（第一次呼叫才建立；建立時不會出聲、不建 AudioContext） */
export function soundCtl() { if (!shared) shared = createSoundCtl(); return shared; }
