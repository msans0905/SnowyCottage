import { chance } from './chance.ts';
import { BUILDINGS, SHOP_LOOKS, ridge, shopSpec, storey, type BuildingName, type BuildingSpec } from './buildings.ts';
import type { Good } from './goods.ts';

// The whole map is data. World units are art pixels, y grows downward.

export type ZoneId = 'village' | 'market' | 'beaverton' | 'forest' | 'falls' | 'hill';

export interface Zone { id: ZoneId; name: string; x: number }

export const ZONES: Zone[] = [
  { id: 'village', name: 'Cottage Row', x: 0 },
  { id: 'market', name: 'Market Square', x: 1450 },
  { id: 'beaverton', name: 'Beaverton', x: 2900 },
  { id: 'forest', name: 'Pinewood Trail', x: 4100 },
  { id: 'falls', name: 'Frozen Falls', x: 5600 },
  { id: 'hill', name: 'Lantern Hill', x: 7000 },
];

export const LEVEL_WIDTH = 8540;
export const START = { x: 205, y: 220 };
/** The finish line, under the arch in front of Mass's cottage. Getting past it in any way finishes the race. */
export const GOAL_X = 8136;
/** Mass's cottage. steps and door are across from its left edge; deck and sill are up from the road. */
export const COTTAGE = { x: 8340, half: 150, steps: 52, door: 114, deck: 34, sill: 43 };

export interface GroundSegment { x: number; y: number; ice?: boolean }

/** Each segment runs from its x to the next segment's x. */
export const GROUND: GroundSegment[] = [
  { x: 0, y: 220 }, { x: 560, y: 204 }, { x: 860, y: 220 }, { x: 1080, y: 204 }, { x: 1240, y: 188 },
  { x: 1900, y: 204 }, { x: 2200, y: 188 }, { x: 2500, y: 204 },
  { x: 3340, y: 190 }, { x: 3518, y: 204 },
  { x: 4260, y: 180 }, { x: 4440, y: 160 }, { x: 4680, y: 184 }, { x: 4900, y: 200 },
  { x: 4960, y: 214, ice: true }, { x: 5260, y: 196 }, { x: 5460, y: 172 },
  { x: 5760, y: 148 }, { x: 5880, y: 124 }, { x: 6120, y: 148 }, { x: 6280, y: 172 },
  { x: 6400, y: 186, ice: true }, { x: 6760, y: 164 }, { x: 6900, y: 140 },
  { x: 7180, y: 120 }, { x: 7360, y: 100 }, { x: 7550, y: 80 }, { x: 7750, y: 60 },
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
  { x: 1420, w: 42 }, { x: 2178, w: 54 },
  { x: 3590, w: 374 },                                // the beaver pond
  { x: 4480, w: 238 },                                // the gully
  { x: 5006, w: 208 },                                // under the broken bridge
  { x: 5950, w: 150 }, { x: 6332, w: 46 },
  { x: 6460, w: 280 },                                // the lake
  { x: 6956, w: 52 }, { x: 7822, w: 54 },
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
  { x: 590, kind: 'cottage', flip: true }, { x: 885, kind: 'jumpShop', flip: true }, { x: 1276, kind: 'gardenCottage', flip: true },
  { x: 1470, kind: 'townhouse' }, { x: 1772, kind: 'snowShop', flip: true }, { x: 2070, kind: 'townhouse', flip: true },
  { x: 2370, kind: 'shop' }, { x: 2520, kind: 'townhouse' }, { x: 2740, kind: 'cottage', flip: true },
  { x: 3050, kind: 'jumpShop', flip: true }, { x: 3200, kind: 'pirates' }, { x: 3378, kind: 'crusties' },
  { x: 4725, kind: 'cabin' }, { x: 5285, kind: 'ghostShop', flip: true },
  { x: 7196, kind: 'lanternMaker' },
];

/** Where racers stand to buy: the road in front of a counter, or a balcony. */
export interface Spot { x: number; y: number; w: number }
/** A shop has one spot for each way it can look. x is the left of its front. flip: its side is on the left. */
export interface Shop { x: number; sells: Good; flip: boolean; house: number; spots: Spot[] }
export const SHOPS: Shop[] = HOUSES.flatMap((h, house) => {
  const b: BuildingSpec = BUILDINGS[h.kind], { sells } = b;
  if (!sells) return [];
  const x = h.x + (h.flip ? b.side : 0);
  const spots = Array.from({ length: SHOP_LOOKS }, (_, look): Spot => {
    const up = storey(shopSpec(sells, look));
    return up ? { x: x - 3, y: groundAt(x) - up, w: b.half * 2 + 6 } : { x: x + b.half - 22, y: groundAt(x), w: 44 };
  });
  return [{ x, sells, flip: !!h.flip, house, spots }];
});
/** How a shop looks in this race. 60 is what this luck is for. */
export const shopLook = (seed: number, shop: number) => Math.floor(chance(seed, 60, shop) * SHOP_LOOKS);
export const spotOf = (seed: number, shop: number) => SHOPS[shop].spots[shopLook(seed, shop)];

export type PropKind =
  | 'barrel' | 'lamp' | 'bush' | 'shrub' | 'bare' | 'pine' | 'pineTall' | 'well' | 'fence' | 'snowman'
  | 'fountain' | 'bigTree' | 'tower' | 'icefall' | 'crystal' | 'rock' | 'woodpile' | 'sign' | 'beaverton' | 'beaver' | 'massCottage' | 'finish' | 'statue' | 'lanternGate' | 'lanternTree' | 'beacon' | 'snowLight' | 'rack' | 'squatRed' | 'squatBlue' | 'stallRed' | 'stallGreen' | 'stallBlue';

/** x is the centre of the prop. */
export const PROPS: [PropKind, number][] = [
  ['bush', 14], ['barrel', 172], ['bush', 240], ['lamp', 396], ['shrub', 545],
  ['bush', 578], ['bare', 748], ['fence', 790], ['lamp', 838], ['barrel', 1058], ['bush', 876],
  ['well', 1120], ['fence', 1170], ['pine', 1212], ['lamp', 1258], ['shrub', 1262],
  ['stallRed', 1606], ['fountain', 1690], ['lamp', 1582], ['lamp', 1756],
  ['stallGreen', 1950], ['stallBlue', 2026], ['lamp', 1990], ['bigTree', 2262], ['tower', 2325], ['barrel', 1644],
  ['lamp', 2492], ['stallRed', 2660], ['barrel', 2700], ['stallGreen', 2876],
  ['beaverton', 2976], ['lamp', 3186], ['pineTall', 3350], ['barrel', 3318], ['shrub', 3504],
  ['pine', 3534], ['beaver', 3562], ['pine', 4024], ['squatRed', 3998], ['squatBlue', 4050], ['lamp', 4086],
  ['sign', 4120],
  ['pine', 4155], ['pineTall', 4200], ['bush', 4240], ['pine', 4285], ['pineTall', 4340], ['woodpile', 4390], ['pine', 4422],
  ['pineTall', 4458], ['snowman', 4924], ['woodpile', 4876],
  ['pine', 4890], ['bush', 4946], ['lamp', 5276], ['pine', 5445], ['pineTall', 5500], ['bare', 5560], ['sign', 5595],
  ['icefall', 5690], ['crystal', 5640], ['rock', 5745], ['pine', 5790], ['icefall', 5850], ['crystal', 5905],
  ['crystal', 6150], ['pine', 6180], ['icefall', 6220], ['rock', 6265], ['crystal', 6304],
  ['icefall', 6820], ['crystal', 6780], ['statue', 6874], ['bare', 6916], ['lamp', 6942],
  ['lanternGate', 7074], ['snowLight', 7134], ['rack', 7336], ['snowLight', 7378], ['lanternTree', 7455], ['snowLight', 7404], ['snowLight', 7508], ['snowLight', 7534],
  ['pine', 7582], ['beacon', 7650], ['snowman', 7708], ['lamp', 7740],
  ['bigTree', 7890], ['lamp', 7790], ['lamp', 7980], ['barrel', 8060], ['fence', 8020],
  ['massCottage', COTTAGE.x], ['finish', GOAL_X], ['pine', 8205], ['pineTall', 8232], ['pineTall', 8300], ['pine', 8392], ['pineTall', 8438], ['pineTall', 8494], ['pine', 8525],
];

export type PlatformKind = 'roof' | 'plank' | 'awning' | 'ledge' | 'bridge' | 'crates' | 'pillar' | 'balcony' | 'lantern';

/** One-way: jump up through it, land on top, hold down to drop. */
export interface Platform {
  x: number; y: number; w: number; kind: PlatformKind;
  /** Part of a shop: only there in races where that shop has this look. */
  part?: { shop: number; look: number };
}

/** up = height above the ground at the platform's centre. */
const p = (kind: PlatformKind, x: number, up: number, w: number): Platform =>
  ({ kind, x, w, y: groundAt(x + w / 2) - up });

const STALL_W = 58;
export const STALL_UP = 46;

export const PLATFORMS: Platform[] = [
  // Cottage Row: steps up to the rooftops
  p('crates', 366, 18, 28), p('plank', 746, 46, 44), p('plank', 802, 84, 40), p('plank', 842, 120, 38),
  p('crates', 1036, 18, 28), p('plank', 1066, 50, 50), p('plank', 1130, 88, 44), p('plank', 1190, 124, 40),
  // Market Square: a second storey over the stalls
  p('plank', 1636, 84, 40), p('plank', 1704, 116, 44), p('plank', 1908, 84, 40), p('plank', 1990, 112, 44),
  p('plank', 2700, 84, 46), p('plank', 2850, 84, 40),
  // Beaverton: the beaver pond. Small stones below, breakable ice above
  p('plank', 3340, 70, 36),
  p('pillar', 3640, 12, 30), p('pillar', 3724, 36, 28), p('pillar', 3806, 10, 34), p('pillar', 3890, 34, 28),
  p('ledge', 3676, 80, 36), p('ledge', 3764, 100, 34), p('ledge', 3850, 86, 32),
  // Pinewood Trail: up through the trees, over the gully, then what is left of the bridge
  p('plank', 4214, 44, 44), p('plank', 4290, 72, 44), p('plank', 4364, 100, 40), p('plank', 4424, 84, 40),
  p('pillar', 4532, 14, 30), p('pillar', 4616, 40, 28), p('ledge', 4494, 84, 34), p('ledge', 4572, 104, 34), p('ledge', 4654, 86, 34),
  p('bridge', 4972, 32, 46), p('bridge', 5018, 32, 40), p('bridge', 5108, 46, 34), p('bridge', 5192, 32, 46),
  p('pillar', 5070, 6, 26), p('pillar', 5152, 12, 26), p('ledge', 5056, 84, 34), p('ledge', 5140, 100, 34),
  p('plank', 5470, 48, 52), p('plank', 5545, 82, 44),
  // Frozen Falls: a climb, a chasm at the top, and the lake
  p('ledge', 5620, 42, 46), p('ledge', 5700, 78, 42), p('ledge', 5790, 104, 40), p('ledge', 5810, 56, 50), p('ledge', 5880, 84, 36),
  p('pillar', 5996, 26, 30), p('ledge', 5950, 66, 34), p('ledge', 6030, 92, 38), p('ledge', 6072, 46, 30),
  p('ledge', 6140, 64, 50), p('ledge', 6240, 40, 44),
  p('ledge', 6420, 34, 40), p('ledge', 6512, 14, 34), p('pillar', 6600, 38, 30), p('ledge', 6684, 12, 28),
  p('ledge', 6470, 72, 34), p('ledge', 6556, 96, 32), p('ledge', 6640, 90, 34), p('ledge', 6790, 52, 60),
  // Lantern Hill: from lantern to lantern, over the maker's roof, up through the lantern tree and round the beacon
  p('crates', 7150, 18, 28), p('lantern', 7124, 62, 36), p('lantern', 7163, 90, 32), p('lantern', 7314, 60, 36),
  p('balcony', 7392, 54, 42), p('balcony', 7470, 92, 46), p('balcony', 7420, 132, 40), p('lantern', 7526, 100, 36),
  p('balcony', 7588, 44, 38), p('balcony', 7674, 80, 40), p('balcony', 7618, 107, 64), p('lantern', 7718, 96, 36),
  p('plank', 7760, 56, 48), p('lantern', 7832, 74, 36), p('lantern', 7920, 90, 36), p('plank', 7944, 50, 60),
  // Things already in the scenery that you can stand on
  ...PROPS.filter(([k]) => k.startsWith('stall')).map(([, x]) => p('awning', x - STALL_W / 2, STALL_UP, STALL_W)),
  // Every way each shop can look, with its steps and roof
  ...SHOPS.flatMap((s, shop) => s.spots.flatMap((spot, look): Platform[] => {
    const b = shopSpec(s.sells, look), up = storey(b), part = { shop, look }, right = s.x + b.half * 2, base = groundAt(s.x);
    const all: Platform[] = [{ kind: 'roof', x: HOUSES[s.house].x + b.half, w: b.side, y: base - ridge(b).up }];
    if (up) all.push({ kind: 'plank', x: s.flip ? s.x - 40 : right + 8, y: base - 27, w: 32 }, { kind: 'balcony', ...spot });
    if (up > 60) all.push({ kind: 'balcony', x: s.flip ? s.x - 38 : right + 10, y: base - 54, w: 28 });
    return all.map((f) => ({ ...f, part }));
  })),
  ...HOUSES.filter((h) => !('sells' in BUILDINGS[h.kind])).map((h): Platform => {
    const spec = BUILDINGS[h.kind];
    const r = ridge(spec);
    return { kind: 'roof', x: h.x + r.x, w: r.w, y: groundAt(h.x + spec.half) - r.up };
  }),
];

/** Ropes over Lantern Hill, from point to point, that its lanterns hang on. sag is how far the middle drops. */
export const ROPES = [
  { x: 7122, y: 38, to: 7238, down: -4, sag: 10 }, { x: 7288, y: -4, to: 7400, down: -30, sag: 16 }, { x: 7512, y: -34, to: 7634, down: -48, sag: 10 },
  { x: 7666, y: -48, to: 7890, down: -66, sag: 16 }, { x: 7890, y: -66, to: 8070, down: -34, sag: 12 },
];
/** How high the rope over x is, or nothing where there is none. */
export function ropeAt(x: number) {
  const r = ROPES.find((o) => x >= o.x && x <= o.to);
  if (!r) return undefined;
  const u = (x - r.x) / (r.to - r.x);
  return r.y + (r.down - r.y) * u + 4 * r.sag * u * (1 - u);
}
