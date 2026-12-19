// Lightweight synthesized sound effects via Web Audio API
const Sound = (() => {
  let ctx = null;
  let muted = localStorage.getItem('md_muted') === '1';

  function ensureCtx() {
    if (!ctx && (window.AudioContext || window.webkitAudioContext)) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration = 0.09, type = 'triangle', gainVal = 0.08, delay = 0) {
    if (muted) return;
    const audio = ensureCtx();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      localStorage.setItem('md_muted', muted ? '1' : '0');
      return muted;
    },
    card: () => {
      tone(320, 0.06, 'sine', 0.06, 0);
      tone(460, 0.05, 'triangle', 0.04, 0.03);
    },
    coin: () => {
      tone(880, 0.08, 'sine', 0.07, 0);
      tone(1174, 0.12, 'sine', 0.06, 0.06);
    },
    action: () => {
      tone(520, 0.09, 'triangle', 0.08, 0);
      tone(660, 0.11, 'triangle', 0.07, 0.07);
    },
    alert: () => {
      tone(440, 0.12, 'sawtooth', 0.05, 0);
      tone(350, 0.16, 'sawtooth', 0.05, 0.1);
    },
    turn: () => {
      tone(523.25, 0.09, 'sine', 0.06, 0);
      tone(659.25, 0.12, 'sine', 0.06, 0.08);
    },
    win: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(f, 0.25, 'triangle', 0.09, i * 0.11);
      });
    }
  };
})();
