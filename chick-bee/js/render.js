/* 小蜜蜂采蜜 - Canvas 渲染（背景 / 花朵 / 障碍 / 蜜蜂 / 特效 / HUD） */
(function (root, factory) {
  'use strict';
  var Levels = typeof require === 'function'
    ? require('./levels.js')
    : (root && root.ChickBeeLevels);
  var api = factory(Levels);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ChickBeeRender = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (Levels) {
  'use strict';
  var ctx = null;
  var imgs = {};
  var EXT_RE = /\.(png|jpe?g|webp)$/i;

  function init(canvas, imageMap) {
    ctx = canvas.getContext('2d');
    imgs = imageMap || {};
    if (ctx) ctx.imageSmoothingEnabled = true;
  }

  function assetNames() {
    var names = [];
    function addRange(base, n, ext) {
      for (var i = 1; i <= n; i++) names.push(base + '_' + (i < 10 ? '0' + i : i) + '.' + ext);
    }
    addRange('bee_fly', 8, 'png');
    addRange('bee_collect', 4, 'png');
    addRange('bee_happy', 2, 'png');
    addRange('bee_hurt', 3, 'png');
    addRange('bee_idle', 2, 'png');
    ['album', 'back', 'confirm', 'map', 'next', 'pause', 'play', 'replay', 'resume', 'sound_off', 'sound_on']
      .forEach(function (n) { names.push('btn_' + n + '.png'); });
    names.push('cloud_tile.png', 'fg_meadow.png');
    ['daisy', 'tulip', 'clover', 'sunflower'].forEach(function (t) {
      ['pink', 'yellow', 'purple'].forEach(function (c) {
        names.push('flower_' + t + '_' + c + '_idle.png');
        names.push('flower_' + t + '_' + c + '_glow.png');
      });
    });
    addRange('fx_clear', 8, 'png');
    addRange('fx_collect', 6, 'png');
    addRange('fx_hit', 4, 'png');
    ['bug', 'leaf', 'pebble', 'petal'].forEach(function (t) { addRange('hazard_' + t, 2, 'png'); });
    addRange('heart_break', 2, 'png');
    names.push('heart_empty.png', 'heart_full.png');
    names.push('hive.png', 'jar_empty.png', 'jar_full.png');
    addRange('nectar_drop', 3, 'png');
    names.push('progress_bar.png', 'progress_fill.png', 'ui_album_frame.png');
    ['cloud', 'fence', 'flowerbed', 'hive_in', 'hive_out', 'meadow', 'path', 'pond', 'thicket']
      .forEach(function (t) { names.push('bg_garden_' + t + '.jpg'); });
    ['album', 'level', 'pause', 'result', 'start']
      .forEach(function (t) { names.push('ui_' + t + '_bg.jpg'); });
    return names;
  }

  function stem(name) {
    return String(name || '').replace(EXT_RE, '');
  }

  function lookupImg(map, name) {
    map = map || imgs;
    if (!name) return null;
    if (map[name]) return map[name];
    var base = stem(name);
    if (map[base]) return map[base];
    var exts = ['.png', '.jpg', '.jpeg', '.webp'];
    for (var i = 0; i < exts.length; i++) {
      if (map[base + exts[i]]) return map[base + exts[i]];
    }
    return null;
  }

  function isReady(im) {
    return !!(im && im.complete && im.naturalWidth > 0);
  }

  function ready(name) {
    return isReady(lookupImg(imgs, name));
  }

  function drawImg(name, x, y, w, h, alpha, rot) {
    if (!ctx || !ready(name)) return;
    var im = lookupImg(imgs, name);
    ctx.save();
    if (alpha != null && alpha < 1) ctx.globalAlpha = alpha;
    if (rot) {
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(rot);
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
    } else {
      ctx.drawImage(im, x, y, w, h);
    }
    ctx.restore();
  }

  function text(str, x, y, size, color, align, stroke) {
    if (!ctx) return;
    ctx.save();
    ctx.font = '700 ' + size + 'px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    if (stroke) {
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.ceil(sec));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function flowerName(f, suffix) {
    return 'flower_' + f.type + '_' + f.color + '_' + suffix;
  }

  function beeSeq(state, celebrating) {
    if (celebrating) return ['bee_happy_01', 'bee_happy_02'];
    if (state.invuln > 0 && Math.floor(state.elapsed * 14) % 2 === 0) {
      return ['bee_hurt_01', 'bee_hurt_02', 'bee_hurt_03'];
    }
    if (state.collectFlash > 0) {
      return ['bee_collect_01', 'bee_collect_02', 'bee_collect_03', 'bee_collect_04'];
    }
    if (state.bee.moving) {
      return ['bee_fly_01', 'bee_fly_02', 'bee_fly_03', 'bee_fly_04',
        'bee_fly_05', 'bee_fly_06', 'bee_fly_07', 'bee_fly_08'];
    }
    return ['bee_idle_01', 'bee_idle_02'];
  }

  function drawHud(state, time, muted) {
    for (var i = 0; i < 4; i++) {
      var hName = i < state.hearts ? 'heart_full' : 'heart_empty';
      var blink = state.invuln > 0 && Math.floor(time * 12) % 2 === 0 ? 0.35 : 1;
      drawImg(hName, 16 + i * 42, 14, 36, 36, blink);
    }
    var lv = Levels.getLevel(state.levelIndex);
    text('第 ' + (state.levelIndex + 1) + ' 关 · ' + lv.name, 480, 32, 22, '#FFF', 'center', '#4A3722');
    text(fmtTime(state.timeLeft), 770, 34, 26, '#FFF', 'center', '#4A3722');
    drawImg(muted ? 'btn_sound_off' : 'btn_sound_on', 824, 10, 44, 44);
    drawImg('btn_pause', 890, 10, 44, 44);
    drawImg(state.honey > 0 ? 'jar_full' : 'jar_empty', 16, 452, 52, 64);
    text(state.honey + ' / ' + state.target, 78, 486, 22, '#FFF', 'left', '#4A3722');
    var ratio = state.target > 0 ? Math.min(1, state.honey / state.target) : 0;
    drawImg('progress_bar', 280, 492, 360, 18);
    if (ratio > 0) drawImg('progress_fill', 282, 494, 356 * ratio, 14);
  }

  function drawParticles(particles) {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var a = Math.max(0, Math.min(1, p.life / p.max));
      drawImg(p.name, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size, a, p.rot || 0);
    }
  }

  function draw(state, time, particles, toast, muted) {
    if (!ctx) return;
    var lv = Levels.getLevel(state ? state.levelIndex : 0);
    drawImg(lv.bg, 0, 0, 960, 540);

    if (lv.theme === 'cloud') drawImg('cloud_tile', 0, 0, 256, 256, 0.45);
    if (lv.theme === 'meadow') drawImg('fg_meadow', 0, 474, 960, 66, 0.9);

    if (state) {
      for (var i = 0; i < state.flowers.length; i++) {
        var f = state.flowers[i];
        if (f.collected) {
          drawImg(flowerName(f, 'glow'), f.x - 38, f.y - 38, 76, 76, 0.16);
        } else {
          var isTarget = state.targetFlowerId === f.id;
          var pulse = 0.5 + 0.5 * Math.sin(time * 6);
          drawImg(flowerName(f, isTarget ? 'glow' : 'idle'),
            f.x - 38, f.y - 38, 76, 76, isTarget ? 0.8 + 0.2 * pulse : 1);
        }
      }
      drawImg('hive', 846, 72, 78, 78, 0.92);
      for (var j = 0; j < state.hazards.length; j++) {
        var h = state.hazards[j];
        var frame = (Math.floor(time * 8 + j) % 2) + 1;
        drawImg('hazard_' + h.type + '_0' + frame, h.x - 32, h.y - 32, 64, 64,
          1, Math.sin(time * 2 + j) * 0.35);
      }
      var seq = beeSeq(state, !!toast);
      var beeName = seq[Math.floor(time * 11) % seq.length];
      var blink = state.invuln > 0 && Math.floor(time * 16) % 2 === 0 ? 0.45 : 1;
      drawImg(beeName, state.bee.x - 44, state.bee.y - 44, 88, 88, blink);
    }

    drawParticles(particles || []);
    if (state) drawHud(state, time, muted);

    if (toast) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, toast.life);
      text(toast.text, 480, 132, 44, '#FFF', 'center', '#4A3722');
      ctx.restore();
    }
  }

  return {
    init: init,
    draw: draw,
    drawImg: drawImg,
    ready: ready,
    lookupImg: lookupImg,
    stem: stem,
    assetNames: assetNames
  };
});
