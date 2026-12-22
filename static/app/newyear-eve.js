/* ==========================================================================
   感謝牆 6.7.9 跨年倒數背景〈等燈〉（美術總監 2 原型 design/跨年倒數背景/eve.js，2026-12-22；程式設計改成 ES module 接進正式程式）
   ・深夜天空＋畫面最下緣一排很矮的抽象屋頂；越接近跨年：亮著的窗越多、地平線暖光越亮、星點越多；最後 3 小時屋頂後面偶爾有很遠的試放煙火。
   ・時間一律用伺服器時間 nowMs()；只在 12/21 00:00 ～ 12/31 23:59:59 建立（app.js 只在倒數期才 import 這支）。
     23:59:30 停在最後一格（交棒值），不再重畫、不再試放；00:00 由 app.js destroy({ fade: true })。
   ・圖層（pointer-events:none；6.7.9 起放在 .ambient（fixed、z1）裡面，不另外多合成圖層）：.ambient 背景 → canvas.ny-eve-fx（試放，只在放的時候存在）→ img.ny-eve-sky（星點）→ img.ny-eve（屋頂＋窗光，畫面最下緣一條；兩張都是畫完轉成的圖片）→ canvas.ny-fx（z2）→ 卡片（z10）
   ・效能：靜態層只在數值有變時重畫（>1 天每 5 分鐘、1 天～1 小時每 60 秒、最後 1 小時每 10 秒）；試放每朵 2.2 秒、30 格／秒。閒置時沒有動畫迴圈。
   ・減少動態／只看靜態／全站靜態：不建試放畫布；靜態層照樣依時間畫（它本來就不動）。分頁看不到：停計時器與試放，回來立刻補畫。
   ・6.7.9 程式設計改動：靜態層分「星點」「屋頂＋窗光」兩張，畫完轉成圖片放進 .ambient、試放畫布用完即丟（省 CPU，見 publish()）；ES module、期間共用 newyear-time.js 的 T；頁尾署名範圍內不放窗光、不畫描邊（avoid）；setReducedMotion；destroy 可淡出；timers() 給測試。
   ・不讀寫 Firebase、不存任何東西。
   ========================================================================== */
import { T } from './newyear-time.js';

const root = typeof window !== 'undefined' ? window : globalThis;   // node 單元測試只用 paramsAt（不建畫布）

  var MIN = 60e3, HR = 3600e3, DAY = 864e5;
  var MIDNIGHT = T.MIDNIGHT;                         // 2027-01-01 00:00 台灣（newyear-time.js 同一份）
  var START = T.START;                               // 2026-12-21 00:00 台灣
  var HANDOFF = MIDNIGHT - 30e3;                     // 23:59:30 交給 v2

  /* ---------- 階段表（距離跨年的剩餘時間 → 各元素數值）；階段之間依時間線性插值 ----------
     lit   ＝亮著的窗占全部窗格的比例
     hz    ＝地平線暖光（.ambient 第一層 --ny-horizon 的不透明度；線上現值 .13）
     hz2   ＝地平線貼地的第二層亮光（--ny-horizon-2 的不透明度；線上現值 0）
     star  ＝額外星點密度（每百萬像素幾顆；線上 CSS 既有的星塵不動，這是加在上面的）
     roof  ＝屋頂剪影的不透明度（剪影本身比天空暗，越接近跨年地平線越亮、剪影越清楚）
     fx    ＝試放煙火（每分鐘平均幾朵；上限 2） */
  var STAGES = [
    { key: 'd10', name: '10 天以上', r: 10 * DAY, lit: .06, hz: .13, hz2: .00, star: 0,   roof: .55, fx: 0 },
    { key: 'd7',  name: '7 天',     r: 7 * DAY,  lit: .14, hz: .16, hz2: .02, star: 30,  roof: .66, fx: 0 },
    { key: 'd5',  name: '5 天',     r: 5 * DAY,  lit: .22, hz: .19, hz2: .035, star: 55, roof: .74, fx: 0 },
    { key: 'd3',  name: '3 天',     r: 3 * DAY,  lit: .32, hz: .22, hz2: .05, star: 85,  roof: .82, fx: 0 },
    { key: 'd1',  name: '1 天（12/31 00:00）', r: 1 * DAY, lit: .45, hz: .26, hz2: .07, star: 120, roof: .88, fx: 0 },
    { key: 'h12', name: '12 小時',   r: 12 * HR,  lit: .58, hz: .29, hz2: .09, star: 150, roof: .92, fx: 0 },
    { key: 'h3',  name: '3 小時',    r: 3 * HR,   lit: .72, hz: .32, hz2: .11, star: 180, roof: .95, fx: .3 },
    { key: 'h1',  name: '1 小時',    r: 1 * HR,   lit: .82, hz: .34, hz2: .13, star: 200, roof: .97, fx: 1 },
    { key: 'm10', name: '10 分鐘',   r: 10 * MIN, lit: .90, hz: .36, hz2: .15, star: 215, roof: 1,   fx: 2 },
    { key: 'hand', name: '23:59:30 交棒', r: 30e3, lit: .94, hz: .38, hz2: .17, star: 220, roof: 1, fx: 0 }
  ];
  var KEYS = ['lit', 'hz', 'hz2', 'star', 'roof', 'fx'];

  /** 剩餘毫秒 → 插值後的數值（含 stage＝目前所在階段、next＝下一個階段、k＝階段內進度 0～1） */
  function paramsAt(ms) {
    var r = MIDNIGHT - ms, o = {}, i;
    if (r >= STAGES[0].r) { for (i = 0; i < KEYS.length; i++) o[KEYS[i]] = STAGES[0][KEYS[i]]; o.stage = STAGES[0]; o.next = STAGES[1]; o.k = 0; o.r = r; return o; }
    for (i = 0; i < STAGES.length - 1; i++) {
      var a = STAGES[i], b = STAGES[i + 1];
      if (r <= a.r && r > b.r) {
        var k = (a.r - r) / (a.r - b.r);
        for (var j = 0; j < KEYS.length; j++) o[KEYS[j]] = a[KEYS[j]] + (b[KEYS[j]] - a[KEYS[j]]) * k;
        // 試放煙火從 3 小時才開始，10 分鐘→交棒之間維持 2（交棒那一刻 v2 接手、這層停）
        if (b.key === 'hand') o.fx = 2;
        // 6.7.9：報告寫「試放從 3 小時前才開始」，原型在 12 小時→3 小時之間會從 0 漸增到 .3（等於 12 小時後就可能放）；改成前一階段是 0 就維持 0
        if (a.fx === 0) o.fx = 0;
        o.stage = a; o.next = b; o.k = k; o.r = r; return o;
      }
    }
    var L = STAGES[STAGES.length - 1];
    for (i = 0; i < KEYS.length; i++) o[KEYS[i]] = L[KEYS[i]];
    o.fx = 0; o.stage = L; o.next = null; o.k = 1; o.r = r; return o;
  }

  /* ---------- 小工具 ---------- */
  function seeded(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var WARM = ['#ffcf73', '#ffd99a', '#ffe3a3', '#ffc070'], ICE = '#d9ecff';

  function createEve(opts) {
    opts = opts || {};
    var nowMs = opts.nowMs || Date.now;
    var reduced = !!opts.reducedMotion;
    var host = opts.host || document.body;
    var onPaint = opts.onPaint || null;
    var avoid = typeof opts.avoid === 'function' ? opts.avoid : null;   // 6.7.9：() → [{left,top,right,bottom}]（頁尾署名）；這些範圍內不畫窗光、不畫屋頂描邊
    var holes = [];
    var cv = null, cx = null, fxc = null, fx = null, W = 0, H = 0, S = 1, phone = false, big = false;
    // 6.7.9：靜態層分兩張圖（見 publish()）：星點 sky（畫面上方 80%，星數每多 5 顆／百萬像素才重畫）、屋頂＋窗光 roof（畫面最下緣一條，常重畫但很小）。
    //        各自畫在不放進頁面的畫布上，畫完轉成 <img> 顯示
    var SKY = null, ROOF = null, pending = 0, stripH = 0, skyH = 0;
    // cv＝屋頂層的畫布（start 之後才有；拿來當「已經建立」的旗標）
    var scene = null, timer = 0, fxTimer = 0, raf = 0, running = false, frozen = false, last = null, stat = { paints: 0, paintMs: 0, lastPaintMs: 0, fxFrames: 0, fxBursts: 0 };

    /* 6.7.9：畫布放進既有的 .ambient（fixed、z1）裡面，不另外多一個全螢幕合成圖層。
       實測（headless Chromium 軟體合成）：每多一張常駐全螢幕 fixed 畫布，只要畫面上別的東西在動（天上煙火、燈籠光暈），每分鐘 CPU 就多約 2 秒；放進 .ambient 後和 6.7.8 同量級。
       順序：.ambient::before 星塵 → 試放（只在放的時候存在）→ 靜態層 → .ambient::after 稀疏星（遮罩只在上方 75%，不會蓋到屋頂）。沒有 .ambient 時（測試用的 host）退回插在 host 最前面 */
    function mk(cls) {
      var c = document.createElement('canvas'); c.className = cls; c.setAttribute('aria-hidden', 'true');
      var amb = host.querySelector(':scope > .ambient');
      if (amb) { c.classList.add('ny-eve-in'); amb.appendChild(c); } else host.insertBefore(c, host.firstChild);
      return c;
    }

    /* ---------- 場景：屋頂與窗格（依視窗大小生成一次，位置固定；之後只改「哪些窗亮著」） ---------- */
    function build() {
      W = root.innerWidth; H = root.innerHeight; phone = W <= 768; big = W >= 2400;
      S = big ? 1.6 : W >= 1600 ? 1.2 : 1;
      var R = seeded(20261231 + (phone ? 7 : 0));
      // 屋頂最高處：桌機 ≤ 畫面 10%（中央 920px 撰寫區後面只有一半高）；手機 ≤ 6%，整排藏在撰寫列（約 100px 高的毛玻璃）後面
      var maxH = phone ? Math.min(H * 0.06, 52) : Math.min(H * 0.10, 150 * S);
      // 中央讓位：撰寫區固定 880px 寬（app.css .composer-wrap），它後面的屋頂只有一半高；撰寫區兩側才是完整高度
      var half = Math.min(440, (W - 48) / 2), lane = phone ? 0 : half;
      function env(x) {                               // 高度包絡：兩側高、中央低（不在狀態列與撰寫區後面長出窗光）
        if (!lane) return 1;
        var d = Math.abs(x - W / 2);
        return d >= half + 20 ? 1 : d <= half - 60 ? .42 : .42 + (d - half + 60) / 80 * .58;
      }
      var rows = [], wins = [];
      [{ depth: 0, dark: .62, hk: .72, cell: phone ? 4.2 : 5.2 }, { depth: 1, dark: 1, hk: 1, cell: phone ? 4.6 : 6 }].forEach(function (row) {
        var x = -R() * 30, blocks = [];
        while (x < W + 20) {
          var bw = (row.depth ? 30 + R() * 64 : 22 + R() * 46) * S * (phone ? .8 : 1);
          var bh = maxH * env(x + bw / 2) * row.hk * (.34 + R() * .66);
          bh = Math.min(bh, bw * 1.25);               // 不做細長的塔：高度不超過寬度 1.25 倍
          var kind = R(), roof = kind < .58 ? 'flat' : kind < .86 ? 'pitch' : 'step';
          var b = { x: x, w: bw, h: bh, roof: roof, ph: roof === 'pitch' ? Math.min(bw * .22, bh * .35) : 0,
            sw: roof === 'step' ? bw * (.3 + R() * .25) : 0, sx: 0, shh: roof === 'step' ? Math.min(bh * .28, 10 * S) : 0 };
          if (roof === 'step') b.sx = x + R() * (bw - b.sw);
          blocks.push(b);
          // 窗格：方格排列，只在牆面範圍內；30% 的格子是牆（永遠不亮）
          var cw = row.cell * S, chh = (row.cell + 1.4) * S, ww = cw * .46, wh = chh * .5;
          var c0 = Math.floor(bw / cw), r0 = Math.floor((bh - 3 * S) / chh);
          var ox = x + (bw - c0 * cw) / 2;
          for (var ry = 0; ry < r0; ry++) for (var cxi = 0; cxi < c0; cxi++) {
            if (R() < .3) continue;
            wins.push({ x: ox + cxi * cw + (cw - ww) / 2, y: H - 2 * S - (ry + 1) * chh + (chh - wh) / 2, w: ww, h: wh,
              th: R(), c: R() < .12 ? ICE : WARM[(R() * WARM.length) | 0], a: row.depth ? .78 + R() * .2 : .4 + R() * .14, depth: row.depth });
          }
          x += bw + (R() < .2 ? R() * 10 * S : 0);
        }
        rows.push({ blocks: blocks, dark: row.dark, depth: row.depth });
      });
      // 窗亮起的順序：門檻值依「離畫面兩側多遠」稍微偏移，讓亮窗從兩側往中間慢慢長，而不是到處隨機跳
      wins.forEach(function (w) { var d = Math.abs(w.x - W / 2) / (W / 2); w.th = clamp(w.th * .82 + (1 - d) * .18, 0, 1); });
      // 6.7.9 頁尾署名（右下角「Designed & Developed by…」）後面不放窗光：署名外擴 8px 的範圍內的窗拿掉（隨機數照樣先抽完，其他位置的窗不受影響）
      holes = [];
      if (avoid) { try { (avoid() || []).forEach(function (r) { if (r && r.right > r.left && r.bottom > r.top) holes.push({ l: r.left - 8, t: r.top - 8, r: r.right + 8, b: r.bottom + 8 }); }); } catch (e) { holes = []; } }
      if (holes.length) wins = wins.filter(function (w) { return !holes.some(function (h) { return w.x < h.r && w.x + w.w > h.l && w.y < h.b && w.y + w.h > h.t; }); });
      // 星點：固定位置、固定順序；密度變高時只是「多亮幾顆」，已經亮的不會換位置
      var area = W * H / 1e6, maxStars = Math.ceil(240 * area), stars = [];
      for (var i = 0; i < maxStars; i++) {
        var y = Math.pow(R(), 1.6) * H * .78;          // 越高越多，靠近地平線越少
        stars.push({ x: R() * W, y: y, r: (.5 + R() * R() * 1.1) * (big ? 1.25 : 1), a: .35 + R() * .45, c: R() < .2 ? ICE : R() < .5 ? '#fff6e2' : '#ffe3a3' });
      }
      var roofTop = H - maxH;
      scene = { rows: rows, wins: wins, stars: stars, area: area, maxH: maxH, roofTop: roofTop, lane: lane };
    }

    function scaleFor(h, budget) {
      var dpr = Math.min(root.devicePixelRatio || 1, 2);
      return Math.min(dpr, Math.sqrt(budget / Math.max(1, W * h)));
    }
    function layer(cls) {   // 一層＝一張不放進頁面的畫布＋一張顯示用的 <img>
      var L = { cv: document.createElement('canvas'), img: document.createElement('img'), url: '', seq: 0, scale: 1, top: 0, h: 0, key: null };
      L.cx = L.cv.getContext('2d');
      var im = L.img; im.className = cls; im.alt = ''; im.setAttribute('aria-hidden', 'true'); im.draggable = false; im.decoding = 'async'; im.hidden = true;
      var amb = host.querySelector(':scope > .ambient');
      if (amb) { im.classList.add('ny-eve-in'); amb.appendChild(im); } else host.insertBefore(im, host.firstChild);
      return L;
    }
    function fit(L, top, h) {
      L.top = top; L.h = h; L.scale = scaleFor(h, 6e6);
      L.cv.width = Math.max(1, Math.round(W * L.scale)); L.cv.height = Math.max(1, Math.round(h * L.scale));
      L.cx.setTransform(L.scale, 0, 0, L.scale, 0, -top * L.scale);   // 畫的時候一律用整個畫面的座標
      L.img.style.top = top + 'px'; L.img.style.height = h + 'px';
      L.key = null;
    }
    function resize() {
      if (!cv) return;
      build();
      // 屋頂條：最高屋頂（含斜頂、階梯頂、窗光光暈）以下；星點：畫面上方 80%（星點 y ≤ 78%）
      stripH = Math.min(H, Math.ceil(scene.maxH * 1.4 + 14 * S + 10));
      skyH = Math.min(H, Math.ceil(H * .8) + 4);
      fit(ROOF, H - stripH, stripH); fit(SKY, 0, skyH);
      if (fxc) sizeFx();
      last = null; paint(true);
    }

    /* ---------- 靜態層重畫 ---------- */
    function paint(force) {
      if (!cv) return;
      var p = paramsAt(nowMs());
      if (p.r <= 0) p = paramsAt(HANDOFF);
      // .ambient 的地平線暖光（CSS 變數，瀏覽器只重畫那一層固定背景）
      host.style.setProperty('--ny-horizon', 'rgba(255,178,98,' + p.hz.toFixed(3) + ')');
      host.style.setProperty('--ny-horizon-2', 'rgba(255,214,160,' + p.hz2.toFixed(3) + ')');
      // 星點：每多 5 顆／百萬像素才換一次圖（全畫面的大圖，少換）；屋頂＋窗光：窗光變 0.15%、剪影變 .004、描邊亮度（跟著地平線）變 .004 就換（小條圖）
      var nStar = Math.round(Math.floor(p.star / 5 + 1e-9) * 5 * scene.area);
      var skyDirty = force || SKY.key !== nStar;
      var roofDirty = force || !last || Math.abs(last.lit - p.lit) >= .0015 || Math.abs(last.roof - p.roof) >= .004 || Math.abs(last.hz - p.hz) >= .004;
      if (!skyDirty && !roofDirty) { schedule(p); return p; }
      var t0 = performance.now();
      if (skyDirty) {
        var sx = SKY.cx; sx.clearRect(0, 0, W, skyH);
        // 1. 星點（加在 CSS 星塵上面）：位置、順序固定，密度變高只是多亮幾顆
        var st = scene.stars;
        for (var i = 0; i < st.length && i < nStar; i++) {
          var s0 = st[i];
          sx.globalAlpha = s0.a; sx.fillStyle = s0.c;
          sx.beginPath(); sx.arc(s0.x, s0.y, s0.r, 0, 6.2832); sx.fill();
        }
        sx.globalAlpha = 1;
        SKY.key = nStar;
        stat.skyMs = performance.now() - t0;
        publish(SKY, nStar > 0);
      }
      if (roofDirty) {
        var t1 = performance.now();
        var cx = ROOF.cx; cx.clearRect(0, H - stripH, W, stripH);
        // 2. 屋頂剪影：遠排偏藍灰、近排最暗；頂邊一條極細的暖色描邊（被地平線暖光照到的感覺，亮度跟著 hz）
        scene.rows.forEach(function (row) {
          cx.globalAlpha = p.roof * (row.depth ? .96 : .7);
          cx.fillStyle = row.depth ? '#080b24' : '#141a44';
          cx.beginPath();
          row.blocks.forEach(function (b) {
            var top = H - b.h;
            cx.rect(b.x, top, b.w + .6, b.h);
            if (b.roof === 'pitch') { cx.moveTo(b.x, top); cx.lineTo(b.x + b.w / 2, top - b.ph); cx.lineTo(b.x + b.w + .6, top); }
            if (b.roof === 'step') cx.rect(b.sx, top - b.shh, b.sw, b.shh + 1);
          });
          cx.fill();
          if (row.depth) {
            cx.save();
            if (holes.length) {                       // 6.7.9：描邊不經過署名（evenodd 把署名範圍挖掉）
              cx.beginPath(); cx.rect(0, 0, W, H);
              holes.forEach(function (h) { cx.rect(h.l, h.t, h.r - h.l, h.b - h.t); });
              cx.clip('evenodd');
            }
            cx.globalAlpha = clamp(p.hz * 1.1, 0, .45); cx.strokeStyle = '#ffc78a'; cx.lineWidth = S * .8;
            cx.beginPath();
            row.blocks.forEach(function (b) {
              var top = H - b.h;
              if (b.roof === 'pitch') { cx.moveTo(b.x, top); cx.lineTo(b.x + b.w / 2, top - b.ph); cx.lineTo(b.x + b.w, top); }
              else if (b.roof === 'step') { cx.moveTo(b.x, top); cx.lineTo(b.sx, top); cx.moveTo(b.sx + b.sw, top); cx.lineTo(b.x + b.w, top); cx.moveTo(b.sx, top - b.shh); cx.lineTo(b.sx + b.sw, top - b.shh); }
              else { cx.moveTo(b.x, top); cx.lineTo(b.x + b.w, top); }
            });
            cx.stroke();
            cx.restore();
          }
        });
        // 3. 窗光：門檻 th < lit 的窗亮起；在門檻附近 0.04 的範圍內慢慢變亮（所以每次重畫的變化都很小，看不出「跳」）
        var ws = scene.wins;
        cx.shadowBlur = 5 * S; cx.shadowColor = 'rgba(255,190,100,.55)';
        for (var k = 0; k < ws.length; k++) {
          var w = ws[k], on = clamp((p.lit - w.th) / .04, 0, 1);
          if (on <= 0) continue;
          cx.globalAlpha = w.a * on * p.roof; cx.fillStyle = w.c;
          cx.fillRect(w.x, w.y, w.w, w.h);
        }
        cx.shadowBlur = 0; cx.globalAlpha = 1;
        last = p;
        stat.roofMs = performance.now() - t1;
        publish(ROOF, true);
      }
      var dt = performance.now() - t0;
      stat.paints++; stat.paintMs += dt; stat.lastPaintMs = dt;
      if (onPaint) try { onPaint(p, dt); } catch (e) {}
      schedule(p);
      return p;
    }
    function cadence(p) { return p.r > DAY ? 5 * MIN : p.r > HR ? 60e3 : 10e3; }
    function schedule(p) {
      clearTimeout(timer); timer = 0;
      if (!running || document.hidden) return;       // 6.7.9：分頁看不到時不排（例如背景分頁收到 resize 而重畫）；回前景 onVis 會補畫並重新排程
      var t = nowMs();
      if (t >= HANDOFF) { stopFx(); return; }        // 交棒：這層停在最後一格，v2 接手
      var wait = Math.min(cadence(p), HANDOFF - t + 5);
      timer = setTimeout(function () { paint(false); }, Math.max(1000, wait) / (opts.speed || 1));
      if (!reduced) planFx(p);
    }

    /* ---------- 試放煙火（遠處、很小、從屋頂後面升起；一次一朵，2.2 秒內放完） ---------- */
    var fxScale = 1, fxTop = 0, parts = [], rocket = null, fxStart = 0, nextFxAt = 0;
    function sizeFx() {
      fxTop = Math.max(0, Math.round(H * (phone ? .62 : .58)));
      fxc.style.top = fxTop + 'px'; fxc.style.height = (H - fxTop) + 'px'; fxc.style.bottom = 'auto';
      var dpr = Math.min(root.devicePixelRatio || 1, 1.5);
      fxScale = dpr; fxc.width = Math.round(W * dpr); fxc.height = Math.round((H - fxTop) * dpr);
      fx.setTransform(dpr, 0, 0, dpr, 0, -fxTop * dpr);
    }
    function planFx(p) {
      if (frozen) return;
      if (reduced || !cv || p.fx <= 0) { clearTimeout(fxTimer); fxTimer = 0; nextFxAt = 0; return; }
      if (fxTimer) return;
      var mean = 60e3 / p.fx;                         // 平均間隔；最短 25 秒（每分鐘最多 2 朵多一點點也不會）
      var wait = Math.max(25e3, mean * (.7 + Math.random() * .6));
      nextFxAt = nowMs() + wait;
      fxTimer = setTimeout(function () { fxTimer = 0; if (!running || !cv || reduced) return; if (!document.hidden && nowMs() < HANDOFF - 2500) shot(); planFx(paramsAt(nowMs())); }, wait / (opts.speed || 1));
    }
    function shot(o) {
      o = o || {};
      if (reduced || !cv) return;
      addFx();
      var side = Math.random() < .5;
      var x = o.x != null ? o.x * W : (side ? .06 + Math.random() * .26 : .68 + Math.random() * .26) * W;
      var by = H - scene.maxH * (.5 + Math.random() * .3);
      var ty = scene.roofTop - (phone ? 16 : 26 + Math.random() * 40) * S;
      rocket = { x: x, y: by, sy: by, ty: ty, t: 0 };
      fxStart = performance.now(); parts = []; stat.fxBursts++;
      if (!raf) raf = requestAnimationFrame(fxLoop);
    }
    function boom(x, y) {
      var n = phone ? 12 : 16, R0 = (phone ? 9 : 12 + Math.random() * 6) * S;
      var c = Math.random() < .8 ? '#ffcf73' : '#ffe3a3';
      for (var i = 0; i < n; i++) {
        var a = i / n * 6.2832 + Math.random() * .2, sp = R0 * (1.6 + Math.random() * .5);
        parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 1.5 + Math.random() * .4, L: 1.9, c: i % 5 === 0 ? ICE : c });
      }
    }
    var lastF = 0;
    function fxLoop(t) {
      raf = 0;
      if (!running || frozen || document.hidden) return;
      if (lastF && t - lastF < 31) { raf = requestAnimationFrame(fxLoop); return; }   // 30 格／秒就夠（很小很遠）
      var dt = lastF ? Math.min((t - lastF) / 1000, .06) : 1 / 30; lastF = t;
      stat.fxFrames++;
      fx.clearRect(0, fxTop, W, H - fxTop);
      fx.globalCompositeOperation = 'lighter';
      if (rocket) {
        rocket.t += dt; var q = Math.min(1, rocket.t / .75), e = 1 - Math.pow(1 - q, 2);
        rocket.y = rocket.sy + (rocket.ty - rocket.sy) * e;
        fx.globalAlpha = .5 * (1 - q * .4); fx.fillStyle = '#ffd99a';
        fx.fillRect(rocket.x - .7 * S, rocket.y, 1.4 * S, 6 * S);
        if (q >= 1) { boom(rocket.x, rocket.ty); rocket = null; }
      }
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i]; p.l -= dt;
        if (p.l <= 0) { parts.splice(i, 1); continue; }
        var f = Math.exp(-2.1 * dt); p.vx *= f; p.vy = p.vy * f + 14 * S * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        var age = p.L - p.l, a = age < .25 ? age / .25 : Math.pow(p.l / (p.L - .25), 1.3);   // 0.25 秒柔和亮起，不閃
        fx.globalAlpha = .55 * clamp(a, 0, 1); fx.fillStyle = p.c;
        fx.beginPath(); fx.arc(p.x, p.y, 1.1 * S, 0, 6.2832); fx.fill();
      }
      fx.globalAlpha = 1; fx.globalCompositeOperation = 'source-over';
      if (rocket || parts.length) raf = requestAnimationFrame(fxLoop);
      else { lastF = 0; dropFx(); }   // 6.7.9：放完就拿掉畫布
    }
    function stopFx() { clearTimeout(fxTimer); fxTimer = 0; nextFxAt = 0; if (raf) cancelAnimationFrame(raf); raf = 0; parts = []; rocket = null; lastF = 0; frozen = false; dropFx(); }

    /* 截圖用：把試放煙火停在「綻放後 sec 秒」那一格 */
    function freezeFx(sec, x) {
      if (reduced || !cv || !running) return;
      stopFx(); shot({ x: x != null ? x : .82 });
      var step = 1 / 30, tt = 0;
      running = false;                                // 不讓迴圈自己跑
      while (tt < .75 + sec) {
        if (rocket) { rocket.t += step; var q = Math.min(1, rocket.t / .75), e = 1 - Math.pow(1 - q, 2); rocket.y = rocket.sy + (rocket.ty - rocket.sy) * e; if (q >= 1) { boom(rocket.x, rocket.ty); rocket = null; } }
        for (var i = parts.length - 1; i >= 0; i--) { var p = parts[i]; p.l -= step; if (p.l <= 0) { parts.splice(i, 1); continue; } var f = Math.exp(-2.1 * step); p.vx *= f; p.vy = p.vy * f + 14 * S * step; p.x += p.vx * step; p.y += p.vy * step; }
        tt += step;
      }
      running = true; lastF = 0; frozen = true; if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(fxTimer); fxTimer = 0; fxLoopOnce();
    }
    function fxLoopOnce() {
      fx.clearRect(0, fxTop, W, H - fxTop); fx.globalCompositeOperation = 'lighter';
      parts.forEach(function (p) { var age = p.L - p.l, a = age < .25 ? age / .25 : Math.pow(p.l / (p.L - .25), 1.3); fx.globalAlpha = .55 * clamp(a, 0, 1); fx.fillStyle = p.c; fx.beginPath(); fx.arc(p.x, p.y, 1.1 * S, 0, 6.2832); fx.fill(); });
      fx.globalAlpha = 1; fx.globalCompositeOperation = 'source-over';
    }

    /* 6.7.9：試放畫布只在放的那 2 秒存在（放完就拿掉），平常沒有這一層 */
    function addFx() { if (fxc || !ROOF) return; fxc = mk('ny-eve-fx'); fx = fxc.getContext('2d'); ROOF.img.parentNode.insertBefore(fxc, ROOF.img); sizeFx(); }   // 試放在星點上面、屋頂下面
    /* 6.7.9 靜態層轉成圖片：實測（headless Chromium 軟體合成，60 秒）頁面上留一張常駐的全螢幕畫布，只要別的東西在動（天上煙火、燈籠光暈）每分鐘 CPU 就多約 1～2 秒；
       換成 <img> 後和 6.7.8 同量級。重畫本來就很少（>1 天每 5 分鐘、最後 1 小時每 10 秒），每次多一次 PNG 編碼（瀏覽器在背景執行緒做）。
       新圖先解碼好才換上（不閃）；舊網址 1 秒後釋放。 */
    function publish(L, visible) {
      if (!cv) return;
      var my = ++L.seq, im = L.img;
      if (!visible) { im.hidden = true; return; }
      var show = function (u, revoke) {
        if (!cv || my !== L.seq) { if (revoke) URL.revokeObjectURL(u); pending = Math.max(0, pending - 1); return; }
        var pre = new Image(); pre.src = u;
        (pre.decode ? pre.decode() : Promise.resolve()).catch(function () {}).then(function () {
          pending = Math.max(0, pending - 1);
          if (!cv || my !== L.seq) { if (revoke) URL.revokeObjectURL(u); return; }
          var old = L.url; L.url = revoke ? u : ''; im.src = u; im.hidden = false;
          if (old) setTimeout(function () { URL.revokeObjectURL(old); }, 1000);
        });
      };
      pending++;
      try {
        if (L.cv.toBlob && root.URL && URL.createObjectURL) L.cv.toBlob(function (b) { if (b) show(URL.createObjectURL(b), true); else pending = Math.max(0, pending - 1); }, 'image/png');
        else show(L.cv.toDataURL('image/png'), false);
      } catch (e) { pending = Math.max(0, pending - 1); }
    }
    function dropFx() { if (fxc) fxc.remove(); fxc = fx = null; }
    var destroyed = false;
    function onVis() { if (!running) return; if (document.hidden) { clearTimeout(timer); timer = 0; stopFx(); } else paint(true); }
    var rt = 0; function onResize() { clearTimeout(rt); rt = setTimeout(resize, 150); }

    var api = {
      start: function () {
        if (running || destroyed) return api;
        var t = nowMs();
        if (!(t >= START && t < MIDNIGHT)) return api;  // 倒數期以外不建立（含 nowMs 壞值）
        running = true;
        SKY = layer('ny-eve-sky'); ROOF = layer('ny-eve'); cv = ROOF.cv;   // 畫布不放進頁面，畫完轉成 img（publish）
        host.classList.add('ny-eve-on');
        resize();
        root.addEventListener('resize', onResize, { passive: true });
        document.addEventListener('visibilitychange', onVis);
        return api;
      },
      stop: function () { running = false; clearTimeout(timer); timer = 0; clearTimeout(rt); rt = 0; stopFx(); },
      /* 6.7.9：減少動態／只看靜態切換（不重建靜態層，只加／拿掉試放煙火畫布） */
      setReducedMotion: function (v) {
        v = !!v; if (v === reduced) return api;
        reduced = v;
        if (v) stopFx();
        if (running && cv) { last = null; paint(true); }
        return api;
      },
      /* 6.7.9：{ fade: true } 先 1.2 秒淡出再移除（00:00 在跨年遮罩下）；預設立刻移除 */
      destroy: function (o) {
        if (destroyed) return;
        destroyed = true;
        api.stop(); root.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis);
        var els = [SKY && SKY.img, ROOF && ROOF.img, fxc].filter(Boolean), urls = [SKY && SKY.url, ROOF && ROOF.url].filter(Boolean);
        if (SKY) SKY.seq++; if (ROOF) ROOF.seq++;
        cv = fxc = null; fx = null; SKY = ROOF = null;
        setTimeout(function () { urls.forEach(function (u) { URL.revokeObjectURL(u); }); }, 1500);
        host.style.removeProperty('--ny-horizon'); host.style.removeProperty('--ny-horizon-2');
        host.classList.remove('ny-eve-on');
        if (o && o.fade && els.length) {
          els.forEach(function (c) { c.style.transition = 'opacity 1.2s ease'; c.style.opacity = '0'; });
          setTimeout(function () { els.forEach(function (c) { c.remove(); }); }, 1250);
        } else els.forEach(function (c) { c.remove(); });
      },
      repaint: function () { last = null; return paint(true); },
      tick: function () { return paint(false); },   // 測試用：照平常的規則（有變才重畫）
      shot: function (x) { if (running) shot({ x: x }); },
      freezeFx: freezeFx,
      params: function () { return paramsAt(nowMs()); },
      nextFxAt: function () { return nextFxAt; },
      scene: function () { return scene ? { windows: scene.wins.length, stars: scene.stars.length, maxH: Math.round(scene.maxH), roofTop: Math.round(scene.roofTop), canvas: ROOF ? ROOF.cv.width + 'x' + ROOF.cv.height : '', sky: SKY ? SKY.cv.width + 'x' + SKY.cv.height : '', stripH: stripH, starsShown: SKY ? SKY.key : 0, fxCanvas: fxc ? fxc.width + 'x' + fxc.height : 'none' } : null; },
      timers: function () { return { paint: !!timer, fx: !!fxTimer, raf: !!raf, running: running }; },
      stats: function () { return { paints: stat.paints, avgPaintMs: stat.paints ? +(stat.paintMs / stat.paints).toFixed(2) : 0, lastPaintMs: +stat.lastPaintMs.toFixed(2), fxFrames: stat.fxFrames, fxBursts: stat.fxBursts, skyMs: +(stat.skyMs || 0).toFixed(2), roofMs: +(stat.roofMs || 0).toFixed(2), pending: pending, shown: !!(ROOF && ROOF.img.getAttribute('src') && !ROOF.img.hidden) }; }
    };
    return api;
  }

export { createEve, paramsAt, STAGES, MIDNIGHT, START, HANDOFF };
