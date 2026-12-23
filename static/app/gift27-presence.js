// 6.8「2027 一起跨年」在場紀錄：跨年時間窗（12/31 23:59:30～00:01:00，伺服器時間）裡寫一筆 ny27p/{我}＝伺服器時間。
// - 只看時間，不依賴跨年動畫有沒有播（只看靜態、減少動態的人也算）。
// - 已經寫過（讀得到自己的 ny27p）就不再寫；規則只收一次、值必須等於伺服器 now、要在時間窗內，所以這裡寫錯也不會多算。
// - 時間窗開始後 0～8 秒抖動寫第一次；分頁回到前景、剛開頁時仍在窗內就補寫；失敗每 10 秒重試到時間窗結束，不顯示任何錯誤。
// app.js 在時間窗前 10 分鐘才動態載入這支（期間外不載入）。
import { ref, get, update, serverTimestamp } from '../vendor/firebase-sdk.js';
import { inWindow, presenceFireAt, isPresent, PRESENCE_RETRY_MS } from './gift27-logic.js';

export function startPresence({ db, meId, nowMs, cfg, rnd = Math.random, onDone = null }) {
  if (!db || !meId || !cfg) return { stop() {} };
  let done = false, busy = false, timer = 0, stopped = false;
  const path = `${cfg.path}/${meId}`;
  const finish = (v) => { if (done) return; done = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); if (onDone) try { onDone(v); } catch (e) { /* 略 */ } };

  async function write() {
    if (done || busy || stopped) return;
    if (!inWindow(nowMs(), cfg)) return;
    busy = true;
    try {
      await update(ref(db), { [path]: serverTimestamp() });
      finish(true);
    } catch (e) {
      // 被拒：可能已經寫過（另一個分頁）、或時間窗剛好過了。讀一次確認，沒有就 10 秒後再試（只在窗內）
      try { const s = await get(ref(db, path)); if (isPresent(s.val(), cfg)) { finish(true); return; } } catch (e2) { /* 讀不到就照樣重試 */ }
      if (!done && inWindow(nowMs() + PRESENCE_RETRY_MS, cfg)) arm(PRESENCE_RETRY_MS);
    } finally { busy = false; }
  }
  function arm(ms) { clearTimeout(timer); if (!stopped && !done) timer = setTimeout(tick, Math.max(0, ms)); }
  // 背景分頁的計時器可能被瀏覽器延後：每次醒來都重新算離寫入點還有多久（最多睡 30 秒）
  let fireAt = -1;
  function tick() {
    if (done || stopped) return;
    const now = nowMs();
    if (now >= cfg.to) { finish(false); return; }
    if (fireAt < 0) fireAt = presenceFireAt(now, cfg, rnd());
    if (now >= fireAt) { write(); return; }
    arm(Math.min(fireAt - now, 30000));
  }
  function onVis() { if (document.visibilityState === 'visible' && !done && inWindow(nowMs(), cfg)) write(); }
  document.addEventListener('visibilitychange', onVis);

  // 先看自己寫過沒（重新整理、第二個分頁）
  get(ref(db, path)).then((s) => { if (isPresent(s.val(), cfg)) finish(true); else tick(); }).catch(() => tick());
  return { stop() { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); }, get done() { return done; } };
}
