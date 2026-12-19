'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Levels = require('../js/levels.js');

const THEMES = ['meadow', 'flowerbed', 'path', 'fence', 'thicket', 'pond', 'cloud', 'hive_out', 'hive_in'];
const TARGETS = [5, 6, 8, 8, 10, 10, 12, 14, 16];

test('恰好 9 关，主题顺序固定', () => {
  assert.equal(Levels.count(), 9);
  assert.equal(Levels.LEVELS.length, 9);
  assert.deepEqual(Levels.LEVELS.map(l => l.theme), THEMES);
});

test('每关目标花蜜 = 5/6/8/8/10/10/12/14/16', () => {
  assert.deepEqual(Levels.LEVELS.map(l => l.target), TARGETS);
});

test('每关 id 连续 1..9，且有名称与背景', () => {
  Levels.LEVELS.forEach((lv, i) => {
    assert.equal(lv.id, i + 1);
    assert.ok(lv.name && lv.name.length > 0, `关卡 ${lv.id} 有名称`);
    assert.equal(lv.bg, `bg_garden_${lv.theme}.jpg`);
  });
});

test('每关 target>0、可采花朵数 >= target、且配置了障碍物', () => {
  for (const lv of Levels.LEVELS) {
    assert.ok(lv.target > 0, `关卡 ${lv.id} target>0`);
    assert.ok(lv.flowers.length >= lv.target, `关卡 ${lv.id} 花朵数 >= target`);
    assert.ok(Array.isArray(lv.hazards) && lv.hazards.length > 0, `关卡 ${lv.id} 配置了障碍物`);
    const seen = new Set();
    for (const f of lv.flowers) {
      assert.ok(f.x >= 0 && f.x <= 960, `关卡 ${lv.id} 花朵 x 在画布内`);
      assert.ok(f.y >= 0 && f.y <= 540, `关卡 ${lv.id} 花朵 y 在画布内`);
      assert.ok(f.id != null && !seen.has(f.id), `关卡 ${lv.id} 花朵 id 唯一`);
      seen.add(f.id);
      assert.ok(['daisy', 'tulip', 'clover', 'sunflower'].includes(f.type));
      assert.ok(['pink', 'yellow', 'purple'].includes(f.color));
    }
  }
});

test('getLevel 返回对应关卡，越界返回 undefined', () => {
  assert.equal(Levels.getLevel(0).id, 1);
  assert.equal(Levels.getLevel(8).theme, 'hive_in');
  assert.equal(Levels.getLevel(9), undefined);
});
