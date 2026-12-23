// 車隊對練畫面用的純計算（瀏覽器 ESM；和伺服器 functions/src/fsl/core.js 同一套公式，測試會比對）。
// 這支會進公開外殼：不寫玩家看得到的句子，只回傳資料，句子由畫面用內容包組。

const obj = (v) => (v && typeof v === 'object' ? v : {});
export const PROGRESS = Object.freeze({ min_players: 20, min_x: 20, x_step: 5, min_with: 5 });   // = bank-constants game.fsl.progress
export const BOARD_MIN_MEMBERS = 20;                                                               // = game.fsl.board.min_members

/** 進度句（GDD 5.3.2）：{ kind: 'ahead', x } 或 { kind: 'with', day, m（null＝不寫人數） } */
export function progressLine(hist, days, myScore, myDay, P = PROGRESS) {
  let total = 0, below = 0;
  for (const [s, n] of Object.entries(obj(hist))) { const c = Number(n) || 0; total += c; if (Number(s.slice(1)) < myScore) below += c; }
  if (total >= P.min_players) {
    const x = Math.floor(((below / (total - 1)) * 100) / P.x_step) * P.x_step;
    if (x >= P.min_x) return { kind: 'ahead', x };
  }
  const same = Math.max(0, (Number(obj(days)[`d${myDay}`]) || 0) - 1);
  return { kind: 'with', day: myDay, m: same >= P.min_with ? same : null };
}
/** 「N% 的同事上過第 2 天的課」：任何一個數字小於 5 都不顯示（null） */
export function playedShare(cnt, total, min = PROGRESS.min_with) {
  if (!(total >= min) || !(cnt >= min)) return null;
  return Math.min(100, Math.round((cnt / total) * 100));
}

/**
 * 完整車隊榜（GDD 5.11）：rows＝感謝牆 fslboard/{期間}/{榜}（{ 通訊錄編號: { n, v } }）。
 * 回傳 [{ u, n, v, rk, tie }]：大到小、同分同名次（1、2、2、4）、同分依名字（中文依筆畫）、0 也列。
 * zeroFrom＝第一個數字 0 的位置（畫面在這裡畫「以下並列」分隔線；沒有 0 為 -1）。
 */
export function rankBoard(rows, collate = (a, b) => String(a).localeCompare(String(b), 'zh-Hant-TW-u-co-stroke')) {
  const list = Object.entries(obj(rows)).map(([u, r]) => ({ u, n: (r && r.n) || '', v: Number(r && r.v) || 0 }))
    .sort((a, b) => b.v - a.v || collate(a.n, b.n) || (a.u < b.u ? -1 : 1));
  let rk = 0, prev = null;
  const out = list.map((x, i) => { if (x.v !== prev) { rk = i + 1; prev = x.v; } return { ...x, rk }; });
  const count = {};
  for (const x of out) count[x.v] = (count[x.v] || 0) + 1;
  return out.map((x) => ({ ...x, tie: count[x.v] > 1 }));
}
export const zeroFrom = (ranked) => ranked.findIndex((x) => x.v === 0);
/** 「你的位置」小卡：每張榜自己的名次；數字大於 0 才給「和你同一名次的還有 N 位」（GDD 5.11.5） */
export function myPlace(ranked, me) {
  const x = ranked.find((r) => r.u === me);
  if (!x) return null;
  const same = ranked.filter((r) => r.v === x.v).length - 1;
  return { rk: x.rk, v: x.v, tie: x.tie, same: x.v > 0 ? same : null };
}
/** 搜尋名字（只開給加入車隊的人，GDD 5.11.5）：回傳符合的列 */
export const searchBoard = (ranked, q) => (q ? ranked.filter((r) => r.n.includes(q.trim())) : ranked);
/** 感謝牆車隊頁的榜狀態：{ state: 'open'|'paused'|'members' }（paused＝停損暫停；members＝不到 20 人） */
export function boardState(status) {
  if (status && status.open === true) return { state: 'open' };
  return { state: status && status.paused ? 'paused' : 'members' };
}
/** 分頁順序 ① ② ④ ⑤ ③，預設打開 ④（GDD 5.11.1）：期間 all＝賽季進度，其餘是本月 */
export const BOARD_TABS = Object.freeze([
  { b: 'prog', period: 'all' }, { b: 'gain', period: 'month' }, { b: 'pal', period: 'month', dflt: true },
  { b: 'lamp', period: 'month' }, { b: 'win', period: 'month' },
]);
/** 台灣時間的 yyyymm（fslboard 的月份鍵）；1～7 號預設上個月（照感謝榜） */
export function monthKey(ms, prev = false) {
  const d = new Date(ms + 8 * 3_600_000);
  let y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
  if (prev) { m -= 1; if (m === 0) { m = 12; y -= 1; } }
  return String(y * 100 + m);
}
export const defaultMonth = (ms) => monthKey(ms, new Date(ms + 8 * 3_600_000).getUTCDate() <= 7);
