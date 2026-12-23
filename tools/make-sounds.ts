import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOUNDS, type SoundName } from '../src/audio/sounds.ts';

// Makes the sound files in sounds/ from the recipes below.
//   npm run sounds                    makes only the ones that are missing
//   npm run sounds movement/jump      makes that one again, replacing the wav

const RATE = 44100;
type Pair = number | [number, number];           // steady, or from and to
interface Part {
  wave: 'sine' | 'square' | 'saw' | 'triangle' | 'noise';
  hz?: Pair;
  at?: number; long: number;                     // seconds
  loud?: number; attack?: number;
  fade?: number;                                 // how sharply it dies away. 0 holds, then lets go
  low?: Pair; high?: Pair; band?: Pair; q?: number;   // filters, in hz
  wobble?: [number, number];                     // times a second, share of the pitch
}
const at = (p: Pair, u: number) => (typeof p === 'number' ? p : p[0] * (p[1] / p[0]) ** u);

function mix(parts: Part[], tail = 0.03) {
  const long = Math.max(...parts.map((p) => (p.at ?? 0) + p.long)) + tail, out = new Float64Array(Math.ceil(long * RATE));
  parts.forEach((p, k) => {
    let seed = 1234 + k * 77, phase = 0, a = 0, b = 0;
    const n = Math.floor(p.long * RATE), from = Math.floor((p.at ?? 0) * RATE), attack = p.attack ?? 0.003, fade = p.fade ?? 5;
    const cut = p.low ?? p.high ?? p.band, damp = 1 / (p.q ?? 0.8);
    for (let i = 0; i < n; i++) {
      const t = i / RATE, u = i / n;
      phase += (at(p.hz ?? 440, u) * (1 + (p.wobble ? Math.sin(t * p.wobble[0] * 2 * Math.PI) * p.wobble[1] : 0))) / RATE;
      const f = phase % 1;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      let v = p.wave === 'sine' ? Math.sin(f * 2 * Math.PI) : p.wave === 'square' ? (f < 0.5 ? 0.6 : -0.6) : p.wave === 'saw' ? f * 2 - 1 : p.wave === 'triangle' ? 1 - 4 * Math.abs(f - 0.5) : seed / 2 ** 31 - 1;
      if (cut) {
        // a filter whose pitch can slide
        const g = Math.tan(Math.PI * Math.min(0.45, at(cut, u) / RATE)), hp = (v - (damp + g) * a - b) / (1 + g * (g + damp)), bp = g * hp + a, lp = g * bp + b;
        a = g * hp + bp; b = g * bp + lp;
        v = p.low ? lp : p.high ? hp : bp * damp;
      }
      const shape = Math.min(1, t / attack) * (fade ? Math.exp(-fade * u) : 1) * Math.min(1, (p.long - t) / Math.min(0.03, p.long / 3));
      out[from + i] += v * shape * (p.loud ?? 1);
    }
  });
  return out;
}

const chime = (hz: number, start: number, loud = 1, long = 0.5): Part[] => [
  { wave: 'sine', hz, at: start, long, loud }, { wave: 'sine', hz: hz * 3, at: start, long: long * 0.4, loud: loud * 0.25 },
];
/** A mouth: a buzz and breath through the three tones that make an "uh". */
const voice = (hz: Pair, start: number, long: number, loud = 1): Part[] => ([[620, 1], [1180, 0.5], [2400, 0.18]] as const).map(([band, share]) =>
  ({ wave: 'saw', hz, at: start, long, loud: loud * share, band, q: 6, fade: 0.6, attack: 0.03, wobble: [5, 0.01] }));

/** A deep chest grunt: a push of breath, then a rough buzz that rises and drops away. shape is the mouth's tones, which carry on small speakers. */
const grunt = (low: number, high: number, long: number, shape: [number, number, number], start = 0): Part[] => {
  const up = long * 0.35, down = long - up;
  return [
    { wave: 'noise', at: start, long: 0.07, band: 1100, q: 0.8, attack: 0.02, fade: 3, loud: 0.5 },
    ...shape.flatMap((band, i): Part[] => [
      { wave: 'saw', hz: [low, high], at: start + 0.03, long: up + 0.03, loud: [1, 0.85, 0.4][i], band: [band * 0.85, band], q: 4, attack: 0.02, fade: 0, wobble: [31, 0.035] },
      { wave: 'saw', hz: [high, low * 0.85], at: start + 0.03 + up, long: down, loud: [1, 0.85, 0.4][i], band: [band, band * 0.8], q: 4, attack: 0.02, fade: 1.6, wobble: [27, 0.05] },
      { wave: 'noise', at: start + 0.03, long, loud: [0.3, 0.3, 0.2][i], band, q: 3, attack: 0.03, fade: 2 },
    ]),
  ];
};

/** loud is the peak, 0 to 1. */
const RECIPES: Record<SoundName, { loud: number; parts: Part[] }> = {
  'movement/step': { loud: 0.14, parts: [{ wave: 'noise', long: 0.07, band: [1500, 700] }, { wave: 'noise', at: 0.02, long: 0.05, high: 3500, loud: 0.3 }] },
  'movement/jump': { loud: 0.4, parts: [{ wave: 'triangle', hz: [260, 560], long: 0.16, fade: 3 }, { wave: 'noise', long: 0.08, band: 1400, loud: 0.3 }] },
  'movement/double-jump': { loud: 0.4, parts: [{ wave: 'triangle', hz: [420, 900], long: 0.15, fade: 3 }, ...chime(1320, 0.05, 0.35, 0.25)] },
  'movement/dash': { loud: 0.45, parts: [{ wave: 'noise', long: 0.24, band: [700, 3400], q: 1.5, attack: 0.03, fade: 3 }, { wave: 'sine', hz: [220, 420], long: 0.14, loud: 0.3 }] },
  'movement/land': { loud: 0.32, parts: [{ wave: 'noise', long: 0.12, low: [1400, 400] }, { wave: 'sine', hz: [150, 80], long: 0.1, loud: 0.7 }] },
  'movement/fall-in-pit': { loud: 0.45, parts: [{ wave: 'triangle', hz: [880, 150], long: 0.75, fade: 1.6, wobble: [9, 0.03] }] },
  'movement/splash': { loud: 0.6, parts: [{ wave: 'noise', long: 0.55, low: [5200, 500], attack: 0.004, fade: 4 }, { wave: 'noise', at: 0.09, long: 0.5, band: [900, 2600], q: 0.9, attack: 0.05, fade: 3, loud: 0.5 }, { wave: 'sine', hz: [210, 60], long: 0.2, loud: 0.7 }, ...[640, 820, 540, 960].map((hz, i): Part => ({ wave: 'sine', hz: [hz, hz * 1.7], at: 0.2 + i * 0.07, long: 0.05, loud: 0.16 }))] },
  'movement/swim': { loud: 0.4, parts: [{ wave: 'noise', long: 0.28, band: [500, 1500], q: 1.2, attack: 0.05, fade: 2.5 }, ...[420, 560, 700].map((hz, i): Part => ({ wave: 'sine', hz: [hz, hz * 1.8], at: 0.04 + i * 0.05, long: 0.06, loud: 0.3 }))] },
  'movement/wade': { loud: 0.18, parts: [{ wave: 'noise', long: 0.16, band: [700, 1700], q: 0.9, attack: 0.03, fade: 2.5 }, { wave: 'sine', hz: [480, 760], at: 0.05, long: 0.05, loud: 0.25 }] },
  'movement/drop-from-sky': { loud: 0.55, parts: [{ wave: 'sine', hz: [140, 50], long: 0.28 }, { wave: 'noise', long: 0.3, low: [2600, 400], loud: 0.7 }, ...chime(784, 0.08, 0.25), ...chime(1175, 0.15, 0.25)] },

  'attacks/punch': { loud: 0.36, parts: [{ wave: 'noise', long: 0.12, band: [2400, 700], q: 1.4, attack: 0.012 }] },
  'attacks/punch-red': { loud: 0.48, parts: [{ wave: 'noise', long: 0.2, band: [2800, 500], q: 1.6, attack: 0.012 }, { wave: 'saw', hz: [330, 130], long: 0.16, loud: 0.35, low: 1400 }] },
  'attacks/punch-purple': { loud: 0.6, parts: [{ wave: 'noise', long: 0.32, band: [3400, 350], q: 1.8, attack: 0.012 }, { wave: 'saw', hz: [420, 80], long: 0.3, loud: 0.5, low: 1600 }, { wave: 'sine', hz: [110, 50], long: 0.3, loud: 0.6 }] },
  'attacks/charge-red': { loud: 0.36, parts: [{ wave: 'square', hz: [300, 620], long: 0.18, low: 2600, fade: 2 }, ...chime(880, 0.12, 0.7, 0.3)] },
  'attacks/charge-purple': { loud: 0.42, parts: [{ wave: 'square', hz: [420, 1040], long: 0.24, low: 3200, fade: 2 }, ...chime(1175, 0.16, 0.7), ...chime(1760, 0.22, 0.5)] },
  'attacks/hit': { loud: 0.5, parts: [{ wave: 'sine', hz: [240, 90], long: 0.12 }, { wave: 'noise', long: 0.07, low: 3000, loud: 0.8 }] },
  'attacks/hit-red': { loud: 0.62, parts: [{ wave: 'sine', hz: [230, 65], long: 0.2 }, { wave: 'noise', long: 0.12, low: 3400, loud: 0.8 }, { wave: 'square', hz: [420, 160], long: 0.09, loud: 0.25, low: 2000 }] },
  'attacks/hit-purple': { loud: 0.78, parts: [{ wave: 'sine', hz: [210, 40], long: 0.42 }, { wave: 'noise', long: 0.22, low: [5000, 500], loud: 0.9 }, { wave: 'square', hz: [520, 110], long: 0.16, loud: 0.3, low: 2400 }, ...chime(1568, 0.04, 0.2, 0.4)] },
  'attacks/smash-dive': { loud: 0.4, parts: [{ wave: 'triangle', hz: [780, 210], at: 0.06, long: 0.26, fade: 1.5 }, { wave: 'noise', at: 0.06, long: 0.26, band: [3000, 900], loud: 0.4, fade: 1 }] },
  'attacks/smash-land': { loud: 0.7, parts: [{ wave: 'sine', hz: [150, 38], long: 0.4 }, { wave: 'noise', long: 0.34, low: [3200, 250], loud: 0.9 }] },
  'attacks/smash-hit': { loud: 0.65, parts: [{ wave: 'sine', hz: [320, 70], long: 0.24 }, { wave: 'noise', long: 0.1, low: 4200, loud: 0.8 }] },

  'ultimates/ready': { loud: 0.34, parts: [...chime(784, 0), ...chime(988, 0.07), ...chime(1175, 0.14), ...chime(1568, 0.21, 1, 0.6)] },
  // metal sliding, then the blades meeting. Twice, like the picture
  'ultimates/aidan-scissors/snip': { loud: 0.55, parts: [0.04, 0.16].flatMap((t): Part[] => [
    { wave: 'noise', at: t, long: 0.08, band: [3800, 7200], q: 3, fade: 0.5, loud: 0.5, attack: 0.02 },
    { wave: 'noise', at: t + 0.08, long: 0.03, high: 4000 }, { wave: 'square', hz: 2950, at: t + 0.08, long: 0.09, loud: 0.3 }, { wave: 'sine', hz: 4730, at: t + 0.08, long: 0.14, loud: 0.35 },
  ]) },
  'ultimates/aidan-scissors/cut': { loud: 0.62, parts: [{ wave: 'noise', long: 0.04, high: 3500 }, { wave: 'sine', hz: 4200, long: 0.16, loud: 0.35 }, { wave: 'noise', at: 0.03, long: 0.16, band: [2600, 900], q: 1.2, loud: 0.9 }, { wave: 'triangle', hz: [620, 240], at: 0.05, long: 0.2, loud: 0.5 }] },
  'ultimates/aidan-scissors/bleeding': { loud: 0.3, parts: [{ wave: 'sine', hz: [420, 1150], long: 0.06, fade: 2 }, { wave: 'sine', hz: [300, 760], at: 0.09, long: 0.05, fade: 2, loud: 0.5 }] },
  'ultimates/aidan-scissors/healed': { loud: 0.45, parts: [523, 659, 784, 1047].flatMap((hz, i) => chime(hz, i * 0.07, 0.8, 0.6)) },
  'ultimates/aidan-scissors/bled-out': { loud: 0.55, parts: [[392, 0], [330, 0.17], [262, 0.34], [196, 0.51]].flatMap(([hz, t]): Part[] => [{ wave: 'square', hz: [hz, hz * 0.94], at: t, long: t > 0.5 ? 0.6 : 0.17, low: 1500, fade: 2 }]) },

  'ultimates/brad-huh/huh': { loud: 0.7, parts: [{ wave: 'noise', long: 0.1, band: 1100, q: 1, fade: 0.5, attack: 0.04, loud: 0.5 }, ...voice([125, 235], 0.07, 0.42)] },
  'ultimates/brad-huh/confused': { loud: 0.42, parts: [{ wave: 'triangle', hz: [520, 330], long: 0.6, wobble: [7, 0.14], fade: 2 }, { wave: 'sine', hz: [780, 500], long: 0.6, wobble: [5, 0.14], fade: 2, loud: 0.5 }] },
  'ultimates/brad-huh/pop': { loud: 0.45, parts: [{ wave: 'sine', hz: [340, 1100], long: 0.06, fade: 2 }, { wave: 'noise', at: 0.04, long: 0.06, band: 2400, loud: 0.6 }] },

  'ultimates/dan-hatarang/throw': { loud: 0.5, parts: [0, 0.13, 0.26, 0.39].map((t, i): Part => ({ wave: 'noise', at: t, long: 0.13, band: [900, 2300], q: 2.2, attack: 0.05, fade: 1, loud: 1 - i * 0.2 })) },
  'ultimates/dan-hatarang/stun': { loud: 0.6, parts: [{ wave: 'sine', hz: [300, 110], long: 0.12 }, { wave: 'noise', long: 0.05, low: 3500, loud: 0.6 }, ...[1568, 1865, 1568, 1865, 1568].flatMap((hz, i) => chime(hz, 0.1 + i * 0.09, 0.4, 0.22))] },
  'ultimates/dan-hatarang/catch': { loud: 0.45, parts: [{ wave: 'noise', long: 0.07, band: 900 }, { wave: 'sine', hz: [200, 130], long: 0.08, loud: 0.8 }, ...chime(1047, 0.06, 0.45, 0.3)] },
  'ultimates/dan-hatarang/break': { loud: 0.55, parts: [{ wave: 'noise', long: 0.25, band: [3200, 600], q: 1.2, fade: 3 }, { wave: 'triangle', hz: [520, 130], at: 0.05, long: 0.35, loud: 0.6 }] },

  'ultimates/deez-rhino/transform': { loud: 0.7, parts: [{ wave: 'saw', hz: [70, 150], long: 0.55, low: [500, 1500], fade: 1, attack: 0.08, wobble: [24, 0.09] }, { wave: 'noise', long: 0.5, band: [400, 1100], q: 2, loud: 0.8, fade: 1, attack: 0.1 }, { wave: 'sine', hz: [90, 45], at: 0.35, long: 0.35 }] },
  'ultimates/deez-rhino/gallop': { loud: 0.45, parts: [0, 0.075].flatMap((t, i): Part[] => [{ wave: 'sine', hz: [130, 48], at: t, long: 0.11, loud: 1 - i * 0.3 }, { wave: 'noise', at: t, long: 0.05, low: 900, loud: 0.6 }]) },
  'ultimates/deez-rhino/trample': { loud: 0.75, parts: [{ wave: 'sine', hz: [190, 38], long: 0.38 }, { wave: 'noise', long: 0.2, low: [3600, 400], loud: 0.9 }, { wave: 'saw', hz: [160, 90], at: 0.03, long: 0.22, low: 900, loud: 0.5 }] },
  'ultimates/deez-rhino/change-back': { loud: 0.4, parts: [{ wave: 'noise', long: 0.3, band: [2600, 700], fade: 3 }, { wave: 'triangle', hz: [220, 520], long: 0.18, fade: 2, loud: 0.6 }] },

  'ultimates/mass-falcons/whistle': { loud: 0.5, parts: [{ wave: 'sine', hz: [1500, 2500], long: 0.16, fade: 0.5, attack: 0.02 }, { wave: 'sine', hz: [2500, 1700], at: 0.2, long: 0.34, fade: 1, attack: 0.02 }, { wave: 'noise', long: 0.5, band: 2400, q: 5, loud: 0.3, fade: 1 }] },
  // a harsh, falling keee-arr
  'ultimates/mass-falcons/screech': { loud: 0.5, parts: [[0, 1], [0.42, 0.6]].flatMap(([t, loud]): Part[] => [{ wave: 'saw', hz: [2900, 1750], at: t, long: 0.38, band: [3400, 2300], q: 2, fade: 1, attack: 0.02, wobble: [42, 0.05], loud }, { wave: 'noise', at: t, long: 0.38, band: [3800, 2600], q: 3, fade: 1.2, attack: 0.02, loud: loud * 0.6 }]) },
  'ultimates/mass-falcons/dive': { loud: 0.45, parts: [{ wave: 'noise', long: 0.44, band: [900, 4200], q: 2.5, fade: 0, attack: 0.3 }, { wave: 'sine', hz: [1900, 700], long: 0.44, fade: 0, attack: 0.2, loud: 0.25 }] },
  'ultimates/mass-falcons/strike': { loud: 0.75, parts: [{ wave: 'noise', long: 0.06, high: 2500 }, { wave: 'sine', hz: [260, 45], long: 0.4 }, { wave: 'noise', at: 0.05, long: 0.3, band: [2200, 600], q: 1.2, loud: 0.8, fade: 3 }] },

  'ultimates/jewca-group-buy/lever': { loud: 0.5, parts: [0, 0.05, 0.1, 0.15].map((t): Part => ({ wave: 'noise', at: t, long: 0.03, band: 2600, q: 2, loud: 0.5 })).concat([{ wave: 'noise', at: 0.22, long: 0.08, low: 1500 }, { wave: 'square', hz: [240, 120], at: 0.22, long: 0.09, low: 1400, loud: 0.7 }]) },
  'ultimates/jewca-group-buy/tick': { loud: 0.26, parts: [{ wave: 'square', hz: 1250, long: 0.03, low: 3600 }, { wave: 'noise', long: 0.015, high: 3000, loud: 0.5 }] },
  'ultimates/jewca-group-buy/result': { loud: 0.5, parts: [...chime(1047, 0), ...chime(1319, 0.08), ...chime(1568, 0.16, 1, 0.6), { wave: 'noise', long: 0.05, low: 1800, loud: 0.8 }] },
  'ultimates/jewca-group-buy/max-win': { loud: 0.65, parts: [...[523, 659, 784, 1047, 1319, 1568].flatMap((hz, i): Part[] => [{ wave: 'square', hz, at: i * 0.08, long: i > 4 ? 0.8 : 0.12, low: 3000, fade: 1.5, loud: 0.5 }]), ...Array.from({ length: 14 }, (_, i) => chime([2093, 2637, 3136, 2349][i % 4], 0.45 + i * 0.07, 0.35, 0.25)).flat()] },
  // a sagging, disappointed horn
  'ultimates/jewca-group-buy/min-win': { loud: 0.6, parts: [[311, 0, 0.26], [294, 0.28, 0.26], [277, 0.56, 0.26], [262, 0.84, 0.85]].flatMap(([hz, t, long]): Part[] => [{ wave: 'saw', hz: [hz, hz * (t > 0.8 ? 0.8 : 0.97)], at: t, long, low: [1500, 700], fade: 0.8, attack: 0.03, wobble: [6, t > 0.8 ? 0.03 : 0.008] }, { wave: 'square', hz: [hz / 2, (hz / 2) * (t > 0.8 ? 0.8 : 0.97)], at: t, long, low: 600, fade: 0.8, attack: 0.03, loud: 0.6 }]) },
  'ultimates/jewca-group-buy/min-win-out': { loud: 0.65, parts: [{ wave: 'saw', hz: [220, 45], long: 0.6, low: [1400, 300], fade: 1 }, { wave: 'sine', hz: [110, 32], at: 0.3, long: 0.5 }, { wave: 'noise', at: 0.3, long: 0.3, low: [1800, 250], loud: 0.7 }] },
  'ultimates/jewca-group-buy/joined': { loud: 0.5, parts: [{ wave: 'square', hz: 988, long: 0.08, low: 4200, fade: 1 }, { wave: 'square', hz: 1319, at: 0.08, long: 0.4, low: 4200, fade: 4 }] },

  'ultimates/seb-hoops/transform': { loud: 0.6, parts: [...[392, 523, 659, 784].flatMap((hz, i): Part[] => [{ wave: 'saw', hz, at: i * 0.09, long: i > 2 ? 0.6 : 0.1, low: 2600, fade: 1.5, loud: 0.6 }, { wave: 'square', hz: hz / 2, at: i * 0.09, long: i > 2 ? 0.6 : 0.1, low: 1200, fade: 1.5, loud: 0.5 }]), { wave: 'noise', at: 0.27, long: 0.6, band: [900, 1500], q: 0.8, attack: 0.1, fade: 2, loud: 0.5 }] },
  'ultimates/seb-hoops/dribble': { loud: 0.34, parts: [{ wave: 'sine', hz: [210, 105], long: 0.12 }, { wave: 'sine', hz: 620, long: 0.05, loud: 0.3 }, { wave: 'noise', long: 0.025, low: 1800, loud: 0.5 }] },
  'ultimates/seb-hoops/grunt-jump': { loud: 0.8, parts: grunt(115, 165, 0.26, [600, 1050, 2400]) },
  'ultimates/seb-hoops/grunt-punch': { loud: 0.9, parts: grunt(125, 150, 0.32, [720, 1180, 2500]) },
  'ultimates/seb-hoops/grunt-dunk': { loud: 0.95, parts: grunt(110, 205, 0.85, [760, 1220, 2550]) },
  'ultimates/seb-hoops/grunt-charge': { loud: 0.75, parts: grunt(92, 128, 0.62, [480, 980, 2300]) },
  'ultimates/seb-hoops/grunt-dash': { loud: 0.8, parts: grunt(130, 175, 0.22, [560, 1250, 2450]) },
  'ultimates/seb-hoops/grunt-run': { loud: 0.5, parts: grunt(98, 112, 0.17, [520, 950, 2250]) },
  'ultimates/seb-hoops/grunt-hurt': { loud: 0.85, parts: grunt(150, 185, 0.36, [680, 1120, 2450]) },
  'ultimates/seb-hoops/slam': { loud: 0.75, parts: [{ wave: 'sine', hz: [170, 36], long: 0.42 }, { wave: 'noise', long: 0.16, low: [3200, 300], loud: 0.8 }, ...[410, 655, 930].map((hz): Part => ({ wave: 'square', hz, at: 0.02, long: 0.35, low: 2400, loud: 0.18, wobble: [19, 0.02] }))] },
  'ultimates/seb-hoops/dunked-on': { loud: 0.75, parts: [{ wave: 'sine', hz: [230, 34], long: 0.5 }, { wave: 'noise', long: 0.25, low: [4500, 300], loud: 0.9 }, { wave: 'noise', at: 0.12, long: 0.8, band: [1000, 1500], q: 0.7, attack: 0.15, fade: 2, loud: 0.45 }] },
  'ultimates/seb-hoops/change-back': { loud: 0.45, parts: [{ wave: 'square', hz: 233, long: 0.4, low: 1800, fade: 0.5 }, { wave: 'square', hz: 311, long: 0.4, low: 1800, fade: 0.5, loud: 0.6 }] },

  'ultimates/jp-slingshot/stretch': { loud: 0.5, parts: [{ wave: 'saw', hz: [90, 420], long: 0.36, low: [600, 2400], attack: 0.05, fade: 0.5, wobble: [28, 0.12], loud: 0.7 }, { wave: 'triangle', hz: [180, 840], long: 0.36, attack: 0.05, fade: 0.5, wobble: [28, 0.12] }] },
  'ultimates/jp-slingshot/grab': { loud: 0.6, parts: [{ wave: 'noise', long: 0.07, low: 1500 }, { wave: 'noise', at: 0.05, long: 0.07, low: 1200 }, { wave: 'saw', hz: [420, 110], at: 0.06, long: 0.32, low: [2200, 500], fade: 1, wobble: [34, 0.1], loud: 0.6 }, { wave: 'noise', at: 0.1, long: 0.4, band: [500, 1900], q: 0.9, attack: 0.15, fade: 1, loud: 0.7 }] },
  'ultimates/jp-slingshot/snap': { loud: 0.6, parts: [{ wave: 'noise', long: 0.04, high: 1800 }, { wave: 'triangle', hz: [900, 160], long: 0.16, fade: 1.4 }, { wave: 'triangle', hz: [240, 200], at: 0.08, long: 0.35, fade: 1.6, wobble: [22, 0.2], loud: 0.6 }] },
  'ultimates/jp-slingshot/miss': { loud: 0.4, parts: [{ wave: 'triangle', hz: [300, 520], long: 0.14, attack: 0.02, fade: 0.8 }, { wave: 'triangle', hz: [420, 130], at: 0.15, long: 0.3, fade: 1.2, wobble: [18, 0.15] }] },
  'ultimates/jonathan-sienna/call': { loud: 0.5, parts: [{ wave: 'sine', hz: [900, 1900], long: 0.16, attack: 0.03, fade: 0.6 }, { wave: 'sine', hz: [1300, 2300], at: 0.2, long: 0.12, attack: 0.02, fade: 0.4 }, { wave: 'sine', hz: [2300, 1250], at: 0.32, long: 0.2, fade: 0.9 }] },
  'ultimates/jonathan-sienna/arrive': { loud: 0.45, parts: [{ wave: 'noise', long: 0.2, band: [600, 3400], q: 0.9, attack: 0.05, fade: 1.2, loud: 0.5 }, ...chime(1047, 0.04, 0.6), ...chime(1319, 0.1, 0.7), ...chime(1760, 0.16)] },
  'ultimates/jonathan-sienna/leave': { loud: 0.4, parts: [...chime(1760, 0, 0.7), ...chime(1319, 0.08, 0.7), ...chime(988, 0.16), { wave: 'noise', at: 0.05, long: 0.25, band: [2600, 500], q: 0.9, attack: 0.05, fade: 1.2, loud: 0.4 }] },
  'ultimates/plax-skates/lace-up': { loud: 0.5, parts: [...[0, 0.09].map((at): Part => ({ wave: 'noise', at, long: 0.08, band: [900, 3400], q: 2, attack: 0.02, fade: 1, loud: 0.7 })), { wave: 'noise', at: 0.2, long: 0.12, band: [5200, 3600], q: 3, fade: 2 }, ...chime(1760, 0.2, 0.8, 0.4), ...chime(2349, 0.27, 0.6, 0.4)] },
  'ultimates/plax-skates/glide': { loud: 0.32, parts: [{ wave: 'noise', long: 0.3, band: [2200, 4600], q: 1.6, attack: 0.1, fade: 1.2 }, { wave: 'noise', long: 0.22, band: [6200, 7600], q: 5, attack: 0.06, fade: 1.4, loud: 0.35 }] },
  'ultimates/plax-skates/scrape': { loud: 0.5, parts: [{ wave: 'noise', long: 0.34, band: [5200, 1700], q: 1.2, attack: 0.02, fade: 1.6 }, { wave: 'noise', long: 0.2, low: 1400, fade: 1.6, loud: 0.5 }] },
  'ultimates/plax-skates/take-off': { loud: 0.4, parts: [0, 0.11].flatMap((at): Part[] => [{ wave: 'noise', at, long: 0.05, band: 1500, q: 1.5 }, { wave: 'triangle', hz: [1300, 900], at, long: 0.07, loud: 0.4 }]) },
  'ultimates/kai-phone/open': { loud: 0.5, parts: [{ wave: 'noise', long: 0.12, band: [900, 2600], q: 1, fade: 1.5, loud: 0.5 }, ...chime(1175, 0.12, 0.8), ...chime(1568, 0.22)] },
  'ultimates/kai-phone/swipe': { loud: 0.35, parts: [{ wave: 'noise', long: 0.11, band: [1400, 3600], q: 1.4, attack: 0.03, fade: 1.2, loud: 0.8 }, { wave: 'square', hz: 523, at: 0.12, long: 0.07, low: 1800, loud: 0.35 }, { wave: 'square', hz: 784, at: 0.2, long: 0.07, low: 1800, loud: 0.35 }, { wave: 'square', hz: 659, at: 0.28, long: 0.12, low: 1800, fade: 1.5, loud: 0.35 }] },
  'ultimates/kai-phone/caught': { loud: 0.45, parts: [{ wave: 'sine', hz: [260, 720], long: 0.45, attack: 0.1, fade: 0.8, wobble: [9, 0.06] }, { wave: 'triangle', hz: [390, 1080], long: 0.45, attack: 0.1, fade: 0.8, wobble: [9, 0.06], loud: 0.4 }] },
  'ultimates/kai-phone/close': { loud: 0.45, parts: [{ wave: 'square', hz: 1100, long: 0.03, low: 2600 }, { wave: 'sine', hz: [620, 240], at: 0.03, long: 0.2, fade: 1.5 }] },
  'ultimates/gio-pen/inhale': { loud: 0.5, parts: [{ wave: 'noise', long: 0.42, band: [900, 3200], q: 1.4, attack: 0.2, fade: 0.4 }, { wave: 'noise', long: 0.4, high: 5200, attack: 0.1, fade: 0.5, loud: 0.18 }, { wave: 'sine', hz: [320, 410], long: 0.4, attack: 0.15, fade: 0.5, loud: 0.15 }] },
  'ultimates/gio-pen/boost': { loud: 0.6, parts: [{ wave: 'noise', long: 0.7, band: [600, 2600], q: 1, attack: 0.08, fade: 2.5 }, { wave: 'saw', hz: [110, 330], long: 0.5, low: [500, 2200], attack: 0.05, fade: 1.5, loud: 0.5, wobble: [9, 0.02] }] },
  'ultimates/gio-pen/passed': { loud: 0.6, parts: [{ wave: 'square', hz: 1400, long: 0.025, low: 3000 }, { wave: 'square', hz: 900, at: 0.06, long: 0.025, low: 3000 }, { wave: 'noise', at: 0.1, long: 0.4, band: [1100, 3000], q: 1.2, attack: 0.12, fade: 0.8, loud: 0.9 }] },
  'ultimates/gio-pen/puff': { loud: 0.4, parts: [{ wave: 'noise', long: 0.22, band: [1200, 2600], q: 1.2, attack: 0.08, fade: 0.8 }, { wave: 'noise', at: 0.3, long: 0.5, band: [1500, 600], q: 0.7, attack: 0.06, fade: 2.5, loud: 0.8 }] },
  'ultimates/gio-pen/cough': { loud: 0.65, parts: [0, 0.2, 0.36].flatMap((t, i): Part[] => [{ wave: 'noise', at: t, long: 0.13, band: [1300, 700], q: 0.8, fade: 4, loud: 1 - i * 0.2 }, ...[600, 1150].map((band): Part => ({ wave: 'saw', hz: [190, 120], at: t, long: 0.11, band, q: 4, fade: 3, loud: 0.8 - i * 0.15, wobble: [40, 0.08] }))]) },
  'ultimates/gio-pen/haze': { loud: 0.3, parts: [220, 277, 330].flatMap((hz, i): Part[] => [{ wave: 'sine', hz, at: i * 0.12, long: 1.7, attack: 0.5, fade: 1, wobble: [1.6 + i * 0.4, 0.03] }, { wave: 'triangle', hz: hz * 2.01, at: i * 0.12, long: 1.6, attack: 0.6, fade: 1.5, loud: 0.25, wobble: [2.1, 0.025] }]) },
  'ultimates/gio-pen/clear': { loud: 0.35, parts: [...chime(660, 0, 0.7), ...chime(990, 0.1)] },

  'shops/browse': { loud: 0.35, parts: [...chime(1320, 0, 0.6, 0.3), ...chime(1056, 0.09, 0.5, 0.35)] },
  'shops/pew': { loud: 0.55, parts: [{ wave: 'noise', long: 0.16, band: [900, 2400], q: 2, attack: 0.06, fade: 0.6, loud: 0.5 }, { wave: 'saw', hz: [330, 210], at: 0.18, long: 0.34, low: 1500, fade: 1.2, wobble: [9, 0.05], loud: 0.5 }, { wave: 'sine', hz: [150, 60], at: 0.18, long: 0.12 }, { wave: 'noise', at: 0.18, long: 0.09, low: [1800, 400], loud: 0.6 }] },
  'shops/movement-boost': { loud: 0.55, parts: [...[392, 523, 659, 1047].flatMap((hz, i) => chime(hz, i * 0.06, 0.6, 0.4)), { wave: 'triangle', hz: [260, 1040], long: 0.32, attack: 0.02, fade: 1, loud: 0.7 }] },
  'shops/ghost-dash': { loud: 0.5, parts: [440, 554, 831].flatMap((hz, i): Part[] => [{ wave: 'sine', hz: [hz, hz * 1.06], at: i * 0.1, long: 0.9, attack: 0.2, fade: 1.5, wobble: [6, 0.018] }]).concat([{ wave: 'noise', long: 0.8, band: [700, 2400], q: 2, attack: 0.3, fade: 1, loud: 0.35 }]) },
  'shops/ghosting': { loud: 0.4, parts: [{ wave: 'noise', long: 0.3, band: [2600, 700], q: 2.5, attack: 0.04, fade: 2 }, { wave: 'sine', hz: [980, 520], long: 0.32, attack: 0.03, fade: 2, loud: 0.6, wobble: [14, 0.03] }] },
  'shops/worn-off': { loud: 0.3, parts: [{ wave: 'triangle', hz: [660, 330], long: 0.3, fade: 2 }] },

  'shops/snowballs': { loud: 0.5, parts: [...[1175, 1568, 1976, 2349].flatMap((hz, i) => chime(hz, i * 0.07, 0.5, 0.5)), { wave: 'noise', long: 0.5, high: 4500, attack: 0.1, fade: 2, loud: 0.25 }] },
  'shops/throw': { loud: 0.45, parts: [{ wave: 'noise', long: 0.2, band: [700, 2100], q: 1.2, attack: 0.03, fade: 2 }, { wave: 'sine', hz: [240, 420], long: 0.12, fade: 2, loud: 0.4 }] },
  'shops/splat': { loud: 0.45, parts: [{ wave: 'noise', long: 0.16, low: [2600, 500] }, { wave: 'sine', hz: [170, 80], long: 0.1, loud: 0.6 }] },
  'shops/frozen': { loud: 0.6, parts: [{ wave: 'noise', long: 0.12, low: [3000, 700], loud: 0.7 }, ...[2093, 2637, 3136, 3951].flatMap((hz, i): Part[] => [{ wave: 'sine', hz: [hz, hz * 0.98], at: 0.03 + i * 0.045, long: 0.5, loud: 0.4 }, { wave: 'noise', at: 0.03 + i * 0.05, long: 0.03, high: 3500, loud: 0.5 }])] },
  'shops/thaw': { loud: 0.5, parts: [0, 0.04, 0.09, 0.15].flatMap((t, i): Part[] => [{ wave: 'noise', at: t, long: 0.07, high: 2400 + i * 500, loud: 0.8 - i * 0.12 }, { wave: 'sine', hz: [1800 + i * 420, 1300 + i * 300], at: t, long: 0.14, loud: 0.4 }]) },

  'shops/busted': { loud: 0.6, parts: [...[0, 0.42, 0.84].flatMap((t): Part[] => [{ wave: 'square', hz: [620, 930], at: t, long: 0.21, attack: 0.02, fade: 0.3, low: 2200, loud: 0.5 }, { wave: 'square', hz: [930, 620], at: t + 0.21, long: 0.21, attack: 0.02, fade: 0.3, low: 2200, loud: 0.5 }]), ...[311, 294, 277, 233].map((hz, i): Part => ({ wave: 'saw', hz: i === 3 ? [hz, hz * 0.85] : hz, at: 0.1 + i * 0.27, long: i === 3 ? 0.8 : 0.25, attack: 0.02, fade: 0.8, low: 1300, loud: 0.9, wobble: [6, i === 3 ? 0.03 : 0.008] }))] },
  'shops/whistle': { loud: 0.5, parts: [0, 0.2].flatMap((t, i): Part[] => [{ wave: 'sine', hz: 2350, at: t, long: i ? 0.45 : 0.14, attack: 0.02, fade: 0.5, wobble: [34, 0.05] }, { wave: 'noise', at: t, long: i ? 0.45 : 0.14, band: 2400, q: 4, attack: 0.02, fade: 0.6, loud: 0.4 }]) },
  'shops/pat': { loud: 0.4, parts: [{ wave: 'noise', long: 0.07, low: [1500, 500] }, { wave: 'sine', hz: [190, 110], long: 0.08, loud: 0.7 }] },
  'shops/move-along': { loud: 0.4, parts: [{ wave: 'sine', hz: 2200, long: 0.12, attack: 0.02, fade: 0.6, wobble: [34, 0.05] }, ...chime(659, 0.16, 0.3, 0.5), ...chime(880, 0.26, 0.4, 0.5)] },

  'shops/shut': { loud: 0.4, parts: [...[0, 0.045, 0.09, 0.135, 0.18].map((t): Part => ({ wave: 'noise', at: t, long: 0.05, band: 1500, q: 2, loud: 0.6 })), { wave: 'sine', hz: [170, 90], at: 0.23, long: 0.14 }, { wave: 'noise', at: 0.23, long: 0.1, low: [1400, 400], loud: 0.8 }] },
  'shops/open': { loud: 0.4, parts: [...[0, 0.05, 0.1].map((t): Part => ({ wave: 'noise', at: t, long: 0.05, band: 1900, q: 2, loud: 0.5 })), ...chime(1319, 0.14, 0.5), ...chime(1760, 0.24, 0.6)] },

  'platforms/crack': { loud: 0.5, parts: [[0, 1], [0.03, 0.6], [0.075, 0.8]].flatMap(([t, loud]): Part[] => [{ wave: 'noise', at: t, long: 0.04, high: 2200, loud }, { wave: 'sine', hz: [2300, 1500], at: t, long: 0.05, loud: loud * 0.5 }]) },
  'platforms/glass': { loud: 0.6, parts: [{ wave: 'noise', long: 0.3, high: [5200, 2600], fade: 4 }, { wave: 'sine', hz: [240, 90], long: 0.12, loud: 0.6 }, ...[3520, 4186, 2960, 4699, 3951, 5274, 3136].flatMap((hz, i) => chime(hz, 0.02 + i * 0.045, 0.26, 0.24))] },
  'platforms/break': { loud: 0.7, parts: [{ wave: 'noise', long: 0.4, low: [7000, 700] }, { wave: 'sine', hz: [170, 55], long: 0.25, loud: 0.9 }, ...[2637, 3136, 2093, 3520, 2349, 2794].flatMap((hz, i) => chime(hz, 0.05 + i * 0.055, 0.3, 0.28))] },
  'platforms/grow-back': { loud: 0.3, parts: [1319, 1568, 1976, 2637].flatMap((hz, i) => chime(hz, i * 0.05, 0.6, 0.35)) },

  'weather/rain': { loud: 0.3, parts: [{ wave: 'noise', long: 5, high: 1400, attack: 0.05, fade: 0, loud: 0.5 }, { wave: 'noise', long: 5, band: 700, q: 0.7, attack: 0.05, fade: 0, loud: 0.5 }, { wave: 'noise', long: 5, low: 240, attack: 0.05, fade: 0, loud: 0.5 }] },
  'weather/wind': { loud: 0.28, parts: [{ wave: 'noise', long: 2.6, band: [320, 620], q: 3, attack: 0.05, fade: 0, loud: 0.8 }, { wave: 'noise', at: 2.5, long: 2.5, band: [620, 320], q: 3, attack: 0.05, fade: 0, loud: 0.8 }, { wave: 'noise', long: 5, low: 300, attack: 0.05, fade: 0, loud: 0.5 }] },
  'weather/crackle': { loud: 0.4, parts: [0, 0.07, 0.11, 0.2, 0.26, 0.37, 0.43, 0.52, 0.6, 0.66].map((t, i): Part => ({ wave: 'noise', at: t, long: 0.035, high: 3000 + (i % 3) * 900, loud: 0.4 + i * 0.06 })) },
  'weather/thunder': { loud: 0.85, parts: [{ wave: 'noise', long: 0.12, high: 1800 }, { wave: 'noise', at: 0.03, long: 0.5, low: [3200, 300], fade: 2.5 }, { wave: 'noise', at: 0.15, long: 2.4, low: [300, 60], attack: 0.05, fade: 2, loud: 1 }, { wave: 'sine', hz: [95, 32], at: 0.03, long: 0.9, loud: 0.9 }, { wave: 'noise', at: 0.8, long: 1.5, low: [190, 60], attack: 0.3, fade: 1.6, loud: 0.8 }] },
  'weather/far-thunder': { loud: 0.5, parts: [{ wave: 'noise', at: 0.3, long: 2.4, low: [560, 140], attack: 0.3, fade: 1.7 }, { wave: 'noise', at: 1.1, long: 1.9, low: [380, 100], attack: 0.35, fade: 1.6, loud: 0.8 }] },
  'weather/struck': { loud: 0.6, parts: [{ wave: 'saw', hz: 118, long: 0.55, high: 500, fade: 0.8, wobble: [46, 0.3], loud: 0.6 }, { wave: 'noise', long: 0.4, high: 2600, fade: 1.5, loud: 0.5 }, { wave: 'sine', hz: [220, 60], long: 0.3 }] },
  'weather/ignite': { loud: 0.5, parts: [{ wave: 'noise', long: 0.8, band: [260, 1100], q: 0.8, attack: 0.12, fade: 1.6 }, ...[0.3, 0.42, 0.5, 0.63, 0.74, 0.9].map((t): Part => ({ wave: 'noise', at: t, long: 0.03, high: 2000, loud: 0.4 }))] },
  'weather/burnt': { loud: 0.55, parts: [{ wave: 'noise', long: 0.9, high: [5200, 1800], attack: 0.01, fade: 2, loud: 0.7 }, { wave: 'noise', long: 0.35, band: [700, 1700], q: 0.9, attack: 0.02, fade: 1.2 }, { wave: 'triangle', hz: [480, 860], at: 0.03, long: 0.32, attack: 0.02, fade: 0.8, wobble: [15, 0.1], loud: 0.6 }] },
  'weather/rolling-1': { loud: 0.5, parts: [{ wave: 'noise', long: 1.6, low: [620, 200], attack: 0.35, fade: 1.6 }, { wave: 'noise', at: 0.9, long: 1.8, low: [480, 150], attack: 0.4, fade: 1.6, loud: 0.9 }, { wave: 'noise', at: 2.1, long: 2.2, low: [340, 110], attack: 0.5, fade: 1.8, loud: 0.8 }] },
  'weather/rolling-2': { loud: 0.5, parts: [{ wave: 'noise', long: 0.9, low: [900, 260], attack: 0.12, fade: 2 }, { wave: 'noise', at: 0.35, long: 0.8, low: [700, 220], attack: 0.1, fade: 1.8, loud: 0.8 }, { wave: 'noise', at: 0.8, long: 3, low: [420, 100], attack: 0.3, fade: 1.8 }] },
  'weather/rolling-3': { loud: 0.45, parts: [{ wave: 'noise', long: 2.6, low: [260, 520], attack: 1.4, fade: 1, loud: 0.8 }, { wave: 'noise', at: 1.9, long: 2.8, low: [560, 120], attack: 0.3, fade: 1.8 }] },
  'weather/keeper-gone': { loud: 0.45, parts: [[392, 0], [370, 0.24], [349, 0.48], [330, 0.72]].flatMap(([hz, t], i): Part[] => [{ wave: 'triangle', hz, at: t + 0.3, long: i === 3 ? 0.9 : 0.24, fade: 1.2, wobble: i === 3 ? [6, 0.03] : undefined }]) },
  'weather/whimper': { loud: 0.4, parts: [[0.25, 900, 620], [0.6, 820, 540], [0.98, 700, 380]].flatMap(([at, from, to], i): Part[] => [{ wave: 'triangle', hz: [from, to], at, long: i === 2 ? 0.5 : 0.24, attack: 0.03, fade: 1.2, wobble: [11, 0.04] }, { wave: 'sine', hz: [from * 2, to * 2], at, long: 0.2, attack: 0.03, fade: 1.4, loud: 0.25 }]) },
  'race/woof': { loud: 0.5, parts: [0, 0.24].flatMap((at): Part[] => [{ wave: 'saw', hz: [330, 130], at, long: 0.13, low: 900, attack: 0.01, fade: 1.2 }, { wave: 'noise', at, long: 0.1, band: [900, 450], q: 1, fade: 1.4, loud: 0.5 }]) },
  'race/over': { loud: 0.55, parts: [0, 0.5].flatMap((at, i): Part[] => [{ wave: 'square', hz: 2350, at: at * 0.5, long: i ? 0.6 : 0.16, low: 5200, attack: 0.01, fade: 0.7, wobble: [32, 0.03], loud: 0.5 }, { wave: 'noise', at: at * 0.5, long: i ? 0.6 : 0.16, band: 2500, q: 5, attack: 0.01, fade: 0.7, loud: 0.5 }]) },
  'race/countdown': { loud: 0.45, parts: [{ wave: 'square', hz: 523, long: 0.2, low: 2400, fade: 3 }, ...chime(1047, 0, 0.4, 0.25)] },
  'race/go': { loud: 0.55, parts: [523, 784, 1047].flatMap((hz): Part[] => [{ wave: 'square', hz: hz * 2, long: 0.6, low: 3000, fade: 3, loud: 0.5 }, { wave: 'sine', hz, long: 0.6, loud: 0.5 }]) },
  'race/win': { loud: 0.6, parts: [[523, 0, 0.13], [659, 0.13, 0.13], [784, 0.26, 0.13], [1047, 0.39, 0.26], [784, 0.65, 0.13], [1047, 0.78, 0.8]].flatMap(([hz, t, long]): Part[] => [{ wave: 'square', hz, at: t, long, low: 2600, fade: 1.5, loud: 0.6 }, { wave: 'triangle', hz: hz * 1.5, at: t, long, fade: 1.5, loud: 0.4 }, ...chime(hz * 2, t, 0.3, long + 0.2)]) },
  'race/tally': { loud: 0.5, parts: [{ wave: 'noise', long: 0.07, band: [1800, 900], q: 1.5 }, { wave: 'sine', hz: [210, 120], long: 0.1 }, ...chime(1047, 0.05, 0.5, 0.5), ...chime(1568, 0.13, 0.5, 0.7)] },
  'race/streak': { loud: 0.6, parts: [{ wave: 'noise', long: 0.9, band: [500, 2600], q: 0.8, fade: 1.5 }, { wave: 'sine', hz: [110, 60], long: 0.4 }, ...[784, 988, 1175, 1568].flatMap((hz, i) => chime(hz, 0.1 + i * 0.09, 0.45, 0.6))] },
  'race/plop': { loud: 0.55, parts: [{ wave: 'saw', hz: [118, 74], long: 0.42, low: 620, attack: 0.02, fade: 1, wobble: [27, 0.16], loud: 0.7 }, { wave: 'sine', hz: [420, 110], at: 0.46, long: 0.11, loud: 0.9 }, { wave: 'noise', at: 0.52, long: 0.14, low: [1100, 260], loud: 0.7 }] },
  'race/door': { loud: 0.4, parts: [{ wave: 'saw', hz: [170, 240], long: 0.22, low: 900, loud: 0.3 }, { wave: 'noise', at: 0.2, long: 0.08, band: [500, 250], q: 1.2 }, { wave: 'sine', hz: [130, 80], at: 0.2, long: 0.14 }] },
  'menu/ready': { loud: 0.45, parts: [...chime(784, 0, 0.5, 0.25), ...chime(1175, 0.08, 0.5, 0.4)] },
  'race/finish': { loud: 0.5, parts: [[523, 0], [659, 0.12], [784, 0.24]].flatMap(([hz, t]): Part[] => [{ wave: 'triangle', hz, at: t, long: t > 0.2 ? 0.5 : 0.14, fade: 2 }, ...chime(hz * 2, t, 0.3)]) },

  'menu/move': { loud: 0.28, parts: [{ wave: 'sine', hz: [700, 900], long: 0.05, fade: 3 }, { wave: 'noise', long: 0.02, high: 3000, loud: 0.2 }] },
  'menu/start': { loud: 0.45, parts: [...chime(784, 0), ...chime(1175, 0.08, 1, 0.6)] },
};

function wav(samples: Float64Array, loud: number) {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => b.writeInt16LE(Math.round((v / peak) * loud * 32767), 44 + i * 2));
  return b;
}

const again = process.argv.slice(2), unknown = again.filter((n) => !(SOUNDS as readonly string[]).includes(n));
if (unknown.length) { console.error(`No sound called ${unknown.join(', ')}. The names are:\n  ${SOUNDS.join('\n  ')}`); process.exit(1); }
let made = 0;
for (const name of SOUNDS) {
  const base = fileURLToPath(new URL(`../sounds/${name}`, import.meta.url));
  if (again.length ? !again.includes(name) : ['.wav', '.mp3', '.m4a'].some((e) => existsSync(base + e))) continue;
  mkdirSync(dirname(base), { recursive: true });
  writeFileSync(`${base}.wav`, wav(mix(RECIPES[name].parts), RECIPES[name].loud));
  made++;
}
console.log(`${made} made, ${SOUNDS.length - made} left as they were.`);
