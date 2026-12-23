// 6.8 小螢的新年禮物：禮盒、版頭小禮盒、在場徽章大圖、初光小圖示（美術總監 design/新年禮物/art.js 原樣搬過來）
export const GIFT_BOX = (id) => `<svg class="bx" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="bxBody${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7e6"/><stop offset="1" stop-color="#f3d7a6"/></linearGradient>
    <linearGradient id="bxLid${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f7e2bb"/></linearGradient>
    <linearGradient id="bxRib${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e0901f"/><stop offset=".5" stop-color="#f7bd4c"/><stop offset="1" stop-color="#d9861a"/></linearGradient>
  </defs>
  <ellipse cx="60" cy="110" rx="40" ry="5" fill="#000" opacity=".28"/>
  <g class="bx-body">
    <rect x="22" y="54" width="76" height="54" rx="6" fill="url(#bxBody${id})" stroke="#c98a2c" stroke-width="1.6"/>
    <rect x="22" y="54" width="76" height="8" fill="#e6c48c" opacity=".55"/>
    <rect x="53.5" y="54" width="13" height="54" fill="url(#bxRib${id})"/>
  </g>
  <g class="bx-lid">
    <rect x="16" y="40" width="88" height="18" rx="5" fill="url(#bxLid${id})" stroke="#c98a2c" stroke-width="1.6"/>
    <rect x="53.5" y="40" width="13" height="18" fill="url(#bxRib${id})"/>
    <path d="M60 40c-5-11-21-15-23-6-2 7 12 8 23 6z" fill="#f2ac36" stroke="#b8741a" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M60 40c5-11 21-15 23-6 2 7-12 8-23 6z" fill="#f7bd4c" stroke="#b8741a" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M56 41l-7 11M64 41l7 11" stroke="#d9861a" stroke-width="4" stroke-linecap="round"/>
    <circle cx="60" cy="40" r="4.6" fill="#ffd86e" stroke="#b8741a" stroke-width="1.4"/>
    <path d="M94 30l1.6 3.6 3.6 1.6-3.6 1.6L94 40.4l-1.6-3.6-3.6-1.6 3.6-1.6z" fill="#eef6ff"/>
  </g>
</svg>`;
export const GIFT_ICON_CLOSED = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <rect x="4" y="11" width="16" height="10" rx="1.6" fill="#fff3dc" stroke="#ffd58a" stroke-width="1.3"/>
  <rect x="2.8" y="7.6" width="18.4" height="4.2" rx="1.3" fill="#fff8ea" stroke="#ffd58a" stroke-width="1.3"/>
  <path d="M12 7.6V21" stroke="#f0a43a" stroke-width="2.4"/>
  <path d="M12 7.4c-1.2-2.8-4.8-3.8-5.3-1.6-.4 1.7 3 1.9 5.3 1.6zM12 7.4c1.2-2.8 4.8-3.8 5.3-1.6.4 1.7-3 1.9-5.3 1.6z" fill="#ffc861" stroke="#ffd58a" stroke-width="1" stroke-linejoin="round"/>
</svg>`;
export const GIFT_ICON_OPEN = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <circle cx="12" cy="9.6" r="3.6" fill="#eef6ff" opacity=".9"/>
  <rect x="4" y="12" width="16" height="9" rx="1.6" fill="#fff3dc" stroke="#ffd58a" stroke-width="1.3"/>
  <path d="M12 12v9" stroke="#f0a43a" stroke-width="2.4"/>
  <g transform="rotate(-24 3.4 10.4)"><rect x="2.4" y="6.2" width="18" height="4.2" rx="1.3" fill="#fff8ea" stroke="#ffd58a" stroke-width="1.3"/><path d="M11.4 6.2v4.2" stroke="#f0a43a" stroke-width="2.4"/></g>
</svg>`;
export const BADGE_DAWN_L = (id) => `<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="bdSky${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141c4d"/><stop offset=".62" stop-color="#2a2a66"/><stop offset="1" stop-color="#4a2d5e"/></linearGradient>
    <radialGradient id="bdSun${id}" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#fff6dc"/><stop offset=".45" stop-color="#ffd27a"/><stop offset="1" stop-color="#f29a32"/></radialGradient>
  </defs>
  <circle cx="30" cy="30" r="28.6" fill="none" stroke="#f2f8ff" stroke-width="1.2" opacity=".8"/>
  <circle cx="30" cy="30" r="27" fill="url(#bdSky${id})" stroke="#ffd58a" stroke-width="3"/>
  <path d="M30 38L14 26M30 38L22 20M30 38L38 20M30 38L46 26" stroke="#ffd58a" stroke-width="1.4" stroke-linecap="round" opacity=".55"/>
  <path d="M5.8 38A25.5 25.5 0 0 0 54.2 38z" fill="#0e1440"/>
  <path d="M17 38a13 13 0 0 1 26 0z" fill="url(#bdSun${id})"/>
  <path d="M5 38.3h50" stroke="#ffd58a" stroke-width="2.6"/>
  <path d="M22 44h16M25 48.5h10" stroke="#ffd58a" stroke-width="1.6" stroke-linecap="round" opacity=".45"/>
  <circle cx="18" cy="17.5" r="2.6" fill="#f2f8ff" opacity=".85"/>
  <circle cx="30" cy="13" r="4" fill="#f2f8ff"/>
  <circle cx="42" cy="17.5" r="2.6" fill="#f2f8ff" opacity=".85"/>
</svg>`;
export const DAWN_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 9V5M7 11L4.6 8.6M17 11l2.4-2.4" stroke="#e0901f" stroke-width="2" stroke-linecap="round"/><path d="M6 17a6 6 0 0 1 12 0z" fill="#ffc35a"/><path d="M3 17.4h18" stroke="#e0901f" stroke-width="2.2" stroke-linecap="round"/><path d="M8 20.6h8" stroke="#86b8e6" stroke-width="2" stroke-linecap="round"/></svg>`;
