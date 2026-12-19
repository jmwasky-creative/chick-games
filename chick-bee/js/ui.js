/* 小蜜蜂采蜜 - 界面：开始 / 选关 / 暂停 / 结算 / 图鉴 */
(function (global) {
  'use strict';
  var Levels = global.ChickBeeLevels;
  var screens = {};
  var SCREEN_NAMES = ['menu', 'levels', 'album', 'pause', 'result'];

  function init() {
    SCREEN_NAMES.forEach(function (n) {
      screens[n] = document.getElementById('screen-' + n);
    });
  }

  function show(name) {
    SCREEN_NAMES.forEach(function (n) {
      if (screens[n]) screens[n].classList.toggle('hidden', n !== name);
    });
  }

  function starsText(n) {
    n = Math.max(0, Math.min(3, n || 0));
    return '★'.repeat(n) + '☆'.repeat(3 - n);
  }

  function updateMenu(save) {
    var el = document.getElementById('menu-progress');
    if (!el) return;
    var total = 0;
    for (var k in (save.stars || {})) total += save.stars[k] || 0;
    el.textContent = '已解锁 ' + save.unlocked + ' 关 · 共 ' + total + ' 颗星';
  }

  function buildLevels(save, onPick) {
    var grid = document.getElementById('level-grid');
    if (!grid) return;
    grid.innerHTML = '';
    Levels.LEVELS.forEach(function (lv, i) {
      var unlocked = i + 1 <= save.unlocked;
      var b = document.createElement('button');
      b.className = 'level-btn' + (unlocked ? '' : ' locked');
      b.disabled = !unlocked;
      var stars = (save.stars || {})[i + 1] || 0;
      b.innerHTML = '<span class="lv-no">' + (i + 1) + '</span>' +
        '<span class="lv-name">' + lv.name + '</span>' +
        '<span class="lv-stars">' + starsText(stars) + '</span>';
      if (unlocked) {
        b.addEventListener('click', function () { onPick(i); });
      }
      grid.appendChild(b);
    });
  }

  function buildAlbum(save) {
    var grid = document.getElementById('album-grid');
    if (!grid) return;
    grid.innerHTML = '';
    var album = (save && save.album) || [];
    var items = [];
    ['daisy', 'tulip', 'clover', 'sunflower'].forEach(function (type) {
      ['pink', 'yellow', 'purple'].forEach(function (color) {
        items.push({
          img: 'flower_' + type + '_' + color + '_idle.png',
          label: ({ daisy: '雏菊', tulip: '郁金香', clover: '三叶草', sunflower: '向日葵' })[type] +
            '·' + ({ pink: '粉', yellow: '黄', purple: '紫' })[color],
          locked: album.indexOf(type + '_' + color) === -1
        });
      });
    });
    ['leaf', 'petal', 'bug', 'pebble'].forEach(function (type) {
      items.push({
        img: 'hazard_' + type + '_01.png',
        label: ({ leaf: '落叶', petal: '花瓣', bug: '小虫', pebble: '石子' })[type],
        locked: false
      });
    });
    items.push({ img: 'bee_fly_01.png', label: '小蜜蜂', locked: false });
    items.push({ img: 'hive.png', label: '蜂巢', locked: false });
    items.push({ img: 'jar_full.png', label: '满蜜罐', locked: false });
    items.push({ img: 'heart_full.png', label: '爱心', locked: false });

    items.forEach(function (it) {
      var d = document.createElement('div');
      d.className = 'album-item' + (it.locked ? ' locked' : '');
      var im = document.createElement('img');
      im.src = 'assets/img/' + it.img;
      im.alt = it.label;
      var sp = document.createElement('span');
      sp.textContent = it.locked ? '？？？' : it.label;
      d.appendChild(im);
      d.appendChild(sp);
      grid.appendChild(d);
    });
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.ceil(sec));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function showResult(kind, stars, state) {
    var titleEl = document.getElementById('result-title');
    var starsEl = document.getElementById('result-stars');
    var infoEl = document.getElementById('result-info');
    if (!titleEl || !starsEl || !infoEl) return;

    var title;
    if (kind === 'win') title = '花园大丰收！';
    else if (kind === 'timeup') title = '时间到啦';
    else title = '小蜜蜂休息一下';

    var info;
    if (kind === 'win') {
      info = '9 关全部完成！剩余爱心 ' + state.hearts + ' · 剩余时间 ' + fmtTime(state.timeLeft);
    } else if (kind === 'timeup') {
      info = '12 分钟到啦，已经玩到第 ' + (state.levelIndex + 1) + ' 关。再试一次吧！';
    } else {
      info = '爱心用完啦，已经玩到第 ' + (state.levelIndex + 1) + ' 关。再试一次吧！';
    }

    titleEl.textContent = title;
    starsEl.textContent = starsText(stars);
    infoEl.textContent = info;
    show('result');
  }

  function updateSound(muted) {
    var ids = ['btn-sound-menu', 'btn-pause-sound'];
    ids.forEach(function (id) {
      var b = document.getElementById(id);
      if (!b) return;
      var im = b.querySelector('img');
      var sp = b.querySelector('span');
      if (im) im.src = 'assets/img/' + (muted ? 'btn_sound_off.png' : 'btn_sound_on.png');
      if (sp) sp.textContent = '音效：' + (muted ? '关' : '开');
    });
  }

  global.ChickBeeUI = {
    init: init,
    show: show,
    updateMenu: updateMenu,
    buildLevels: buildLevels,
    buildAlbum: buildAlbum,
    showResult: showResult,
    updateSound: updateSound
  };
})(window);
