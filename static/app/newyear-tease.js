// 6.7.6 跨年煙火「牆面預告」（票根＋說明視窗）。
// 期間：跨年倒數期（12/21 00:00）～ 12/31 23:59:50（台灣時間，一律用伺服器時間 nowMs()）；23:59:50 起跨年那一刻的畫面接手，預告退場。
// 三段：days（～12/30）／lastday（12/31 00:00～22:59:59）／lasthour（23:00～23:59:49，票根換成 MM:SS 倒數）。
// 文字＝創意總監定稿（design/跨年煙火預告/文案.md 第 6 節「推薦 B」）；樣式＝美術總監（newyear-tease.css，原 design/跨年煙火預告/preview.css）。
// 收起：本機記住「在哪一段收起的」（localStorage nyp-closed-v1）；換段時重新出現一次。
// 「加到行事曆」：6.7.8 起開 Google 行事曆新增活動頁（12/31 23:55～00:05，使用者按儲存才加入）；原本的本機 .ics 下載（buildIcs）保留不用。
// 6.8.1 跨年那一刻 v2：票根改在 23:59:30 退場（0.6 秒淡出；v2 的鋪陳與回顧句從這時開始），票根上的 MM:SS 仍然倒數到 23:59:50；
//   最後一小時（23:00 起）「加到行事曆」的位置換成聲音鈕「開聲音，一起倒數」（opts.sound() 有給、v2 已載入才出現）。
import { T, phaseAt } from './newyear-time.js';

export const STAGE_AT = Object.freeze({
  LASTDAY: T.MIDNIGHT - 864e5,       // 12/31 00:00 台灣
  LASTHOUR: T.MIDNIGHT - 3600e3,     // 12/31 23:00 台灣
  STOP: T.MIDNIGHT - 30000,          // 6.8.1：12/31 23:59:30 跨年那一刻 v2 的鋪陳接手（原本 23:59:50）
  COUNT: T.MIDNIGHT - T.PRE,         // 12/31 23:59:50：倒數開始（票根 MM:SS 數到這裡）
});
export const SND = Object.freeze({ idle: '開聲音，一起倒數', on: '聲音開著', again: '再按一次，開聲音', off: '開聲音', just: '聲音開好了' });   // 6.8.1（同 newyear-moment2.js SND_TEXT）
export const CLOSED_KEY = 'nyp-closed-v1';
export const BADGE = '12/31 23:59:50 倒數';                   // 文案 6.4 徽章字
export const REOPEN_LABEL = '煙火預告';                        // 入口按鈕可見字（aria-label 仍用完整的 BADGE）
export const SR_TEXT = '跨年預告：12 月 31 日晚上 11 點 59 分 50 秒，感謝牆開始倒數 10 秒，翻成 2027 年並放煙火。開著這一頁就看得到。';   // 文案 6.5
// 標題：title 兩段（手機放不下時在「，」後斷）；body：句子陣列（每句自成一行；body 裡的 12/31 23:59:50 不拆開）
export const TEXT = Object.freeze({
  days: { title: ['今年最後 10 秒，', '在這裡'], body: ['12/31 23:59:50 倒數，翻成 2027，煙火放滿這面牆。', '開著這一頁就好。'],
    bodyUnderBadge: ['翻成 2027，煙火放滿這面牆。', '開著這一頁就好。'] },   // 徽章（12/31 23:59:50 倒數）正下方用：不重複講時間；body 給 .ics、讀屏等沒有徽章的地方
  lastday: { title: ['今年最後 10 秒，', '就是今天'], body: ['23:59 前打開這一頁，停著別切走，倒數、翻牌、煙火一次看完。'] },
  lasthour: { title: ['最後 10 秒，', '快到了'], body: ['這一頁開著就好。', '倒數前送出的卡，是 2026 牆上最後的光。'] },
});
export const BTN = Object.freeze({ write: '先寫一張', ics: '加到行事曆' });

/** 現在是哪一段：'days'｜'lastday'｜'lasthour'｜null（不顯示） */
export function stageAt(ms) {
  if (phaseAt(ms) !== 'countdown' || ms >= STAGE_AT.STOP) return null;
  return ms < STAGE_AT.LASTDAY ? 'days' : ms < STAGE_AT.LASTHOUR ? 'lastday' : 'lasthour';
}
/** 下一次需要重新檢查的時間（換段或退場）；lasthour 每秒一次；不在期間回 null */
export function nextCheck(ms) {
  const s = stageAt(ms);
  if (s === 'lasthour') return ms + 1000 - (((ms % 1000) + 1000) % 1000) + 20;   // 對齊到下一個整秒
  if (s === 'lastday') return STAGE_AT.LASTHOUR;
  if (s === 'days') return STAGE_AT.LASTDAY;
  return ms < T.START ? T.START : null;
}
/** 倒數開始還有多久（MM:SS，無條件進位到秒；6.8.1 起 23:59:30 票根就退場，所以畫面上最小是 00:20） */
export function mmss(ms) {
  let s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60); s %= 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

// ---- .ics（RFC 5545）：TEXT 跳脫、每行 75 bytes 折行（不拆 UTF-8 字元）、CRLF ----
function icsEsc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
function icsFold(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out = []; let cur = '', bytes = 0, limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > limit) { out.push(cur); cur = ''; bytes = 0; limit = 74; }   // 續行開頭的空白佔 1 byte
    cur += ch; bytes += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}
function icsStamp(ms) { return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
/** 6.7.8 Google 行事曆「新增活動」網址（卓倫 12-22：.ics 只會跳存檔視窗，沒有真的加到 Google）：
 *  開 calendar.google.com 的新增頁、已填好 12/31 23:55～1/1 00:05（台灣）、標題、說明＋感謝牆網址；使用者按「儲存」才會加入，不送出任何其他資料。 */
export function gcalUrl(url) {
  const start = T.MIDNIGHT - 5 * 60e3, end = T.MIDNIGHT + 5 * 60e3;
  const q = new URLSearchParams({ action: 'TEMPLATE', text: '打開感謝牆', dates: icsStamp(start) + '/' + icsStamp(end), details: TEXT.days.body.join('') + '\n' + url, ctz: 'Asia/Taipei' });
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}
/** 行事曆檔內容：12/31 23:55～1/1 00:05（台灣），開始時提醒；url＝感謝牆網址 */
export function buildIcs(url, stampMs) {
  const start = T.MIDNIGHT - 5 * 60e3, end = T.MIDNIGHT + 5 * 60e3;
  const desc = TEXT.days.body.join('') + '\n' + url;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RDTW//gratitude-wall//ZH-TW', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', 'UID:nyp-2027@gratitude-wall', 'DTSTAMP:' + icsStamp(stampMs), 'DTSTART:' + icsStamp(start), 'DTEND:' + icsStamp(end),
    'SUMMARY:' + icsEsc('打開感謝牆'), 'DESCRIPTION:' + icsEsc(desc), 'URL:' + url,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:' + icsEsc('打開感謝牆'), 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].map(icsFold).join('\r\n') + '\r\n';
}

const SPARK = '<svg class="nyp-spark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v5M12 16v5M3 12h5M16 12h5M5.6 5.6l3 3M15.4 15.4l3 3M5.6 18.4l3-3M15.4 8.6l3-3"/></svg>';
const CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

/**
 * 畫面控制（票根 #nyPreview、說明視窗 #nypDlg 在 index.html；入口按鈕插進倒數小字 #nyCount）
 * opts: nowMs()、ready()（牆面資料讀到了才顯示）、still()（減少動態／只看靜態）、onLayout()（票根出現、收起、換段：牆面避讓）、focusComposer()
 */
export function createNyTease(opts) {
  const doc = document, b = doc.body;
  const el = doc.getElementById('nyPreview'), dlg = doc.getElementById('nypDlg');
  if (!el || !dlg) return { sync() {}, attachReopen() {}, stage: () => null };
  const $ = (id) => doc.getElementById(id);
  const clock = $('nypClock');
  let stage = null, timer = 0, enterT = 0, from = null, reopen = null, leaveT = 0;

  const LS = {
    get() { try { return localStorage.getItem(CLOSED_KEY); } catch (e) { return mem; } },
    set(v) { mem = v; try { localStorage.setItem(CLOSED_KEY, v); } catch (e) {} },
  };
  let mem = null;   // localStorage 不能用（無痕、封鎖）時：只在這次開頁收起

  function fillTitle(node, parts) { node.replaceChildren(...parts.map((p) => { const s = doc.createElement('span'); s.className = 'nyp-seg'; s.textContent = p; return s; })); }
  function fillBody(node, lines) {
    node.replaceChildren(...lines.map((line) => {
      const s = doc.createElement('span'); s.className = 'nyp-s';
      const i = line.indexOf('12/31 23:59:50');   // 日期時間不拆開
      const addText = (t) => t.split(/(?<=[，、])/).forEach((seg, k) => { if (k) s.append(doc.createElement('wbr')); s.append(seg); });   // 「，」「、」後可換行（WebKit 的 keep-all 不會自己在標點後斷）
      if (i < 0) addText(line);
      else { const nw = doc.createElement('span'); nw.className = 'nyp-nw'; nw.textContent = '12/31 23:59:50'; addText(line.slice(0, i)); s.append(nw); addText(line.slice(i + 14)); }
      return s;
    }));
  }
  function paintText(stg) {
    const x = TEXT[stg];
    el.dataset.stage = stg;
    fillTitle($('nypTitle'), x.title); fillBody($('nypBody'), x.bodyUnderBadge || x.body);
    fillTitle($('nypDlgTitle'), x.title); fillBody($('nypDlgBody'), x.bodyUnderBadge || x.body);
    const noIcs = stg === 'lasthour';   // 最後一小時：提醒時間（23:55）快到或已過，不再提供行事曆
    $('nypIcs').hidden = noIcs; $('nypDlgIcs').hidden = noIcs;
    paintSnd();
  }
  // 6.8.1 聲音鈕（最後一小時；v2 載入後才有控制器）。點下去的當下開／關聲音（瀏覽器規定要在點擊當下）
  const sndBtns = [$('nypSnd'), $('nypDlgSnd')].filter(Boolean);
  // 倒數小字旁的小聲音鈕（#nypCntSnd）：票根看不到時用（769～1327 寬沒有票根、票根收起來了）；CSS 決定什麼時候出現
  const SND_ICO = '<svg class="ico-off" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>'
    + '<svg class="ico-on" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  let cntSnd = null;
  let sndUnsub = null, sndJust = 0, sndCtl = null;
  function ctl() { try { return opts.sound ? opts.sound() : null; } catch (e) { return null; } }
  function paintSnd() {
    const c = ctl(), show = stage === 'lasthour' && !!c && c.available();
    if (c && c !== sndCtl) { if (sndUnsub) sndUnsub(); sndCtl = c; sndUnsub = c.subscribe((s, x) => { if (x && x.justOn) sndJust = Date.now(); paintSnd(); }); c.armAuto(doc); }
    const s = c ? c.state() : 'idle', on = s === 'on', just = on && Date.now() - sndJust < 3000;
    sndBtns.forEach((btn) => {
      btn.hidden = !show; if (!show) return;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      const t = btn.querySelector('.nyp-snd-t'), txt = just ? SND.just : on ? SND.on : btn === cntSnd ? SND.off : SND[s] || SND.idle;   // 小鈕只寫「開聲音」
      if (t && t.textContent !== txt) t.textContent = txt;
    });
    if (just) setTimeout(paintSnd, 3050);
  }
  sndBtns.forEach((btn) => btn.addEventListener('click', () => { const c = ctl(); if (c) c.toggle(); }));
  function attachReopen(countEl) {
    if (!countEl) return;
    if (!reopen) {
      reopen = doc.createElement('button');
      reopen.type = 'button'; reopen.className = 'nyp-reopen'; reopen.id = 'nypReopen';
      reopen.setAttribute('aria-haspopup', 'dialog'); reopen.setAttribute('aria-controls', 'nypDlg'); reopen.setAttribute('aria-label', '跨年預告，' + BADGE);
      reopen.innerHTML = SPARK + '<span class="nyp-reopen-t">' + REOPEN_LABEL + '</span>' + CHEV;   // 固定文字
      reopen.addEventListener('click', () => open(reopen));
    }
    if (reopen.parentNode !== countEl) countEl.append(reopen);
    if (!cntSnd) {   // 6.8.1
      cntSnd = doc.createElement('button');
      cntSnd.type = 'button'; cntSnd.className = 'nyp-cnt-snd nyp-snd'; cntSnd.id = 'nypCntSnd'; cntSnd.hidden = true;
      cntSnd.setAttribute('aria-pressed', 'false'); cntSnd.setAttribute('aria-label', '跨年聲音');
      cntSnd.innerHTML = SND_ICO + '<span class="nyp-snd-t">' + SND.off + '</span>';   // 固定文字
      cntSnd.addEventListener('click', () => { const c = ctl(); if (c) c.toggle(); });
      sndBtns.push(cntSnd);
    }
    if (cntSnd.parentNode !== countEl || cntSnd.previousSibling !== reopen) reopen.after(cntSnd);
    paintSnd();
  }
  function hide() {
    clearTimeout(leaveT); el.classList.remove('is-leave');
    el.hidden = true; el.classList.remove('is-enter');
    b.classList.remove('nyp-on', 'nyp-closed');
    if (dlg.open) { from = null; dlg.close(); }
  }
  function schedule(t) {
    clearTimeout(timer); timer = 0;
    const n = nextCheck(t);
    if (n !== null) timer = setTimeout(() => sync(), Math.max(50, Math.min(n - t, 3600000)));
  }
  function sync() {
    const t = opts.nowMs();
    const stg = (opts.ready && !opts.ready()) ? null : stageAt(t);
    if (!stg) {
      const was = stage; stage = null;
      if (was === 'lasthour' && !el.hidden && !(opts.still && opts.still()) && t < STAGE_AT.STOP + 1500) {   // 6.8.1：23:59:30 淡出 0.6 秒再收
        el.classList.add('is-leave'); if (dlg.open) { from = null; dlg.close(); }
        clearTimeout(leaveT); leaveT = setTimeout(() => { hide(); if (opts.onLayout) opts.onLayout(); }, 600);
      } else if (was || !el.hidden || b.classList.contains('nyp-on')) { hide(); if (was && opts.onLayout) opts.onLayout(); }
      if (was) paintSnd();   // 6.8.1：聲音鈕（含倒數小字旁的小鈕）跟著收起；23:59:30 起改由右上角的聲音鈕接手
      schedule(t);
      return;
    }
    b.classList.add('nyp-on');
    if (stg !== stage) {
      const first = stage === null;
      paintText(stg);
      const closed = LS.get() === stg;          // 換段＝重新出現一次
      b.classList.toggle('nyp-closed', closed);
      const wasHidden = el.hidden;
      el.hidden = closed;
      if (!closed && wasHidden && !first && !(opts.still && opts.still())) {
        el.classList.remove('is-enter'); void el.offsetWidth; el.classList.add('is-enter');
        clearTimeout(enterT); enterT = setTimeout(() => el.classList.remove('is-enter'), 700);
      }
      stage = stg;
      if (opts.onLayout && wasHidden !== el.hidden) opts.onLayout();
    }
    if (stg === 'lasthour' && clock) { const s = mmss(STAGE_AT.COUNT - t); if (clock.textContent !== s) clock.textContent = s; }
    paintSnd();
    schedule(t);
  }
  function collapse() {
    if (!stage) return;
    LS.set(stage);
    el.hidden = true; el.classList.remove('is-enter'); b.classList.add('nyp-closed');
    if (reopen && reopen.isConnected) reopen.focus();
    if (opts.onLayout) opts.onLayout();
  }
  function open(btn) {
    if (!stage || dlg.open) return;
    from = btn || null;
    try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
    const h = $('nypDlgTitle'); if (h) h.focus({ preventScroll: true });
  }
  function write() {
    if (dlg.open) { from = null; dlg.close(); }
    if (opts.focusComposer) opts.focusComposer();
  }
  function ics() {   // 6.7.8：改開 Google 行事曆新增頁（新分頁）；buildIcs 保留不用
    const url = new URL('./', location.href).href.split('#')[0];
    window.open(gcalUrl(url), '_blank', 'noopener');
  }

  $('nypX').addEventListener('click', collapse);
  $('nypWrite').addEventListener('click', write);
  $('nypIcs').addEventListener('click', ics);
  $('nypDlgWrite').addEventListener('click', write);
  $('nypDlgIcs').addEventListener('click', ics);
  $('nypDlgX').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });   // 點背景關閉
  dlg.addEventListener('close', () => { const f = from; from = null; if (f && f.isConnected && f.offsetParent) f.focus({ preventScroll: true }); });
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) sync(); });
  return { sync, attachReopen, stage: () => stage, collapse, open: () => open(reopen) };
}
