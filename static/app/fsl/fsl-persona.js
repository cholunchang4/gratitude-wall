// 16 人設（車隊卡用）。名稱、小字、代表色照遊戲 app-v5/data/avatars.json（美術總監 r3、卓倫 12-17 採用；2026-12-17 版）。
// 圖：art/persona/player-<代號>-driver.svg（車手版，240×280；頭像只框臉：x 30～210、y 20～200）。
// `lk`（fslcard.lk）＝人設代號，和遊戲 pub.lk 同一格式；舊存檔的數字 1～6 照 legacy_map 換成代號。
// 感謝牆只在「車隊卡」用人設；感謝牆自己的頭像（照片、姓名縮寫）不動。
export const PERSONA = Object.freeze({
  boss: { name: '霸道總裁', tag: '這圈，我買單。', sig: '#C9A227' },
  princess: { name: '傲嬌公主', tag: '才、才不是為你跑的！', sig: '#E37C9B' },
  scholar: { name: '斯文書生', tag: '先讓我查一下資料。', sig: '#5B8DB8' },
  muscle: { name: '健身狂人', tag: '重的交給我，你顧彎道。', sig: '#D9534F' },
  yujie: { name: '國民御姐', tag: '交給姐，穩的。', sig: '#B8475A' },
  genki: { name: '元氣少女', tag: '衝啊！今天也滿電！', sig: '#3FA7D6' },
  warm: { name: '鄰家暖男', tag: '累了嗎？先喝口水。', sig: '#6FAF7A' },
  nerd: { name: '知性學霸', tag: '數據說了算。', sig: '#7B6CD9' },
  uncle: { name: '型男大叔', tag: '這彎我熟，跟緊。', sig: '#C8743C' },
  cool: { name: '冷酷高手', tag: '……嗯，跟上。', sig: '#6E7BFF' },
  artsy: { name: '慢活文青', tag: '咖啡和底片都要。', sig: '#9E3B3B' },
  jock: { name: '熱血運動員', tag: '再一圈！燃起來！', sig: '#E24B4B' },
  gamer: { name: '電競玩家', tag: '反應速度 0.2 秒。', sig: '#3DBE8B' },
  ironlady: { name: '優雅指揮官', tag: '路線看清楚，出發。', sig: '#C23B4E' },
  auntie: { name: '溫柔大姐', tag: '吃飽沒？先吃再跑。', sig: '#D98AA6' },
  mystery: { name: '神秘酷帥', tag: '名字？叫我 X 就好。', sig: '#8C6BD9' },
});
export const PERSONA_DEFAULT = 'warm';
export const LEGACY = Object.freeze({ 1: 'scholar', 2: 'artsy', 3: 'warm', 4: 'jock', 5: 'yujie', 6: 'ironlady' });
/** lk → 人設代號；認不得的回 null（畫面改用姓名縮寫色塊，不亂猜） */
export function personaOf(lk) {
  if (lk == null || lk === '') return null;
  if (typeof lk === 'string' && Object.prototype.hasOwnProperty.call(PERSONA, lk)) return lk;
  const n = Number(lk);
  return Number.isInteger(n) && LEGACY[n] ? LEGACY[n] : null;
}
