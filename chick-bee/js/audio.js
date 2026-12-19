/* 小蜜蜂采蜜 - WebAudio 合成音效（无外部音频文件，首次手势后解锁） */
(function (global) {
  'use strict';
  var ctx = null;
  var master = null;
  var enabled = true;
  var fly = null;

  function ac() {
    if (!ctx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? 0.5 : 0;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function unlock() { ac(); }

  function setEnabled(b) {
    enabled = !!b;
    if (!enabled) flyStop();
    if (master) master.gain.setTargetAtTime(enabled ? 0.5 : 0, ctx.currentTime, 0.02);
  }

  function isEnabled() { return enabled; }

  function tone(opt) {
    if (!enabled) return;
    var c = ac(); if (!c) return;
    var t0 = c.currentTime + (opt.delay || 0);
    var dur = opt.dur || 0.15;
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = opt.type || 'sine';
    osc.frequency.setValueAtTime(opt.freq || 440, t0);
    if (opt.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, opt.to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(opt.vol == null ? 0.2 : opt.vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  }

  function noise(opt) {
    if (!enabled) return;
    var c = ac(); if (!c) return;
    var dur = opt.dur || 0.2;
    var len = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource(); src.buffer = buf;
    var f = c.createBiquadFilter();
    f.type = opt.filter || 'bandpass';
    f.frequency.value = opt.freq || 900;
    f.Q.value = opt.q || 1;
    var g = c.createGain(); g.gain.value = opt.vol == null ? 0.25 : opt.vol;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(c.currentTime + (opt.delay || 0));
  }

  /* 飞行「呜呜」声：低频锯齿 + 5.5Hz 颤音，随移动改变音量 */
  function flyStart() {
    if (fly || !enabled) return;
    var c = ac(); if (!c) return;
    var osc = c.createOscillator();
    var lfo = c.createOscillator();
    var lfoGain = c.createGain();
    var filter = c.createBiquadFilter();
    var g = c.createGain();
    osc.type = 'sawtooth'; osc.frequency.value = 108;
    lfo.type = 'sine'; lfo.frequency.value = 5.5;
    lfoGain.gain.value = 16;
    filter.type = 'lowpass'; filter.frequency.value = 420;
    g.gain.value = 0.0001;
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
    osc.connect(filter); filter.connect(g); g.connect(master);
    osc.start(); lfo.start();
    g.gain.setTargetAtTime(0.045, c.currentTime, 0.1);
    fly = { osc: osc, lfo: lfo, g: g };
  }

  function flyUpdate(moving) {
    if (!fly) return;
    var c = ac(); if (!c) return;
    fly.g.gain.setTargetAtTime(moving ? 0.045 : 0.012, c.currentTime, 0.08);
  }

  function flyStop() {
    if (!fly) return;
    var c = ac();
    var n = fly; fly = null;
    if (!c) return;
    try {
      n.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.03);
      setTimeout(function () {
        try { n.osc.stop(); n.lfo.stop(); } catch (e) { /* 已停止 */ }
      }, 200);
    } catch (e) { /* 忽略 */ }
  }

  var SFX = {
    click: function () { tone({ freq: 660, to: 880, dur: 0.08, type: 'triangle', vol: 0.18 }); },
    collect: function () {
      tone({ freq: 880, dur: 0.1, type: 'triangle', vol: 0.2 });
      tone({ freq: 1320, dur: 0.14, type: 'sine', vol: 0.16, delay: 0.08 });
    },
    hit: function () {
      tone({ freq: 220, to: 90, dur: 0.22, type: 'square', vol: 0.18 });
      noise({ dur: 0.16, freq: 500, vol: 0.14, filter: 'lowpass' });
    },
    levelClear: function () {
      [523, 659, 784].forEach(function (f, i) {
        tone({ freq: f, dur: 0.18, type: 'triangle', vol: 0.18, delay: i * 0.09 });
      });
    },
    win: function () {
      [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) {
        tone({ freq: f, dur: 0.26, type: 'triangle', vol: 0.18, delay: i * 0.13 });
      });
    }
  };

  global.ChickBeeAudio = {
    unlock: unlock,
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    flyStart: flyStart,
    flyUpdate: flyUpdate,
    flyStop: flyStop,
    sfx: SFX
  };
})(window);
