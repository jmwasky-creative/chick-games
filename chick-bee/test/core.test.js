'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../js/core.js');

function tickUntil(state, cond, maxSteps = 400) {
  let all = [];
  for (let i = 0; i < maxSteps && !cond(); i++) {
    all = all.concat(Core.update(state, 0.05));
  }
  return all;
}
function hasEvent(evs, type) {
  return evs.some(e => e.type === type);
}
function mockStorage() {
  const mem = {};
  return {
    getItem: k => (Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    mem
  };
}

test('createRun 初始状态：hearts=4, timeLeft=720, levelIndex=0, honey=0, playing', () => {
  const s = Core.createRun();
  assert.equal(s.hearts, 4);
  assert.equal(s.timeLeft, 720);
  assert.equal(s.levelIndex, 0);
  assert.equal(s.honey, 0);
  assert.equal(s.status, 'playing');
  assert.equal(s.target, 5);
});

test('点击移动：tap(x,y) 后蜜蜂朝目标移动（随时间靠近）', () => {
  const s = Core.createRun();
  s.hazards = [];
  const x0 = s.bee.x;
  Core.tap(s, 900, 270);
  assert.equal(s.bee.tx, 900);
  assert.equal(s.bee.ty, 270);
  Core.update(s, 0.1);
  const x1 = s.bee.x;
  assert.ok(x1 > x0, `蜜蜂向右靠近：${x0} -> ${x1}`);
  Core.update(s, 0.1);
  assert.ok(s.bee.x > x1, '继续靠近目标');
});

test('点花自动采蜜：collected、honey+1、collect 事件，同一朵花不能重复采', () => {
  const s = Core.createRun();
  s.hazards = [];
  const f = s.flowers[0];
  Core.tap(s, f.x, f.y);
  assert.equal(s.targetFlowerId, f.id, 'tap 花朵把目标设为该花');
  const evs = tickUntil(s, () => f.collected);
  assert.equal(f.collected, true);
  assert.equal(s.honey, 1);
  const collect = evs.find(e => e.type === 'collect');
  assert.ok(collect, '产生 collect 事件');
  assert.equal(collect.flowerType, f.type, '事件带花型，供图鉴点亮');
  assert.equal(collect.flowerColor, f.color, '事件带花色，供图鉴点亮');

  Core.tap(s, f.x, f.y);
  tickUntil(s, () => false, 20);
  assert.equal(s.honey, 1, '同一朵花不重复采');
});

test('过关：honey 达到 target → levelClear，进入下一关并清零 honey，保留爱心与时间', () => {
  const s = Core.createRun();
  s.hazards = [];
  const h0 = s.hearts;
  const t0 = s.timeLeft;
  s.honey = s.target - 1;
  const f = s.flowers.find(fl => !fl.collected);
  Core.tap(s, f.x, f.y);
  const evs = tickUntil(s, () => s.levelIndex === 1);
  assert.ok(hasEvent(evs, 'levelClear'), '产生 levelClear 事件');
  assert.equal(s.levelIndex, 1);
  assert.equal(s.honey, 0, '过关后花蜜清零');
  assert.equal(s.hearts, h0, '爱心保留');
  assert.ok(s.timeLeft <= t0 && s.timeLeft > t0 - 10, '时间跨关延续而非重置');
  assert.equal(s.target, 6, '载入下一关目标');
});

test('第 9 关清完 → runClear 胜利结算', () => {
  const s = Core.createRun({ levelIndex: 8 });
  s.hazards = [];
  s.honey = s.target - 1;
  const f = s.flowers[0];
  Core.tap(s, f.x, f.y);
  const evs = tickUntil(s, () => s.status === 'runClear');
  assert.ok(hasEvent(evs, 'runClear'), '产生 runClear 事件');
  assert.equal(s.status, 'runClear');
  assert.equal(s.levelIndex, 8);
});

test('爱心：撞飞行杂物 −1、无敌窗口内不重复扣、0 心整局结束', () => {
  const s = Core.createRun();
  s.hazards = [{ x: s.bee.x, y: s.bee.y, vx: 0, vy: 0, type: 'leaf', r: 26 }];
  let evs = Core.update(s, 0.016);
  assert.equal(s.hearts, 3);
  assert.ok(hasEvent(evs, 'hit'), '产生 hit 事件');

  evs = Core.update(s, 0.016);
  assert.equal(s.hearts, 3, '无敌窗口内不重复扣血');

  s.invuln = 0;
  s.hearts = 1;
  s.hazards = [{ x: s.bee.x, y: s.bee.y, vx: 0, vy: 0, type: 'leaf', r: 26 }];
  evs = Core.update(s, 0.016);
  assert.equal(s.hearts, 0);
  assert.equal(s.status, 'gameOver');
  assert.ok(hasEvent(evs, 'gameOver'), '产生 gameOver 事件');
});

test('计时：update 按 dt 递减，归零 → timeup 整局结束', () => {
  const s = Core.createRun();
  s.hazards = [];
  Core.update(s, 0.05);
  assert.ok(Math.abs(s.timeLeft - 719.95) < 1e-6);
  s.timeLeft = 0.05;
  const evs = Core.update(s, 0.05);
  assert.equal(s.timeLeft, 0);
  assert.equal(s.status, 'timeup');
  assert.ok(hasEvent(evs, 'timeup'));
});

test('dt 钳制：单帧 dt 不超过 0.1s', () => {
  const s = Core.createRun();
  s.hazards = [];
  Core.update(s, 10);
  assert.ok(Math.abs(s.timeLeft - 719.9) < 1e-6, '传入 10s 只扣 0.1s');
});

test('同一帧优先级：过关 > 爱心耗尽 > 时间耗尽', () => {
  const s = Core.createRun();
  s.hazards = [];
  s.honey = s.target - 1;
  s.hearts = 1;
  s.timeLeft = 0.01;
  const f = s.flowers[0];
  s.bee.x = f.x;
  s.bee.y = f.y;
  Core.tap(s, f.x, f.y);
  const evs = Core.update(s, 0.05);
  assert.ok(hasEvent(evs, 'levelClear'), '过关事件优先');
  assert.ok(!hasEvent(evs, 'timeup'), '同帧不判超时');
  assert.ok(!hasEvent(evs, 'gameOver'), '同帧不判爱心耗尽');
  assert.equal(s.levelIndex, 1);
  assert.equal(s.status, 'playing');
});

test('边界/上限：honey 不超过 target，蜜蜂位置限制在画布内', () => {
  const s = Core.createRun();
  s.hazards = [];
  s.honey = s.target;
  const f = s.flowers[0];
  Core.tap(s, f.x, f.y);
  tickUntil(s, () => false, 60);
  assert.ok(s.honey <= s.target, 'honey 不超过 target');

  Core.tap(s, 5000, -2000);
  for (let i = 0; i < 200; i++) Core.update(s, 0.05);
  assert.ok(s.bee.x >= 0 && s.bee.x <= 960, '蜜蜂 x 在画布内');
  assert.ok(s.bee.y >= 0 && s.bee.y <= 540, '蜜蜂 y 在画布内');
});

test('星级公式：基础 1 星，爱心>=3 加 1，剩余时间>=30% 加 1', () => {
  const s = Core.createRun();
  s.hearts = 4; s.timeLeft = 720;
  assert.equal(Core.starsFor(s), 3);
  s.hearts = 2; s.timeLeft = 720;
  assert.equal(Core.starsFor(s), 2);
  s.hearts = 4; s.timeLeft = 100;
  assert.equal(Core.starsFor(s), 2);
  s.hearts = 2; s.timeLeft = 100;
  assert.equal(Core.starsFor(s), 1);
  s.hearts = 3; s.timeLeft = 720 * 0.3;
  assert.equal(Core.starsFor(s), 3, '时间恰好 30% 也算达标');
});

test('save 结构：stars 为每关星数字典，album 为花型数组，unlocked 为已解锁最高关', () => {
  const st = mockStorage();
  const d0 = Core.loadProgress(st);
  assert.equal(d0.unlocked, 1);
  assert.deepEqual(d0.stars, {});
  assert.deepEqual(d0.album, []);
  assert.equal(d0.muted, false);

  const d1 = Core.recordLevelResult(d0, 0, 3);
  assert.equal(d1.stars['1'], 3);
  assert.equal(d1.unlocked, 2);

  const d2 = Core.recordLevelResult(d1, 0, 1);
  assert.equal(d2.stars['1'], 3, '保存每关最高星');

  const d3 = Core.unlockFlower(d2, { type: 'daisy', color: 'pink' });
  assert.ok(d3.album.includes('daisy_pink'));
  const d4 = Core.unlockFlower(d3, { type: 'daisy', color: 'pink' });
  assert.equal(d4.album.length, 1, '花型不重复点亮');

  Core.saveProgress(st, d4);
  const loaded = Core.loadProgress(st);
  assert.equal(loaded.unlocked, 2);
  assert.equal(loaded.stars['1'], 3);
  assert.ok(loaded.album.includes('daisy_pink'));
  assert.ok(st.mem[Core.SAVE_KEY], '写入了 chick_bee_save_v1');
});

test('存档容错：坏 JSON 与不可用 storage 回退默认', () => {
  const st = mockStorage();
  st.mem[Core.SAVE_KEY] = '{bad json';
  const d = Core.loadProgress(st);
  assert.equal(d.unlocked, 1);
  assert.deepEqual(d.stars, {});
  assert.deepEqual(Core.loadProgress(null), Core.defaultSave());
  assert.doesNotThrow(() => Core.saveProgress(null, {}));
});

test('暂停：非 playing 状态下 update 不再推进时间', () => {
  const s = Core.createRun();
  s.hazards = [];
  s.status = 'paused';
  const t0 = s.timeLeft;
  Core.update(s, 1);
  assert.equal(s.timeLeft, t0);
});
