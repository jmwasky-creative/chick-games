/* 小蜜蜂采蜜 - 启动 / 输入 / 主循环 / 事件分发 */
(function (global) {
  'use strict';
  var Core = global.ChickBeeCore;
  var Levels = global.ChickBeeLevels;
  var Render = global.ChickBeeRender;
  var UI = global.ChickBeeUI;
  var W = 960, H = 540;

  // audio.js 缺失或 WebAudio 抛错时不阻断游戏
  function wrapAudio(raw) {
    function safe(obj, method, args) {
      try {
        if (obj && typeof obj[method] === 'function') return obj[method].apply(obj, args || []);
      } catch (e) { /* ignore */ }
    }
    return {
      unlock: function () { safe(raw, 'unlock'); },
      setEnabled: function (b) { safe(raw, 'setEnabled', [b]); },
      flyStart: function () { safe(raw, 'flyStart'); },
      flyUpdate: function (m) { safe(raw, 'flyUpdate', [m]); },
      flyStop: function () { safe(raw, 'flyStop'); },
      sfx: {
        click: function () { safe(raw && raw.sfx, 'click'); },
        collect: function () { safe(raw && raw.sfx, 'collect'); },
        hit: function () { safe(raw && raw.sfx, 'hit'); },
        levelClear: function () { safe(raw && raw.sfx, 'levelClear'); },
        win: function () { safe(raw && raw.sfx, 'win'); }
      }
    };
  }
  var Audio = wrapAudio(global.ChickBeeAudio);

  var canvas, app;
  var imgs = {};
  var state = null;
  var save = null;
  var screen = 'menu';
  var particles = [];
  var toast = null;
  var lastTs = 0;
  var lastLevelStars = 0;

  // file:// 或隐私模式下 localStorage 可能不可用，统一回退到内存存档
  function safeStorage() {
    try {
      var s = global.localStorage;
      s.getItem(Core.SAVE_KEY);
      return s;
    } catch (e) {
      return null;
    }
  }

  function assetNames() {
    return Render.assetNames();
  }

  function resize() {
    var s = Math.min(global.innerWidth / W, global.innerHeight / H);
    app.style.transform = 'scale(' + s + ')';
  }

  function burst(x, y, prefix, count, size) {
    for (var i = 0; i < count; i++) {
      particles.push({
        name: prefix + (1 + (i % count)),
        x: x + (Math.random() - 0.5) * 40,
        y: y + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 120,
        vy: -40 - Math.random() * 80,
        life: 0.7, max: 0.7, size: size,
        rot: (Math.random() - 0.5) * 0.6
      });
    }
  }

  function nectarBurst(x, y) {
    for (var i = 0; i < 3; i++) {
      particles.push({
        name: 'nectar_drop_0' + (i + 1),
        x: x, y: y,
        vx: (Math.random() - 0.5) * 110,
        vy: -60 - Math.random() * 70,
        life: 0.65, max: 0.65, size: 28,
        rot: (Math.random() - 0.5) * 0.5
      });
    }
  }

  function handleEvents(evs) {
    if (!evs) return;
    for (var i = 0; i < evs.length; i++) {
      var ev = evs[i];
      switch (ev.type) {
        case 'collect':
          Audio.sfx.collect();
          save = Core.unlockFlower(save, { type: ev.flowerType, color: ev.flowerColor });
          Core.saveProgress(safeStorage(), save);
          burst(ev.x, ev.y, 'fx_collect_0', 4, 60);
          nectarBurst(ev.x, ev.y);
          if (state) state.collectFlash = 0.35;
          break;
        case 'hit':
          Audio.sfx.hit();
          burst(state.bee.x, state.bee.y, 'fx_hit_0', 2, 76);
          break;
        case 'levelClear':
          Audio.sfx.levelClear();
          lastLevelStars = ev.stars;
          save = Core.recordLevelResult(save, ev.level - 1, ev.stars);
          Core.saveProgress(safeStorage(), save);
          UI.updateMenu(save);
          toast = { text: '第 ' + ev.level + ' 关过关！', life: 1.4 };
          for (var k = 0; k < 8; k++) {
            particles.push({
              name: 'fx_clear_0' + (1 + (k % 8)),
              x: 100 + Math.random() * 760,
              y: 120 + Math.random() * 220,
              vx: (Math.random() - 0.5) * 60,
              vy: -20 - Math.random() * 40,
              life: 1.3, max: 1.3, size: 64,
              rot: (Math.random() - 0.5) * 0.5
            });
          }
          break;
        case 'runClear':
          Audio.flyStop();
          Audio.sfx.win();
          showResult('win');
          break;
        case 'gameOver':
        case 'timeup':
          Audio.flyStop();
          Audio.sfx.hit();
          showResult(ev.type === 'timeup' ? 'timeup' : 'gameOver');
          break;
        default:
          break;
      }
    }
  }

  function showResult(kind) {
    screen = 'result';
    var stars = kind === 'win' ? lastLevelStars : 0;
    UI.showResult(kind, stars, state || { levelIndex: 0, hearts: 0, timeLeft: 0 });
  }

  function startRun(index) {
    state = Core.createRun({ levelIndex: index });
    state.collectFlash = 0;
    lastLevelStars = 0;
    particles = [];
    toast = null;
    screen = 'playing';
    UI.show(null);
    Audio.unlock();
    Audio.flyStart();
  }

  function pause() {
    if (screen !== 'playing' || !state) return;
    state.status = 'paused';
    screen = 'paused';
    Audio.flyStop();
    UI.updateSound(save.muted);
    UI.show('pause');
  }

  function resume() {
    if (screen !== 'paused' || !state) return;
    state.status = 'playing';
    screen = 'playing';
    UI.show(null);
    Audio.flyStart();
  }

  function goMenu() {
    screen = 'menu';
    state = null;
    particles = [];
    toast = null;
    Audio.flyStop();
    UI.updateMenu(save);
    UI.show('menu');
  }

  function toggleMute() {
    save.muted = !save.muted;
    Audio.setEnabled(!save.muted);
    if (!save.muted && screen === 'playing') Audio.flyStart();
    Core.saveProgress(safeStorage(), save);
    UI.updateSound(save.muted);
  }

  function bindUI() {
    document.getElementById('btn-start').addEventListener('click', function () {
      Audio.sfx.click();
      startRun(0); // 「开始游戏」始终从第 1 关开新局
    });
    document.getElementById('btn-levels').addEventListener('click', function () {
      Audio.sfx.click();
      UI.buildLevels(save, function (i) { startRun(i); });
      UI.show('levels');
    });
    document.getElementById('btn-album').addEventListener('click', function () {
      Audio.sfx.click();
      UI.buildAlbum(save);
      UI.show('album');
    });
    document.getElementById('btn-sound-menu').addEventListener('click', toggleMute);
    document.getElementById('btn-levels-back').addEventListener('click', goMenu);
    document.getElementById('btn-album-back').addEventListener('click', goMenu);
    document.getElementById('btn-resume').addEventListener('click', resume);
    document.getElementById('btn-pause-retry').addEventListener('click', function () {
      Audio.sfx.click();
      startRun(state ? state.levelIndex : 0);
    });
    document.getElementById('btn-pause-sound').addEventListener('click', toggleMute);
    document.getElementById('btn-pause-menu').addEventListener('click', goMenu);
    document.getElementById('btn-result-retry').addEventListener('click', function () {
      Audio.sfx.click();
      startRun(0); // 「再玩一次」从第 1 关开新局
    });
    document.getElementById('btn-result-menu').addEventListener('click', goMenu);
  }

  function bindInput() {
    // 任意首次手势解锁 AudioContext
    document.addEventListener('pointerdown', function () { Audio.unlock(); }, { once: true });

    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      Audio.unlock();
      if (screen !== 'playing' || !state) return;
      var rect = canvas.getBoundingClientRect();
      var x = (e.clientX - rect.left) / rect.width * W;
      var y = (e.clientY - rect.top) / rect.height * H;
      // HUD 按钮区域
      if (x >= 880 && x <= 944 && y >= 6 && y <= 62) { pause(); return; }
      if (x >= 812 && x <= 878 && y >= 6 && y <= 62) { toggleMute(); return; }
      Core.tap(state, x, y);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (screen === 'playing') pause();
        else if (screen === 'paused') resume();
        else if (screen === 'levels' || screen === 'album') goMenu();
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && screen === 'playing') pause();
    });
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    if (state && state.collectFlash > 0) state.collectFlash = Math.max(0, state.collectFlash - dt);
    if (toast) {
      toast.life -= dt;
      if (toast.life <= 0) toast = null;
    }
  }

  function loop(ts) {
    var dt = lastTs ? Math.min(Core.MAX_DT, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    if (screen === 'playing' && state) {
      var evs = Core.update(state, dt);
      if (evs.length) handleEvents(evs);
      Audio.flyUpdate(state.bee.moving);
      updateParticles(dt);
    }
    Render.draw(state, ts / 1000, particles, toast, save.muted);
    global.requestAnimationFrame(loop);
  }

  function boot() {
    canvas = document.getElementById('cv');
    app = document.getElementById('app');
    save = Core.loadProgress(safeStorage());
    Audio.setEnabled(!save.muted);
    UI.init();
    UI.updateMenu(save);
    UI.updateSound(save.muted);
    UI.show('menu');
    Render.init(canvas, imgs);
    bindUI();
    bindInput();
    resize();
    global.addEventListener('resize', resize);
    global.requestAnimationFrame(loop);
  }

  function preload() {
    var names = assetNames();
    var left = names.length;
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      boot();
    }
    names.forEach(function (n) {
      var im = new Image();
      im.onload = im.onerror = function () {
        left--;
        if (left <= 0) finish();
      };
      im.src = 'assets/img/' + n;
      // 同时登记带扩展名与无扩展名，供 render.drawImg('bee_fly_01') 查找
      imgs[n] = im;
      imgs[n.replace(/\.(png|jpe?g|webp)$/i, '')] = im;
    });
    // 图片很多时也不阻塞进入游戏
    global.setTimeout(finish, 2500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', preload);
  } else {
    preload();
  }
})(window);
