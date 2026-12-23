// 6.8 小螢的新年禮物 後台統計（「進行中活動」分頁；1/1～1/31 顯示，之後移到「已結束活動」）。
// 數字由 Cloud Functions bankAdmin { op: 'ny27_stats' }（限管理員）在伺服器算好回傳；只有數字，不列名單（GDD 第 10 節 21）。
// 欄名照文案 3.8（精確的字：「收到」＝開頁自動入帳就算，不等於本人看過禮盒）。
import { h } from './util.js';
import { kpi } from './views.js';
import { simpleBars } from './charts.js';

const TPE = 8 * 3_600_000, DAY = 86_400_000;
const pad = (n) => String(n).padStart(2, '0');
const mdhm = (ms) => { const d = new Date(ms + TPE); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
const ERR = {
  NOT_DEPLOYED: '伺服器功能還沒部署。',
  BAD_INPUT: '伺服器還是舊版，還沒有這個統計（要先部署新版 bankAdmin）。',
  NOT_ADMIN: '這個帳號不是管理員，讀不到統計。',
  NOT_MEMBER: '登入狀態失效，請重新整理頁面再登入一次。',
  UNAUTH: '登入狀態失效，請重新整理頁面再登入一次。',
  TIMEOUT: '伺服器太久沒有回應，請稍後按「重新整理」再試一次。',
};
const errText = (e) => ERR[e && e.code] || '讀不到資料（網路或伺服器忙碌），請稍後按「重新整理」再試一次。';

/** 1/1～1/10 每天一格（沒有資料的日子補 0）；key＝YYYY-MM-DD（台灣日） */
export function dayRows(per, start, end) {
  const out = [];
  for (let t = start; t <= end; t += DAY) {
    const d = new Date(t + TPE), key = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    out.push({ key, label: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`, v: Number((per || {})[key]) || 0 });
  }
  return out;
}

/** o = { container, call(name, data), now(), K（fb/constants.js 的 K）, onStats(text) } */
export function mountNy27Admin(o) {
  const ev = o.K && o.K.BANK && o.K.BANK.events && o.K.BANK.events.ny27;
  const box = h('section', { class: 'card ny27-admin', id: 'ny27Admin', 'aria-labelledby': 'ny27AdminTitle' });
  o.container.append(box);
  const S = { st: null, err: '', busy: false };

  function phaseLine(now) {
    if (!ev) return '';
    if (now < ev.start) return '1/1 00:00 開始（跨年那一刻的在場紀錄 12/31 23:59:30 起就會有數字）';
    if (now <= ev.end) return '1/1～1/10 開頁自動收到；初光到 1/31 都能用';
    return '1/10 23:59 已收起來（數字不再增加；初光到 1/31 都能用）';
  }
  function render() {
    const st = S.st, now = o.now();
    const head = h('div', { class: 'card-head' },
      h('div', null, h('h3', { id: 'ny27AdminTitle' }, '小螢的新年禮物'), h('p', { class: 'sub' }, phaseLine(now)),
        h('p', { class: 'hint', id: 'ny27Note' }, '只有數字，不列名單。要查個別同事，請用「查帳」。')),
      h('div', { class: 'split' },
        h('span', { class: 'hint', id: 'ny27Updated', role: 'status' }, S.busy ? '讀取中…' : st ? `最後更新 ${mdhm(st.at)}` : ''),
        h('button', { type: 'button', class: 'btn btn-sm', id: 'ny27Refresh', disabled: S.busy, onclick: () => refresh() }, '重新整理')));
    const err = S.err ? h('div', { class: 'banner banner-bad', role: 'alert', id: 'ny27Error' }, S.err, st ? ' 下方是上一次讀到的資料。' : '') : null;
    if (!st) { box.replaceChildren(...[head, err, S.err ? null : h('p', { class: 'sub' }, '讀取中…')].filter(Boolean)); return; }
    const notYet = Math.max(0, st.roster - st.received);
    const kpis = h('div', { class: 'grid grid-kpi', id: 'ny27Kpis' },
      kpi('已收到禮物', `${st.received}／${st.roster}`, `還沒收到 ${notYet} 人（開頁就自動收到，按「先放著」的人也算）`, { id: 'ny27KpiGot', unit: '人', key: true, value: st.received }),
      kpi('跨年那一刻在場', st.present, `在場紀念已送達 ${st.together} 人`, { id: 'ny27KpiPresent', unit: '人' }),
      kpi('「2027 第一張」印記', st.stamps, `轉移 ${st.moves} 次（1/10 前刪掉第一張，換到剩下最早的那張）`, { id: 'ny27KpiStamps', unit: '枚' }),
      kpi('初光已用', st.dawnUsed, '帶著初光光效、還在牆上的卡', { id: 'ny27KpiDawn', unit: '張' }));
    const rows = ev ? dayRows(st.perDay, ev.start, ev.end) : [], rows2 = ev ? dayRows(st.stampsPerDay, ev.start, ev.end) : [];
    const trend = h('div', { class: 'grid grid-2', id: 'ny27Trend' },
      simpleBars('每天新收到', rows.map(x => ({ label: x.label, v: x.v, tip: `${x.label} 新收到 ${x.v} 人` })), { id: 'ny27ChartGot', foot: '' }),
      simpleBars('每天新增印記', rows2.map(x => ({ label: x.label, v: x.v, tip: `${x.label} 新增印記 ${x.v} 枚` })), { id: 'ny27ChartStamps', foot: '', color: '#b42318' }));
    box.replaceChildren(...[head, err, kpis, trend].filter(Boolean));
  }
  async function refresh() {
    if (S.busy) return;
    S.busy = true; S.err = ''; render();
    try {
      const r = await o.call('bankAdmin', { op: 'ny27_stats' });
      S.st = r; S.err = '';
      if (o.onStats) o.onStats(`已收到 ${r.received} 人`);
    } catch (e) { S.err = errText(e); }
    finally { S.busy = false; render(); }
  }
  render(); refresh();
  return { refresh, state: () => S };
}
