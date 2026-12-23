// 感謝牆「車隊」頁的資料層（release-fsl；《放手的那一圈》社交層，GDD-社交層 v0.3.2 5.11、5.15.5）。畫面等美術總監 15 的設計稿再接。
// - 車隊榜：讀「感謝牆資料庫」的 fslboard（通訊錄 active 的同事都讀得到，不用加入車隊；Functions 同步，前端只讀）。
// - 邀請、對練、收件匣：讀「遊戲資料庫」empowerment-game-ad184（同一個 Firebase 專案、同一個登入），呼叫 fsl* callable。
// - fsl-client.js、fsl-view.js 是 推廣遊戲/社交層/client/ 的同一份（tools/tests/fsl-data.test.mjs 會比對內容一樣）。
// - callable 照 sky-bank.js 的做法用 fetch 打 Firebase callable 協定，不用把 firebase/functions 打包進 SDK。
import { getDatabase, connectDatabaseEmulator, ref, onValue, get, update } from '../../vendor/firebase-sdk.js';
import { FIREBASE_CONFIG, EMULATOR } from '../fb/firebase-config.js';
import { createFslClient, ERR_KEYS, hasUnread, inboxView, newRid } from './fsl-client.js';
import * as V from './fsl-view.js';

const REGION = 'asia-southeast1';
const GAME_INSTANCE = 'empowerment-game-ad184';
const TIMEOUT_MS = 15000;

/** Firebase callable 協定（POST {data}；Authorization: Bearer ID token）。失敗丟出 { details: { code } }，和 SDK 的錯誤長得一樣 */
export function makeCall({ user, emulator, fetchFn = (typeof fetch === 'function' ? fetch.bind(globalThis) : null) }) {
  const base = emulator ? `http://${EMULATOR.host}:${EMULATOR.fnPort || 5001}/${EMULATOR.projectId}/${REGION}` : `https://${REGION}-${FIREBASE_CONFIG.projectId}.cloudfunctions.net`;
  return async (name, data) => {
    const err = (code) => Object.assign(new Error(code), { details: { code } });
    if (!fetchFn) throw err('NETWORK');
    let token;
    try { token = await user.getIdToken(); } catch (e) { throw err('NOT_MEMBER'); }
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = setTimeout(() => ctl && ctl.abort(), TIMEOUT_MS);
    let res, body = null;
    try {
      res = await fetchFn(`${base}/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ data: data || {} }), signal: ctl ? ctl.signal : undefined, credentials: 'omit' });
      try { body = await res.json(); } catch (e) { body = null; }
    } catch (e) { throw err('NETWORK'); } finally { clearTimeout(timer); }
    if (body && body.error) {                                     // details 整份帶出去（code、why 情況、a 對方名字；GDD 5.15.9）
      const d = body.error.details || {};
      throw Object.assign(err(d.code || 'INTERNAL'), { details: { ...d, code: d.code || 'INTERNAL' } });
    }
    if (!res.ok || !body) throw err(res.status === 404 ? 'NETWORK' : 'INTERNAL');
    return body.result;
  };
}

/**
 * o = { app（感謝牆的 Firebase app）, db（感謝牆資料庫）, user, uid（登入 uid）, meW（我的通訊錄編號 u_xxx）, emulator, gameDb?（測試用） }
 * 回傳車隊頁要用的全部資料與動作。
 */
export function createFslWall(o) {
  let gameDb = o.gameDb;
  if (!gameDb) {
    const ns = (o.emulator && EMULATOR.gameNs) || GAME_INSTANCE;   // 模擬器測試可以換 namespace（Functions 模擬器用 demo-fsl-game）
    gameDb = getDatabase(o.app, o.emulator ? `http://${EMULATOR.host}:${EMULATOR.dbPort}/?ns=${ns}` : `https://${GAME_INSTANCE}.${REGION}.firebasedatabase.app`);
    if (o.emulator) { try { connectDatabaseEmulator(gameDb, EMULATOR.host, EMULATOR.dbPort); } catch (e) { /* 已連過 */ } }
  }
  const watchIn = (db) => (path, cb) => onValue(ref(db, path), (s) => cb(s.val()), () => cb(null));
  const watchGame = o.watchGame || watchIn(gameDb);
  const watchWall = o.watchWall || watchIn(o.db);
  // 一次性讀取（車隊卡、現在在線的車手；GDD 5.19.8：開卡用 get，不整包監聽）。讀不到（權限、斷線）回 null，畫面照常
  const getWall = o.getWall || ((path) => get(ref(o.db, path)).then((s) => s.val()).catch(() => null));
  const call = o.call || makeCall(o);
  const client = createFslClient({ call, watch: watchGame, uid: o.uid });
  return {
    client, view: V, ERR_KEYS, hasUnread, inboxView, newRid,
    /** 畫面用：直接監聽遊戲資料庫、感謝牆資料庫的任一路徑（車隊頁 fsl-ui.js）；寫入只有 inbox 的「看過」與衡哥便條（規則只開這兩處） */
    watchGame, watchWall,
    markRead: o.markRead || ((id) => update(ref(gameDb), { [`inbox/${o.uid}/${id}/r`]: true })),
    setOb: o.setOb || ((k) => update(ref(gameDb), { [`mine/${o.uid}/ob/${k}`]: true })),
    /** 車隊榜狀態：{ state: 'open'|'paused'|'members' }（停損暫停、不到 20 人） */
    /** 車隊卡（C3）：fslcard/{通訊錄編號}（感謝牆資料庫；通訊錄 active 的同事讀得到，Functions 寫）。開卡時讀一次 */
    getCard: (w) => getWall(`fslcard/${w}`),
    /** 在線中：卡開著時才監聽「那一位」的 fslon/{w}（t 在 5 分鐘內＝在線；勿擾＝節點不存在）。不要整包監聽 fslon（5.19.8 第 2 條） */
    watchOn: (w, cb) => watchWall(`fslon/${w}`, cb),
    /** 車隊頁「現在在線的車手」：整包 fslon 讀一次（不監聽；畫面前景每 90 秒重讀、15 分鐘沒操作就停） */
    getOnline: () => getWall('fslon'),
    /** 今天可以約的板（遊戲資料庫 /avail，成員讀得到）：{ uid: { until, coop } } */
    watchAvail: (cb) => watchGame('avail', cb),
    watchBoardStatus: (cb) => watchWall('fslboard/status', (v) => cb(V.boardState(v))),
    /** 一張榜：period＝'all'（賽季進度）或 'yyyymm'；board＝prog｜gain｜pal｜lamp｜win。回傳排好的 [{u,n,v,rk,tie}]、0 的分隔線位置、我的位置 */
    watchBoard: (period, board, cb) => watchWall(`fslboard/${period}/${board}`, (rows) => {
      const ranked = V.rankBoard(rows || {});
      cb({ ranked, zeroFrom: V.zeroFrom(ranked), me: o.meW ? V.myPlace(ranked, o.meW) : null });
    }),
    /** 賽道燈（A1）：{ n 車隊一起跑了幾段, lit 亮了幾盞 }；感謝牆資料庫，通訊錄 active 的同事都讀得到（停損時也照常顯示） */
    watchLamp: (cb) => watchWall('fslboard/lamp', (v) => cb(v || { n: 0, lit: 0 })),
    /** 版頭「車隊」旁的小點：收件匣有沒有沒看過的邀請（加入車隊的人才有收件匣） */
    watchDot: (cb) => client.watchInbox((box) => cb(hasUnread(box))),
    tabs: V.BOARD_TABS,
    defaultMonth: () => V.defaultMonth(Date.now()),
  };
}
