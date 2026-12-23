/* ==========================================================================
   感謝牆 6.7.1 跨年「光年」煙火引擎＋跨年那一刻（美術總監「跨年-美術」2026-12-13 原型 design/跨年2027/newyear.js；程式設計接進正式程式）
   ・ES module：app.js 只在期間內才 import('./newyear.js')（期間外完全不載入）。期間、倒數小字、favicon 在 newyear-time.js（app.js 也用同一份）。
   ・對外：createNewYearFx({ nowMs, reducedMotion, onPhase, onMoment, onTick }) → { start, stop, celebrate, shoot, setReducedMotion, destroy, stats, moment }
     為了除錯也掛 window.NewYearFx。
   ・效能原則：
     1. 平常（低調模式）一次只放一朵，放完畫面沒有粒子時「完全停止」動畫迴圈，等下一朵才再開（閒置時 0 CPU）。
     2. 低調模式最多每秒 24 格；跨年那一刻 60 格（大螢幕 45 格）。
     3. 畫布解析度＝min(裝置像素比, 1.5)，再依「總像素預算」往下縮（2868 寬約 0.7 倍），煙火是柔光、看不出差別。
     4. 分頁看不到（visibilitychange）就停；回來再接著跑。
     5. reducedMotion：不建立畫布、不放煙火；跨年那一刻只有靜態字卡（數字直接換，不翻轉）。
   ・閃光安全：同一時間新綻放的煙火間隔至少 400ms（每秒 ≤2.5 朵），沒有全畫面白閃、沒有快速明暗閃爍的粒子。
   ・6.7.1 程式設計改動：改成 ES module、共用 newyear-time.js；Esc 改在捕捉階段攔下（不讓底下的彈窗、放大卡也跟著關）；多 moment() 查詢。
   ・6.8.1 跨年那一刻 v2〈一起升空〉：12/31 23:00 起動態載入 newyear-moment2.js＋newyear-sound.js，23:59:30～00:00:16 由 v2 播（見該檔）；
     v2 沒載入成功（網路、舊瀏覽器）或播放時出錯，23:59:50 照舊播下面的 v1（runMoment）。v2 播放期間低調煙火暫停、這張畫布清空。
     新增選項：timestamps()（回顧句用：畫面已讀到的卡片時間）、onV2Ready()（v2 載入好了，app 讓預告票根出現聲音鈕）。
     onMoment 多兩步：'lift'（00:00 光點起飛，app 先不要換月）、'reveal'（00:00:13 邀請卡浮上來）；'end' 第二個參數 { revealed }。
   ========================================================================== */
import { T, phaseAt, inMoment, tpeDay, countdownLabel, FAVICON, TPE } from './newyear-time.js';

const root = window;

  /* 預設字（創意總監定稿 5.4；程式設計可用 labels 選項覆寫） */
  var LABELS = {
    countdownEyebrow: '2026 倒數',
    yearFrom: '2026',
    yearTo: '2027',
    line1: '謝謝 2026 的每一道光',
    line2: '2027，新年快樂',
    note: '12 月的感謝都還在「清單」裡',
    en: 'Thank you for every light in 2026. Happy New Year.',
    close: '回到感謝牆',
    srAnnounce: '2027 年到了。謝謝 2026 的每一道光，2027，新年快樂。'
  };

  /* 顏色：暖金為主、少量冰白（不做彩虹多色） */
  var PALETTE = {
    countdown: ['#ffcf73', '#ffcf73', '#ffe3a3', '#ffb75e', '#fff2d6', '#d9ecff'],
    newyear:   ['#ffe3a3', '#ffcf73', '#fff2d6', '#ffc89a', '#e6f2ff', '#d9ecff'],
    moment:    ['#ffcf73', '#ffe3a3', '#fff2d6', '#ffb75e', '#d9ecff']
  };

  function createNewYearFx(opts) {
    opts = opts || {};
    var nowMs = typeof opts.nowMs === 'function' ? opts.nowMs : Date.now;
    var reduced = !!opts.reducedMotion;
    var labels = Object.assign({}, LABELS, opts.labels || {});
    var onPhase = opts.onPhase || null;     // (phase) → app 重新跑 updateFestivalUI（換標題、class）
    var onMoment = opts.onMoment || null;   // ('countdown' | 'flip' | 'end') → app 在 flip 時換月、在 end 時顯示空牆邀請卡
    var onTick = opts.onTick || null;       // (ms) 最多每 60 秒一次，可用來更新倒數小字
    var timestamps = opts.timestamps || null; // 6.8.1：() → 全部卡片的 created_at（回顧句「這一年亮起了 N 道光」）
    var onV2Ready = opts.onV2Ready || null; // 6.8.1：v2 模組載入好了
    var host = opts.host || document.body;
    var autoMoment = opts.autoMoment !== false;

    var running = false, destroyed = false;
    var canvas = null, ctx = null, W = 0, H = 0, scale = 1, sprites = {};
    var raf = 0, lastT = 0, idleFrames = 0, burstTimer = 0, clockTimer = 0, lastBurstAt = 0;
    var mode = 'ambient';                    // 'ambient' | 'moment'
    var lastPhase = null, momentDone = false, momentState = null;
    var st = { frames: 0, busyMs: 0, activeMs: 0, bursts: 0, peak: 0, since: performance.now() };
    /* 6.8.1 v2：mod＝newyear-moment2.js、snd＝聲音控制器、show＝正在播的那一場 */
    var V2_LOAD = T.MIDNIGHT - 3600e3, V2_FROM = T.MIDNIGHT - 30000;
    var v2 = { mod: null, snd: null, loading: false, failedAt: 0, show: null, waitFrom: 0 };   // 6.8.1

    /* ---------- 粒子（結構陣列，固定容量，不在動畫中配置記憶體） ---------- */
    var CAP = 1800;
    var px = new Float32Array(CAP), py = new Float32Array(CAP), vx = new Float32Array(CAP), vy = new Float32Array(CAP);
    var life = new Float32Array(CAP), maxLife = new Float32Array(CAP), size = new Float32Array(CAP), drag = new Float32Array(CAP), grav = new Float32Array(CAP), alpha0 = new Float32Array(CAP);
    var col = new Uint8Array(CAP), n = 0;
    var rockets = [], box = null;                        // {x,y,tx,ty,t,dur,sx,sy,col,burst}
    var colors = [];

    function isBig() { return W >= 2400; }
    function isPhone() { return W <= 768; }

    /* ---------- 畫布 ---------- */
    function ensureCanvas() {
      if (canvas || reduced) return;
      canvas = document.createElement('canvas');
      canvas.className = 'ny-fx';
      canvas.setAttribute('aria-hidden', 'true');
      var amb = host.querySelector(':scope > .ambient');
      if (amb && amb.nextSibling) host.insertBefore(canvas, amb.nextSibling); else host.insertBefore(canvas, host.firstChild);
      ctx = canvas.getContext('2d', { alpha: true });
      resize();
      root.addEventListener('resize', onResize, { passive: true });
    }
    var resizeTimer = 0;
    function onResize() { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150); }
    function resize() {
      if (!canvas) return;
      W = root.innerWidth; H = root.innerHeight;
      var dpr = Math.min(root.devicePixelRatio || 1, 1.5);
      var budget = 2.2e6;                    // 畫布總像素上限（約 1920×1150）
      scale = Math.min(dpr, Math.sqrt(budget / Math.max(1, W * H)));
      canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      buildSprites();
    }
    function setPalette(name) {
      colors = PALETTE[name] || PALETTE.countdown;
      // 6.7.1：換色盤時還在空中的粒子／火箭可能指到新色盤沒有的顏色（倒數期 6 色→跨年那一刻 5 色），drawImage 會丟錯：一律折回範圍內
      for (var i = 0; i < n; i++) if (col[i] >= colors.length) col[i] = col[i] % colors.length;
      for (var r = 0; r < rockets.length; r++) if (rockets[r].col >= colors.length) rockets[r].col = rockets[r].col % colors.length;
      if (canvas) buildSprites();
    }
    function buildSprites() {
      sprites = {};
      colors.forEach(function (c, i) {
        var s = document.createElement('canvas'), R = 32; s.width = s.height = R * 2;
        var g = s.getContext('2d'), gr = g.createRadialGradient(R, R, 0, R, R, R);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.18, c);
        gr.addColorStop(0.45, hexA(c, 0.35));
        gr.addColorStop(1, hexA(c, 0));
        g.fillStyle = gr; g.fillRect(0, 0, R * 2, R * 2);
        sprites[i] = s;
      });
    }
    function hexA(hex, a) {
      var v = parseInt(hex.slice(1), 16);
      return 'rgba(' + (v >> 16 & 255) + ',' + (v >> 8 & 255) + ',' + (v & 255) + ',' + a + ')';
    }

    /* ---------- 發射與綻放 ---------- */
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function launch(o) {
      // o: { x, y（目標，0–1 比例）, R（綻放半徑 px）, count, kind, rocket(bool), col }
      var tx = o.x * W, ty = o.y * H;
      var c = o.col != null ? o.col : (Math.random() * colors.length) | 0;
      if (o.rocket === false) { burst(tx, ty, o, c); return; }
      var sx = tx + rnd(-0.04, 0.04) * W, sy = H + 10;
      rockets.push({ x: sx, y: sy, sx: sx, sy: sy, tx: tx, ty: ty, t: 0, dur: rnd(0.9, 1.25) * (o.kind === 'willow' ? 1.1 : 1), col: c, o: o });
      wake();
    }
    function burst(x, y, o, c) {
      var now = performance.now();
      lastBurstAt = now; st.bursts++;
      var R = o.R, k = o.count | 0, kind = o.kind || 'peony';
      for (var i = 0; i < k && n < CAP; i++) {
        var a = (i / k) * Math.PI * 2 + rnd(-0.08, 0.08);
        var d, sp, L, g, dr, sz;
        if (kind === 'ring') { sp = R * 2.0; dr = 2.0; L = rnd(1.3, 1.7); g = 18; sz = rnd(2.0, 2.6); }
        else if (kind === 'willow') { sp = R * rnd(1.2, 1.7); dr = 1.25; L = rnd(2.6, 3.4); g = 46; sz = rnd(1.8, 2.4); }
        else { d = Math.sqrt(Math.random()); sp = R * 2.2 * (0.55 + 0.45 * d); dr = 2.2; L = rnd(1.5, 2.2); g = 30; sz = rnd(2.0, 2.8); }
        var j = n++;
        px[j] = x; py[j] = y; vx[j] = Math.cos(a) * sp; vy[j] = Math.sin(a) * sp;
        life[j] = L; maxLife[j] = L; drag[j] = dr; grav[j] = g; size[j] = sz * (o.sizeK || 1);
        alpha0[j] = o.alpha || 1;
        col[j] = (Math.random() < 0.82) ? c : (Math.random() * colors.length) | 0;
      }
      if (n > st.peak) st.peak = n;
      wake();
    }

    /* ---------- 動畫迴圈 ---------- */
    function fps() { return mode === 'moment' ? (isBig() ? 45 : 60) : 24; }
    function wake() {
      if (!running || reduced || !canvas || raf || document.hidden) return;
      idleFrames = 0; lastT = 0;
      raf = root.requestAnimationFrame(loop);
    }
    function loop(t) {
      raf = 0;
      if (!running || document.hidden) return;
      raf = root.requestAnimationFrame(loop);
      var minDt = 1000 / fps() - 1.5;
      if (lastT && t - lastT < minDt) return;
      var dt = lastT ? Math.min((t - lastT) / 1000, 0.06) : 1 / fps();
      lastT = t;
      var t0 = performance.now();
      step(dt); draw(dt);
      var t1 = performance.now();
      st.frames++; st.busyMs += t1 - t0; st.activeMs += dt * 1000;
      if (n === 0 && rockets.length === 0) {
        if (++idleFrames > 12) {           // 拖尾淡完再停
          ctx.clearRect(0, 0, W, H); box = null;
          root.cancelAnimationFrame(raf); raf = 0;
        }
      } else idleFrames = 0;
    }
    function step(dt) {
      for (var r = rockets.length - 1; r >= 0; r--) {
        var k = rockets[r]; k.t += dt;
        var p = Math.min(1, k.t / k.dur), e = 1 - Math.pow(1 - p, 2.2);
        k.x = k.sx + (k.tx - k.sx) * e; k.y = k.sy + (k.ty - k.sy) * e;
        if (p >= 1) { rockets.splice(r, 1); burst(k.tx, k.ty, k.o, k.col); }
      }
      var i = 0;
      while (i < n) {
        life[i] -= dt;
        if (life[i] <= 0) {                 // 和最後一顆交換，維持緊密陣列
          n--; px[i] = px[n]; py[i] = py[n]; vx[i] = vx[n]; vy[i] = vy[n]; life[i] = life[n]; maxLife[i] = maxLife[n];
          size[i] = size[n]; drag[i] = drag[n]; grav[i] = grav[n]; col[i] = col[n]; alpha0[i] = alpha0[n];
          continue;
        }
        var f = Math.exp(-drag[i] * dt);
        vx[i] *= f; vy[i] = vy[i] * f + grav[i] * dt;
        px[i] += vx[i] * dt; py[i] += vy[i] * dt;
        i++;
      }
    }
    function draw(dt) {
      // 拖尾：每格把舊畫面淡掉一部分（destination-out），不用另外畫線
      // 只處理「有粒子的範圍」（本格＋上一格的外框，含拖尾邊距），不碰整張畫布：一朵煙火通常只佔畫面 5～15%
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, i0;
      for (i0 = 0; i0 < n; i0++) { if (px[i0] < x0) x0 = px[i0]; if (px[i0] > x1) x1 = px[i0]; if (py[i0] < y0) y0 = py[i0]; if (py[i0] > y1) y1 = py[i0]; }
      for (i0 = 0; i0 < rockets.length; i0++) { var rk = rockets[i0]; x0 = Math.min(x0, rk.x, rk.sx); x1 = Math.max(x1, rk.x, rk.sx); y0 = Math.min(y0, rk.y); y1 = Math.max(y1, rk.y + 60, rk.sy); }
      var pad = 40, bb = x1 >= x0 ? [x0 - pad, y0 - pad, x1 + pad, y1 + pad] : null;
      var u = bb && box ? [Math.min(bb[0], box[0]), Math.min(bb[1], box[1]), Math.max(bb[2], box[2]), Math.max(bb[3], box[3])] : (bb || box);
      box = bb || (box && idleFrames < 12 ? box : null);
      if (u) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'rgba(0,0,0,' + (1 - Math.pow(0.0009, dt)).toFixed(3) + ')';
        ctx.fillRect(Math.max(0, u[0]), Math.max(0, u[1]), Math.min(W, u[2]) - Math.max(0, u[0]), Math.min(H, u[3]) - Math.max(0, u[1]));
      }
      ctx.globalCompositeOperation = 'lighter';
      for (var r = 0; r < rockets.length; r++) {
        var k = rockets[r], s = 7;
        ctx.globalAlpha = 0.55 * (k.o.alpha || 1);
        ctx.drawImage(sprites[k.col], k.x - s / 2, k.y - s / 2, s, s);
      }
      for (var i = 0; i < n; i++) {
        var q = life[i] / maxLife[i];
        var a = alpha0[i] * (q > 0.85 ? (1 - q) / 0.15 : Math.pow(q / 0.85, 1.4)); // 0.15 秒柔和亮起（不閃），再慢慢熄
        if (a < 0.02) continue;
        var sz = size[i] * (2.6 + 1.4 * q);
        ctx.globalAlpha = a;
        ctx.drawImage(sprites[col[i]], px[i] - sz / 2, py[i] - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    /* ---------- 低調模式：零星、緩慢 ---------- */
    function ambientShot() {
      var ph = phaseAt(nowMs());
      var phone = isPhone(), big = isBig();
      var base = Math.min(W, H);
      var R = base * (phone ? 0.16 : 0.11) * rnd(0.75, 1.15);
      var x = Math.random() < 0.5 ? rnd(0.05, 0.36) : rnd(0.64, 0.95);   // 偏兩側，避開視線中心
      var y = rnd(0.10, 0.42);
      var soft = ph === 'newyear' ? 0.62 : 0.72;                          // 新年期更淡（黎明）
      launch({ x: x, y: y, R: R, count: phone ? 26 : big ? 64 : 46, kind: Math.random() < 0.25 ? 'ring' : 'peony', alpha: soft, sizeK: big ? 1.25 : 1 });
      if (!phone && Math.random() < 0.22) {                               // 偶爾一朵小的跟在旁邊
        setTimeout(function () { if (running && mode === 'ambient') launch({ x: Math.min(0.95, Math.max(0.05, x + rnd(-0.08, 0.08))), y: y + rnd(0.04, 0.1), R: R * 0.6, count: big ? 34 : 26, alpha: soft * 0.85, sizeK: big ? 1.2 : 1 }); }, rnd(700, 1100));
      }
    }
    function scheduleAmbient() {
      clearTimeout(burstTimer); burstTimer = 0;
      if (!running || reduced || document.hidden || mode !== 'ambient') return;
      var ph = phaseAt(nowMs());
      if (ph === 'off') return;
      var phone = isPhone();
      var lo = ph === 'newyear' ? 7000 : 4500, hi = ph === 'newyear' ? 13000 : 9000;
      if (phone) { lo *= 1.6; hi *= 1.6; }
      burstTimer = setTimeout(function () { ambientShot(); scheduleAmbient(); }, rnd(lo, hi));
    }

    /* ---------- 跨年那一刻 ---------- */
    function buildStage() {
      var scrim = document.createElement('div'); scrim.className = 'ny-scrim'; scrim.setAttribute('aria-hidden', 'true');
      var stage = document.createElement('div'); stage.className = 'ny-stage';
      stage.innerHTML =
        '<div class="ny-count-wrap" aria-hidden="true"><p class="ny-eyebrow">' + esc(labels.countdownEyebrow) + '</p><p class="ny-num"><span>10</span></p></div>'
        + '<div class="ny-board" aria-hidden="true">' + tiles(labels.yearFrom, labels.yearTo) + '</div>'
        + '<div class="ny-caption"><p class="ny-l1">' + esc(labels.line1) + '</p><p class="ny-l2">' + esc(labels.line2) + '</p>'
        + '<p class="ny-note">' + esc(labels.note) + '</p>' + (labels.en ? '<p class="ny-en" lang="en">' + esc(labels.en) + '</p>' : '') + '</div>'
        + '<p class="ny-sr" role="status" aria-live="polite"></p>'
        + '<button type="button" class="ny-close">' + esc(labels.close) + '</button>';
      host.appendChild(scrim); host.appendChild(stage);
      stage.querySelector('.ny-close').addEventListener('click', function () { endMoment(true); });
      return { scrim: scrim, stage: stage };
    }
    function tiles(a, b) {
      var h = '';
      for (var i = 0; i < a.length; i++) {
        var x = a[i], y = b[i] || x, flip = x !== y;
        h += '<span class="ny-tile' + (flip ? ' is-flip' : '') + '">'
          + '<span class="ny-half ny-top"><b>' + (flip ? y : x) + '</b></span>'       // 上半（新數字，翻開後露出）
          + '<span class="ny-half ny-bot"><b>' + x + '</b></span>'                    // 下半（舊數字，翻完被蓋住）
          + (flip ? '<span class="ny-half ny-top ny-flap-a"><b>' + x + '</b></span><span class="ny-half ny-bot ny-flap-b"><b>' + y + '</b></span>' : '')
          + '</span>';
      }
      return h;
    }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    // Esc 在捕捉階段攔下：只關跨年那一刻，不讓底下的放大卡、彈窗也跟著關（6.7.1）
    function onKey(e) { if (e.key === 'Escape' && momentState) { e.preventDefault(); e.stopImmediatePropagation(); endMoment(true); } }

    /* clock：自動模式用伺服器時間；celebrate() 手動模式用虛擬時鐘（從 23:59:50 或 00:00:00 起算） */
    function runMoment(clock) {
      if (momentState) return;
      momentDone = true;
      var els = buildStage();
      momentState = { clock: clock, els: els, flipped: false, lastNum: null, shots: 0, nextShotAt: 0, ended: false };
      host.classList.add('ny-moment');
      document.addEventListener('keydown', onKey, true);
      requestAnimationFrame(function () { els.scrim.classList.add('is-on'); els.stage.classList.add('is-on'); });
      mode = 'moment'; clearTimeout(burstTimer);
      if (canvas) { canvas.classList.add('is-moment'); setPalette('moment'); }
      if (onMoment) try { onMoment('countdown'); } catch (e) {}
      momentTick();
    }
    function momentTick() {
      var m = momentState; if (!m || m.ended) return;
      var e = m.clock() - T.MIDNIGHT;                 // 距離 00:00:00 的毫秒（負數＝還在倒數）
      var stage = m.els.stage;
      if (e < 0) {
        var num = Math.min(10, Math.ceil(-e / 1000));
        if (num !== m.lastNum) {
          m.lastNum = num;
          stage.classList.add('is-count');
          var holder = stage.querySelector('.ny-num');
          holder.innerHTML = '<span' + (reduced ? '' : ' class="is-in"') + '>' + num + '</span>';
          if (!reduced && num <= 3) launch({ x: num === 3 ? 0.18 : num === 2 ? 0.82 : 0.5, y: 0.2, R: Math.min(W, H) * 0.05, count: 18, alpha: 0.55 });  // 倒數最後三秒，左右各一點小光
        }
      } else if (!m.flipped) {
        m.flipped = true;
        stage.classList.remove('is-count'); stage.classList.add('is-flip');
        setTimeout(function () { if (momentState === m) stage.classList.add('is-turn'); }, reduced ? 0 : 450);
        setTimeout(function () {
          if (momentState !== m) return;
          stage.classList.add('is-caption');
          stage.querySelector('.ny-sr').textContent = labels.srAnnounce;
        }, reduced ? 0 : 1700);
        if (onMoment) try { onMoment('flip'); } catch (er) {}
        if (onPhase) { lastPhase = 'newyear'; try { onPhase('newyear'); } catch (er2) {} }
      }
      if (e >= 0 && !reduced && canvas) momentFireworks(e);
      if (e >= T.POST - 1600 && !stage.classList.contains('is-out')) { stage.classList.add('is-out'); m.els.scrim.classList.add('is-out'); }
      if (e >= T.POST) { endMoment(false); return; }
      m.timer = setTimeout(momentTick, e < 0 ? Math.max(30, Math.min(250, (-e) % 1000 || 250)) : 120);
    }
    /* 翻牌後的煙火編排（時間以 00:00:00 起算）：
       0～1.2s 兩側齊放 → 1.2～9s 每 0.45～0.7s 一朵（左右、上方交錯，不擋中間數字）→ 9～12s 頂端金色垂柳（慢慢落下、不閃）→ 之後收尾、回低調 */
    function momentFireworks(e) {
      var m = momentState, t = performance.now();
      if (t < m.nextShotAt || t - lastBurstAt < 400) return;
      var big = isBig(), phone = isPhone(), base = Math.min(W, H);
      var K = big ? 1.35 : phone ? 0.7 : 1, cnt = big ? 110 : phone ? 52 : 84;
      if (e < 1200) {
        launch({ x: m.shots % 2 ? 0.8 : 0.2, y: 0.26, R: base * 0.17 * K, count: cnt, kind: 'peony', rocket: false, sizeK: big ? 1.3 : 1 });
        m.nextShotAt = t + 450;
      } else if (e < 9000) {
        var side = m.shots % 3, x = side === 0 ? rnd(0.08, 0.3) : side === 1 ? rnd(0.7, 0.92) : rnd(0.35, 0.65);
        var y = side === 2 ? rnd(0.08, 0.16) : rnd(0.14, 0.4);
        launch({ x: x, y: y, R: base * rnd(0.12, 0.18) * K, count: cnt, kind: Math.random() < 0.3 ? 'ring' : 'peony', sizeK: big ? 1.3 : 1 });
        m.nextShotAt = t + rnd(450, 700);
      } else if (e < 12000) {
        launch({ x: rnd(0.1, 0.9), y: rnd(0.1, 0.24), R: base * 0.2 * K, count: Math.round(cnt * 1.2), kind: 'willow', rocket: false, col: Math.random() < 0.7 ? 0 : 1, sizeK: big ? 1.3 : 1 });
        m.nextShotAt = t + 600;
      } else return;
      m.shots++;
    }
    function endMoment(byUser) {
      var m = momentState; if (!m || m.ended) return;
      m.ended = true; clearTimeout(m.timer);
      document.removeEventListener('keydown', onKey, true);
      var els = m.els;
      els.stage.classList.add('is-out'); els.scrim.classList.add('is-out');
      setTimeout(function () { els.stage.remove(); els.scrim.remove(); }, byUser ? 500 : 1700);
      host.classList.remove('ny-moment');
      momentState = null; mode = 'ambient';
      if (canvas) { canvas.classList.remove('is-moment'); setPalette(phaseAt(nowMs()) === 'newyear' ? 'newyear' : 'countdown'); }
      // 使用者在倒數中途關掉：通知 app（app 以伺服器時間為準，00:00 才換新年期）；lastPhase 不先改，00:00 時 checkClock 才會換新年期色盤（6.7.1）
      if (!m.flipped && onPhase) { try { onPhase('newyear'); } catch (e) {} }
      if (onMoment) try { onMoment('end'); } catch (e2) {}
      scheduleAmbient();
    }

    /* ---------- 6.8.1 跨年那一刻 v2 ---------- */
    function ensureV2() {
      if (v2.mod || v2.loading || (v2.failedAt && Date.now() - v2.failedAt < 60000)) return;
      v2.loading = true;
      Promise.all([import('./newyear-moment2.js'), import('./newyear-sound.js')]).then(function (m) {
        v2.mod = m[0]; v2.snd = m[1].soundCtl();
        if (onV2Ready) try { onV2Ready(); } catch (e) {}
        if (running) checkClock();
      }).catch(function (e) { v2.failedAt = Date.now(); console.warn('[newyear] 跨年那一刻 v2 沒有載入，會照舊播 v1', e); })
        .then(function () { v2.loading = false; if (running && !v2.mod) checkClock(); });   // 沒載入成功：馬上讓 v1 接手（不等下一次時鐘檢查）
    }
    function runV2() {
      momentDone = true;
      mode = 'moment'; clearTimeout(burstTimer); burstTimer = 0;
      n = 0; rockets.length = 0; if (ctx) ctx.clearRect(0, 0, W, H);   // 低調煙火先收起來（v2 有自己的畫布）
      try {
        v2.show = v2.mod.createMoment2({
          clock: nowMs, still: function () { return reduced; }, sound: v2.snd, labels: labels,
          recap: function () { return timestamps ? v2.mod.recapCount(timestamps()) : null; },
          onStep: v2Step,
        });
        v2.show.start();
        if (!v2.show.running()) v2Done({ revealed: false, flipped: nowMs() >= T.MIDNIGHT });
      } catch (e) {
        console.error('[newyear] 跨年那一刻 v2 出錯，改播 v1', e);
        v2.show = null; v2.mod = null; v2.failedAt = Date.now(); momentDone = false; mode = 'ambient';
      }
    }
    function v2Step(step, info) {
      if (step === 'newyear') { lastPhase = 'newyear'; if (onPhase) try { onPhase('newyear'); } catch (e) {} return; }
      if (step === 'end') { v2Done(info || {}); return; }
      if (onMoment) try { onMoment(step, info); } catch (e) {}
    }
    function v2Done(info) {
      if (!v2.show && mode !== 'moment') return;
      v2.show = null; mode = 'ambient';
      if (info.error) { v2.mod = null; v2.failedAt = Date.now(); momentDone = false; }   // 播放中出錯：還在 23:59:50～00:00:16 的話，下一次時鐘檢查改播 v1
      if (canvas) setPalette(phaseAt(nowMs()) === 'newyear' ? 'newyear' : 'countdown');
      if (!info.flipped && onPhase) { try { onPhase('newyear'); } catch (e) {} }   // 倒數中途關掉：app 以伺服器時間為準，00:00 才換新年期（同 v1）
      if (onMoment) try { onMoment('end', info); } catch (e2) {}
      scheduleAmbient();
      if (info.error && running) setTimeout(checkClock, 0);
    }

    /* ---------- 時鐘：只在邊界附近醒來（最多每 60 秒一次） ---------- */
    function checkClock() {
      clearTimeout(clockTimer); clockTimer = 0;
      if (!running) return;
      var t = nowMs(), ph = phaseAt(t);
      if (ph !== lastPhase && !momentState) {
        var first = lastPhase === null; lastPhase = ph;
        if (!first && onPhase) try { onPhase(ph); } catch (e) {}
        setPalette(ph === 'newyear' ? 'newyear' : 'countdown');
        if (ph === 'off') { clearTimeout(burstTimer); } else scheduleAmbient();
      }
      if (onTick) try { onTick(t); } catch (e) {}
      if (autoMoment && !momentDone && !momentState && !v2.show && t >= V2_LOAD && t < T.MIDNIGHT + T.POST) ensureV2();   // 6.8.1
      if (autoMoment && !momentDone && !momentState && !v2.show) {
        if (v2.mod && t >= V2_FROM && t < T.MIDNIGHT + T.POST) runV2();
        else if (inMoment(t) && v2.loading && Date.now() - (v2.waitFrom || (v2.waitFrom = Date.now())) < 2500) {   // 23:59:50 之後才開頁：v2 還在載入，最多等 2.5 秒（載入好會自己再檢查一次）
          clearTimeout(clockTimer); clockTimer = setTimeout(checkClock, 250); return;
        }
        else if (inMoment(t)) runMoment(nowMs);       // v2 沒載入（或出錯）：照舊播 v1
      }
      var bounds = [T.START, V2_LOAD, V2_FROM, T.MIDNIGHT - T.PRE, T.MIDNIGHT, T.END, (tpeDay(t) + 1) * 864e5 - TPE];
      var wait = 60000;
      bounds.forEach(function (b) { if (b > t) wait = Math.min(wait, b - t); });
      clockTimer = setTimeout(checkClock, Math.max(50, wait + 20));
    }

    function onVis() {
      if (!running) return;
      if (document.hidden) {
        clearTimeout(burstTimer); burstTimer = 0;
        if (raf) { root.cancelAnimationFrame(raf); raf = 0; }
      } else {
        if (momentState && momentState.clock() - T.MIDNIGHT >= T.POST) endMoment(false);
        checkClock();
        if (n || rockets.length) wake();
        scheduleAmbient();
      }
    }

    /* ---------- 對外介面 ---------- */
    var api = {
      start: function () {
        if (destroyed || running) return api;
        running = true;
        setPalette(phaseAt(nowMs()) === 'newyear' ? 'newyear' : 'countdown');
        ensureCanvas();
        document.addEventListener('visibilitychange', onVis);
        checkClock();
        if (!reduced && mode === 'ambient' && phaseAt(nowMs()) !== 'off') {
          setTimeout(function () { if (running && mode === 'ambient' && !document.hidden) ambientShot(); }, 1200);   // 開頁後第一朵稍早出現
        }
        return api;
      },
      stop: function () {
        running = false;
        clearTimeout(burstTimer); clearTimeout(clockTimer); burstTimer = clockTimer = 0;
        if (raf) { root.cancelAnimationFrame(raf); raf = 0; }
        n = 0; rockets.length = 0;
        if (ctx) ctx.clearRect(0, 0, W, H);
        document.removeEventListener('visibilitychange', onVis);
        if (momentState) endMoment(true);
        if (v2.show) v2.show.end(true);       // 6.8.1（期間結束、destroy）
        return api;
      },
      /* 手動播放跨年那一刻（測試、管理員預覽用）。{ countdown: true } 從 10 秒倒數開始；預設直接翻牌 */
      celebrate: function (o) {
        o = o || {};
        if (momentState) return api;
        if (!running) api.start();
        var startAt = T.MIDNIGHT - (o.countdown ? T.PRE : 0), t0 = performance.now();
        runMoment(function () { return startAt + (performance.now() - t0); });
        return api;
      },
      /* 測試用：立刻放一朵低調煙火 */
      shoot: function () { if (running && !reduced) ambientShot(); return api; },
      setReducedMotion: function (v) {
        v = !!v; if (v === reduced) return api;
        var keep = v2.show; v2.show = null;   // 6.8.1：v2 正在播時不要停掉它（它每一格自己看 still()，直接換成靜態版）
        var was = running; api.stop(); reduced = v; v2.show = keep;
        if (v && canvas) { root.removeEventListener('resize', onResize); canvas.remove(); canvas = null; ctx = null; }
        if (was) api.start();
        return api;
      },
      /* 跨年那一刻是否正在顯示（app.js 用來延後其他彈窗） */
      moment: function () { return !!momentState || !!(v2.show && v2.show.running() && v2.show.e() >= -10); },
      /* 6.8.1：聲音控制器（v2 載入後才有；預告票根的聲音鈕用）、正在播的 v2（測試用） */
      sound: function () { return v2.snd; },
      v2: function () { return v2.show; },
      v2Loaded: function () { return !!v2.mod; },
      destroy: function () { api.stop(); destroyed = true; if (canvas) { root.removeEventListener('resize', onResize); canvas.remove(); canvas = null; } },
      /* 量效能用：frames＝實際畫了幾格、busyMs＝引擎自己花的腳本時間、activeMs＝動畫迴圈開著的總時間 */
      stats: function (reset) {
        var o = { frames: st.frames, busyMs: Math.round(st.busyMs * 10) / 10, activeMs: Math.round(st.activeMs), bursts: st.bursts, peakParticles: st.peak,
          elapsedMs: Math.round(performance.now() - st.since), canvas: canvas ? canvas.width + 'x' + canvas.height : 'none', scale: Math.round(scale * 100) / 100, running: !!raf };
        if (reset) st = { frames: 0, busyMs: 0, activeMs: 0, bursts: 0, peak: 0, since: performance.now() };
        return o;
      }
    };
    return api;
  }

export { createNewYearFx, LABELS };
root.NewYearFx = { createNewYearFx: createNewYearFx, phaseAt: phaseAt, inMoment: inMoment, countdownLabel: countdownLabel, FAVICON: FAVICON, T: T, LABELS: LABELS };
