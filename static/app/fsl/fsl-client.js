// 車隊對練前端模組（遊戲與感謝牆共用；接入畫面前先放這裡，介面見 README.md）。
// 不 import Firebase SDK：由呼叫端把「呼叫 callable」「讀／監聽資料庫」的函式傳進來（遊戲外殼、感謝牆各自有自己打包的 SDK）。
// 這支會進公開外殼：**不能寫任何玩家看得到的句子**，畫面文字一律用內容包的 key（例如 ERR_KEYS）。

/** callable 錯誤代碼（error.details.code）→ 內容包文字 key（文字由遊戲設計師／P&C 定，放內容包 social.err.*） */
export const ERR_KEYS = Object.freeze({
  NOT_MEMBER: 'social.err.not_member', NOT_ELIGIBLE: 'social.err.not_eligible', NOT_INVITED: 'social.err.not_invited',
  WAIT_HOST: 'social.err.wait_host', TAKEN: 'social.err.taken', BUSY: 'social.err.busy', CAP: 'social.err.cap',
  CLOSED: 'social.err.closed', ALREADY: 'social.err.already', ORDER: 'social.err.order', NOT_STARTED: 'social.err.not_started',
  NOT_FINISHED: 'social.err.not_finished', NOT_FOUND: 'social.err.not_found', NOT_ENOUGH_QUESTIONS: 'social.err.no_questions',
  BAD_INPUT: 'social.err.bad_input', INTERNAL: 'social.err.retry', NETWORK: 'social.err.network',
});
export const errCode = (e) => (e && e.details && e.details.code) || (e && e.code === 'functions/unavailable' ? 'NETWORK' : 'INTERNAL');

/**
 * deps：
 *   call(name, data) → Promise<result>        例：(n, d) => httpsCallable(getFunctions(app, 'asia-southeast1'), n)(d).then((r) => r.data)
 *   watch(path, cb) → unsubscribe              監聽「遊戲資料庫」；cb(value 或 null)
 *   uid                                        目前登入的 uid
 * 所有動作都呼叫同一個 callable `fslApi`，資料帶 { op, ...參數 }（成本優化 12-21：共用執行個體、少冷啟動）。
 * op 對照舊入口：join＝fslJoin、clear＝fslClear、invite＝fslInvite、avail＝fslAvail、start＝fslStart、answer＝fslAnswer、
 * decline＝fslDecline、b2＝fslB2Result、review＝fslReview、weekly＝fslWeekly、note＝fslNote、kudo＝fslKudo。回傳與錯誤代碼都和舊入口一樣。
 * 失敗時丟出的錯誤有 .code（ERR_KEYS 的鍵）。
 */
export const FSL_API = 'fslApi';
export function createFslClient({ call, watch, uid }) {
  const run = async (op, data) => {
    try { return await call(FSL_API, { ...(data || {}), op }); }      // op 放最後：參數裡就算帶了 op 也蓋不掉
    catch (e) {
      const err = new Error(errCode(e)); err.code = errCode(e);
      const x = (e && e.details) || {};                       // 情況（GDD-社交層 5.15.9）：CAP 的 why（open／pc／pair_day／pair_7d／kudo）、pair_7d 的對方名字 a
      if (typeof x.why === 'string') err.why = x.why;
      if (typeof x.a === 'string') err.a = x.a;
      throw err;
    }
  };
  return {
    // ---- 社交身分（同意卡按「好，上場」時 join；設定頁「清除我的紀錄」時 clear）
    join: () => run('join'),
    clear: () => run('clear'),
    // ---- 對練
    /**
     * opts：{ mode: 'A'|'B1'|'B2'|'C', day?, game?, speed?, rk?: 'board'|'practice', to?: uid（不填＝公開邀請）, pc?: true（並肩邀請）, rid } → { cid, t1, dup? }
     * rid：同一次發起的代號（newRid() 產生，畫面在「出發」那一刻產生一次、重試時沿用）。重送同一個 rid 不會多建一張邀請。
     */
    invite: (opts) => run('invite', opts),
    /** 開始或接著跑；opts：{ big, sp（false＝只比過彎）, rk（'practice'＝被邀請的人改成只是練練） } → { q } 或 { game }（B2） */
    start: (cid, opts = {}) => run('start', { cid, ...opts }),
    /** 回答第 i 題（choice＝畫面上的選項位置） → { k, explain, review, done, q?（下一題）, result? } */
    answer: (cid, i, choice) => run('answer', { cid, i, choice }),
    decline: (cid) => run('decline', { cid }),
    /** A2 今天可以約（GDD-社交層 5.18）：opts＝{ period: 'today'|'3wd', coop?: 0|1 } 或 { off: true } → { ok, on, coop? } */
    avail: (opts) => run('avail', opts),
    /** B2 手感賽：門檻內局數 0～3 */
    b2Result: (cid, rounds) => run('b2', { cid, rounds }),
    /** 結果卡〔回去翻一下〕 → { paid: [{ key, a }] } */
    review: (cid) => run('review', { cid }),
    // ---- A 層（GDD v0.4 5.17）
    /** 這週的彎 → { cid, why: 1|2, day, q } 或 { done: true, k }；回答用 answer(cid, 0, choice) */
    weekly: () => run('weekly'),
    /** 賽後便條：k＝n1～n8，d＝第幾個彎（只有 n3、n8）。重送同一張回傳 { ok, dup: true } */
    note: (cid, k, d) => run('note', { cid, k, ...(d != null ? { d } : {}) }),
    /** 揮旗：eid＝動態或名牌牆上那件事的 id。重送回傳 { ok, dup: true } */
    kudo: (eid) => run('kudo', { eid }),
    // ---- 讀（都是即時監聽；回傳取消監聽的函式）
    watchMe: (cb) => watch(`members/${uid}`, (v) => cb(v === true)),
    watchAgg: (cb) => watch('agg', cb),
    watchPub: (cb) => watch('pub', cb),
    watchInbox: (cb) => watch(`inbox/${uid}`, cb),
    watchOpenInvites: (cb) => watch('chpub', cb),
    watchChallenge: (cid, cb) => watch(`ch/${cid}`, cb),
    watchResult: (cid, who, cb) => watch(`cha/${cid}/${who}`, cb),
    watchMyRuns: (cb) => watch(`my/${uid}/runs`, cb),
    /** 車隊動態（不顯示時間；最多畫 3 則，GDD 5.3.2） */
    watchFeed: (cb) => watch('feed', cb),
    /** 遊戲裡看車隊榜（社交成員）；感謝牆頁面改讀感謝牆資料庫的 fslboard（見 README） */
    watchBoard: (period, cb) => watch(`board/${period}`, cb),
    /** 賽道燈 { n, lit }（所有登入的人讀得到；GDD 建議每次進地圖讀一次，用 watch 也可以） */
    watchLamp: (cb) => watch('lamp', cb),
    watchNote: (cid, who, cb) => watch(`note/${cid}/${who}`, cb),
    watchKudos: (cb) => watch(`kudo/${uid}`, cb),
    watchWeek: (key, cb) => watch(`wk/${key}/${uid}`, cb),
    watchOnboarding: (cb) => watch(`mine/${uid}/ob`, cb),
  };
}

/** 發起的代號（重送冪等用）：畫面每一次「出發」產生一個，失敗重試時沿用同一個 */
export function newRid() {
  const a = new Uint8Array(12);
  (globalThis.crypto && globalThis.crypto.getRandomValues) ? globalThis.crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.floor(Math.random() * 256); });
  return 'r' + Array.from(a, (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
}

/** 收件匣有沒有沒看過的邀請（感謝牆版頭小點、遊戲大門信箱；不寫數字） */
export const hasUnread = (inbox) => Object.values(inbox || {}).some((m) => m && m.r === false);
/** 收件匣最多顯示 10 張（GDD 5.4），更舊的收起來 */
export function inboxView(inbox, max = 10) {
  const list = Object.entries(inbox || {}).map(([cid, m]) => ({ cid, ...m })).sort((a, b) => b.t - a.t);
  return { shown: list.slice(0, max), folded: list.slice(max) };
}
