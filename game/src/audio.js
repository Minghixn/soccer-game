// All sound is synthesised with WebAudio: no audio files, no network.
// The context starts on the first user gesture; headless runs stay silent.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, seconds, type, gainValue, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(gainValue, ctx.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + when);
      osc.stop(ctx.currentTime + when + seconds);
    } catch {
      // Sound is garnish: a failed beep never stops the game.
    }
  }

  function noise(seconds, gainValue, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const length = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = gainValue;
      src.buffer = buffer;
      src.connect(gain).connect(ctx.destination);
      src.start(ctx.currentTime + when);
    } catch {
      // See tone(): sound never stops the game.
    }
  }

  return {
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    kick() {
      tone(140, 0.09, 'sine', 0.35);
      tone(70, 0.12, 'triangle', 0.25);
    },
    pass() {
      tone(220, 0.06, 'sine', 0.2);
    },
    bounce() {
      tone(180, 0.05, 'square', 0.08);
    },
    whistle(blasts) {
      for (let i = 0; i < blasts; i += 1) {
        tone(2350, 0.28, 'square', 0.1, i * 0.38);
        tone(2480, 0.28, 'square', 0.06, i * 0.38);
      }
    },
    goalCheer() {
      noise(1.4, 0.28);
      tone(523, 0.5, 'triangle', 0.16);
      tone(659, 0.5, 'triangle', 0.16, 0.12);
      tone(784, 0.7, 'triangle', 0.18, 0.24);
    },
    click() {
      tone(660, 0.05, 'sine', 0.15);
    },
  };
}
