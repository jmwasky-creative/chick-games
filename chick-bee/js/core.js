/* 小蜜蜂采蜜 - 核心状态机（纯逻辑，无 DOM；Node 可 require，浏览器挂 window.ChickBeeCore） */
(function (root, factory) {
  'use strict';
  var api = factory(
    typeof require === 'function' ? require('./levels.js') : (root && root.ChickBeeLevels)
  );
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ChickBeeCore = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (Levels) {
  'use strict';

  var W = 960;
  var H = 540;
  var TOTAL_LEVELS = 9;
  var TOTAL_TIME = 720;          // 12:00，9 关合计
  var START_HEARTS = 4;
  var BEE_SPEED = 320;           // px/s
  var BEE_MARGIN = 24;
  var COLLECT_RADIUS = 46;       // 进入该半径自动采蜜
  var TAP_FLOWER_RADIUS = 80;    // 点花朵附近的判定范围
  var HIT_RADIUS = 30;
  var INVULN_TIME = 1.2;         // 受击无敌窗口
  var MAX_DT = 0.1;              // 单帧 dt 上限
  var SAVE_KEY = 'chick_bee_save_v1';

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function dist(ax, ay, bx, by) { return Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by)); }

  function emit(state, type, data) {
    var ev = { type: type };
    if (data) {
      for (var k in data) if (Object.prototype.hasOwnProperty.call(data, k)) ev[k] = data[k];
    }
    state.events.push(ev);
    return ev;
  }

  function loadLevelInto(state, index) {
    var lv = Levels.getLevel(index);
    state.target = lv.target;
    state.flowers = lv.flowers.map(function (f) {
      return { id: f.id, type: f.type, color: f.color, x: f.x, y: f.y, collected: false };
    });
    state.hazards = lv.hazards.map(function (h) {
      return { type: h.type, x: h.x, y: h.y, vx: h.vx, vy: h.vy, r: h.r };
    });
    state.bee.x = W / 2;
    state.bee.y = H / 2;
    state.bee.tx = W / 2;
    state.bee.ty = H / 2;
    state.bee.moving = false;
    state.targetFlowerId = null;
  }

  function createRun(opts) {
    opts = opts || {};
    var index = clamp(opts.levelIndex || 0, 0, TOTAL_LEVELS - 1);
    var state = {
      status: 'playing',
      hearts: START_HEARTS,
      timeLeft: TOTAL_TIME,
      levelIndex: index,
      honey: 0,
      target: 0,
      flowers: [],
      hazards: [],
      bee: { x: W / 2, y: H / 2, tx: W / 2, ty: H / 2, moving: false },
      targetFlowerId: null,
      invuln: 0,
      elapsed: 0,
      events: []
    };
    loadLevelInto(state, index);
    emit(state, 'levelStart', { level: index + 1 });
    return state;
  }

  function findFlower(state, id) {
    for (var i = 0; i < state.flowers.length; i++) {
      if (state.flowers[i].id === id) return state.flowers[i];
    }
    return null;
  }

  function tap(state, x, y) {
    if (!state || state.status !== 'playing') return;
    x = clamp(x, 0, W);
    y = clamp(y, 0, H);
    var best = null;
    var bestD = TAP_FLOWER_RADIUS;
    for (var i = 0; i < state.flowers.length; i++) {
      var f = state.flowers[i];
      if (f.collected) continue;
      var d = dist(x, y, f.x, f.y);
      if (d < bestD) { bestD = d; best = f; }
    }
    state.targetFlowerId = best ? best.id : null;
    state.bee.tx = best ? best.x : x;
    state.bee.ty = best ? best.y : y;
  }

  function starsFor(state) {
    var stars = 1;
    if (state.hearts >= 3) stars++;
    if (state.timeLeft >= TOTAL_TIME * 0.3) stars++;
    return stars;
  }

  function advanceLevel(state) {
    emit(state, 'levelClear', {
      level: state.levelIndex + 1,
      stars: starsFor(state)
    });
    if (state.levelIndex >= TOTAL_LEVELS - 1) {
      state.status = 'runClear';
      emit(state, 'runClear', {
        hearts: state.hearts,
        timeLeft: state.timeLeft,
        stars: starsFor(state)
      });
      return;
    }
    state.levelIndex += 1;
    loadLevelInto(state, state.levelIndex);
    state.honey = 0;
    emit(state, 'levelStart', { level: state.levelIndex + 1 });
  }

  function moveBee(state, dt) {
    var b = state.bee;
    var dx = b.tx - b.x;
    var dy = b.ty - b.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    var step = BEE_SPEED * dt;
    b.moving = d > 2;
    if (d <= step) {
      b.x = b.tx;
      b.y = b.ty;
    } else {
      b.x += dx / d * step;
      b.y += dy / d * step;
    }
    b.x = clamp(b.x, BEE_MARGIN, W - BEE_MARGIN);
    b.y = clamp(b.y, BEE_MARGIN, H - BEE_MARGIN);
  }

  function moveHazards(state, dt) {
    for (var i = 0; i < state.hazards.length; i++) {
      var h = state.hazards[i];
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (h.x < -60) h.x = W + 60;
      else if (h.x > W + 60) h.x = -60;
      if (h.y < -60) h.y = H + 60;
      else if (h.y > H + 60) h.y = -60;
    }
  }

  function checkHazards(state, dt) {
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
    if (state.invuln > 0) return;
    var b = state.bee;
    for (var i = 0; i < state.hazards.length; i++) {
      var h = state.hazards[i];
      if (dist(b.x, b.y, h.x, h.y) < HIT_RADIUS) {
        state.hearts = Math.max(0, state.hearts - 1);
        state.invuln = INVULN_TIME;
        emit(state, 'hit', { hearts: state.hearts });
        return;
      }
    }
  }

  function checkCollect(state) {
    if (state.targetFlowerId == null) return;
    var f = findFlower(state, state.targetFlowerId);
    if (!f || f.collected) { state.targetFlowerId = null; return; }
    var b = state.bee;
    if (dist(b.x, b.y, f.x, f.y) <= COLLECT_RADIUS) {
      f.collected = true;
      state.honey = Math.min(state.target, state.honey + 1);
      state.targetFlowerId = null;
      emit(state, 'collect', {
        flowerId: f.id,
        flowerType: f.type,
        flowerColor: f.color,
        honey: state.honey,
        x: f.x, y: f.y
      });
      if (state.honey >= state.target) advanceLevel(state);
    }
  }

  function update(state, dt) {
    if (!state || state.status !== 'playing') return [];
    dt = clamp(dt, 0, MAX_DT);
    var from = state.events.length;
    state.elapsed += dt;
    state.timeLeft = Math.max(0, state.timeLeft - dt);

    moveBee(state, dt);
    moveHazards(state, dt);
    checkHazards(state, dt);
    if (state.status === 'playing') checkCollect(state);

    // 同一帧内的结算优先级：过关 > 爱心耗尽 > 时间耗尽。
    // 本帧已过关时不再对"新一关"重复判负，否则会误报 timeup/gameOver。
    var clearedThisFrame = false;
    for (var i = from; i < state.events.length; i++) {
      if (state.events[i].type === 'levelClear') { clearedThisFrame = true; break; }
    }
    if (state.status === 'playing' && !clearedThisFrame) {
      if (state.honey >= state.target) {
        advanceLevel(state);
      } else if (state.hearts === 0) {
        state.status = 'gameOver';
        emit(state, 'gameOver', { reason: 'hearts' });
      } else if (state.timeLeft <= 0) {
        state.status = 'timeup';
        emit(state, 'timeup', {});
      }
    }
    return state.events.slice(from);
  }

  function defaultSave() {
    return { unlocked: 1, stars: {}, album: [], muted: false };
  }

  function loadProgress(storage) {
    if (!storage) return defaultSave();
    try {
      var raw = storage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      var data = JSON.parse(raw);
      var out = defaultSave();
      if (data && typeof data === 'object') {
        if (typeof data.unlocked === 'number') out.unlocked = clamp(data.unlocked, 1, TOTAL_LEVELS);
        if (data.stars && typeof data.stars === 'object') {
          for (var k in data.stars) {
            if (/^[1-9]$/.test(k)) out.stars[k] = clamp(data.stars[k] | 0, 0, 3);
          }
        }
        if (Array.isArray(data.album)) {
          out.album = data.album.filter(function (x) { return typeof x === 'string'; });
        }
        if (typeof data.muted === 'boolean') out.muted = data.muted;
      }
      return out;
    } catch (e) {
      return defaultSave();
    }
  }

  function saveProgress(storage, data) {
    if (!storage) return;
    try { storage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* 隐私模式/file:// 忽略 */ }
  }

  function flowerKey(flower) {
    return flower.type + '_' + flower.color;
  }

  function recordLevelResult(save, levelIndex, stars) {
    var next = {
      unlocked: Math.max(save.unlocked || 1, Math.min(TOTAL_LEVELS, levelIndex + 2)),
      stars: Object.assign({}, save.stars || {}),
      album: (save.album || []).slice(),
      muted: !!save.muted
    };
    var key = String(levelIndex + 1);
    next.stars[key] = Math.max(next.stars[key] || 0, stars);
    return next;
  }

  function unlockFlower(save, flower) {
    var next = {
      unlocked: save.unlocked || 1,
      stars: Object.assign({}, save.stars || {}),
      album: (save.album || []).slice(),
      muted: !!save.muted
    };
    var key = flowerKey(flower);
    if (next.album.indexOf(key) === -1) next.album.push(key);
    return next;
  }

  return {
    W: W, H: H,
    TOTAL_LEVELS: TOTAL_LEVELS,
    TOTAL_TIME: TOTAL_TIME,
    START_HEARTS: START_HEARTS,
    BEE_SPEED: BEE_SPEED,
    COLLECT_RADIUS: COLLECT_RADIUS,
    TAP_FLOWER_RADIUS: TAP_FLOWER_RADIUS,
    HIT_RADIUS: HIT_RADIUS,
    INVULN_TIME: INVULN_TIME,
    MAX_DT: MAX_DT,
    SAVE_KEY: SAVE_KEY,
    createRun: createRun,
    tap: tap,
    update: update,
    starsFor: starsFor,
    loadProgress: loadProgress,
    saveProgress: saveProgress,
    recordLevelResult: recordLevelResult,
    flowerKey: flowerKey,
    unlockFlower: unlockFlower,
    defaultSave: defaultSave
  };
});
