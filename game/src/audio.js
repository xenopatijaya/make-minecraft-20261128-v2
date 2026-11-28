// All of FLIPSTEAD's sound is synthesised on the spot with WebAudio: no files, no network. A dig
// is a filtered noise crack, a place a low thump, a shard a rising arpeggio, a flip a sweeping
// whoosh, and losing a life a falling growl. M mutes everything.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, duration, type = 'sine', volume = 0.4, slideTo = null, delay = 0) {
    const c = ensure();
    if (!c || muted) return;
    const start = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  function noiseBurst(duration, volume, cutoff, delay = 0) {
    const c = ensure();
    if (!c || muted) return;
    const start = c.currentTime + delay;
    const frames = Math.max(1, Math.floor(c.sampleRate * duration));
    const buffer = c.createBuffer(1, frames, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = c.createBufferSource();
    source.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = c.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
  }

  return {
    ensure,
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.32;
      return muted;
    },
    dig() {
      noiseBurst(0.11, 0.35, 1400 + Math.random() * 700);
      tone(150 + Math.random() * 40, 0.08, 'triangle', 0.12);
    },
    place() {
      tone(120, 0.12, 'square', 0.16, 78);
      noiseBurst(0.06, 0.18, 500);
    },
    jump() {
      tone(320, 0.12, 'sine', 0.1, 460);
    },
    shard() {
      [660, 880, 1100, 1320].forEach((freq, i) => tone(freq, 0.32, 'triangle', 0.24, null, i * 0.07));
    },
    flip() {
      tone(880, 0.4, 'sine', 0.22, 180);
      noiseBurst(0.3, 0.22, 2400);
      tone(220, 0.5, 'triangle', 0.1, 640);
    },
    hurt() {
      tone(300, 0.4, 'sawtooth', 0.22, 70);
      noiseBurst(0.25, 0.3, 900);
    },
    win() {
      [523, 659, 784, 1046, 1318].forEach((freq, i) => tone(freq, 0.5, 'triangle', 0.26, null, i * 0.11));
    },
    lose() {
      [392, 330, 262, 196].forEach((freq, i) => tone(freq, 0.5, 'sawtooth', 0.18, null, i * 0.13));
    },
  };
}
