// 6.7「我的小燈盒」：純邏輯（不碰畫面、不碰 Firebase），前台 lightbox.js 和單元測試共用。
// 資料：fav/{我的 uid} ＝ 一個字串，收進來的 uid 用逗號分隔、依排序（GDD game-design/好友系統-v1.md 4.2）。
// 規則只擋格式與長度（rules/build_rules.py 的 fav 節點）；上限 30 由前端擋（這裡的 MAX）。

export const LB = Object.freeze({
  MAX: 30,                    // 卓倫 11/04 定
  ROOM_FROM: 25,              // 25 位起顯示「還放得下 N 盞」（GDD；小陳 11-20 定，常數）
  COMPOSE_MAX_DESKTOP: 8,     // 桌機撰寫區彈出框最多 8 位＋〔更多〕（小陳 11-20 定）
  STORE_MAX: 2000,            // 和規則的長度上限一致（rules/build_rules.py FAV_STORE_MAX）
  CHIPNOTE_TIMES: 3,          // 撰寫區第一次的提示：出現 3 次或點過名牌後不再顯示
});

export const UID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** 字串 → uid 陣列（壞掉的片段、重複的 uid 丟掉；不是字串就當作空的） */
export function parseFav(v) {
  if (typeof v !== 'string' || !v) return [];
  const out = [], seen = new Set();
  for (const raw of v.split(',')) {
    const u = raw.trim();
    if (!UID_RE.test(u) || seen.has(u)) continue;
    seen.add(u); out.push(u);
  }
  return out;
}

export const serializeFav = (list) => list.join(',');

/** 畫面上要顯示的人：在通訊錄（active）、不是自己。順序照存的順序 */
export function visibleOf(list, { meId, isActive }) {
  return list.filter(u => u !== meId && isActive(u));
}

/**
 * 存檔用的完整清單：畫面上的新順序在前，不顯示的人（離開通訊錄、或不知為何收了自己）原樣排在最後。
 * 超過規則長度時，從最後面的不顯示的人開始丟（畫面上的人一定保留）。
 */
export function mergeForSave(visibleNew, fullOld, { meId, isActive }) {
  const keep = new Set(visibleNew);
  const hidden = fullOld.filter(u => !keep.has(u) && !(u !== meId && isActive(u)));
  const out = [...visibleNew, ...hidden];
  while (serializeFav(out).length > LB.STORE_MAX && out.length > visibleNew.length) out.pop();
  return out;
}

/** 依人數決定小燈盒底部要顯示什麼：'empty' | 'few' | 'none' | 'room' | 'full' */
export function footOf(n) {
  if (n <= 0) return 'empty';
  if (n >= LB.MAX) return 'full';
  if (n >= LB.ROOM_FROM) return 'room';
  if (n <= 3) return 'few';
  return 'none';
}

/** 說明書更新小星：對方的說明書更新時間 t 比我上次打開他的說明書還新（沒有紀錄＝沒看過，有說明書就亮） */
export function hasNews(t, seenAt) {
  const tn = Number(t);
  if (!Number.isFinite(tn) || tn <= 0) return false;
  const s = Number(seenAt);
  return !(Number.isFinite(s) && s >= tn);
}

/** 「感謝誰」欄位 → 姓名陣列（和 app.js 一樣只用半形逗號分隔） */
export function receiverTokens(value) {
  return String(value || '').split(',').map(s => s.trim()).filter(Boolean);
}

/**
 * 點撰寫區名牌：已經在收件人裡就拿掉，不在就加進去。
 * multi＝已解鎖多人標記（Lv.5）。沒解鎖時直接換成這位（replaced 回傳被換掉的原收件人）。
 * 最後一段是還沒打完的名字（不在 validNames 裡、而且後面沒有逗號）時，當作打到一半，換成這位。
 */
export function pickReceiver(value, name, { multi, validNames }) {
  const raw = String(value || '');
  let t = receiverTokens(raw);
  if (t.includes(name)) {
    t = t.filter(x => x !== name);
    return { value: t.length ? t.join(', ') + (multi ? ', ' : '') : '', added: false, replaced: '' };
  }
  const last = t[t.length - 1];
  if (last && !/,\s*$/.test(raw) && validNames && !validNames.has(last)) t = t.slice(0, -1);
  if (!t.length) return { value: name + (multi ? ', ' : ''), added: true, replaced: '' };
  if (multi) return { value: [...t, name].join(', ') + ', ', added: true, replaced: '' };
  return { value: name, added: true, replaced: t.join(', ') };
}
