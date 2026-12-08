// 6.6.5 後台「進行中活動」→「年度稱號」：公開某一年的稱號（派對當下按一次）、新增／撤銷稱號、看目前所有稱號。
// 只有管理員能寫（database.rules.json）；每個操作都留一筆操作紀錄（audit）。同事要等「公開」之後才讀得到那一年的稱號。
// 資料：ytpub/{年}＝公開時間；yt/{年}/{通訊錄編號}/{key}＝{ n, at, by }；ytp/{通訊錄編號}＝本人偏好（off、主稱號）
import { h, toast, actionModal } from './util.js';
import { ref, onValue, update } from '../vendor/firebase-sdk.js';
import { auditEntry } from '../app/fb/writes.js';
import * as TL from '../app/fb/titles-logic.js';
import { K } from '../app/fb/constants.js';

const TS = { '.sv': 'timestamp' };
const TPE = 8 * 3_600_000;
const pad = (n) => String(n).padStart(2, '0');
const ymdhm = (ms) => { const d = new Date(ms + TPE); return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };

/** o = { container, db, meId, now(), onStats(text) } */
export function mountTitlesAdmin(o) {
  const S = { people: null, yt: null, pub: null, ytp: {}, err: '' };
  const box = h('section', { class: 'card yt-admin', id: 'ytAdmin', 'aria-labelledby': 'ytAdminTitle' });
  o.container.append(box);
  const fail = (what) => (e) => { console.error('[yt-admin]', what, e); S.err = `讀不到${what}（${(e && e.code) || '連線問題'}），請重新整理頁面。`; render(); };
  onValue(ref(o.db, 'people'), (s) => { S.people = s.val() || {}; render(); }, fail('通訊錄'));
  onValue(ref(o.db, 'yt'), (s) => { S.yt = s.val() || {}; render(); }, fail('稱號資料'));
  onValue(ref(o.db, 'ytpub'), (s) => { S.pub = s.val() || {}; render(); }, fail('公開狀態'));
  onValue(ref(o.db, 'ytp'), (s) => { S.ytp = s.val() || {}; render(); }, () => {});

  const nameOf = (u) => (S.people && S.people[u] && S.people[u].n) || u;
  const actor = () => o.meId || 'admin';
  const year = () => TL.tpeYear(o.now());

  function allTitles() {
    const out = [];
    for (const [y, byUid] of Object.entries(S.yt || {})) for (const uid of Object.keys(byUid || {}))
      for (const t of TL.titlesOf(uid, { [y]: byUid })) out.push({ ...t, uid });
    return out.sort((a, b) => b.y.localeCompare(a.y) || (a.at - b.at) || nameOf(a.uid).localeCompare(nameOf(b.uid), 'zh-Hant'));
  }
  function years() {
    const ys = new Set([year(), ...Object.keys(S.yt || {}), ...Object.keys(S.pub || {})]);
    return [...ys].filter(y => TL.YEAR_RE.test(y)).sort().reverse();
  }

  async function write(up, action, targetId, detail) {
    const [k, v] = auditEntry(Date.now(), { actor: actor(), action, targetType: 'yt', targetId, detail });
    await update(ref(o.db), { ...up, [k]: v });
  }

  // ------------------------------------------------------------ 公開／取消公開
  async function publish(y) {
    const n = allTitles().filter(t => t.y === y).length;
    const r = await actionModal({ title: `公開 ${y} 年度稱號？`, danger: false, confirmText: `公開 ${y} 稱號`,
      body: h('div', null, h('p', null, `按下後，所有同事馬上就會在卡片作者名旁和使用說明書看到 ${y} 年的 ${n} 個稱號（開著的頁面也會即時亮起）。`),
        n ? null : h('p', { class: 'banner banner-warn' }, `${y} 年還沒有任何稱號，公開後同事也看不到東西。`)),
      run: () => write({ [`ytpub/${y}`]: TS }, 'admin.yt.publish', y, { y, count: n }) });
    if (r.ok) toast(`${y} 年度稱號已公開`);
  }
  async function unpublish(y) {
    const r = await actionModal({ title: `取消公開 ${y} 年度稱號？`, confirmText: '取消公開',
      body: h('p', null, '同事會立刻看不到這一年的稱號（資料保留，之後可以再公開）。只有按錯時才需要用。'),
      run: () => write({ [`ytpub/${y}`]: null }, 'admin.yt.unpublish', y, { y }) });
    if (r.ok) toast(`已取消公開 ${y} 年度稱號`);
  }

  // ------------------------------------------------------------ 新增
  async function add(form) {
    const y = form.y.value, k = form.k.value, uid = form.u.value;
    const reason = form.reason.value.trim().slice(0, (K.YEAR_TITLES && K.YEAR_TITLES.note_max) || 100);
    const c = TL.catalogOf(k);
    const err = !TL.YEAR_RE.test(y) ? '年份格式不對（例如 2026）。' : !c ? '請選稱號。' : !uid ? '請選同事。'
      : '';
    if (err) { toast(err, true); return; }
    const exists = (u) => !!(S.yt && S.yt[y] && S.yt[y][u] && S.yt[y][u][k]);
    const who = [uid];
    const dup = who.filter(exists);
    if (dup.length) { toast(`${dup.map(nameOf).join('、')} 已經有 ${y} ${c.n}，不用重複新增。`, true); return; }
    const up = {};
    for (const u of who) up[`yt/${y}/${u}/${k}`] = { n: c.n, at: TS, by: actor() };
    const pubNote = S.pub && S.pub[y] ? `${y} 年已經公開，同事會馬上看到。` : `${y} 年還沒公開，同事要等你按「公開」才看得到。`;
    const r = await actionModal({ title: `頒發「${y} ${c.n}」？`, danger: false, confirmText: '頒發',
      body: h('div', null, h('p', null, `給：${who.map(nameOf).join('、')}`), h('p', { class: 'sub' }, pubNote)),
      run: () => write(up, 'admin.yt.add', who.join(','), { y, k, n: c.n, uids: who, reason: reason || undefined }) });
    if (r.ok) { toast('已頒發'); form.reason.value = ''; }
  }

  // ------------------------------------------------------------ 撤銷
  async function revoke(t) {
    const r = await actionModal({ title: `撤銷 ${nameOf(t.uid)} 的「${t.y} ${t.n}」？`, confirmText: '撤銷稱號',
      body: h('p', null, '撤銷後同事馬上看不到這個稱號（會留下操作紀錄）。'),
      input: { label: '原因（選填）', placeholder: '可以空白', minLength: -1, maxlength: 100, multiline: false },   // util.actionModal 的 minLength 0 會被當成 1，-1＝可以空白
      run: (reason) => write({ [`yt/${t.y}/${t.uid}/${t.k}`]: null }, 'admin.yt.revoke', t.uid, { y: t.y, k: t.k, n: t.n, reason: reason || undefined }) });
    if (r.ok) toast('已撤銷');
  }

  // ------------------------------------------------------------ 新增表單（只在通訊錄變了才重建選單，其他資料變動不會清掉正在填的內容）
  let F = null;
  function formBox() {
    if (F && F.people === S.people) return F.box;
    const keep = F ? { y: F.form.y.value, k: F.form.k.value, u: F.form.u.value, reason: F.form.reason.value, open: F.box.open } : null;
    const active = Object.entries(S.people).filter(([, p]) => p && p.s === 'active').sort((a, b) => String(a[1].n).localeCompare(String(b[1].n), 'zh-Hant'));
    const dupNames = new Set(), seenN = new Set();
    for (const [, p] of active) { if (seenN.has(p.n)) dupNames.add(p.n); seenN.add(p.n); }
    const personSel = (id) => h('select', { name: id, id: `ytF-${id}` },
      h('option', { value: '' }, '選同事'),
      active.map(([u, p]) => h('option', { value: u }, dupNames.has(p.n) ? `${p.n}（${u}）` : p.n)));   // 同名的人加編號，避免選錯
    const kSel = h('select', { name: 'k', id: 'ytF-k' }, TL.catalog().map(c => h('option', { value: c.k }, `${c.n}（${c.award}）`)));
    const form = h('form', { class: 'yt-form', id: 'ytForm', onsubmit: (e) => { e.preventDefault(); add(form); } },
      h('label', { class: 'field', for: 'ytF-y' }, '年份'), h('input', { type: 'text', name: 'y', id: 'ytF-y', inputmode: 'numeric', maxlength: 4, value: year() }),
      h('label', { class: 'field', for: 'ytF-k' }, '稱號（括號是台上的獎名）'), kSel,
      h('label', { class: 'field', for: 'ytF-u' }, '同事'), personSel('u'),
      h('label', { class: 'field', for: 'ytF-reason' }, '原因（選填，只記在操作紀錄）'),
      h('input', { type: 'text', name: 'reason', id: 'ytF-reason', maxlength: 100, placeholder: '例如：2026 Year-end Party 頒獎' }),
      h('div', { class: 'yt-form-act' }, h('button', { type: 'submit', class: 'btn btn-primary', id: 'ytAdd' }, '頒發稱號')));
    const box = h('details', { class: 'yt-add', id: 'ytAddBox' }, h('summary', null, '頒發新稱號'), form);
    if (keep) { for (const k of ['y', 'k', 'u', 'reason']) form[k].value = keep[k]; box.open = keep.open; }
    else box.open = !allTitles().length;
    F = { people: S.people, form, box };
    return box;
  }

  // ------------------------------------------------------------ 畫面
  function render() {
    const head = h('div', { class: 'card-head' }, h('div', null, h('h3', { id: 'ytAdminTitle' }, '年度稱號'),
      h('p', { class: 'sub' }, '頒給同事的永久稱號（標年份），掛在具名卡左上角、清單和使用說明書；匿名卡不顯示。同事要等你按「公開」才看得到那一年的稱號。')));
    if (S.err) { box.replaceChildren(head, h('div', { class: 'banner banner-bad', role: 'alert', id: 'ytErr' }, S.err)); return; }
    if (!S.people || !S.yt || !S.pub) { box.replaceChildren(head, h('p', { class: 'sub' }, '讀取中…')); return; }
    const all = allTitles();
    const ys = years();
    // 公開狀態（每一年一列；今年放最上面、大按鈕，手機也好按）
    const pubRows = ys.map(y => {
      const at = Number(S.pub[y]) || 0, n = all.filter(t => t.y === y).length;
      return h('div', { class: `yt-pub${at ? ' is-on' : ''}`, id: `ytPub-${y}` },
        h('div', { class: 'yt-pub-txt' }, h('b', null, `${y} 年度稱號`), h('span', null, at ? `已公開（${ymdhm(at)}），共 ${n} 個` : `尚未公開，同事看不到。目前 ${n} 個`)),
        at ? h('button', { type: 'button', class: 'btn btn-sm btn-ghost-danger', id: `ytUnpub-${y}`, onclick: () => unpublish(y) }, '取消公開')
          : h('button', { type: 'button', class: 'btn btn-primary btn-lg', id: `ytPubBtn-${y}`, onclick: () => publish(y) }, `公開 ${y} 稱號`));
    });
    const addBox = formBox();
    // 目前所有稱號
    const rows = all.map(t => {
      const p = S.ytp[t.uid] || {};
      const main = TL.mainOf(t.uid, S.yt, S.ytp);
      const notes = [p.off ? '本人隱藏中' : '', main && main.y === t.y && main.k === t.k && TL.titlesOf(t.uid, S.yt).length > 1 ? '主稱號' : ''].filter(Boolean).join('、');
      return h('tr', { 'data-yt': `${t.y}/${t.uid}/${t.k}` },
        h('td', { class: 'nowrap' }, t.y), h('td', null, nameOf(t.uid)), h('td', { class: 'nowrap' }, t.n),
        h('td', { class: 'nowrap' }, t.at ? ymdhm(t.at) : ''), h('td', null, notes),
        h('td', null, h('button', { type: 'button', class: 'btn btn-sm btn-ghost-danger', onclick: () => revoke(t) }, '撤銷')));
    });
    const table = all.length ? h('div', { class: 'table-wrap' }, h('table', { id: 'ytTable' },
      h('thead', null, h('tr', null, ['年份', '同事', '稱號', '頒發時間', '狀態', ''].map(x => h('th', null, x)))), h('tbody', null, rows)))
      : h('p', { class: 'sub', id: 'ytNone' }, '還沒有任何稱號。');
    box.replaceChildren(head, h('div', { class: 'yt-pubs' }, pubRows),
      addBox,
      h('h4', null, `目前所有稱號（${all.length}）`), table);
    const cur = ys[0];
    if (o.onStats) o.onStats(S.pub[cur] ? `${cur} 已公開` : `${cur} 尚未公開，${all.filter(t => t.y === cur).length} 個`);
  }
  render();
  return { render };
}
