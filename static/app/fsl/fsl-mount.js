// 感謝牆「車隊」的開關（release-fsl，程式設計 22；fsl3 12-23 改）：app.js 只呼叫這一支。
// - fsl3（6.7.11）：要不要載入由 app.js 的 mountFslGated() 決定（試玩名單閘門 fslgate：開放時間到了、而且全員開放或自己在名單上）。
//   名單外、期間外：app.js 根本不 import 這支，畫面和 6.7.10 完全一樣。
// - 載入後：版頭入口只在「車隊有資料（fslboard）或自己是車隊成員」時出現。
// - 社交層開放日 K.BANK.game.start（常數檔）仍是光點入帳的開始日：之前車隊光點先排隊，畫面不寫光點數字（fsl-ui.js gameStart）。
// - 回退：fslgate/cfg 刪掉（或把自己拿出名單）＝重新整理後車隊整個不出現；規則和 Functions 也同時擋。
import { K } from '../fb/constants.js';

export function mountFsl(deps) {
  const g = K.BANK && K.BANK.game;
  const gameStart = Number(g && g.start) || 0;             // build_rules.py 已經轉成毫秒
  const st = { ui: null };
  (async () => {
    try {
      const [{ createFslWall }, { createFslUI }] = await Promise.all([import('./fsl-data.js'), import('./fsl-ui.js')]);
      const s = deps.session;
      const wall = createFslWall({ app: s.db.app, db: s.db, user: s.user, uid: s.user.uid, meW: s.meId, emulator: !!deps.emulator });
      st.ui = createFslUI({ ...deps, wall, uid: s.user.uid, meW: s.meId, gameStart,
        cssHref: new URL('./fsl-wall.css', import.meta.url).href, artBase: new URL('./art/', import.meta.url).href });
      if (deps.onReady) deps.onReady(st.ui);
    } catch (e) { console.error('[fsl] 車隊沒有載入，主牆照常運作', e); }
  })();
  return { get ui() { return st.ui; } };
}
