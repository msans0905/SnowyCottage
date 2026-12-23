import { SONGS, type Note, type Song } from './songs.ts';

// Plays the songs with the browser's own synthesiser. There are no sound files.

const VOLUME = 0.3, GAP = 1.5;
/** How far ahead notes are handed to the browser, so a busy moment in the game is never heard. */
const AHEAD = 0.6;

/** The instruments, connected to one output. Also used to render a song offline. */
export class Band {
  private ctx: BaseAudioContext;
  private dry: GainNode;
  private wet: GainNode;
  private noise: AudioBuffer;

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const out = ctx.createGain(), limit = ctx.createDynamicsCompressor(), echo = ctx.createDelay(1), back = ctx.createGain(), dull = ctx.createBiquadFilter();
    out.gain.value = VOLUME; echo.delayTime.value = 0.23; back.gain.value = 0.3; dull.type = 'lowpass'; dull.frequency.value = 2600;
    this.dry = ctx.createGain(); this.wet = ctx.createGain(); this.wet.gain.value = 0.25;
    this.dry.connect(limit); this.wet.connect(echo).connect(dull).connect(limit); dull.connect(back).connect(echo);
    limit.connect(out).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /** A gain that rises, then fades away by `end`. */
  private shape(at: number, attack: number, loud: number, end: number, echo: boolean) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(loud, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    g.connect(this.dry);
    if (echo) g.connect(this.wet);
    return g;
  }

  private tone(type: OscillatorType, hz: number, at: number, end: number, to: AudioNode, detune = 0) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(hz, at); o.detune.value = detune;
    o.connect(to); o.start(at); o.stop(end);
    return o;
  }

  private filter(hz: number, to: AudioNode, type: BiquadFilterType = 'lowpass') {
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = hz; f.connect(to);
    return f;
  }

  private hiss(at: number, long: number, loud: number, hz: number, type: BiquadFilterType = 'highpass') {
    const n = this.ctx.createBufferSource(), end = at + long;
    n.buffer = this.noise; n.connect(this.filter(hz, this.shape(at, 0.002, loud, end, false), type));
    n.start(at, Math.random() * 0.5); n.stop(end);
  }

  play({ voice, pitch, long, loud }: Note, at: number) {
    const hz = 440 * 2 ** ((pitch - 69) / 12);
    if (voice === 'bell') {
      const end = at + Math.max(0.7, long + 0.5);
      this.tone('sine', hz, at, end, this.shape(at, 0.003, 0.3 * loud, end, true));
      this.tone('sine', hz * 3, at, at + 0.25, this.shape(at, 0.002, 0.07 * loud, at + 0.25, true));
      this.tone('sine', hz * 5.4, at, at + 0.08, this.shape(at, 0.001, 0.035 * loud, at + 0.08, false));
    } else if (voice === 'chip') {
      const end = at + long + 0.06;
      this.tone('square', hz, at, end, this.filter(3200, this.shape(at, 0.003, 0.09 * loud, end, true)));
    } else if (voice === 'lead') {
      const end = at + long + 0.12, g = this.ctx.createGain(), soft = this.filter(2200, g);
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.17 * loud, at + 0.02);
      g.gain.setValueAtTime(0.17 * loud, at + long * 0.8); g.gain.linearRampToValueAtTime(0.0001, end);
      g.connect(this.dry); g.connect(this.wet);
      this.tone('square', hz, at, end, soft, 4); this.tone('triangle', hz, at, end, soft, -4);
    } else if (voice === 'pluck') {
      const end = at + long + 0.15;
      this.tone('triangle', hz, at, end, this.shape(at, 0.004, 0.22 * loud, end, true));
    } else if (voice === 'pad') {
      const end = at + long + 0.3, g = this.ctx.createGain(), soft = this.filter(900, g);
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.07 * loud, at + 0.25);
      g.gain.setValueAtTime(0.07 * loud, at + long * 0.8); g.gain.linearRampToValueAtTime(0.0001, end);
      g.connect(this.dry);
      this.tone('sawtooth', hz, at, end, soft, 7); this.tone('sawtooth', hz, at, end, soft, -7);
    } else if (voice === 'bass') {
      const end = at + long + 0.05, g = this.shape(at, 0.006, 0.34 * loud, end, false);
      this.tone('triangle', hz, at, end, g); this.tone('square', hz, at, end, this.filter(420, g));
    } else if (voice === 'kick') {
      this.tone('sine', 130, at, at + 0.2, this.shape(at, 0.002, 0.5 * loud, at + 0.2, false)).frequency.exponentialRampToValueAtTime(42, at + 0.12);
    } else if (voice === 'snare') {
      this.hiss(at, 0.13, 0.22 * loud, 1800);
    } else if (voice === 'hat') {
      this.hiss(at, 0.04, 0.1 * loud, 7500);
    } else if (voice === 'sleigh') {
      this.hiss(at, 0.12, 0.09 * loud, 6000);
      for (const f of [5200, 6700]) this.tone('sine', f, at, at + 0.1, this.shape(at, 0.002, 0.015 * loud, at + 0.1, false));
    } else if (voice === 'coin') {
      this.tone('square', hz, at, at + 0.07, this.filter(5000, this.shape(at, 0.002, 0.06 * loud, at + 0.07, false)));
      this.tone('square', hz * 4 / 3, at + 0.07, at + 0.35, this.filter(5000, this.shape(at + 0.07, 0.002, 0.07 * loud, at + 0.35, true)));
    } else {
      this.hiss(at, 0.07, 0.4 * loud, 900, 'bandpass');
      this.tone('square', 180, at, at + 0.06, this.filter(800, this.shape(at, 0.001, 0.2 * loud, at + 0.06, false)));
    }
  }
}

const SAVED = 'snowy-cottage-music';

export class Music {
  on = true;
  private ctx: AudioContext | null = null;
  private band: Band | null = null;
  private song = 0;
  private next = 0;
  private from = 0;

  constructor() {
    try { this.on = localStorage.getItem(SAVED) !== 'off'; } catch { /* private window: just start with music on */ }
    // Browsers only allow sound once the player has pressed something
    for (const e of ['keydown', 'pointerdown', 'pointerup', 'touchend']) addEventListener(e, () => this.wake(), { capture: true });
    document.addEventListener('visibilitychange', () => this.wake());
  }

  toggle() {
    this.on = !this.on;
    try { localStorage.setItem(SAVED, this.on ? 'on' : 'off'); } catch { /* not remembered, that is all */ }
    this.wake();
  }

  /** Play or pause to match the switch and whether the page can be seen. Pausing keeps the place in the song. */
  private wake() {
    const play = this.on && !document.hidden;
    if (!this.ctx) {
      if (!play || typeof AudioContext === 'undefined') return;
      this.ctx = new AudioContext();
      this.band = new Band(this.ctx);
      this.from = this.ctx.currentTime + 0.2;
      setInterval(() => this.fill(), 150);
    }
    if (play && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    else if (!play && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  private fill() {
    const { ctx, band } = this;
    if (!ctx || !band || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    for (;;) {
      const song: Song = SONGS[this.song], note = song.notes[this.next];
      const at = this.from + (note ? note.at : song.seconds + GAP);
      if (at > now + AHEAD) return;
      if (note) { this.next++; if (at >= now) band.play(note, at); }   // after a long stall, skip what was missed
      else { this.song = (this.song + 1) % SONGS.length; this.next = 0; this.from = at; }
    }
  }
}
