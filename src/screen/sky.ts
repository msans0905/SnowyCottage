import { clamp, lerp, mix, smooth } from '../art/tools/surface.ts';
import { MAP, ZONES, type MapId } from '../maps/level.ts';
import type { Sky, Time } from '../game/weather.ts';

// How each hour and each kind of weather looks. Drawing only.

/** lamps: how brightly windows and lamps shine. gloom: how far clouds and rain grey the distance. */
export interface Mood { top: number; mid: number; low: number; haze: number; ambient: number; lamps: number; stars: number; aurora: number; sun: number; moon: number; gloom: number }

const still = { sun: 0, moon: 0, gloom: 0, stars: 0, aurora: 0 };
const MORNING: Mood = { ...still, top: 0x4a96d6, mid: 0x7cc4ea, low: 0xc6eef8, haze: 0xa9d6f0, ambient: 0xffffff, lamps: 0.12 };
const GOLDEN: Mood = { ...still, top: 0x5688d2, mid: 0xa5c4e8, low: 0xffe6c0, haze: 0xdccfdf, ambient: 0xffefdc, lamps: 0.35 };
const LATE: Mood = { ...still, top: 0x5672c2, mid: 0xc8a8c0, low: 0xffd8a4, haze: 0xdab6c6, ambient: 0xf9dccb, lamps: 0.5, sun: 1 };
const SUNSET: Mood = { ...still, top: 0x5459ac, mid: 0xdb86a4, low: 0xffc888, haze: 0xd598b4, ambient: 0xf2c0c0, lamps: 0.7, stars: 0.15, sun: 1 };
const DUSK: Mood = { ...still, top: 0x262c70, mid: 0x5c55a8, low: 0xcf8cc2, haze: 0x6963b0, ambient: 0xa89fe2, lamps: 0.9, stars: 0.7, aurora: 0.25, sun: 0.4, moon: 1 };
const NIGHT: Mood = { ...still, top: 0x0c1238, mid: 0x1c2a68, low: 0x3d62a4, haze: 0x26367a, ambient: 0x7785cc, lamps: 1, stars: 1, aurora: 1, moon: 1 };

const COLOURS = ['top', 'mid', 'low', 'haze', 'ambient'] as const, AMOUNTS = ['lamps', 'stars', 'aurora', 'sun', 'moon', 'gloom'] as const;
function blend(a: Mood, b: Mood, t: number): Mood {
  const m = { ...a };
  for (const k of COLOURS) m[k] = mix(a[k], b[k], t);
  for (const k of AMOUNTS) m[k] = lerp(a[k], b[k], t);
  return m;
}

/** The same hour all along the road, with a little of each zone's own character. */
const HOURS: Record<Time, Mood[]> = {
  day: [MORNING, blend(MORNING, GOLDEN, 0.75), blend(MORNING, GOLDEN, 0.5), blend(MORNING, GOLDEN, 0.3), MORNING, blend(MORNING, GOLDEN, 0.2)],
  evening: [blend(LATE, SUNSET, 0.6), blend(LATE, SUNSET, 0.4), SUNSET, SUNSET, blend(SUNSET, DUSK, 0.3), blend(SUNSET, DUSK, 0.45)],
  night: [NIGHT, NIGHT, NIGHT, blend(NIGHT, DUSK, 0.12), blend(NIGHT, DUSK, 0.2), NIGHT],
};
/** Cuba is brighter and warmer, with redder sunsets and nights that never get as cold. No aurora this far south. */
const TROPIC: Mood = { ...still, top: 0x2f98dc, mid: 0x66ccf0, low: 0xd4f6ee, haze: 0xa4e0ea, ambient: 0xfffaf0, lamps: 0.12 };
const NOON: Mood = { ...TROPIC, top: 0x3aa4e4, mid: 0x7cd8f0, low: 0xf4f6d8, haze: 0xb4e8e4, ambient: 0xfff6e2 };
const FLAMINGO: Mood = { ...still, top: 0x5a5cb8, mid: 0xf08c98, low: 0xffc878, haze: 0xe8a4a8, ambient: 0xf8c8b4, lamps: 0.72, stars: 0.12, sun: 1 };
const EMBER: Mood = { ...still, top: 0x6a4ca4, mid: 0xf47c74, low: 0xffb85c, haze: 0xe89088, ambient: 0xf4b8a4, lamps: 0.78, stars: 0.2, sun: 1 };
const BALMY: Mood = { ...still, top: 0x0e1c4c, mid: 0x1f4a80, low: 0x4a94b0, haze: 0x28588c, ambient: 0x8496cc, lamps: 1, stars: 1, moon: 1 };
const CUBA_HOURS: Record<Time, Mood[]> = {
  day: [TROPIC, TROPIC, TROPIC, NOON, blend(TROPIC, GOLDEN, 0.3), NOON, NOON],
  evening: [FLAMINGO, FLAMINGO, FLAMINGO, blend(FLAMINGO, EMBER, 0.3), blend(FLAMINGO, DUSK, 0.2), EMBER, EMBER],
  night: [BALMY, BALMY, BALMY, BALMY, NIGHT, BALMY, BALMY].map((m) => ({ ...m, aurora: 0 })),
};
/** Indoors the lamps are always on, and it never gets dark. */
const indoor = (m: Mood): Mood => ({ ...m, ambient: mix(m.ambient, 0xffe4bc, 0.62), lamps: Math.max(0.75, m.lamps) });
/** Cloud colours by hour: overhead, and near the ground. */
const CLOUD: Record<Time, [number, number]> = { day: [0x66789c, 0xa9b9d2], evening: [0x4c4a7c, 0xb08aa4], night: [0x0e1230, 0x2c3a68] };
const COVER = { clear: null, snow: { sky: 0.55, dim: 0.12 }, rain: { sky: 0.85, dim: 0.42 }, storm: { sky: 0.95, dim: 0.68 } };

function overcast(m: Mood, { time, weather }: Sky): Mood {
  const c = COVER[weather];
  if (!c) return m;
  let [high, low] = CLOUD[time];
  if (weather === 'snow') { high = mix(high, 0xd4e0f4, time === 'night' ? 0.12 : 0.4); low = mix(low, 0xe4ecf8, time === 'night' ? 0.15 : 0.45); }
  if (weather === 'storm') { high = mix(high, 0x1c1c3c, 0.45); low = mix(low, 0x3a3f68, 0.4); }
  const open = 1 - c.sky;
  return {
    top: mix(m.top, high, c.sky), mid: mix(m.mid, mix(high, low, 0.5), c.sky), low: mix(m.low, low, c.sky), haze: mix(m.haze, low, c.sky * 0.7),
    ambient: mix(m.ambient, time === 'night' ? 0x6470b4 : 0x8d9ccc, c.dim), lamps: clamp(m.lamps + c.dim * 0.8), stars: m.stars * open, aurora: m.aurora * open * open,
    sun: m.sun * open, moon: m.moon * (weather === 'snow' ? 0.9 : 0.6), gloom: c.dim,
  };
}

const ready = new Map<string, Mood[]>();
const BY_MAP: Record<MapId, typeof HOURS> = { cottage: HOURS, cuba: CUBA_HOURS };

/** How far x is into a zone, coming in slowly on both sides of its border. */
export const zoneBlend = (x: number, i: number) => smooth((x - ZONES[i].x + 450) / 900);

/** Sky and light at a point on the road. */
export function moodAt(x: number, sky: Sky): Mood {
  const key = `${MAP.id} ${sky.time} ${sky.weather}`;
  let moods = ready.get(key);
  if (!moods) ready.set(key, moods = BY_MAP[MAP.id][sky.time].map((m, i) => { const o = overcast(m, sky); return MAP.tropical && i < 2 ? indoor(o) : o; }));
  let m = moods[0];
  for (let i = 1; i < ZONES.length; i++) {
    const t = zoneBlend(x, i);
    if (t <= 0) break;
    m = blend(m, moods[i], t);
  }
  return m;
}
