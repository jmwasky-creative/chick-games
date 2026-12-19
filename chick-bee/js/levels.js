/* 小蜜蜂采蜜 - 9 关关卡数据（纯数据，Node 与浏览器通用） */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ChickBeeLevels = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  var THEMES = ['meadow', 'flowerbed', 'path', 'fence', 'thicket', 'pond', 'cloud', 'hive_out', 'hive_in'];
  var TARGETS = [5, 6, 8, 8, 10, 10, 12, 14, 16];
  var NAMES = [
    '花园初飞', '花丛热身', '高低花枝', '风来了', '蝶舞花间',
    '花瓣雨', '蜂巢小路', '飞舞杂物', '花园大丰收'
  ];
  var FEATURES = [
    '基础飞行 · 点击 · 自动采蜜',
    '花朵变多 · 出现单个飞行杂物',
    '花朵有高低 · 需要上下飞',
    '起风了 · 花瓣横向飘',
    '更多飞行杂物',
    '花瓣雨 · 飘落的小花瓣',
    '窄道地形 · 篱笆与树丛',
    '杂物更快更密',
    '综合关 · 花园大丰收'
  ];
  var FLOWER_TYPES = ['daisy', 'tulip', 'clover', 'sunflower'];
  var COLORS = ['pink', 'yellow', 'purple'];
  var HAZARD_TYPES = ['leaf', 'petal', 'bug', 'pebble'];

  function buildFlowers(levelId, count) {
    var cells = [];
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 6; c++) cells.push({ c: c, r: r });
    }
    // 固定种子的线性同余随机，保证每次载入布局一致
    var seed = (levelId * 2654435761) % 2147483647;
    function rnd() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    for (var i = cells.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = cells[i]; cells[i] = cells[j]; cells[j] = t;
    }
    var out = [];
    for (var k = 0; k < count; k++) {
      var cell = cells[k % cells.length];
      out.push({
        id: 'L' + levelId + 'F' + k,
        type: FLOWER_TYPES[(k + levelId) % FLOWER_TYPES.length],
        color: COLORS[(k + levelId) % COLORS.length],
        x: 96 + cell.c * 152 + Math.floor(rnd() * 40),
        y: 96 + cell.r * 112 + Math.floor(rnd() * 30)
      });
    }
    return out;
  }

  function buildHazards(levelId, count) {
    var out = [];
    for (var i = 0; i < count; i++) {
      var fromLeft = i % 2 === 0;
      var speed = 55 + levelId * 6 + (i % 3) * 12;
      out.push({
        type: HAZARD_TYPES[(i + levelId) % HAZARD_TYPES.length],
        x: fromLeft ? -50 : 1010,
        y: 90 + ((i * 97 + levelId * 53) % 360),
        vx: fromLeft ? speed : -speed,
        vy: (i % 2 === 0 ? 1 : -1) * (8 + levelId * 2),
        r: 22 + (i % 3) * 4
      });
    }
    return out;
  }

  var LEVELS = THEMES.map(function (theme, i) {
    var levelId = i + 1;
    var target = TARGETS[i];
    var hazardCount = 1 + Math.floor(i / 2);
    return {
      id: levelId,
      theme: theme,
      name: NAMES[i],
      feature: FEATURES[i],
      bg: 'bg_garden_' + theme + '.jpg',
      target: target,
      // 比目标多几朵，给小朋友留一点容错空间
      flowers: buildFlowers(levelId, target + 3),
      hazards: buildHazards(levelId, hazardCount)
    };
  });

  function getLevel(index) {
    return LEVELS[index];
  }

  return {
    THEMES: THEMES,
    TARGETS: TARGETS,
    FLOWER_TYPES: FLOWER_TYPES,
    COLORS: COLORS,
    HAZARD_TYPES: HAZARD_TYPES,
    LEVELS: LEVELS,
    count: function () { return LEVELS.length; },
    getLevel: getLevel
  };
});
