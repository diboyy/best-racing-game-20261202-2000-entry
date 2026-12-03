// Sound, synthesised with WebAudio: no audio files, no network. An engine
// hum that follows the player's speed, a skid hiss while drifting, beeps for
// the countdown and a short jingle at the finish. Everything is guarded so a
// headless browser with no audio device simply stays silent.

export function createAudio() {
  const audio = { muted: false, ctx: null, engineOsc: null, engineGain: null, skidGain: null };

  function ensure() {
    if (audio.ctx) return true;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      // Engine: a low sawtooth through a low-pass filter.
      audio.engineOsc = audio.ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 55;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOsc.connect(filter).connect(audio.engineGain).connect(audio.ctx.destination);
      audio.engineOsc.start();
      // Skid: looped filtered noise, gain-driven.
      const len = audio.ctx.sampleRate * 0.5;
      const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = audio.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const noiseFilter = audio.ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 900;
      audio.skidGain = audio.ctx.createGain();
      audio.skidGain.gain.value = 0;
      noise.connect(noiseFilter).connect(audio.skidGain).connect(audio.ctx.destination);
      noise.start();
      return true;
    } catch {
      audio.ctx = null;
      return false;
    }
  }

  function beep(freq, when, dur, vol) {
    if (!audio.ctx || audio.muted) return;
    try {
      const osc = audio.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = audio.ctx.createGain();
      g.gain.setValueAtTime(0, audio.ctx.currentTime + when);
      g.gain.linearRampToValueAtTime(vol, audio.ctx.currentTime + when + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + when + dur);
      osc.connect(g).connect(audio.ctx.destination);
      osc.start(audio.ctx.currentTime + when);
      osc.stop(audio.ctx.currentTime + when + dur + 0.05);
    } catch {
      // Silence is always an acceptable fallback.
    }
  }

  return {
    // Call from any user gesture so the browser unlocks audio.
    unlock() {
      if (ensure() && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    },
    get muted() {
      return audio.muted;
    },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      if (audio.skidGain) audio.skidGain.gain.value = 0;
      return audio.muted;
    },
    // Called every frame while racing: engine pitch follows speed, the skid
    // hiss follows the drift.
    update(speedNorm, drifting, offTrack) {
      if (!audio.ctx || audio.muted) return;
      try {
        if (audio.engineGain) {
          audio.engineOsc.frequency.value = 52 + speedNorm * 165;
          audio.engineGain.gain.value = 0.035 + speedNorm * 0.05;
        }
        if (audio.skidGain) {
          audio.skidGain.gain.value = drifting ? 0.06 : 0;
        }
        void offTrack;
      } catch {
        // Keep the game running even if audio fails mid-race.
      }
    },
    countdown(final) {
      if (!ensure()) return;
      beep(final ? 880 : 440, 0, final ? 0.5 : 0.16, 0.16);
    },
    bump() {
      if (!ensure()) return;
      beep(130, 0, 0.12, 0.2);
    },
    finish() {
      if (!ensure()) return;
      [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.13, 0.3, 0.15));
    },
    lap() {
      if (!ensure()) return;
      beep(660, 0, 0.12, 0.12);
      beep(880, 0.1, 0.18, 0.12);
    },
  };
}
