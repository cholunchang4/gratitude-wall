// 6.7.12 後台「進行中活動」→「認識彼此」最下面一小塊：送出前「冬夜小燈」提醒＋送出後小舖泡泡。
// 數字由 Cloud Functions bankAdmin { op: 'sn_stats' }（限管理員）在伺服器端加總好，只有上線以來的不記名總數：不列名字、不回 uid；人數少於 5 的格子顯示「人數太少」。
// 開關：settings/sn = { fx, shop }（只有管理員能寫；沒有這個值＝都開），同一次寫入加一筆 audit。不排程、不存趨勢快照。
import { h } from './util.js';
import { kpi } from './views.js';
import { ref, update, onValue } from '../vendor/firebase-sdk.js';
import { auditEntry } from '../app/fb/writes.js';

const TPE = 8 * 3_600_000;
const pad = (n) => String(n).padStart(2, '0');
const mdhm = (ms) => { const d = new Date(ms + TPE); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
const FEW = '人數太少';
/** 百分比（整數；分母 0 或格子被藏起來 → null） */
export const pctOf = (a, b) => (a && b && b.n > 0 ? Math.round((a.n / b.n) * 100) : null);
const show = (v) => (v == null ? FEW : `${v}%`);
const num = (c) => (c ? String(c.n) : FEW);
const times = (c) => (c ? `${c.n} 次` : FEW);

/** 回傳畫面要用的字（純函式，單元測試用） */
export function snView(r) {
  const N = (r && r.nudge) || {}, B = (r && r.bubble) || {};
  const shown = N.shown;
  return {
    shown: num(shown), shownPeople: shown ? `${shown.p} 人看過` : '',
    frost: show(pctOf(N.frost, shown)), pick: show(pctOf(N.pick, shown)), pickTpl: show(pctOf(N.pickTpl, N.pick)),
    direct: show(pctOf(N.direct, shown)), close: show(pctOf(N.close, shown)), optout: N.optout ? `${N.optout.p} 人` : FEW,
    abandon: show(pctOf(N.abandon, shown)), abandonN: N.abandon ? N.abandon.n : null,
    bub: times(B.shown), bubLow: times(B.low), bubClick: show(pctOf(B.click, B.shown)),
    buy7: B.buy7 ? `${B.buy7.p} 人` : FEW, buy7Pct: B.shown && B.buy7 ? show(Math.round((B.buy7.p / B.shown.p) * 100)) : FEW,
    high: (pctOf(N.abandon, shown) || 0) > 5,
  };
}

const ERR = {
  NOT_DEPLOYED: '伺服器功能還沒部署。',
  BAD_INPUT: '伺服器還是舊版，還沒有這個統計（要先部署新版 bankAdmin）。',
  NOT_ADMIN: '這個帳號不是管理員。',
  UNAUTH: '登入狀態失效，請重新整理頁面再登入一次。',
  TIMEOUT: '伺服器太久沒有回應，請稍後按「重新整理」再試一次。',
};
const errText = (e) => ERR[e && e.code] || '讀不到資料（網路或伺服器忙碌），請稍後按「重新整理」再試一次。';

/** o = { container, call, now(), db（可省略：省略時不顯示開關）, meId } */
export function mountSnAdmin(o) {
  const box = h('section', { class: 'card sn-admin', id: 'snAdmin', 'aria-labelledby': 'snAdminTitle' });
  o.container.append(box);
  const S = { r: null, err: '', busy: false, sw: null, swErr: '', swBusy: false };

  function toggles() {
    if (!o.db) return null;
    const cur = S.sw || {};
    const row = (k, label) => h('label', { class: 'sn-sw', id: `snSw-${k}` },
      h('input', { type: 'checkbox', checked: cur[k] !== false, disabled: S.swBusy || S.sw === null, onchange: (e) => setSw(k, e.target.checked) }), ' ', label);
    return h('div', { class: 'sn-sws', id: 'snSws' },
      row('fx', '送出前提醒（沒選模板也沒開光效時問一次）'), row('shop', '送出後小舖泡泡（沒買過的人）'),
      S.swErr ? h('div', { class: 'banner banner-bad', role: 'alert' }, S.swErr) : null,
      h('p', { class: 'sky-note' }, '關掉後，同事下一次按送出就不會再出現（不用上新版）。'));
  }
  async function setSw(k, on) {
    S.swBusy = true; S.swErr = ''; render();
    const next = { ...(S.sw || {}), [k]: !!on };
    try {
      const [ak, av] = auditEntry(Date.now(), { actor: o.meId || 'admin', action: 'admin.sn.settings', targetType: 'settings', targetId: 'sn', detail: { next } });
      await update(ref(o.db), { [`settings/sn/${k}`]: !!on, [ak]: av });
    } catch (e) { S.swErr = '開關沒有存成功（規則可能還沒部署），請稍後再試一次。'; }
    finally { S.swBusy = false; render(); }
  }
  if (o.db) {
    try { onValue(ref(o.db, 'settings/sn'), (s) => { const v = s.val(); S.sw = v && typeof v === 'object' ? v : {}; render(); }, () => { S.sw = {}; render(); }); }
    catch (e) { S.sw = {}; }
  }

  function render() {
    const r = S.r;
    const head = h('div', { class: 'card-head' },
      h('div', null, h('h3', { id: 'snAdminTitle' }, '送出前提醒・小舖泡泡'),
        h('p', { class: 'sub' }, '上線以來的總數（只有全公司匿名數字；人數少於 5 人的格子不顯示）')),
      h('div', { class: 'split' },
        h('span', { class: 'hint', id: 'snUpdated', role: 'status' }, S.busy ? '讀取中…' : r ? `最後更新 ${mdhm(r.at)}` : ''),
        h('button', { type: 'button', class: 'btn btn-sm', id: 'snRefresh', disabled: S.busy, onclick: () => refresh() }, '重新整理')));
    const err = S.err ? h('div', { class: 'banner banner-bad', role: 'alert', id: 'snError' }, S.err, r ? ' 下方是上一次讀到的資料。' : '') : null;
    if (!r) { box.replaceChildren(...[head, err, S.err ? null : h('p', { class: 'sub' }, '讀取中…'), toggles()].filter(Boolean)); return; }
    const v = snView(r);
    box.replaceChildren(...[head, err,
      h('div', { class: 'grid grid-kpi', id: 'snKpis' },
        kpi('送出前提醒出現', v.shown, [v.shownPeople || '有出現過的人還太少', v.shownPeople ? '（每人每天最多 1 次）' : ''], { id: 'snKpiShown' }),
        kpi('加上冬夜小燈', v.frost, '出現之後按「加上冬夜小燈送出」', { id: 'snKpiFrost', key: true }),
        kpi('放棄率', v.abandon, [v.abandonN != null ? `${v.abandonN} 次出現後沒有送出` : '', h('br'), '超過 5% 就該調整或關掉'], { id: 'snKpiAbandon', danger: v.high })),
      h('ul', { class: 'nd-more', id: 'snMore' },
        h('li', { id: 'snPick' }, `回去挑樣式：${v.pick}（其中真的換了模板送出：${v.pickTpl}）`),
        h('li', { id: 'snDirect' }, `直接送出：${v.direct}`),
        h('li', { id: 'snClose' }, `關掉（✕／Esc／點外面）：${v.close}`),
        h('li', { id: 'snOptout' }, `勾「不再提醒」：${v.optout}`)),
      h('h4', null, '小舖泡泡（送出後，沒買過的人）'),
      h('ul', { class: 'nd-more', id: 'snBub' },
        h('li', { id: 'snBubShown' }, `出現：${v.bub}（其中光點不夠版：${v.bubLow}）`),
        h('li', { id: 'snBubClick' }, `泡泡出現時進了小舖：${v.bubClick}`),
        h('li', { id: 'snBuy7' }, `泡泡出現後 7 天內第一次買：${v.buy7}（看過泡泡的人裡 ${v.buy7Pct}）`)),
      toggles(),
      h('p', { class: 'sky-note' }, '百分比的分母是「送出前提醒出現的次數」（泡泡是「泡泡出現的次數」）。放棄＝出現後沒有送出這張卡。數字從每個人自己的偏好加總，每人每格先截在合理上限再加。')].filter(Boolean));
  }

  async function refresh() {
    if (S.busy) return;
    S.busy = true; render();
    try { const r = await o.call('bankAdmin', { op: 'sn_stats' }); S.r = { ...r, at: Number(r.at) || o.now() }; S.err = ''; }
    catch (e) { S.err = errText(e); }
    finally { S.busy = false; render(); }
  }
  render();
  refresh();
  return { refresh, render, get stats() { return S.r; } };
}
