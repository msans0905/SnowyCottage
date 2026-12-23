import { PLATFORMS } from '../maps/level.ts';
import { Listener, type SoundName } from './sounds.ts';
import type { World } from '../game/world.ts';

// Plays the files in sounds/. An mp3 or m4a is used in place of a wav with the same name.

const found = import.meta.glob<string>('../../sounds/**/*.{wav,mp3,m4a}', { eager: true, query: '?url', import: 'default' });
const urls = new Map<string, string>();
for (const [path, url] of Object.entries(found).sort(([a], [b]) => Number(b.endsWith('.wav')) - Number(a.endsWith('.wav')))) {
  urls.set(path.slice('../../sounds/'.length).replace(/\.\w+$/, ''), url);
}

const VOLUME = 0.55, SAVED = 'snowy-cottage-sounds';
/** Full volume within near pixels of your racer, silent beyond far. */
const NEAR = 90, FAR = 420;

export class Speakers {
  on = true;
  private ctx: AudioContext | null = null;
  private out: AudioNode | null = null;
  private files = [...urls].map(([name, url]) => ({ name, data: fetch(url).then((r) => r.arrayBuffer()).catch(() => null) }));
  private ready = new Map<string, AudioBuffer>();
  private played = new Map<string, number>();
  private listener = new Listener();

  constructor() {
    try { this.on = localStorage.getItem(SAVED) !== 'off'; } catch { /* private window: just start with sounds on */ }
    // Browsers only allow sound once the player has pressed something
    for (const e of ['keydown', 'pointerdown', 'pointerup', 'touchend']) addEventListener(e, () => this.wake(), { capture: true });
  }

  toggle() {
    this.on = !this.on;
    try { localStorage.setItem(SAVED, this.on ? 'on' : 'off'); } catch { /* not remembered, that is all */ }
  }

  private wake() {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) {
      const ctx = this.ctx = new AudioContext(), gain = ctx.createGain(), limit = ctx.createDynamicsCompressor();
      gain.gain.value = VOLUME; gain.connect(limit).connect(ctx.destination); this.out = gain;
      for (const { name, data } of this.files) data.then((d) => d && ctx.decodeAudioData(d)).then((b) => { if (b) this.ready.set(name, b); }).catch(() => console.warn(`Could not read the sound ${name}`));
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  play(name: SoundName, volume = 1, pan = 0) {
    const { ctx, out } = this, buffer = this.ready.get(name);
    if (!this.on || !ctx || !out || !buffer || ctx.state !== 'running' || document.hidden || volume <= 0) return;
    // Several racers doing the same thing at once is one sound, not a louder one
    if (ctx.currentTime - (this.played.get(name) ?? -1) < 0.03) return;
    this.played.set(name, ctx.currentTime);
    const s = ctx.createBufferSource(), g = ctx.createGain(), side = ctx.createStereoPanner();
    s.buffer = buffer; g.gain.value = volume; side.pan.value = Math.max(-0.7, Math.min(0.7, pan));
    s.connect(g).connect(side).connect(out); s.start();
  }

  private weather: { name: SoundName; until: number; gain: GainNode; source: AudioBufferSourceNode } | null = null;

  private rolls = 0;

  /** Thunder rolling round the hills all through a storm, besides the strikes themselves. Call every frame. */
  rumble(storm: boolean) {
    const now = this.ctx?.currentTime ?? 0;
    if (!storm) { this.rolls = 0; return; }
    if (!this.rolls) this.rolls = now + 1.5;
    if (now < this.rolls) return;
    this.rolls = now + 5 + Math.random() * 5;
    this.play((['weather/rolling-1', 'weather/rolling-2', 'weather/rolling-3'] as const)[Math.floor(Math.random() * 3)], 0.6 + Math.random() * 0.4, Math.random() * 1.2 - 0.6);
  }

  /** Keeps one long sound going, each copy fading into the next. Call every frame. */
  ambience(name: SoundName | null) {
    const { ctx, out, weather } = this, FADE = 0.8, wanted = this.on && !document.hidden ? name : null;
    if (weather && weather.name !== wanted && ctx) {
      weather.gain.gain.cancelScheduledValues(ctx.currentTime); weather.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.15); weather.source.stop(ctx.currentTime + 1);
      this.weather = null;
    }
    const buffer = wanted && this.ready.get(wanted);
    if (!wanted || !buffer || !ctx || !out || ctx.state !== 'running' || (this.weather && ctx.currentTime < this.weather.until)) return;
    const source = ctx.createBufferSource(), gain = ctx.createGain(), t = ctx.currentTime;
    source.buffer = buffer;
    gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(1, t + FADE); gain.gain.setValueAtTime(1, t + buffer.duration - FADE); gain.gain.linearRampToValueAtTime(0, t + buffer.duration);
    source.connect(gain).connect(out); source.start();
    this.weather = { name: wanted, until: t + buffer.duration - FADE, gain, source };
  }

  /** A new race or screen: do not compare it with the last one. */
  reset() { this.listener.reset(); }

  /** Once per step: play whatever just happened, quieter with distance. */
  follow(world: World, me: number, count = 0, end = 0) {
    const from = world.fighters[me].x;
    for (const { name, x } of this.listener.hear(world, me, (i) => PLATFORMS[i].x + PLATFORMS[i].w / 2, count, end)) {
      const d = x - from, near = Math.min(1, (FAR - Math.abs(d)) / (FAR - NEAR));
      this.play(name, near * near * Math.sign(near), d / 300);
    }
  }
}
