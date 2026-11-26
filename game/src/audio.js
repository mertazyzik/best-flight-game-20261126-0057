// Sound, synthesised live with WebAudio: engine drone, wind, ring chimes,
// touchdown thuds. No audio files, nothing fetched.

export function createAudio() {
  const audio = {
    ctx: null, master: null, engineOsc: null, engineOsc2: null,
    engineGain: null, engineFilter: null, windGain: null, muted: false,
  };

  function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      const ctx = new Ctx();
      audio.ctx = ctx;
      audio.master = ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(ctx.destination);
      // Engine: two detuned saws through a lowpass, pitch follows throttle.
      audio.engineFilter = ctx.createBiquadFilter();
      audio.engineFilter.type = 'lowpass';
      audio.engineFilter.frequency.value = 420;
      audio.engineGain = ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOsc = ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 52;
      audio.engineOsc2 = ctx.createOscillator();
      audio.engineOsc2.type = 'sawtooth';
      audio.engineOsc2.frequency.value = 78;
      const g2 = ctx.createGain();
      g2.gain.value = 0.5;
      audio.engineOsc.connect(audio.engineFilter);
      audio.engineOsc2.connect(g2);
      g2.connect(audio.engineFilter);
      audio.engineFilter.connect(audio.engineGain);
      audio.engineGain.connect(audio.master);
      audio.engineOsc.start();
      audio.engineOsc2.start();
      // Wind: looped noise through a bandpass, loudness follows speed.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windFilter.Q.value = 0.6;
      audio.windGain = ctx.createGain();
      audio.windGain.gain.value = 0;
      noise.connect(windFilter);
      windFilter.connect(audio.windGain);
      audio.windGain.connect(audio.master);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  audio.unlock = ensure;

  audio.setFlight = (throttle, speed01, airborne) => {
    if (!audio.ctx || audio.muted) return;
    const t = audio.ctx.currentTime;
    audio.engineOsc.frequency.setTargetAtTime(46 + throttle * 66, t, 0.1);
    audio.engineOsc2.frequency.setTargetAtTime(69 + throttle * 99, t, 0.1);
    audio.engineFilter.frequency.setTargetAtTime(320 + throttle * 900, t, 0.1);
    audio.engineGain.gain.setTargetAtTime(airborne ? 0.05 + throttle * 0.11 : 0.03 + throttle * 0.06, t, 0.15);
    audio.windGain.gain.setTargetAtTime(airborne ? speed01 * 0.14 : 0, t, 0.2);
  };

  function blip(freq, at, dur, vol, type = 'sine') {
    if (!audio.ctx || audio.muted) return;
    const o = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, audio.ctx.currentTime + at);
    g.gain.linearRampToValueAtTime(vol, audio.ctx.currentTime + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + at + dur);
    o.connect(g);
    g.connect(audio.master);
    o.start(audio.ctx.currentTime + at);
    o.stop(audio.ctx.currentTime + at + dur + 0.05);
  }

  audio.chime = () => { ensure(); blip(660, 0, 0.35, 0.25); blip(880, 0.09, 0.4, 0.25); blip(1320, 0.18, 0.5, 0.18); };
  audio.thud = () => { ensure(); blip(90, 0, 0.25, 0.4, 'triangle'); };
  audio.crash = () => {
    ensure();
    if (!audio.ctx || audio.muted) return;
    const len = audio.ctx.sampleRate * 0.5;
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buf;
    const g = audio.ctx.createGain();
    g.gain.value = 0.5;
    src.connect(g);
    g.connect(audio.master);
    src.start();
  };
  audio.win = () => { ensure(); [523, 659, 784, 1047].forEach((f, i) => blip(f, i * 0.12, 0.5, 0.22)); };
  audio.toggleMute = () => {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
    return audio.muted;
  };
  return audio;
}
