// The background music as data. All original tunes. Pure, so the tests can check it; music.ts plays it.

export type Voice = 'bell' | 'chip' | 'lead' | 'pluck' | 'pad' | 'bass' | 'kick' | 'snare' | 'hat' | 'sleigh' | 'coin' | 'clunk';
/** at and long are in seconds. pitch is a MIDI number, and drums ignore it. */
export interface Note { at: number; long: number; pitch: number; voice: Voice; loud: number }
export interface Song { name: string; seconds: number; notes: Note[] }

const STEPS: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
/** 'A4' is 69. */
export const pitchOf = (name: string) => {
  const m = /^([A-G]#?)(\d)$/.exec(name);
  if (!m) throw new Error(`Not a note: ${name}`);
  return STEPS[m[1]] + (Number(m[2]) + 1) * 12;
};

/** Major unless it ends in m. Three notes, the lowest between C3 and B3. */
const chord = (name: string) => {
  const minor = name.endsWith('m'), root = pitchOf(`${minor ? name.slice(0, -1) : name}3`);
  return [root, root + (minor ? 3 : 4), root + 7];
};

/** Collects notes. Positions and lengths are in eighth notes, bars are counted from 0. */
class Sheet {
  readonly notes: Note[] = [];
  readonly name: string;
  readonly perBar: number;
  readonly eighth: number;
  constructor(name: string, beatsPerMinute: number, perBar: number) { this.name = name; this.perBar = perBar; this.eighth = 30 / beatsPerMinute; }

  add(voice: Voice, bar: number, step: number, long: number, pitch = 60, loud = 1) {
    this.notes.push({ at: (bar * this.perBar + step) * this.eighth, long: long * this.eighth, pitch, voice, loud });
  }

  /** A tune, one string per bar and one word per eighth: a note, '-' to hold it, '.' for silence. */
  tune(voice: Voice, bar: number, bars: readonly string[], loud = 1, shift = 0) {
    const words = bars.flatMap((b) => {
      const w = b.split(' ');
      if (w.length !== this.perBar) throw new Error(`${this.name}: "${b}" is not ${this.perBar} long`);
      return w;
    });
    words.forEach((w, i) => {
      if (w === '-' || w === '.') return;
      let long = 1;
      while (words[i + long] === '-') long++;
      this.add(voice, bar, i, long, pitchOf(w) + shift, loud);
    });
  }

  /** level evens out the volume between songs. */
  song(bars: number, level: number): Song {
    for (const n of this.notes) n.loud *= level;
    return { name: this.name, seconds: bars * this.perBar * this.eighth, notes: this.notes.sort((a, b) => a.at - b.at) };
  }
}

// ---- 1. Slot machine: bright, quick, never stops chiming --------------------

function luckySnowflakes() {
  const s = new Sheet('Lucky Snowflakes', 140, 8);
  const CHORDS = ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G'];
  const TUNE = [
    'E5 G5 C6 G5 E5 G5 C6 -', 'A5 C6 E6 C6 A5 - E5 -', 'F5 A5 C6 A5 F5 A5 C6 -', 'D6 B5 G5 B5 D6 - G5 -',
    'E6 - C6 G5 E6 - C6 G5', 'E6 D6 C6 A5 E5 - A5 -', 'A5 - C6 - F6 - E6 D6', 'G6 - D6 - B5 D6 G6 -',
  ];
  const beat = (bar: number) => {
    for (const k of [0, 4]) s.add('kick', bar, k, 1);
    for (const k of [2, 6]) s.add('snare', bar, k, 1, 60, 0.6);
    for (let k = 1; k < 8; k += 2) s.add('hat', bar, k, 1, 60, 0.7);
  };
  const bounce = (bar: number, name: string) => {
    const [a, , c] = chord(name);
    [a, a, c, a, a, a, c, c].forEach((p, k) => s.add('bass', bar, k, 0.8, p - 12, k % 2 ? 0.6 : 1));
  };
  /** Four chimes to a beat, rolling up through the chord. */
  const roll = (bar: number, notes: number[], loud: number) => {
    for (let k = 0; k < 16; k++) s.add('chip', bar, k / 2, 0.5, notes[k % 3] + 24 + 12 * (Math.floor(k / 3) % 2), loud * (k % 4 ? 0.7 : 1));
  };
  const play = (bar: number, second: boolean) => {
    CHORDS.forEach((name, i) => {
      beat(bar + i); bounce(bar + i, name); roll(bar + i, chord(name), 0.45);
      if (i % 4 === 3) s.add('coin', bar + i, 6, 2, 83, 0.6);
    });
    s.tune('bell', bar, TUNE);
    if (second) s.tune('lead', bar, TUNE, 0.35, -12);
  };
  /** The reels spin, stop one, two, three, and pay out. */
  const spin = (bar: number) => {
    ['F', 'G', 'G#', 'A#'].forEach((name, i) => {
      roll(bar + i, chord(name), 0.6 + i * 0.12);
      for (let k = 0; k < 8; k++) s.add('hat', bar + i, k, 1, 60, 0.5 + i * 0.12);
      s.add('bass', bar + i, 0, 7, chord(name)[0] - 12, 0.9);
    });
    [0, 2, 4].forEach((k, i) => {
      s.add('clunk', bar + 4, k, 1); s.add('kick', bar + 4, k, 1);
      for (const p of [60, 64, 67]) s.add('bell', bar + 4, k, 1.5, p + 12 + i * 12 * (i === 2 ? 0.5 : 0), 0.6);
    });
    for (let k = 0; k < 4; k++) s.add('snare', bar + 4, 6 + k / 2, 0.5, 60, 0.4 + k * 0.12);
    ['C', 'F', 'G'].forEach((name, i) => {
      beat(bar + 5 + i); bounce(bar + 5 + i, name); roll(bar + 5 + i, chord(name), 0.7);
      for (let k = 0; k < 8; k++) s.add('coin', bar + 5 + i, k, 1, [84, 88, 91, 96][(k + i) % 4], 0.45);
    });
    s.tune('bell', bar + 5, ['C6 E6 G6 C7 - G6 C7 -', 'A6 - F6 - C6 F6 A6 -', 'B6 - G6 - D6 G6 B6 -']);
  };
  play(0, false); play(8, true); spin(16); play(24, true); spin(32);
  return s.song(40, 1.1);
}

// ---- 2. Christmas at the cottage: a music box waltz with sleigh bells -------

function cottageChristmas() {
  const s = new Sheet('Christmas at the Cottage', 144, 6);
  const A = ['D5 - G5 - A5 -', 'B5 - - - A5 G5', 'E5 - G5 - C6 -', 'B5 - - - - -', 'C6 - B5 - A5 -', 'F#5 - A5 - D6 -', 'B5 - A5 - G5 -', 'A5 - - - - -'];
  const END = [...A.slice(0, 4), 'C6 - B5 - A5 -', 'D6 - C6 - A5 -', 'F#5 - A5 - F#5 -', 'G5 - - - - -'];
  const B = ['E6 - - D6 C6 -', 'D6 - - B5 G5 -', 'C6 - - B5 A5 -', 'B5 - - - D5 -', 'E6 - - D6 C6 -', 'D6 - B5 - G5 -', 'A5 - C#6 - E6 -', 'D6 - - - - -'];
  const UNDER_A = ['G', 'G', 'C', 'G', 'Am', 'D', 'G', 'D'], UNDER_END = ['G', 'G', 'C', 'G', 'Am', 'D', 'D', 'G'], UNDER_B = ['C', 'G', 'Am', 'G', 'C', 'G', 'A', 'D'];
  const under = (bar: number, names: readonly string[], bells: boolean) => names.forEach((name, i) => {
    const [a, b, c] = chord(name);
    s.add('bass', bar + i, 0, 2, a - 12, 0.7);
    for (const k of [2, 4]) for (const p of [a + 12, b + 12, c + 12]) s.add('pluck', bar + i, k, 1.4, p, 0.4);
    for (const p of [a, b, c]) s.add('pad', bar + i, 0, 6, p + 12, 0.35);
    if (bells) for (let k = 0; k < 6; k += 2) s.add('sleigh', bar + i, k, 1, 60, k ? 0.45 : 0.8);
  });
  under(0, ['G', 'C', 'G', 'D'], true);
  s.tune('bell', 0, ['G6 - D6 - B5 -', 'G6 - E6 - C6 -', 'G6 - D6 - B5 -', 'F#6 - D6 - A5 -'], 0.5);
  [4, 36].forEach((from, again) => {
    ([[A, UNDER_A], [END, UNDER_END], [B, UNDER_B], [END, UNDER_END]] as const).forEach(([tune, names], i) => {
      const bar = from + i * 8;
      under(bar, names, !!again || i > 1);
      s.tune('bell', bar, tune);
      // the second time round, a warm voice joins below and the box twinkles above
      if (again) {
        s.tune('lead', bar, tune, 0.35, -12);
        names.forEach((name, j) => { const n = chord(name); for (let k = 0; k < 3; k++) s.add('bell', bar + j, k * 2 + 1, 1, n[k] + 36, 0.22); });
      }
    });
  });
  return s.song(68, 1.25);
}

// ---- 3. Aurora run: a night race under the lights ---------------------------

function auroraRun() {
  const s = new Sheet('Aurora Run', 124, 8);
  const VERSE = ['Dm', 'A#', 'F', 'C', 'Dm', 'A#', 'F', 'C'], CHORUS = ['A#', 'C', 'Dm', 'Dm', 'A#', 'C', 'F', 'A'];
  const V = ['A5 - - F5 - - D5 -', 'F5 - - D5 - - F5 G5', 'A5 - - C6 - - A5 -', 'G5 - - E5 - - G5 -', 'A5 - - D6 - - C6 -', 'A#5 - - A5 - - F5 -', 'C6 - A5 - F5 - A5 -', 'G5 - - - E5 - C5 -'];
  const C = ['D6 - D6 - F6 - D6 -', 'E6 - C6 - G5 - C6 -', 'D6 - - - A5 - - -', 'D6 - F6 - A6 - F6 -', 'F6 - D6 - A#5 - D6 -', 'E6 - G6 - E6 - C6 -', 'A6 - - - F6 - C6 -', 'E6 - - - C#6 - A5 -'];
  const under = (bar: number, names: readonly string[], drums: 0 | 1 | 2) => names.forEach((name, i) => {
    const [a, b, c] = chord(name), up = [a, c, a + 12, b + 12, c + 12, b + 12, a + 12, c];
    for (const p of [a, b, c]) s.add('pad', bar + i, 0, 8, p + 12, 0.45);
    for (let k = 0; k < 16; k++) s.add('pluck', bar + i, k / 2, 0.5, up[k % 8] + 12, k % 4 ? 0.35 : 0.55);
    if (!drums) return;
    for (let k = 0; k < 8; k++) s.add('bass', bar + i, k, 0.85, a - 12, k % 2 ? 0.95 : 0.7);
    for (const k of [0, 2, 4, 6]) s.add('kick', bar + i, k, 1);
    for (let k = 1; k < 8; k += 2) s.add('hat', bar + i, k, 1, 60, 0.8);
    if (drums > 1) for (const k of [2, 6]) s.add('snare', bar + i, k, 1, 60, 0.8);
  });
  under(0, VERSE.slice(0, 4), 0); under(4, VERSE.slice(4), 1);
  under(8, VERSE, 2); s.tune('lead', 8, V, 0.8);
  under(16, CHORUS, 2); s.tune('lead', 16, C, 0.8); s.tune('bell', 16, C, 0.4);
  under(24, VERSE.slice(0, 4), 0); s.tune('bell', 24, V.slice(0, 4), 0.8, 12);   // a breath
  under(28, VERSE.slice(4), 1); s.tune('bell', 28, V.slice(4), 0.8, 12);
  under(32, CHORUS, 2); s.tune('lead', 32, C, 0.8); s.tune('bell', 32, C, 0.4, 12);
  return s.song(40, 0.8);
}

/** Played in this order, then round again. */
export const SONGS: readonly Song[] = [luckySnowflakes(), cottageChristmas(), auroraRun()];
