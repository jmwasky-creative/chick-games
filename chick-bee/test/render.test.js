'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Render = require('../js/render.js');
const Core = require('../js/core.js');

function fakeImg(id) {
  return { id: id || 'img', complete: true, naturalWidth: 16, naturalHeight: 16 };
}

function mockCanvas() {
  const drawn = [];
  const ctx = {
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    font: '',
    textAlign: '',
    textBaseline: '',
    lineWidth: 0,
    lineJoin: '',
    strokeStyle: '',
    fillStyle: '',
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    strokeText() {},
    fillText() {},
    drawImage(im) { drawn.push(im && im.id ? im.id : im); }
  };
  return {
    canvas: { getContext() { return ctx; } },
    drawn
  };
}

test('lookupImg：预载带扩展名时，无扩展名也能命中（回归蜜蜂缺失）', () => {
  const map = {
    'bee_fly_01.png': fakeImg('bee'),
    'heart_full.png': fakeImg('heart'),
    'hive.png': fakeImg('hive'),
    'cloud_tile.png': fakeImg('cloud'),
    'bg_garden_meadow.jpg': fakeImg('bg')
  };
  assert.equal(Render.lookupImg(map, 'bee_fly_01').id, 'bee');
  assert.equal(Render.lookupImg(map, 'bee_fly_01.png').id, 'bee');
  assert.equal(Render.lookupImg(map, 'heart_full').id, 'heart');
  assert.equal(Render.lookupImg(map, 'hive').id, 'hive');
  assert.equal(Render.lookupImg(map, 'cloud_tile').id, 'cloud');
  assert.equal(Render.lookupImg(map, 'bg_garden_meadow.jpg').id, 'bg');
  assert.equal(Render.lookupImg(map, 'bg_garden_meadow').id, 'bg');
  assert.equal(Render.lookupImg(map, 'missing'), null);
});

test('draw：mock 带扩展名图集时蜜蜂/花朵/爱心/蜂巢/粒子都会 drawImage', () => {
  const { canvas, drawn } = mockCanvas();
  const state = Core.createRun();
  state.hazards = [];
  const flower = state.flowers[0];
  const flowerKey = 'flower_' + flower.type + '_' + flower.color + '_idle.png';
  const map = {
    'bg_garden_meadow.jpg': fakeImg('bg'),
    'fg_meadow.png': fakeImg('fg'),
    'bee_idle_01.png': fakeImg('bee'),
    'bee_idle_02.png': fakeImg('bee2'),
    [flowerKey]: fakeImg('flower'),
    'hive.png': fakeImg('hive'),
    'heart_full.png': fakeImg('heart'),
    'heart_empty.png': fakeImg('heartEmpty'),
    'jar_empty.png': fakeImg('jar'),
    'progress_bar.png': fakeImg('pbar'),
    'btn_sound_on.png': fakeImg('snd'),
    'btn_pause.png': fakeImg('pause'),
    'fx_collect_01.png': fakeImg('fx'),
    'nectar_drop_01.png': fakeImg('drop')
  };
  Render.init(canvas, map);
  assert.ok(Render.ready('bee_idle_01'), 'ready(bee_idle_01) 应通过无扩展名查找');
  assert.ok(Render.ready('heart_full'));
  assert.ok(Render.ready('hive'));
  Render.draw(state, 0, [
    { name: 'fx_collect_01', x: 100, y: 100, size: 40, life: 0.5, max: 0.7, rot: 0 },
    { name: 'nectar_drop_01', x: 120, y: 110, size: 28, life: 0.4, max: 0.65, rot: 0 }
  ], null, false);
  assert.ok(drawn.includes('bg'), '背景');
  assert.ok(drawn.includes('bee'), '蜜蜂');
  assert.ok(drawn.includes('flower'), '花朵');
  assert.ok(drawn.includes('heart'), '爱心');
  assert.ok(drawn.includes('hive'), '蜂巢');
  assert.ok(drawn.includes('pbar'), '进度条');
  assert.ok(drawn.includes('fx'), '采集特效');
  assert.ok(drawn.includes('drop'), '花蜜粒子');
});

function canResolve(files, name) {
  const stems = new Set(files.map(f => f.replace(/\.(png|jpe?g|webp)$/i, '')));
  const base = String(name).replace(/\.(png|jpe?g|webp)$/i, '');
  return files.includes(name) || stems.has(name) || stems.has(base);
}

test('render/粒子用到的名字都能在 assetNames 里解析到', () => {
  const files = Render.assetNames();
  assert.equal(files.length, 109);
  const drawNames = [
    'cloud_tile', 'fg_meadow', 'hive',
    'heart_full', 'heart_empty',
    'btn_sound_off', 'btn_sound_on', 'btn_pause',
    'jar_full', 'jar_empty', 'progress_bar', 'progress_fill'
  ];
  for (let i = 1; i <= 8; i++) drawNames.push('bee_fly_0' + i);
  for (let i = 1; i <= 4; i++) drawNames.push('bee_collect_0' + i);
  drawNames.push('bee_happy_01', 'bee_happy_02');
  drawNames.push('bee_hurt_01', 'bee_hurt_02', 'bee_hurt_03');
  drawNames.push('bee_idle_01', 'bee_idle_02');
  ['daisy', 'tulip', 'clover', 'sunflower'].forEach(t => {
    ['pink', 'yellow', 'purple'].forEach(c => {
      drawNames.push('flower_' + t + '_' + c + '_idle');
      drawNames.push('flower_' + t + '_' + c + '_glow');
    });
  });
  ['bug', 'leaf', 'pebble', 'petal'].forEach(t => {
    drawNames.push('hazard_' + t + '_01', 'hazard_' + t + '_02');
  });
  ['cloud', 'fence', 'flowerbed', 'hive_in', 'hive_out', 'meadow', 'path', 'pond', 'thicket']
    .forEach(t => drawNames.push('bg_garden_' + t + '.jpg'));
  for (let i = 1; i <= 8; i++) drawNames.push('fx_clear_0' + i);
  for (let i = 1; i <= 6; i++) drawNames.push('fx_collect_0' + i);
  for (let i = 1; i <= 4; i++) drawNames.push('fx_hit_0' + i);
  for (let i = 1; i <= 3; i++) drawNames.push('nectar_drop_0' + i);
  const missing = drawNames.filter(n => !canResolve(files, n));
  assert.deepEqual(missing, [], '缺失素材 key: ' + missing.join(','));
});

test('runClear 分支会调用 flyStop（胜利结算停飞行声）', () => {
  const src = fs.readFileSync(path.join(__dirname, '../js/main.js'), 'utf8');
  const idx = src.indexOf("case 'runClear'");
  assert.ok(idx >= 0);
  const chunk = src.slice(idx, idx + 280);
  assert.match(chunk, /Audio\.flyStop\s*\(/);
  assert.match(chunk, /Audio\.sfx\.win\s*\(/);
});

test('109 张素材与两份 MANIFEST 文件名一致', () => {
  const imgDir = path.join(__dirname, '../assets/img');
  const files = fs.readdirSync(imgDir).filter(f => !f.startsWith('.')).sort();
  assert.equal(files.length, 109);

  function listed(csvPath) {
    return fs.readFileSync(csvPath, 'utf8').trim().split('\n').slice(1).map(line => {
      const rel = line.split(',')[0];
      return path.basename(rel);
    });
  }
  const listedNames = listed(path.join(__dirname, '../assets/MANIFEST_batch1.csv'))
    .concat(listed(path.join(__dirname, '../assets/MANIFEST_batch2.csv')))
    .sort();
  assert.deepEqual(files, listedNames);
});
