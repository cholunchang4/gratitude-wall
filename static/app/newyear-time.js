// 6.7.1 跨年「光年」：期間、時期、倒數小字、標題文字、favicon（純函式，不碰畫面；app.js 靜態 import，newyear.js 煙火引擎也用這一份）
// 期間 2026-12-21 00:00 ～ 2027-01-08 23:59:59（台灣時間 UTC+8），一律用伺服器時間 nowMs() 判斷。
// 文字＝創意總監定稿（design/跨年2027/文案.md 第 5 節）；favicon＝美術總監（design/跨年2027/newyear.js）。

export const TPE = 8 * 3600e3;
export const T = Object.freeze({
  START: Date.UTC(2026, 11, 20, 16, 0, 0),     // 2026-12-21 00:00 台灣
  MIDNIGHT: Date.UTC(2026, 11, 31, 16, 0, 0),  // 2027-01-01 00:00 台灣
  END: Date.UTC(2027, 0, 8, 16, 0, 0),         // 2027-01-09 00:00 台灣（不含）
  PRE: 10000,                                  // 23:59:50 開始倒數
  POST: 16000,                                 // 00:00:16 字卡退場完成
});

/** 'off'（期間外）｜'countdown'（12/21～12/31）｜'newyear'（1/1～1/8） */
export function phaseAt(ms) {
  if (!Number.isFinite(ms) || ms < T.START || ms >= T.END) return 'off';
  return ms < T.MIDNIGHT ? 'countdown' : 'newyear';
}
/** 跨年那一刻的時間窗（23:59:50～00:00:16） */
export function inMoment(ms) { return ms >= T.MIDNIGHT - T.PRE && ms < T.MIDNIGHT + T.POST; }
/** 台灣日期序號（天） */
export function tpeDay(ms) { return Math.floor((ms + TPE) / 864e5); }
/** 倒數小字：12/21～12/30「距離 2027 還有 N 天」（台灣日期差，12/30＝1 天）；12/31「今晚，跨進 2027」；其他時間 '' */
export function countdownLabel(ms) {
  if (phaseAt(ms) !== 'countdown') return '';
  const n = tpeDay(T.MIDNIGHT) - tpeDay(ms) - 1;
  return n <= 0 ? '今晚，跨進 2027' : `距離 2027 還有 ${n} 天`;
}
/** 下一個要重新檢查的時間點（期間開始、倒數開始、跨年、期間結束、台灣隔天 00:00）；期間結束後回 null */
export function nextBoundary(ms) {
  if (ms >= T.END) return null;
  const list = [T.START, T.MIDNIGHT, T.END, (tpeDay(ms) + 1) * 864e5 - TPE];
  let best = null;
  for (const b of list) if (b > ms && (best === null || b < best)) best = b;
  return best;
}

// 標題、副標（副標兩段各自不拆行：放不下一行時在「，」後換行）。全部是固定文字，可以直接當 HTML
export const COPY = Object.freeze({
  countdown: { title: '<span class="ny-yr">2026</span>，一整年的光', sub: '<span class="ny-seg">今年還沒說的謝謝，</span><span class="ny-seg">趁 2026 寫成光</span>', doc: '2026，一整年的光｜RDTW 感謝牆' },
  newyear: { title: '<span class="ny-yr">2027</span>，新的光', sub: '<span class="ny-seg">新的一年，</span><span class="ny-seg">第一道光由你寫下</span>', doc: '2027，新的光｜RDTW 感謝牆' },
});

/* favicon：深夜藍圓角底＋一顆暖金光點綻開成八道短光芒（四長四短）＋一點冰白芯；不放字 */
const FAVICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
  + '<rect width="64" height="64" rx="14" fill="#10173d"/>'
  + '<g stroke="#ffcf73" stroke-linecap="round" stroke-width="5">'
  + '<path d="M32 9v12M32 43v12M9 32h12M43 32h12"/></g>'
  + '<g stroke="#ffe3a3" stroke-linecap="round" stroke-width="4">'
  + '<path d="M16.5 16.5l6 6M41.5 41.5l6 6M16.5 47.5l6-6M41.5 22.5l6-6"/></g>'
  + '<circle cx="32" cy="32" r="7.5" fill="#ffcf73"/><circle cx="32" cy="32" r="3.6" fill="#f4f9ff"/></svg>';
export const FAVICON = 'data:image/svg+xml,' + encodeURIComponent(FAVICON_SVG);
