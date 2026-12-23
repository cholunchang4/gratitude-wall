// 6.8 小螢的新年禮物：「2027 第一張」卡角印記（郵戳）。圖出自 design/新年禮物/art.js（美術總監 2026-12-22）。
// 純字串，不碰 DOM、不讀資料庫；只有卡片帶 fy（伺服器蓋的）而且是具名卡才畫。樣式在 gift27.css。
const TIP = '這是寫卡的人 2027 年寫的第一張具名感謝';
const ARIA = '2027 第一張：' + TIP;

export const STAMP_FULL = `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <circle cx="32" cy="32" r="29.6" fill="none" stroke="currentColor" stroke-width="2.6"/>
  <circle cx="32" cy="32" r="25.4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="2.4 2.1"/>
  <circle cx="3.6" cy="32" r="1.6" fill="currentColor"/><circle cx="60.4" cy="32" r="1.6" fill="currentColor"/>
  <text x="32" y="28.6" text-anchor="middle" font-size="15.5" font-weight="800" letter-spacing=".4" fill="currentColor" font-family="'Segoe UI','Noto Sans TC','Microsoft JhengHei',sans-serif">2027</text>
  <path d="M17.5 33.4h10.6M35.9 33.4h10.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M28.6 33.4a3.4 3.4 0 0 1 6.8 0z" fill="currentColor"/>
  <circle class="st27-hit" cx="32" cy="32" r="27.5" fill="none" stroke="transparent" stroke-width="9"><title>${TIP}</title></circle>
  <text x="32" y="47.4" text-anchor="middle" font-size="12.6" font-weight="800" letter-spacing=".6" fill="currentColor" font-family="'Noto Sans TC','Microsoft JhengHei','PingFang TC',sans-serif">第一張</text>
</svg>`;
export const STAMP_MINI = `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
  <circle cx="16" cy="16" r="14.4" fill="none" stroke="currentColor" stroke-width="2.2"/>
  <path d="M10.5 10.6a7.5 7.5 0 0 1 11 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  <circle class="st27-hit" cx="16" cy="16" r="14" fill="none" stroke="transparent" stroke-width="5"><title>${TIP}</title></circle>
  <text x="16" y="23.4" text-anchor="middle" font-size="13" font-weight="800" fill="currentColor" font-family="'Segoe UI','Noto Sans TC',sans-serif">27</text>
</svg>`;

// 只有具名卡、而且伺服器蓋了 fy=2027 才算（匿名卡就算資料裡有 fy 也不畫）
export function hasStamp(msg) { return !!msg && Number(msg.fy) === 2027 && !!msg.author && !msg.anonymous; }
// 卡片：放在 card-close-btn 前面
export function cardStampHtml(msg, isNew) {
    if (!hasStamp(msg)) return '';
    return `<span class="st27${isNew ? ' is-new' : ''}" role="img" aria-label="${ARIA}"><span class="st27-f">${STAMP_FULL}</span><span class="st27-m">${STAMP_MINI}</span></span>`;
}
// 放大卡：緊接在 card-date 後面的一行說明
export function cardNoteHtml(msg) { return hasStamp(msg) ? `<div class="st27-note">${TIP}</div>` : ''; }
// 清單模式：時間左邊的迷你章
export function listStampHtml(msg) { return hasStamp(msg) ? `<span class="st27-l" role="img" aria-label="${ARIA}">${STAMP_MINI}</span>` : ''; }
export function listAria(msg) { return hasStamp(msg) ? '，2027 第一張' : ''; }
export function toastHtml() { return `<span class="st27-l" aria-hidden="true">${STAMP_MINI}</span><span>蓋上了：你的 2027 第一張。</span>`; }
