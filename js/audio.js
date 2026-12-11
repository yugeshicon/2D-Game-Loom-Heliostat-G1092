/* ==========================================================================
   Procedural Web Audio SFX — G1092: Loom Heliostat
   Zero external audio assets required; gracefully handles muted or locked AudioContext
   ========================================================================== */

(function (global) {
  'use strict';

  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
      } catch (_err) {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type, volume, endFreq) {
    const audio = ensureContext();
    if (!audio) return;
    try {
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(volume || 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_err) {
      // Fail silently if browser audio policy blocks playback
    }
  }

  const AudioFX = {
    setMuted(isMuted) {
      muted = Boolean(isMuted);
    },
    isMuted() {
      return muted;
    },
    click() {
      playTone(540, 0.06, 'triangle', 0.05, 680);
    },
    selectNode() {
      playTone(420, 0.08, 'sine', 0.06, 620);
    },
    lockedBuzz() {
      playTone(155, 0.14, 'sawtooth', 0.06, 110);
    },
    empPulse() {
      playTone(760, 0.32, 'sawtooth', 0.075, 190);
      setTimeout(() => playTone(320, 0.22, 'triangle', 0.05, 140), 70);
    },
    snag() {
      playTone(210, 0.12, 'square', 0.045, 140);
    },
    levelWin() {
      playTone(523.25, 0.16, 'triangle', 0.08);
      setTimeout(() => playTone(659.25, 0.16, 'triangle', 0.08), 110);
      setTimeout(() => playTone(783.99, 0.28, 'triangle', 0.09), 220);
      setTimeout(() => playTone(1046.5, 0.42, 'sine', 0.08), 340);
    },
    gameOver() {
      playTone(330, 0.2, 'sawtooth', 0.06, 260);
      setTimeout(() => playTone(240, 0.34, 'sawtooth', 0.06, 150), 170);
    }
  };

  global.LoomHeliostat = global.LoomHeliostat || {};
  global.LoomHeliostat.AudioFX = AudioFX;
})(window);
