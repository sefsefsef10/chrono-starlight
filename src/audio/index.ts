import type { CombatEvent, IAudioEngine, PortraitId, SfxId, TrackId, WorldEvent } from '../types';
import { arrange, bpm, type Voice } from './score';
type Wave = OscillatorType | 'pulse' | 'bell' | 'flute' | 'noise' | 'reverse';
type Stream = {
  id: TrackId;
  out: GainNode;
  grid: ReturnType<typeof arrange>;
  start: number;
  index: number;
  step: number;
  end: number;
};
const clamp = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
const era = (id: TrackId) => id === 'e600' || id === 'e1000' || id === 'e2300';
const voices: Record<PortraitId, number> = {
  vesper: 234,
  pip: 538,
  lyra: 361,
  mayorOdile: 276,
  tinkerBram: 187,
  bakerNoll: 218,
  childWren: 424,
  keeperSol: 254,
  farmerHesk: 171,
  druidMoss: 149,
  smithEda: 282,
  scribeIlo: 294,
  hologramAda: 382,
  droneQ: 612,
  pilgrimVey: 248,
  cat: 691,
  cinderhorn: 94,
  aethelgard: 126,
  kronovore: 73,
  narrator: 317,
};
function ramp(g: GainNode, v: number, sec = 0.035) {
  const t = g.context.currentTime,
    p = g.gain;
  if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(t);
  else {
    const current = p.value;
    p.cancelScheduledValues(t);
    p.setValueAtTime(current, t);
  }
  p.linearRampToValueAtTime(v, t + Math.max(0.008, sec));
}
export class AudioEngine implements IAudioEngine {
  private ctx?: AudioContext;
  private music!: GainNode;
  private fx!: GainNode;
  private master!: GainNode;
  private pulse!: PeriodicWave;
  private noise!: AudioBuffer;
  private selected: TrackId | null = null;
  private streams: Stream[] = [];
  private timer?: ReturnType<typeof setInterval>;
  private muted = false;
  private asleep = false;
  private musicLevel = 0.62;
  private fxLevel = 0.8;
  private syllable = 0;
  private lastVoice = -1;
  unlock() {
    try {
      if (!this.ctx) {
        if (typeof AudioContext === 'undefined') return;
        const c = new AudioContext();
        const limiter = c.createDynamicsCompressor();
        limiter.threshold.value = -9;
        limiter.knee.value = 5;
        limiter.ratio.value = 18;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.125;
        limiter.connect(c.destination);
        this.master = c.createGain();
        this.master.connect(limiter);
        this.master.gain.value = this.muted ? 0 : 0.8;
        this.music = c.createGain();
        this.music.connect(this.master);
        this.music.gain.value = this.musicLevel;
        this.fx = c.createGain();
        this.fx.connect(this.master);
        this.fx.gain.value = this.fxLevel;
        const delay = c.createDelay(0.6),
          filter = c.createBiquadFilter(),
          wet = c.createGain();
        delay.delayTime.value = 0.289;
        filter.frequency.value = 3400;
        wet.gain.value = 0.22;
        this.music.connect(delay);
        delay.connect(filter);
        filter.connect(wet);
        wet.connect(this.master);
        this.pulse = c.createPeriodicWave(
          new Float32Array(12),
          new Float32Array([0, 1, 0.48, 0.12, -0.11, -0.13, -0.06, 0.04, 0.07, 0.04, 0.01, -0.025]),
        );
        this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const samples = this.noise.getChannelData(0);
        let n = 7291;
        for (let i = 0; i < samples.length; i++) {
          n = Math.imul(n, 16807) >>> 0;
          samples[i] = n / 2147483648 - 1;
        }
        this.ctx = c;
        if (this.selected) this.transition(this.selected, 0.14);
      }
      if (!this.asleep && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      /* A browser may deny audio even during a gesture. */
    }
  }
  setVolumes(music: number, sfx: number) {
    this.musicLevel = clamp(music);
    this.fxLevel = clamp(sfx);
    if (this.ctx) {
      ramp(this.music, this.musicLevel);
      ramp(this.fx, this.fxLevel);
    }
  }
  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx) ramp(this.master, muted ? 0 : 0.8);
  }
  suspend() {
    this.asleep = true;
    this.stopTimer();
    try {
      void this.ctx?.suspend().catch(() => {});
    } catch {}
  }
  resume() {
    this.asleep = false;
    if (this.ctx) {
      this.unlock();
      this.schedule();
    }
  }
  playTrack(id: TrackId | null, fadeMs = 700) {
    if (id === this.selected || (id && !Object.hasOwn(bpm, id))) return;
    this.selected = id;
    if (this.ctx) this.transition(id, Math.max(0.01, fadeMs / 1000));
  }
  private transition(id: TrackId | null, fade: number) {
    const c = this.ctx!,
      now = c.currentTime,
      old = this.streams.at(-1);
    for (const s of this.streams)
      if (s.end === Infinity) {
        s.end = now + fade;
        ramp(s.out, 0, fade);
      }
    if (id) {
      const out = c.createGain();
      out.gain.value = 0;
      out.connect(this.music);
      ramp(out, 1, fade);
      const step = 30 / bpm[id],
        start = old && era(old.id) && era(id) ? old.start : now + 0.025;
      const index = Math.max(0, Math.ceil((now - start) / step));
      this.streams.push({ id, out, grid: arrange(id), start, index, step, end: Infinity });
    }
    this.schedule();
  }
  private schedule() {
    if (this.asleep || !this.ctx || !this.streams.length) return;
    this.pump();
    if (!this.timer && this.streams.length) this.timer = setInterval(() => this.pump(), 35);
  }
  private stopTimer() {
    clearInterval(this.timer);
    this.timer = undefined;
  }
  private pump() {
    const now = this.ctx!.currentTime;
    for (let i = this.streams.length - 1; i >= 0; i--) {
      const s = this.streams[i]!;
      if (s.end <= now) {
        s.out.disconnect();
        this.streams.splice(i, 1);
        continue;
      }
      s.index = Math.max(s.index, Math.ceil((now - s.start - 0.02) / s.step));
      while (s.start + s.index * s.step < Math.min(s.end, now + 0.17)) {
        const t = Math.max(now, s.start + s.index * s.step);
        this.tick(s, s.index++, t);
      }
    }
    if (!this.streams.length) this.stopTimer();
  }
  private tick(s: Stream, index: number, t: number) {
    const k = s.id === 'victory' && index >= 128 ? 32 + ((index - 32) % 96) : index % 128;
    for (const note of s.grid[k]!) this.instrument(s.out, t, note.voice, note.pitch, note.beats * s.step, note.vol);
  }
  private instrument(bus: GainNode, t: number, v: Voice, pitch: number, d: number, vol: number) {
    const f = hz(pitch);
    switch (v) {
      case 'bass':
        this.tone(bus, t, 'triangle', f, d, vol, f, 0.009);
        break;
      case 'pad':
        this.tone(bus, t, 'sine', f, d, vol, f * 1.005, 0.23);
        this.tone(bus, t, 'triangle', f * 0.993, d, vol * 0.6, f, 0.28);
        break;
      case 'harp':
        this.tone(bus, t, 'triangle', f, d, vol);
        this.tone(bus, t, 'sine', f * 2, d * 0.45, vol * 0.35);
        break;
      case 'flute':
      case 'pulse':
      case 'bell':
        this.tone(bus, t, v, f, d, vol, f, v === 'flute' ? 0.045 : 0.008);
        break;
      case 'kick':
        this.tone(bus, t, 'sine', 155, d, vol, 44);
        break;
      case 'hat':
      case 'snare':
        this.tone(bus, t, 'noise', v === 'hat' ? 7400 : 1850, d, vol);
        if (v === 'snare') this.tone(bus, t, 'triangle', 201, d, 0.55 * vol, 115);
        break;
    }
  }
  private tone(out: GainNode, t: number, w: Wave, f: number, d: number, level: number, end = f, attack = 0.004) {
    const c = this.ctx!,
      env = c.createGain(),
      stop = t + d + 0.012;
    const nodes: AudioNode[] = [env];
    let source: AudioScheduledSourceNode;
    if (w === 'noise') {
      const noise = c.createBufferSource(),
        filter = c.createBiquadFilter();
      noise.buffer = this.noise;
      filter.type = f > 5000 ? 'highpass' : 'bandpass';
      filter.frequency.value = f;
      noise.connect(filter);
      filter.connect(env);
      nodes.push(filter);
      source = noise;
    } else {
      const osc = c.createOscillator();
      source = osc;
      if (w === 'pulse') osc.setPeriodicWave(this.pulse);
      else osc.type = w === 'bell' || w === 'flute' || w === 'reverse' ? 'sine' : w;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, end), t + d);
      if (w === 'bell' || w === 'flute' || w === 'reverse') {
        const mod = c.createOscillator(),
          index = c.createGain();
        mod.frequency.value = f * (w === 'flute' ? 2 : 2.007);
        index.gain.setValueAtTime(f * (w === 'flute' ? 0.21 : w === 'reverse' ? 0.06 : 1.45), t);
        index.gain.exponentialRampToValueAtTime(f * (w === 'reverse' ? 1.6 : 0.025), t + d * 0.82);
        mod.connect(index);
        index.connect(osc.frequency);
        mod.start(t);
        mod.stop(stop);
        nodes.push(mod, index);
      }
      osc.connect(env);
    }
    const g = env.gain,
      slow = attack > 0.007;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(level, t + (w === 'reverse' ? d * 0.91 : Math.min(attack, d * 0.3)));
    if (slow && w !== 'reverse' && w !== 'bell') g.linearRampToValueAtTime(level * 0.66, t + d * 0.71);
    g.exponentialRampToValueAtTime(0.00001, t + d);
    g.linearRampToValueAtTime(0, stop);
    env.connect(out);
    source.onended = () => {
      source.disconnect();
      for (const n of nodes) n.disconnect();
    };
    source.start(t);
    source.stop(stop);
  }
  voice(id: PortraitId) {
    const c = this.ctx;
    if (!c || this.asleep || this.muted || c.currentTime - this.lastVoice < 0.04) return;
    const f = (Object.hasOwn(voices, id) ? voices[id] : 260) * [1, 1.09, 0.96, 1.04, 1.13][this.syllable++ % 5]!;
    this.lastVoice = c.currentTime;
    this.tone(
      this.fx,
      c.currentTime,
      id === 'pip' || id === 'droneQ' ? 'bell' : id === 'lyra' ? 'flute' : 'triangle',
      f,
      0.066,
      0.088,
      f * 1.17,
    );
  }
  sfx(id: SfxId, opts?: { step?: number; volume?: number }) {
    const c = this.ctx;
    if (!c || this.asleep || this.muted) return;
    const volume = clamp(opts?.volume ?? 1),
      t = c.currentTime;
    const tone = (w: Wave, f: number, d: number, v = 0.19, end = f, delay = 0) =>
      this.tone(this.fx, t + delay, w, f, d, v * volume, end);
    const notes = (ns: number[], delay = 0.065, d = 0.48, w: Wave = 'bell', v = 0.15) =>
      ns.forEach((n, i) => tone(w, hz(n), d, v, hz(n), delay * i));
    const hiss = (freq: number, d: number, v = 0.16) => tone('noise', freq, d, v);
    switch (id) {
      case 'jump':
        tone('triangle', 285, 0.24, 0.24, 812);
        tone('sine', 520, 0.13, 0.09, 1220);
        break;
      case 'land':
        hiss(660, 0.1);
        tone('triangle', 134, 0.115, 0.19, 54);
        break;
      case 'step':
        hiss(1270, 0.055, 0.085);
        tone('sine', 124, 0.045, 0.06, 78);
        break;
      case 'spring':
        tone('pulse', 115, 0.33, 0.19, 950);
        notes([69, 76, 81], 0.055, 0.23);
        break;
      case 'splash':
        hiss(2150, 0.49, 0.34);
        tone('sine', 870, 0.25, 0.12, 265);
        tone('sine', 450, 0.15, 0.12, 800, 0.12);
        break;
      case 'bounce': {
        const n = 60 + Math.min(10, Math.max(0, opts?.step ?? 0)) * 2;
        tone('triangle', hz(n), 0.2, 0.21, hz(n + 9));
        notes([n + 12], 0, 0.22);
        break;
      }
      case 'hit':
        tone('triangle', 232, 0.15, 0.32, 50);
        hiss(2140, 0.15, 0.32);
        break;
      case 'good':
        notes([76, 83], 0.04, 0.34);
        break;
      case 'perfect':
        notes([81, 88, 93, 97], 0.032, 0.72, 'bell', 0.17);
        notes([69, 76], 0.06, 0.4, 'triangle');
        break;
      case 'miss':
        tone('pulse', 180, 0.19, 0.12, 105);
        break;
      case 'parry':
        hiss(6200, 0.16, 0.32);
        [540, 854, 1461, 2186, 3167].forEach((v, i) => tone('sine', v, 0.58 - i * 0.07, 0.16 - i * 0.018, v * 0.992));
        break;
      case 'guard':
        hiss(1080, 0.17, 0.32);
        tone('bell', 195, 0.29, 0.23, 173);
        break;
      case 'hurt':
        tone('pulse', 262, 0.21, 0.17, 65);
        hiss(795, 0.22, 0.3);
        break;
      case 'ko':
        notes([51, 48, 43, 39], 0.095, 0.42, 'triangle');
        break;
      case 'eraShift':
        notes([62, 69, 71, 76, 78, 81, 83, 90], 0.065, 0.9);
        tone('flute', 140, 0.95, 0.2, 1120);
        break;
      case 'rewind':
        [98, 196, 294, 392, 588, 784].forEach((v, i) => tone('reverse', v * 2, 0.73, 0.09, v, 0.033 * i));
        break;
      case 'chest':
        notes([62, 66, 69, 74, 78], 0.067);
        break;
      case 'coin':
        notes([88, 95], 0.058, 0.29);
        break;
      case 'heal':
        notes([71, 74, 78, 81], 0.058, 0.61, 'flute');
        break;
      case 'levelUp':
        notes([62, 69, 71, 74, 78, 81, 86], 0.092, 0.64);
        break;
      case 'charge':
        tone('triangle', 310, 0.14, 0.16, 670);
        break;
      case 'beam':
        tone('pulse', 1460, 0.48, 0.16, 102);
        hiss(3860, 0.28, 0.21);
        break;
      case 'magic':
        notes([74, 81, 88], 0.075, 0.53);
        break;
      case 'bossPhase':
        tone('pulse', 112, 0.93, 0.29, 32);
        tone('bell', 180, 0.85, 0.19, 85);
        hiss(530, 0.95, 0.35);
        break;
      case 'ready':
        notes([86], 0, 0.27, 'sine', 0.12);
        break;
      case 'encounter':
        notes([50, 53, 56, 59, 62], 0.045, 0.24, 'pulse', 0.11);
        break;
      case 'uiMove':
        tone('triangle', 698, 0.065, 0.13, 871);
        break;
      case 'uiSelect':
        notes([74, 81], 0.043, 0.145, 'triangle');
        break;
      case 'uiBack':
        notes([74, 67], 0.05, 0.14, 'triangle');
        break;
      case 'uiDeny':
        notes([48, 47], 0.09, 0.11, 'pulse', 0.09);
        break;
      case 'save':
        notes([67, 74, 79, 83], 0.076, 0.64);
        break;
      case 'quest':
        notes([71, 78, 83], 0.055, 0.45);
        break;
    }
  }
  handleWorldEvents(events: readonly WorldEvent[]) {
    for (const e of events)
      switch (e.type) {
        case 'jump':
        case 'land':
        case 'step':
        case 'spring':
        case 'splash':
        case 'chest':
        case 'eraShift':
          this.sfx(e.type);
          break;
        case 'healed':
          this.sfx('heal');
          break;
        case 'battle':
          this.sfx('encounter');
          break;
        case 'questUpdate':
          this.sfx('quest');
          break;
      }
  }
  handleCombatEvents(events: readonly CombatEvent[]) {
    for (const e of events)
      switch (e.type) {
        case 'grade':
          this.sfx(e.grade === 'ok' ? 'hit' : e.grade);
          if (e.bounce) this.sfx('bounce', { step: e.bounce });
          break;
        case 'ready':
        case 'ko':
        case 'heal':
        case 'eraShift':
        case 'rewind':
        case 'charge':
        case 'bossPhase':
          this.sfx(e.type);
          break;
        case 'damage':
          this.sfx(e.uid.startsWith('foe') ? 'hit' : 'hurt', { volume: 0.67 });
          break;
        case 'vfx':
          if (e.techId) this.sfx(e.techId === 'overclockBeam' || e.techId === 'prismRay' ? 'beam' : 'magic');
          break;
      }
  }
}
