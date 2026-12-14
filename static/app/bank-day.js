// 6.7 省錢（卓倫 12-08 同意）：開站時的 bankOpen 每個登入身分、每台裝置、每個台灣日期成功一次就好。
// bankOpen 是冪等的（開戶、補發、補做「扣了款還沒放進抽屜」），同一天第二次以後幾乎都是空跑，卻占了 Functions 約 1/3 的 CPU。
// - 成功才記（localStorage：bank_open_day_<meId> ＝ 台灣日期序號）；失敗不記，下次開站照樣呼叫。
// - 換帳號（meId 不同）、跨日（台灣 00:00）、新同事第一次開站：沒有記錄 → 照樣呼叫。
// - 購買沒有順利回來（逾時、網路、伺服器錯誤）時 forget()：下次開站一定再呼叫一次 bankOpen，補做可能卡住的購買。
// - 無痕視窗等存不了 localStorage：每次照樣呼叫（＝6.6.5 以前的行為）。
// 星空（sky/sky-bank.js）和小舖（shop/shop-app.js、shop-api.js）共用同一個記錄。
const KEY = (uid) => `bank_open_day_${uid}`;
export const tpeDay = (ms) => Math.floor((Number(ms) + 8 * 3_600_000) / 86_400_000);

export function openedToday(uid, now) {
  if (!uid || !Number.isFinite(Number(now))) return false;
  try { return localStorage.getItem(KEY(uid)) === String(tpeDay(now)); } catch (e) { return false; }
}
export function markOpened(uid, now) {
  if (!uid || !Number.isFinite(Number(now))) return;
  try { localStorage.setItem(KEY(uid), String(tpeDay(now))); } catch (e) { /* 存不了：下次照樣呼叫 */ }
}
export function forgetOpened(uid) {
  if (!uid) return;
  try { localStorage.removeItem(KEY(uid)); } catch (e) { /* 略 */ }
}
