import { BUILDINGS, ridge, type BuildingName } from './buildings.ts';

// The whole map is data. World units are art pixels, y grows downward.

export type ZoneId = 'village' | 'market' | 'forest' | 'falls' | 'hill';

export interface Zone { id: ZoneId; name: string; x: number }

export const ZONES: Zone[] = [
  { id: 'village', name: 'Cottage Row', x: 0 },
  { id: 'market', name: 'Market Square', x: 1450 },
  { id: 'forest', name: 'Pinewood Trail', x: 2900 },
  { id: 'falls', name: 'Frozen Falls', x: 4400 },
  { id: 'hill', name: 'Lantern Hill', x: 5800 },
];

export const LEVEL_WIDTH = 7200;
export const START = { x: 205, y: 220 };
/** The lodge door. Reaching it finishes the map. */
export const GOAL_X = 6936;

export interface GroundSegment { x: number; y: number; ice?: boolean }

/** Each segment runs from its x to the next segment's x. */
export const GROUND: GroundSegment[] = [
  { x: 0, y: 220 }, { x: 560, y: 204 }, { x: 860, y: 220 }, { x: 1080, y: 204 }, { x: 1240, y: 188 },
  { x: 1900, y: 204 }, { x: 2200, y: 188 }, { x: 2500, y: 204 },
  { x: 3060, y: 180 }, { x: 3240, y: 160 }, { x: 3480, y: 184 }, { x: 3700, y: 200 },
  { x: 3760, y: 214, ice: true }, { x: 4060, y: 196 }, { x: 4260, y: 172 },
  { x: 4560, y: 148 }, { x: 4720, y: 124 }, { x: 4920, y: 148 }, { x: 5080, y: 172 },
  { x: 5200, y: 186, ice: true }, { x: 5560, y: 164 }, { x: 5700, y: 140 },
  { x: 5980, y: 120 }, { x: 6160, y: 100 }, { x: 6350, y: 80 }, { x: 6550, y: 60 },
];

export function segmentAt(x: number): GroundSegment {
  let lo = 0, hi = GROUND.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (GROUND[mid].x <= x) lo = mid; else hi = mid - 1;
  }
  return GROUND[lo];
}
export const groundAt = (x: number) => segmentAt(x).y;

export interface Pit { x: number; w: number }

/** Holes in the ground. Fall in and you are dropped back from the sky. Keep houses and props clear of them. */
export const PITS: Pit[] = [
  { x: 1420, w: 42 }, { x: 2178, w: 54 }, { x: 3462, w: 56 },
  { x: 3806, w: 80 }, { x: 3934, w: 80 },             // under the bridge
  { x: 5132, w: 46 }, { x: 5308, w: 192 },            // the wide one is crossed on ice
  { x: 5756, w: 52 }, { x: 6622, w: 42 },
];
export const pitAt = (x: number) => PITS.find((h) => x >= h.x && x < h.x + h.w);
/** Like groundAt, but with nothing to stand on over a pit. */
export const floorAt = (x: number) => (pitAt(x) ? Infinity : groundAt(x));

export function zoneIndexAt(x: number) {
  let i = 0;
  while (i + 1 < ZONES.length && ZONES[i + 1].x <= x) i++;
  return i;
}

export interface Building { x: number; kind: BuildingName; flip?: boolean }

export const HOUSES: Building[] = [
  { x: 30, kind: 'cottage' }, { x: 262, kind: 'stoneCottage', flip: true }, { x: 408, kind: 'gardenCottage' },
  { x: 590, kind: 'cottage', flip: true }, { x: 885, kind: 'bigHouse' }, { x: 1276, kind: 'gardenCottage', flip: true },
  { x: 1470, kind: 'townhouse' }, { x: 1772, kind: 'shop', flip: true }, { x: 2070, kind: 'townhouse', flip: true },
  { x: 2370, kind: 'shop' }, { x: 2520, kind: 'townhouse' }, { x: 2740, kind: 'cottage', flip: true },
  { x: 3525, kind: 'cabin' }, { x: 4085, kind: 'cabin', flip: true },
  { x: 5820, kind: 'stoneCottage' }, { x: 6000, kind: 'cottage', flip: true }, { x: 6184, kind: 'gardenCottage' },
  { x: 6384, kind: 'cottage' }, { x: GOAL_X - BUILDINGS.lodge.half, kind: 'lodge' },
];

export type PropKind =
  | 'barrel' | 'lamp' | 'bush' | 'shrub' | 'bare' | 'pine' | 'pineTall' | 'well' | 'fence' | 'snowman'
  | 'fountain' | 'bigTree' | 'tower' | 'icefall' | 'crystal' | 'rock' | 'woodpile' | 'sign' | 'stallRed' | 'stallGreen' | 'stallBlue';

/** x is the centre of the prop. */
export const PROPS: [PropKind, number][] = [
  ['bush', 14], ['barrel', 172], ['bush', 240], ['lamp', 396], ['shrub', 545],
  ['bush', 578], ['bare', 748], ['fence', 790], ['lamp', 838], ['barrel', 1058], ['bush', 876],
  ['well', 1120], ['fence', 1170], ['pine', 1212], ['lamp', 1258], ['shrub', 1262],
  ['stallRed', 1606], ['fountain', 1690], ['lamp', 1582], ['lamp', 1756], ['barrel', 1890],
  ['stallGreen', 1950], ['stallBlue', 2026], ['lamp', 1990], ['bigTree', 2262], ['tower', 2325], ['barrel', 1644],
  ['lamp', 2492], ['stallRed', 2660], ['barrel', 2700], ['stallGreen', 2876], ['sign', 2920],
  ['pine', 2955], ['pineTall', 3000], ['bush', 3040], ['pine', 3085], ['pineTall', 3140], ['woodpile', 3190], ['pine', 3222],
  ['pineTall', 3275], ['bare', 3330], ['pine', 3380], ['pineTall', 3440], ['snowman', 3724], ['woodpile', 3676],
  ['pine', 3690], ['bush', 3746], ['lamp', 4076], ['pine', 4245], ['pineTall', 4300], ['bare', 4360], ['sign', 4395],
  ['icefall', 4490], ['crystal', 4440], ['rock', 4545], ['pine', 4590], ['icefall', 4650], ['crystal', 4705],
  ['icefall', 4830], ['rock', 4745], ['crystal', 4900], ['pine', 4950], ['icefall', 5020], ['rock', 5065], ['crystal', 5104],
  ['icefall', 5620], ['crystal', 5580], ['rock', 5680], ['bare', 5716], ['lamp', 5742],
  ['lamp', 5972], ['lamp', 6152], ['lamp', 6342], ['lamp', 6540], ['shrub', 6170],
  ['bigTree', 6690], ['lamp', 6590], ['lamp', 6780], ['barrel', 6860], ['fence', 6820],
  ['lamp', 7112], ['pineTall', 7150], ['pine', 7185],
];

export type PlatformKind = 'roof' | 'plank' | 'awning' | 'ledge' | 'bridge' | 'crates';

/** One-way: jump up through it, land on top, hold down to drop. */
export interface Platform { x: number; y: number; w: number; kind: PlatformKind }

/** up = height above the ground at the platform's centre. */
const p = (kind: PlatformKind, x: number, up: number, w: number): Platform =>
  ({ kind, x, w, y: groundAt(x + w / 2) - up });

const STALL_W = 58;
export const STALL_UP = 46;

export const PLATFORMS: Platform[] = [
  // Cottage Row
  p('crates', 366, 18, 28), p('plank', 760, 48, 56), p('plank', 826, 84, 44),
  p('crates', 1036, 18, 28), p('plank', 1066, 50, 60), p('plank', 1150, 88, 56),
  // Market Square
  p('plank', 1716, 80, 48), p('plank', 1990, 88, 44), p('crates', 2466, 18, 28), p('plank', 2700, 84, 46),
  // Pinewood Trail
  p('plank', 3020, 44, 52), p('plank', 3110, 72, 58), p('plank', 3205, 104, 56), p('plank', 3300, 84, 60),
  p('plank', 3400, 60, 56), ...[0, 1, 2, 3, 4, 5].map((i) => p('bridge', 3772 + i * 46, 32, 46)), p('plank', 4270, 48, 60), p('plank', 4345, 82, 48),
  // Frozen Falls
  p('ledge', 4420, 42, 56), p('ledge', 4500, 78, 52), p('ledge', 4610, 66, 60), p('ledge', 4740, 52, 56),
  p('ledge', 4820, 88, 64), p('ledge', 4940, 64, 56), p('ledge', 5040, 40, 48),
  p('ledge', 5230, 38, 60), p('ledge', 5312, 24, 72), p('ledge', 5408, 24, 72), p('ledge', 5590, 52, 60),
  // Lantern Hill
  p('crates', 5950, 18, 28), p('crates', 6130, 18, 28), p('crates', 6318, 18, 28), p('plank', 6560, 56, 52),
  p('plank', 6744, 50, 60),
  // Things already in the scenery that you can stand on
  ...PROPS.filter(([k]) => k.startsWith('stall')).map(([, x]) => p('awning', x - STALL_W / 2, STALL_UP, STALL_W)),
  ...HOUSES.map((h): Platform => {
    const spec = BUILDINGS[h.kind];
    const r = ridge(spec);
    return { kind: 'roof', x: h.x + r.x, w: r.w, y: groundAt(h.x + spec.half) - r.up };
  }),
];
