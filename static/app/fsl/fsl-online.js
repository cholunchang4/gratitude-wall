// 「在線中」的寫入端（GDD 社交層 5.19.6；第一波 C 路第二輪，12-21）。純邏輯，不 import Firebase；呼叫端（遊戲前端）把寫入函式傳進來。
// 這支是給「遊戲前端」用的（感謝牆本身只讀 fslon），放在這裡和 fsl-client.js 一樣，遊戲外殼打包時複製一份。
// 規則（rules/build_rules.py 的 fslon）：本人寫、已登入且 Email 已驗證、fslcard/{w} 存在（成員）、t＝伺服器時間、同一人 2 秒內不能寫第二次、刪除永遠可以；s 只收 'on'。
//
// 呼叫端接法（示意）：
//   const r = ref(db, `fslon/${w}`);
//   const on = createOnlineWriter({
//     write: () => set(r, { t: serverTimestamp(), s: 'on' }),      // 只有 'on'；勿擾不是一個值，是「這個節點不存在」
//     beat:  () => update(r, { t: serverTimestamp() }),            // 心跳只更新 t
//     remove: () => remove(r),
//   });
//   onValue(ref(db, '.info/connected'), (s) => { if (s.val()) { onDisconnect(r).remove(); on.resend(); } });   // 斷線重連
//   document.addEventListener('visibilitychange', () => (document.hidden ? on.hide() : on.show()));
//   開勿擾：on.dnd(true)（2 秒內節點消失、之後不再寫）；關勿擾：on.dnd(false)。登出、清除紀錄、離開：on.stop()。
// 勿擾中重新整理、換分頁、換裝置：呼叫端先讀 /mine/{uid}/pf/dnd，是 true 就不要呼叫 show()。

export function createOnlineWriter({ write, beat, remove, now = () => Date.now(), setTimer = setTimeout, clearTimer = clearTimeout, minGap = 2500, heartbeat = 120_000, bgGrace = 60_000 }) {
  let last = -Infinity;        // 上次真的寫出去的時間（寫與心跳共用同一個 2 秒間隔）
  let visible = false, isDnd = false, stopped = false, present = false;   // present：自己認為節點現在存在
  let timer = null, hb = null, bg = null, wantWrite = false;

  const clr = (t) => { if (t) clearTimer(t); return null; };
  const swallow = (p) => Promise.resolve(p).catch(() => { /* 規則擋下（太快）或離線：下一次心跳或重連再送 */ });
  const live = () => visible && !isDnd && !stopped;

  function send() {
    timer = null;
    if (!live()) return;
    last = now();
    if (present && !wantWrite) swallow(beat()); else { swallow(write()); present = true; wantWrite = false; }
    armBeat();
  }
  function schedule() {
    if (timer) return;                                    // 已經排了：到時候送最新的
    const wait = Math.max(0, last + minGap - now());
    if (wait === 0) send(); else timer = setTimer(send, wait);
  }
  function armBeat() {
    hb = clr(hb);
    hb = setTimer(() => { hb = null; if (live()) schedule(); }, heartbeat);   // 每 120 秒心跳；感謝牆 5 分鐘內有 t 才算在線
  }
  function gone() {                                       // 節點刪掉（背景超過 60 秒、勿擾、停止）
    timer = clr(timer); hb = clr(hb); bg = clr(bg); wantWrite = false;
    if (!present) return Promise.resolve();
    present = false;
    return swallow(remove());
  }
  return {
    /** 分頁回到前景（或第一次開遊戲） */
    show() { visible = true; bg = clr(bg); if (!live()) return; if (!present) wantWrite = true; schedule(); },
    /** 分頁到背景：60 秒後刪掉；60 秒內回來就當沒事 */
    hide() { visible = false; if (bg || !present) return; bg = setTimer(() => { bg = null; if (!visible) gone(); }, bgGrace); },
    /** 勿擾開關：on＝立刻刪掉並停止（之後不再寫）；off＝回到前景時再寫 */
    dnd(on) { isDnd = !!on; if (isDnd) return gone(); if (visible && !stopped) { wantWrite = true; schedule(); } return Promise.resolve(); },
    /** 斷線重連後，節點可能被 onDisconnect 刪掉了：重寫 */
    resend() { present = false; if (live()) { wantWrite = true; schedule(); } },
    /** 登出、清除紀錄、離開：刪掉並永遠不再寫 */
    stop() { stopped = true; return gone(); },
    _state: () => ({ last, visible, isDnd, stopped, present, pending: !!timer }),
  };
}
