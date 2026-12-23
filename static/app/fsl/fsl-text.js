// 感謝牆「車隊」頁的文字（release-fsl，程式設計 22）。
// 來源：推廣遊戲/社交層/GDD-社交層.md v0.4.1（5.4、5.5.4、5.7、5.11、5.12、5.15.9、5.17）、P&C審閱-社交層.md（畫面複查 V1～V6、名冊定稿句）、
//       design-v5/美術規格-社交層.md B、F 部（標「新句」的是美術總監補的、P&C 已看過）。
// 標「NEW-22」的是程式設計 22 實作時補的句子（規格沒寫到的情況），要送 P&C 看；其他照抄，不要自己改字。
// 這支只給感謝牆用（不是遊戲的公開外殼），所以可以放玩家看得到的句子。
// 第一波 C 路（12-20，程式設計）：加「車隊卡」(T.tc)、交誼廳參數（今天可以約、回到交誼廳）、答題對戰的新小字；標「★」的是 GDD v0.6 暫用句，
//   創意總監定稿後只換字（鍵不變）。舊地名（白板課、模擬器室）照交誼廳 4.4 C 換掉。
// 第一波 C 路第二輪（12-21，程式設計）：copy1220 定稿句（創意總監 12-20，tools/tests/fixtures/copy1220.tsv 是 96 列原表）搬入。
//   感謝牆畫面用得到的列在這裡（W／I／R／T／B／P1 系列）；同意卡、交誼廳、關於頁、推廣信等（C／D／L／M／S／P2～P9）是遊戲端的 social.json，不在這支。
//   單元測試 tools/tests/fsl-ui.test.mjs「copy1220 定稿句」逐列比對，改字請連同定稿表一起改。

export const MODE = Object.freeze({
  A: { name: '單圈對練', sub: '五個彎，只看過彎乾不乾淨，不拚手速。', invSub: '五個彎，只看過彎乾不乾淨' },   // copy1220 W1／I1（sub＝發起精靈小字；invSub＝邀請卡第二行，句尾由 T.invSub 補句號）
  C: { name: '並肩一圈', sub: '兩個人一起點亮五盞燈' },
  B1: { name: '技術檢查', sub: '規則題，跨好幾天' },
  B2: { name: '手感賽', sub: '一起玩一台機台（在遊戲裡跑）' },
});
/** 手感賽機台（GDD 5.6）；名稱照遊戲小遊戲 */
export const GAMES = Object.freeze({ pit: '進站分工', early: '早點講', spot: '找不同', wing: '換翼節奏', sweep: '清道夫' });

/** 複習連結（題庫 review_links 的 label；開遊戲 ?open=） */
export const REVIEW = Object.freeze({
  L1: { label: '第 1 課「五種講法」', game: 'lesson:L1' }, L2: { label: '第 2 課「先看事情」', game: 'lesson:L2' },
  L3: { label: '第 3 課「再看人」', game: 'lesson:L3' }, L4: { label: '第 4 課「最後微調」', game: 'lesson:L4' },
  L5: { label: '第 5 課「三條鐵則」', game: 'lesson:L5' },
  'R1-tune': { label: '練習：無線電對頻', game: 'drill:R1-tune' }, 'R1-monday': { label: '第 1 天的週一（紅旗）', game: 'monday:1' },
  'R2-gate': { label: '練習：閘門分類', game: 'drill:R2-gate' }, 'R3-slider': { label: '練習：落點滑桿', game: 'drill:R3-slider' },
  'R4-panel': { label: '練習：微調控制台', game: 'drill:R4-panel' }, 'R5-flip': { label: '練習：鐵則翻牌', game: 'drill:R5-flip' },
  'R5-walk': { label: '練習：走一次決策樹', game: 'drill:R5-walk' },
});

export const T = Object.freeze({
  // ---- 外框（B2）
  title: '車隊', titleSub: '一起跑《放手的那一圈》的同事', close: '關閉車隊',
  entry: '車隊', entryDot: '車隊，有新的對練邀請', tabDotSr: '，有新的對練邀請',
  tabs: { duel: '對練', board: '車隊榜', roster: '名冊' },
  loading: '讀取中',

  // ---- 開場（GDD 5.12）
  introH: '曙光競速的基地，最近多了一塊公告板。',
  introP1: '誰跑完了哪一天、誰和誰一起點亮了車隊燈，都貼在這裡；車隊榜上有每個人的名次。葉教練說，賽車從來不是一個人的事：你在第三個彎多想了一下，隔壁的車手可能剛好想通。',
  introP2: '找個同事，約一圈吧。不用同時上線，他有空的時候就會接著跑。',
  goDuel: '約一場對練', seeOpen: '看看公開邀請',
  lampLine: (n) => `賽道邊的燈，車隊已經點亮 ${n} 盞。`,

  // ---- 衡哥的便條（5.17.7）
  hnoteH: '衡哥的便條', hnoteP: '剛加入車隊？這三個地方，可以先逛逛：',
  hnote: ['到名冊看看，誰也在跑', '接一張公開邀請，或掛一張並肩邀請', '跑這週的彎'],
  hnoteAll: '都逛過了。接下來，想跑就跑。', hnoteHide: '收起來',

  // ---- 這週的彎（5.17.4）
  wkH: '這週的彎', wkP: '葉教練每週一會在白板上畫一個彎。不比誰快，這一週把它再走一次就好。', wkGo: '跑這個彎', wkWhy: '為什麼是這個彎？',
  wkWhy1: '從你最近兩週對練裡『再看一次』的彎挑出來的，只用來替你挑題。', wkWhy2: (d) => `這個彎來自第 ${d} 天，好一陣子沒碰了。`,
  wkDone: '這週的彎跑完了。下週一，白板上會換一個。', wkAgg: (n) => `這週，車隊裡有 ${n} 位同事跑了自己的彎。`,
  wkTop: (d) => `這週的彎・第 ${d} 天`, wkClean: '過彎乾淨。這個彎，你已經抓到了。', wkAgain: '這個彎，再看一次。',
  againEase: '很多人第一次也這樣選。',   // 12-23 P&C bank4 E：選錯時判定框的固定一句（說明第一句已經有「很正常／很自然／很常見」就不加，見 fsl-ui.js easeLine）

  // ---- 收件匣與邀請（5.4、5.12）
  inboxH: '給你的邀請', calm: '想跑就去，不想跑也沒關係，賽道一直都在。', count: (n) => `${n} 張`,
  invH: (a, d, m) => `${a} 想約你跑一圈：${d ? `第 ${d} 天・` : ''}${m}。`,
  invSub: (d, m) => (d ? `你們都跑過第 ${d} 天。${m}。` : `${m}。`),
  optSpeed: '只比過彎', optPractice: '只是練練', optWhy: '不用說理由', optWhy2: '不算進車隊榜和車隊卡，不用說理由', optSpeedWhy: '不比節奏，不用說理由',
  go: '上場', notNow: '這次先不要',
  invFine: (a) => `不想跑也沒關係。按「這次先不要」，邀請就收起來；${a} 那邊三個工作天後只會看到「這場沒有成局」，和沒看到邀請一樣。`,
  olderInv: '更早的邀請',   // NEW-22（規格 B3 第 5 點只寫「更早的邀請」摺疊）
  noInvH: '現在沒有給你的邀請。', noInvP: '想跑的時候，可以自己掛一張公開邀請。',
  openH: '公開邀請', openCount: '誰有空誰接', openTag: '公開邀請',
  pcH: (a, d) => `${a} 掛了一張並肩邀請：第 ${d} 天。`, pcSub: '兩個人一起點亮五盞車隊燈，不分先後。', pcGo: '一起跑這一圈', pcMark: '並肩',
  coach: '兩台車並肩，彎會看得比較清楚。',
  noOpen: '現在沒有公開邀請。',   // NEW-22
  mineH: '你約的', recH: '我的紀錄',
  waitH: (a, d, m) => `你約了 ${a}：${d ? `第 ${d} 天・` : ''}${m}`, waitOpenH: (d, m) => `你的公開邀請：${d ? `第 ${d} 天・` : ''}${m}`,   // waitOpenH：NEW-22
  waitP: (a) => `${a} 有空的時候就會跑。三個工作天內沒跑，這張邀請會自己收起來。`,
  waitOpenP: '公開邀請掛上了。有人接的時候就會接著跑。三個工作天內沒人接，這張邀請會自己收起來。',   // NEW-22（仿並肩邀請等待句）
  pcWaitH: (d) => `你的並肩邀請：第 ${d} 天`, pcWaitP: '並肩邀請掛上了。有人接的時候，就會一起點燈。三個工作天內沒人接，這張邀請會自己收起來。',
  nogame: '這場沒有成局。想跑的話，可以掛一張公開邀請。', pcNogame: '這張並肩邀請沒有成局。想跑的話，可以再掛一張，或跑這週的彎。',
  hangOpen: '掛一張公開邀請',
  doneH: (a, d, m) => `你和 ${a}：${d ? `第 ${d} 天・` : ''}${m}`, doneP: '兩個人都跑完了。', seeRes: '看結果卡',
  hostWaitH: (d, m) => `你的五個彎跑完了：${d ? `第 ${d} 天・` : ''}${m}`,   // NEW-22（發起人跑完、對手還在跑時的紀錄標題）
  voidP: '這一場沒有記錄。',
  gotNote: (a, s) => `${a} 貼了一張便條：『${s}』`,
  kudo1: (a, w) => `${a} 為你揮旗：${w}。`, kudo2: (a, b, w) => `${a} 和 ${b} 為你揮旗：${w}。`, kudoN: (a, b, n, w) => `${a}、${b} 和另外 ${n} 位同事為你揮旗：${w}。`,
  kudoWhat: { day: (d) => `跑完第 ${d} 天`, cup: '曙光盃衝線', lamp5: '並肩一圈五盞全亮' },
  someone: '一位車手',

  // ---- 發起精靈（5.12、B4、F2）
  steps: ['想和誰跑', '跑哪一種', '跑哪一天', '怎麼算'], stepsLabel: '約一場對練：四步',
  q1: '想和誰跑？', q2: '跑哪一種？', q3: '跑哪一天？', q3game: '跑哪一台機台？', q4: '怎麼算？', q4b: '要不要比節奏？',
  whoPub: '掛一張公開邀請', whoPubSub: '公開邀請，誰有空誰接，比較沒有壓力。', whoNamed: '指定同事', whoNamedSub: '從名冊挑一位加入車隊的同事',
  whoPc: '掛一張並肩邀請', whoPcSub: '找一位也跑過這一天的同事，一起點亮五盞車隊燈。誰有空誰接。',
  whoSearch: '找同事', whoNone: '名冊裡沒有這個名字。',   // whoNone：NEW-22
  pair7: (a) => `7 天內已經約過 ${a} 了，可以掛一張公開邀請。`,
  noCommon: '你們都跑完同一天以後，就可以約。',
  pcBusy: '同時只能掛 1 張並肩邀請；那張成局或收起來，就可以再掛。',
  dayBoth: '你們都跑過', dayNot: '要兩人都跑過', dayMine: '你跑過', dayNotMine: '跑完這天就能約',   // dayNot（設計稿原寫「還沒都跑到」，「還沒」是社交層禁用詞）、dayMine、dayNotMine：NEW-22
  dayNote: '只列你們兩個人都跑過的天。', dayNoteOpen: '只列你跑過的天。', gameNote: '要兩個人都玩過這台機台；沒玩過的話，車隊那邊會告訴你。',   // dayNoteOpen、gameNote：NEW-22
  rkBoard: '算進車隊榜', rkBoardSub: '先過線會算進車隊榜；這一場的先後，會記進你們兩個人的車隊卡。', rkPractice: '只是練練', rkPracticeSub: '不記先後，不算進車隊榜和車隊卡', rkNote: '被邀請的人可以改成只是練練。',   // rkBoardSub：P&C 可見範圍承諾 3-2（11-10）
  spOn: '比過彎，也比節奏', spOnSub: '兩個人都過彎乾淨時，快得明顯的一方拿到節奏', spOff: '只比過彎', spOffSub: '慢慢看，不比快慢',
  goLast: '先跑你的五個彎，跑完邀請就會送出去。', goLastPc: '先跑你的五個彎，跑完並肩邀請就會掛上公開邀請板。',
  goLastB2: '先跑你的 3 局，跑完邀請就會送出去。',
  cancel: '取消', back: '上一步', next: '下一步', depart: '出發',

  // ---- 作答（5.5.1、B5、V2）
  runK: (d, m, a) => `${d ? `第 ${d} 天・` : ''}${m}${a ? `｜和 ${a}` : ''}`,
  runPace: '這一場也比節奏', lapLabel: '五個彎', turnN: (i) => `第 ${i} 個彎`,
  turnDone: '，跑過了', turnNow: '，這個彎',
  keysSpeed: '按 1～5 直接選。', keysCalm: '按 1～5 直接選。慢慢看也沒關係。',
  clean: '過彎乾淨', again: '這個彎，再看一次', nextTurn: '下一個彎', seeResult: '看結果', backFleet: '回到車隊',
  pick: '選一個', sending: '送出中',   // sending：NEW-22（讀屏用）
  hostDone: '你的五個彎跑完了，邀請送出去了。對手跑完之後，結果會出現在這裡。',   // NEW-22
  hostDonePub: '你的五個彎跑完了，公開邀請掛上了。有人接著跑完，結果會出現在「我的紀錄」。',   // NEW-22
  b2Open: '手感賽在遊戲裡跑。',  b2Go: '到遊戲裡跑這一場',   // NEW-22

  // ---- 結果卡（5.5.4、5.7、F2）
  resWin: '這一圈，你<span class="fc-nobr">先過線</span>。', resTie: '兩台車<span class="fc-nobr">並排過線</span>。',
  resLose: (a) => `這一圈跑完了，${a} <span class="fc-nobr">先過線</span>。`, resPlain: '這一圈跑完了。',
  numsWin: (c, a, hc) => `你乾淨過了 ${c} 個彎，${a} ${hc} 個。`, numsTie: (c, a) => `你乾淨過了 ${c} 個彎，${a} 也是 ${c} 個。`,
  numsZero: '這一圈的五個彎，都值得回去再翻一下。',
  b2Nums: (c, a, hc) => `你在門檻內跑了 ${c} 局，${a} ${hc} 局。`,   // NEW-22（手感賽的數字行）
  paceMe: '節奏：你快一點', paceOpp: (a) => `節奏：${a} 快一點`, paceTie: '節奏：差不多',
  practice: '這一場是練練，不算進車隊榜和車隊卡。',   // ★ 5.20.5
  clean5: '五個彎都乾淨。想再練，遊戲室隨時開著。',
  reviewH: '這個彎，回去再翻一下', pin: '貼到便利貼牆',
  lampsH: (n) => (n >= 5 ? '五盞全亮。兩個人一起看，彎就順了。' : `五盞車隊燈，亮了 ${n} 盞。`),
  lampsLabel: (n) => `五盞車隊燈，亮了 ${n} 盞`, lampN: (i) => `第 ${i} 盞`, lampOff: '（還沒亮）',
  lampsReview: '還沒亮的那個彎，你們可以一起回去翻一下：',
  pcRes: (a) => `你和 ${a} 一起跑完了這一圈。`,
  glow: (n) => `光瓶亮起 ${n}。`, glowCap: '這個月對練的光點已經滿了，下個月再亮。',
  btnReview: '回去翻一下', btnAgain: '再約一場', btnNote: '貼一張便條', btnNoted: '已貼便條', btnThanks: (a) => `寫一張感謝卡給 ${a}`, btnBack: '回到車隊',
  voidH: '這一場沒有記錄。',
  resWait: (a) => `${a} 有空的時候就會跑。跑完之後，結果會出現在這裡。`,   // NEW-22（發起人打開「看結果卡」但對手還沒跑完）
  carsLabel: '兩台車過線的位置', you: '你',

  // ---- 便條（5.17.3）
  noteH: (a) => `貼一張便條給 ${a}`, noteP: (a) => `選一句就好。只有 ${a} 看得到。`, noteNo: '先不要', noteGo: '貼上', noteSent: '便條貼上了。',
  notes: { n1: '謝謝陪我跑這一圈。', n2: '下次換我約你。', n3: '第 {d} 個彎，我想了最久。', n4: '我回去翻了一下，順多了。', n5: '這一圈跑得很開心。',
    n6: '一起點燈的感覺不錯，再約。', n7: '我也還在練，一起加油。', n8: '改天聊聊第 {d} 個彎。' },
  noteTurn: '哪一個彎', noteLabel: '選一句便條',

  // ---- 車隊榜（5.11、B7）
  about: '這裡記的是一起跑《放手的那一圈》的同事：跑到哪、和誰一起跑過。月榜每月 1 號重新開始。',
  cheerCup: '本月剛衝線', cheerFirst: '這個月第一次對練', cheerMore: (n) => `…等 ${n} 位`,
  meT: '你的位置', meWith: (n) => `和你同一名次的還有 ${n} 位同事。`, meOut: '車隊榜只列出加入車隊的同事。',
  boards: { prog: '賽季進度', gain: '本月進步', pal: '本月一起跑過的同事', lamp: '本月並肩點燈', win: '本月先過線' },
  units: { prog: '格', gain: '格', pal: '位', lamp: '盞', win: '場' },
  boardsLabel: '五張車隊榜',
  period: (m, live) => `${m} 月・${live ? '進行中・' : ''}依數字由多到少`, periodAll: '賽季累計・依數字由多到少',   // periodAll：NEW-22
  search: '找名字', searchBoard: '在車隊榜找名字', searchRoster: '在車隊名冊找名字', searchNone: '榜上沒有這個名字。',   // searchNone：NEW-22
  rowsLabel: (b) => `${b}，從第 1 名開始`,
  rank: (r) => `第 ${r} 名`, tie: '（並列）', youTag: '（你）',
  zero: '以下並列，依姓名排列', zeroProg: '在起跑線上，依姓名排列',
  foot1: '月榜每月 1 號重新開始；賽季進度一直累計，另有本月進步。本月先過線：同一位對手每月算 1 場，每人最多算 12 場。',   // P&C 可見範圍承諾 3-1（11-10）：更新頻率只接在本月先過線這句，不另放單獨一句
  foot2a: '對車隊榜或對練有意見、覺得被催、被比較，或哪裡不舒服，可以直接寫信給', foot2b: '。這些信只用來調整遊戲，不會用在任何考核。', footContact: 'Empowerment 團隊',   // GDD 5.11.5 頁尾（卓倫 12-16）；信箱見 FEEDBACK_MAIL
  membersH: '車隊榜在 20 位同事加入後開放。', membersP: '對練、名冊照常可以用。',
  pausedH: '車隊榜暫停一下，我們正在調整。', pausedP: '你的進度、光點和對練紀錄都還在，對練照常可以約。',
  emptyBoard: '這張榜現在還是空的。',   // NEW-22（開放了但這個月還沒有任何一列：例如每月 1 號凌晨）

  // ---- 名冊（B8、P&C 名冊定稿句）
  rosterH: '車隊名冊', rosterCount: (n) => `依姓名排列・${n} 位`,
  plateDay: (d) => `跑到第 ${d} 天`, plateCup: '・曙光盃跑完了',
  hnCup: '曙光盃跑完了', hnLamp: '並肩一圈五盞全亮', hnFlag: '上個月車隊榜第 1 名',
  hnCupT: '完賽名牌', hnLampT: '並肩車隊燈', hnFlagT: '本月小旗',
  rosterNote: '名冊依姓名排列，不依進度排列。名牌右上的小格旗代表曙光盃跑完了，小燈代表並肩一圈五盞全亮，小旗代表上個月車隊榜第 1 名。',
  kudoBtn: '揮旗', kudoAria: (a) => `為 ${a} 揮旗`, kudoDone: (a) => `你為 ${a} 揮了旗。`,
  stickers: { first: '第一圈', pal5: '五位車友', pal10: '十位車友', pal20: '二十位車友', pacer: '並肩夥伴', asker: '先開口', wk4: '四週的彎', lamp: '點燈的那一季' },
  rosterEmpty: '名冊現在還是空的。',   // NEW-22
  rosterOutH: '名冊和車隊榜一起開放。', rosterOutP: '加入車隊的同事在 20 位以上、車隊榜開放時，這裡會列出他們的名字。',   // NEW-22（沒加入的人讀不到遊戲名冊，只能讀感謝牆的榜）

  // ---- 資料卡（B9）
  pcLine: (d) => `季前測試：跑到第 ${d} 天`,

  // ---- 狀態（B10、5.15.9）
  retry: '再試一次',
  busyH: '車隊這邊有點忙，等一下再試。', busyP: '剛才的操作可能沒有送出；再試一次，也不會重複送出。',
  netH: '網路好像斷了。', netP: '連回來以後會自動接上；跑到一半的彎，期限內回來可以接著跑。',
  lockH: '約對練要先加入車隊。', lockP: '加入車隊是在遊戲裡按的；不加入也能照常玩完整個遊戲，也看得到車隊榜。',
  taken: '這張公開邀請剛被別人接走了。', closedInv: '這張邀請已經收起來了。',

  // ---- 第一波 C 路（12-20）：交誼廳參數、今天可以約、答題對戰、車隊卡。「NEW-C」＝規格沒逐字寫到的句子，要送創意總監＋P&C 看
  availH: '今天可以約', availEmpty: '今天的板子是空的。掛一張並肩邀請，誰有空誰接。',   // 5.18.1（空板句）
  availCoop: '想並肩', availMore: '或從名冊找同事',   // availMore：NEW-C
  coopOnly: (a) => `${a} 這次想並肩一圈，所以這一場跑並肩一圈。`,   // NEW-C（只想並肩的人：精靈直接跳並肩一圈，不能選其他）
  invCard: '這一場會記進你們兩個人的車隊卡；不想記，可以改成「只是練練」。',   // copy1220 I2（只在算進車隊榜的邀請出現，放第三行）
  invRe: (a, d, m) => `${a} 想再比一圈：${d ? `第 ${d} 天・` : ''}${m}。`,   // copy1220 I3（再比一圈送來的邀請，ch.re 有值時取代 invH）
  btnLounge: '回到交誼廳', extLabel: '（會在新分頁打開）',
  openGone: '這張邀請已經收起來了。看看其他邀請，或自己掛一張。',   // NEW-C（從交誼廳點並肩卡過來，但那張已經被接走或收起來）

  // ---- 車隊卡（5.19；感謝牆資料卡「我的使用說明書」上方的車隊區）。copy1220 T1～T34、R1～R9、B1～B3
  tc: {
    head: '車隊卡・曙光競速', headSr: '車隊卡', online: '在線中', avail: '今天歡迎約',
    day: (d) => `季前測試：跑到第 ${d} 天`, cup: '曙光盃衝線了', n: (n) => `對練 ${n} 場`,
    warm: (k) => `暖胎中・${k}／5`, warmSub: (r) => `再跑 ${r} 場算進車隊卡的對練，就會亮出勝率。`,
    rate: (p) => `勝率 ${p}%`,
    rateSub: (m, w, t, l) => `最近 ${m} 場：${[w > 0 ? `${w} 先過線` : '', t > 0 ? `${t} 並排` : '', l > 0 ? `${l} 後過線` : ''].filter(Boolean).join('・')}`,   // 是 0 的那一項不寫
    rateLife: (wa) => `・生涯先過線 ${wa} 場`,
    /** 戰績小字切段（美術 7.2：每段不折行，只在「・」斷）。合起來＝rateSub＋rateLife，一字不差（單元測試比對） */
    rateSegs: (m, w, t, l, wa) => {
      const it = [w > 0 ? `${w} 先過線` : '', t > 0 ? `${t} 並排` : '', l > 0 ? `${l} 後過線` : ''].filter(Boolean);
      return [`最近 ${m} 場：${it[0] || ''}`, ...it.slice(1), ...(wa > 20 ? [`生涯先過線 ${wa} 場`] : [])];
    },
    streak: (s) => `連過 ${s}`, streakAria: (s) => `連續 ${s} 場先過線`,
    coop: (lit, pal) => [lit > 0 ? `並肩點燈 ${lit} 盞` : '', pal > 0 ? `一起跑過 ${pal} 位同事` : ''].filter(Boolean).join('・'),   // 某項 0 不寫
    recentAria: (list) => `最近 5 場：${list}`, recent: { W: '先過線', T: '並排', L: '後過線' },
    recentK: (n) => `最近 ${n} 場`,   // 近況 ▲●▽ 前看得到的標籤（美術 7.2；讀屏讀 recentAria，標籤 aria-hidden）
    duel: '約一場對練', noDay: (d, a) => `你跑完第 ${d} 天，就能約 ${a}。`, noDay0: '等你們都跑過同一天，就能約一場。',
    self: '這是同事看到的車隊卡。', selfGo: '到交誼廳',
    what: '這是什麼？', whatT: '車隊卡是什麼？',
    whatBody: (a) => [`${a} 在玩《放手的那一圈》，也加入了車隊。`, '卡上有進度、對練場次和勝率；勝率比的是手冊規則熟不熟，不是手速。', '遊戲每個人都能玩；跑到第 2 天，再自己決定要不要加入車隊。'],
    whatIcons: ['人設', '勝率', '交誼廳'], whatGo: '去看看遊戲', whatOk: '知道了',
    liveStrip: '現在在線的車手', liveSr: (n) => `${n} 位車手在線中`,
    tier: ['順彎', '急彎', '髮夾彎'],   // 過彎徽記三階（30／100／250 個乾淨的彎）
    badge: (i) => `過彎徽記・${['順彎', '急彎', '髮夾彎'][i - 1]}`, badgeAria: (i) => `過彎徽記第 ${i} 階：${['順彎', '急彎', '髮夾彎'][i - 1]}，共三階`,
    perfect: (n) => `完美一圈 ×${n}`, bestStreak: (n) => `最佳連過 ${n}`,
    honorCup: '完賽名牌：曙光盃跑完了', honorLamp: '並肩車隊燈：並肩一圈五盞全亮', honorFlag: '本月小旗：上個月車隊榜第 1 名',
    // 結果卡新增的兩行（5.20.5）
    resWarm: (k) => `已記進車隊卡：暖胎中・${k}／5。`, resWarmSub: '跑滿 5 場，就會亮出勝率。',
    resRate: (p, s) => `已記進車隊卡：勝率 ${p}%${s >= 3 ? `・連過 ${s}` : ''}。`,
    resBadge: (i) => `拿到過彎徽記：${['順彎', '急彎', '髮夾彎'][i - 1]}。`, resPerfect: '卡上多了一次完美一圈。',
  },
  // ---- 再比一圈（5.20.5；copy1220 R8、R9）
  rematch: '再比一圈', rematchSent: '邀請送出去了，先跑你的五個彎。',   // rematchSent：NEW-C
  glowSame: (a) => `和 ${a} 的光點最近亮過了，這一場不再亮；戰績照算。`,
});

/** 反映管道的收件信箱（GDD 5.11.5 頁尾；卓倫收、小陳整理）。畫面只顯示「Empowerment 團隊」 */
export const FEEDBACK_MAIL = 'cholun.chang@roche.com';

/** 錯誤代碼 → 句子（GDD 5.15.9；why＝伺服器 details.why 或畫面知道的情況：note／kudo／weekly／b2；a＝對方名字） */
const ERR = {
  NOT_MEMBER: { _: '約對練要先加入車隊；加入是在遊戲裡按的。不加入也能照常玩完整個遊戲。', roster: '車隊名冊目前只開給公司通訊錄上的同事；遊戲本身每個人都可以玩完。' },
  NOT_ELIGIBLE: { _: '這一場要兩個人都跑過同一天，才能一起跑。', b2: '這台機台要兩個人都玩過，才能一起跑手感賽。', weekly: '跑完第 1 天，葉教練就會替你畫這週的彎。',
    note: '這一場用不了這張便條，換一句試試。', kudo: '這是你自己跑完的，留給同事替你揮旗吧。' },
  NOT_INVITED: { _: '這張邀請是給另一位同事的。', note: '這一場的便條，只有一起跑的兩個人能貼。' },
  WAIT_HOST: { _: '發起的同事還在跑自己的五個彎，晚一點再來看看。', b2: '發起的同事還在跑自己的 3 局，晚一點再來看看。' },
  TAKEN: { _: '這張公開邀請剛被同事接走了。看看其他邀請，或自己掛一張。' },
  BUSY: { _: '你有一場跑到一半的對練，先跑完那一場。' },
  CAP: { _: '這一下先約不了，晚一點再試。', open: '同時最多 3 張等待中的邀請；有一張成局或收起來，就可以再約。',
    pc: '同時只能掛 1 張並肩邀請；那張成局或收起來，就可以再掛。', pair_day: '你們今天已經一起跑了 5 場，明天再約吧。',
    pair_7d: (a) => (a ? `7 天內已經約過 ${a} 了，可以掛一張公開邀請。` : '7 天內已經約過這位同事了，可以掛一張公開邀請。'), kudo: '今天揮了很多次旗，明天再來。' },
  MODE_OFF: { _: '這種對練先暫停一下，晚一點再來。你的進度和紀錄都還在。' },   // NEW-C（伺服器後台暫停答題對戰 soc.q／手感賽 soc.b；12-21）
  CLOSED: { _: '這場沒有成局。', weekly: '這週的彎收起來了，下週一白板上會換一個。', note: '這一場的便條收起來了。', kudo: '這則動態收起來了。' },
  ALREADY: { _: '這一場你已經跑完了，結果在車隊頁。', note: '這一場你已經貼過便條了。', weekly: '這週的彎你已經跑完了。下週一，白板上會換一個。', re: '這一場已經再比過一圈了，結果在車隊頁。' },   // re：NEW-C
  ORDER: { _: '畫面和車隊那邊對不上了。重新整理一下就能接著跑，跑過的彎都還在。' },
  NOT_STARTED: { _: '這一場要先按〔上場〕才會開始。', weekly: '先打開這週的彎，再選一個。' },
  NOT_FINISHED: { _: '兩個人都跑完，才看得到這一場的結果。', note: '兩個人都跑完，才能貼便條。' },
  NOT_FOUND: { _: '找不到這一場，可能已經收起來了。回車隊頁看看。' },
  NOT_ENOUGH_QUESTIONS: { _: '這幾天能出的彎湊不滿五個，換一天或換一種跑法試試。', weekly: '這週的彎正在準備，晚一點再來。' },
  BAD_INPUT: { _: '這一下沒有送出，重新整理一下再試。' },
  INTERNAL: { _: '剛才的操作可能沒有送出；再試一次，也不會重複送出。' },
  NETWORK: { _: '連線不太穩，確認網路之後再試一次。' },
};
export function errText(code, why, a) {
  const e = ERR[code] || ERR.INTERNAL;
  const s = (why && e[why]) || e._;
  return typeof s === 'function' ? s(a) : s;
}
/** 錯誤物件 → { code, why, a }（fsl-client 的 err.code／err.why／err.a，或 makeCall 的 details） */
export function errOf(e) {
  const d = (e && e.details) || {};
  return { code: (e && e.code) || d.code || 'INTERNAL', why: (e && e.why) || d.why || null, a: (e && e.a) || d.a || null };
}
