/* =========================================================================
   PROCEDURAL WEBAUDIO SFX ENGINE (Tactile mechanical clicks, snaps & sparks)
   ========================================================================= */
window.SD = window.SD || {};

window.SD.SFX = (() => {
  let ctx = null;
  let muted = false;
  try { muted = localStorage.getItem('sd-mute') === '1'; } catch (e) {}

  function ensure() {
    if (muted) return null;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function tone(freq, dur, type = 'sine', gainVal = 0.08, endFreq = null, delay = 0) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  }

  function noiseBurst(dur = 0.04, gainVal = 0.06, bandFreq = 1800, delay = 0) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(bandFreq, t0);
    filter.Q.setValueAtTime(2.2, t0);
    const g = c.createGain();
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start(t0);
  }

  return {
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      try { localStorage.setItem('sd-mute', muted ? '1' : '0'); } catch (e) {}
      const wave = document.getElementById('sfx-wave');
      if (wave) wave.style.display = muted ? 'none' : '';
      if (!muted) this.click();
    },
    click() {
      tone(540, 0.045, 'triangle', 0.055, 680);
    },
    pickup() {
      noiseBurst(0.03, 0.04, 1400);
      tone(340, 0.065, 'sine', 0.065, 510);
    },
    // Realistic mechanical connector latch click + contact lock!
    snap() {
      noiseBurst(0.025, 0.09, 2600, 0);
      tone(320, 0.04, 'triangle', 0.09, 760, 0);
      noiseBurst(0.02, 0.07, 3400, 0.042);
      tone(920, 0.07, 'sine', 0.07, 1320, 0.042);
    },
    unplug() {
      noiseBurst(0.03, 0.06, 1600);
      tone(500, 0.075, 'triangle', 0.07, 210);
    },
    spark() {
      noiseBurst(0.05, 0.05, 4200);
    },
    ok() {
      tone(523.25, 0.085, 'sine', 0.075, null, 0);
      tone(659.25, 0.085, 'sine', 0.075, null, 0.075);
      tone(783.99, 0.14, 'sine', 0.08, null, 0.15);
    },
    bad() {
      tone(215, 0.14, 'sawtooth', 0.055, 145);
    }
  };
})();
