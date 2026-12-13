/**
 * Audio sintetizado con Web Audio (estilo sfxr): no hay archivos que descargar ni licencias que cumplir.
 * El contexto se crea y se reanuda con el primer toque, como exigen los navegadores móviles.
 */
type Wave = OscillatorType;

/** Tono de "voz" de cada personaje en el diálogo. */
export const VOICES: Record<string, { base: number; wave: Wave; spread: number }> = {
  pulguita: { base: 620, wave: 'square', spread: 120 },
  lumi: { base: 980, wave: 'triangle', spread: 220 },
  puntadas: { base: 300, wave: 'sawtooth', spread: 60 },
  bruno: { base: 190, wave: 'square', spread: 40 },
  nora: { base: 520, wave: 'triangle', spread: 90 },
  teo: { base: 300, wave: 'square', spread: 70 },
  narrador: { base: 440, wave: 'triangle', spread: 30 },
};

const NOTE = (n: number) => 440 * 2 ** ((n - 69) / 12);

// Melodías chiptune originales: números MIDI por paso (0 = silencio).
const SONGS: Record<string, { bpm: number; lead: number[]; bass: number[]; wave: Wave; vol: number }> = {
  hotel: {
    bpm: 112,
    wave: 'square',
    vol: 0.035,
    lead: [76, 0, 79, 81, 79, 0, 76, 74, 72, 0, 74, 76, 74, 0, 0, 0, 76, 0, 79, 83, 81, 0, 79, 76, 77, 0, 76, 74, 72, 0, 0, 0],
    bass: [48, 0, 55, 0, 52, 0, 55, 0, 45, 0, 52, 0, 48, 0, 52, 0, 41, 0, 48, 0, 45, 0, 48, 0, 43, 0, 50, 0, 43, 0, 47, 0],
  },
  noche: {
    bpm: 84,
    wave: 'triangle',
    vol: 0.04,
    lead: [69, 0, 0, 72, 0, 0, 71, 0, 68, 0, 0, 0, 0, 0, 0, 0, 69, 0, 0, 72, 0, 0, 75, 0, 74, 0, 0, 0, 0, 0, 0, 0],
    bass: [45, 0, 45, 0, 45, 0, 45, 0, 44, 0, 44, 0, 44, 0, 44, 0, 45, 0, 45, 0, 45, 0, 45, 0, 41, 0, 41, 0, 40, 0, 40, 0],
  },
  guarida: {
    bpm: 96,
    wave: 'triangle',
    vol: 0.04,
    lead: [72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 84, 83, 79, 76, 74, 71, 74, 77, 74, 72, 76, 79, 76, 77, 74, 71, 74, 72, 0, 0, 0],
    bass: [48, 0, 0, 0, 53, 0, 0, 0, 48, 0, 0, 0, 55, 0, 0, 0, 50, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0, 48, 0, 0, 0],
  },
  terminal: {
    bpm: 128,
    wave: 'square',
    vol: 0.025,
    lead: [64, 0, 67, 0, 71, 0, 67, 0, 64, 0, 67, 0, 72, 0, 71, 0, 62, 0, 66, 0, 69, 0, 66, 0, 62, 0, 66, 0, 71, 0, 69, 0],
    bass: [40, 40, 0, 40, 40, 0, 40, 0, 40, 40, 0, 40, 43, 0, 43, 0, 38, 38, 0, 38, 38, 0, 38, 0, 38, 38, 0, 38, 42, 0, 42, 0],
  },
};

class Audio {
  private ctx?: AudioContext;
  private master?: GainNode;
  private musicGain?: GainNode;
  enabled = true;
  /** "suave" baja el volumen y la estridencia de los sustos. */
  softScares = true;
  private song?: string;
  private seqStep = 0;
  private nextTime = 0;
  private timer?: number;

  /** Llamar en el primer toque: crea o reanuda el contexto. */
  unlock() {
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 1;
        this.musicGain.connect(this.master);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      if (this.song && !this.timer) this.startScheduler();
    } catch {
      /* sin audio */
    }
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.05);
  }

  private ready() {
    return this.enabled && this.ctx && this.master && this.ctx.state === 'running';
  }

  tone(freq: number, dur = 0.1, wave: Wave = 'square', vol = 0.08, slideTo?: number, delay = 0, dest?: AudioNode) {
    if (!this.ready()) return;
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest ?? this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur = 0.2, vol = 0.08, freq = 1200, delay = 0, q = 1) {
    if (!this.ready()) return;
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const len = Math.ceil(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master!);
    src.start(t);
  }

  // --- efectos ---
  blip(voice = 'narrador') {
    const v = VOICES[voice] ?? VOICES.narrador;
    this.tone(v.base + (Math.random() - 0.5) * v.spread, 0.05, v.wave, 0.035);
  }
  tap() {
    this.tone(880, 0.04, 'square', 0.04, 1200);
  }
  open() {
    this.tone(330, 0.08, 'square', 0.05, 660);
    this.tone(660, 0.1, 'triangle', 0.05, 990, 0.06);
  }
  pickup() {
    [784, 988, 1319].forEach((f, i) => this.tone(f, 0.09, 'square', 0.05, undefined, i * 0.06));
  }
  crystal() {
    this.tone(1568 + Math.random() * 300, 0.12, 'triangle', 0.05, 2400);
  }
  success() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.14, 'square', 0.05, undefined, i * 0.09));
  }
  /** Fallo leve y gracioso: nada de castigo. */
  boing() {
    this.tone(300, 0.18, 'triangle', 0.06, 180);
    this.tone(180, 0.12, 'triangle', 0.04, 260, 0.15);
  }
  objection() {
    this.tone(220, 0.08, 'sawtooth', 0.06, 440);
    this.tone(440, 0.25, 'square', 0.06, 880, 0.07);
    this.noise(0.15, 0.05, 2500);
  }
  tick() {
    this.tone(2200, 0.02, 'square', 0.03);
    this.noise(0.02, 0.04, 4000, 0, 4);
  }
  key() {
    this.tone(1200 + Math.random() * 400, 0.025, 'square', 0.025);
  }
  error() {
    this.tone(200, 0.12, 'square', 0.05);
    this.tone(150, 0.16, 'square', 0.05, undefined, 0.12);
  }
  piano(i = 0) {
    const scale = [60, 63, 67, 70, 72, 75];
    const f = NOTE(scale[i % scale.length]);
    this.tone(f, 0.6, 'triangle', 0.06);
    this.tone(f * 2, 0.3, 'sine', 0.02);
  }
  whoosh() {
    this.noise(0.3, 0.05, 800, 0, 0.7);
  }
  footstep(soft = false) {
    this.noise(0.06, soft ? 0.03 : 0.06, 300, 0, 2);
  }
  giggle() {
    [0, 0.12, 0.24].forEach((d, i) => this.tone(700 - i * 60, 0.08, 'triangle', 0.035, 900 - i * 80, d));
  }
  flicker() {
    this.noise(0.05, 0.04, 5000, 0, 6);
  }
  battery() {
    this.tone(440, 0.08, 'square', 0.05, 880);
    this.tone(880, 0.14, 'square', 0.05, 1760, 0.08);
  }
  scare() {
    const soft = this.softScares;
    this.noise(soft ? 0.35 : 0.6, soft ? 0.08 : 0.22, soft ? 900 : 1800, 0, 0.5);
    this.tone(soft ? 220 : 90, soft ? 0.4 : 0.7, 'sawtooth', soft ? 0.05 : 0.14, soft ? 110 : 40);
    if (!soft) this.tone(1200, 0.3, 'square', 0.06, 600, 0.05);
  }
  click() {
    this.tone(1400, 0.03, 'square', 0.03);
  }

  // --- música ---
  playMusic(name: string | null) {
    if (name === this.song) return;
    this.stopMusic();
    if (!name) return;
    this.song = name;
    this.seqStep = 0;
    if (this.ctx) this.startScheduler();
  }

  stopMusic() {
    this.song = undefined;
    if (this.timer) window.clearInterval(this.timer);
    this.timer = undefined;
  }

  private startScheduler() {
    if (!this.ctx) return;
    this.nextTime = this.ctx.currentTime + 0.05;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  private schedule() {
    const s = this.song ? SONGS[this.song] : undefined;
    if (!s || !this.ctx || !this.musicGain) return;
    const stepDur = 60 / s.bpm / 2;
    while (this.nextTime < this.ctx.currentTime + 0.12) {
      const i = this.seqStep % s.lead.length;
      const delay = Math.max(0, this.nextTime - this.ctx.currentTime);
      if (this.enabled) {
        if (s.lead[i]) this.tone(NOTE(s.lead[i]), stepDur * 0.9, s.wave, s.vol, undefined, delay, this.musicGain);
        if (s.bass[i]) this.tone(NOTE(s.bass[i]), stepDur * 1.6, 'triangle', s.vol * 1.3, undefined, delay, this.musicGain);
      }
      this.nextTime += stepDur;
      this.seqStep++;
    }
  }
}

export const audio = new Audio();
