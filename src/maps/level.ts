import { chance } from '../game/chance.ts';
import { BUILDINGS, SHOP_LOOKS, ridge, shopSpec, storey, type BuildingSpec } from './buildings.ts';
import { CUBA } from './cuba.ts';
import type { MapData, MapId, Platform, PlatformKind, Shop, Spot } from './types.ts';
import { VILLAGE } from './village.ts';

export type * from './types.ts';
export { COTTAGE } from './village.ts';

// The map being raced on. Everything below always describes that one: useMap swaps it, and each race does so
// before every step, so races on different maps never mix.

export const MAPS: Record<MapId, MapData> = { cottage: VILLAGE, cuba: CUBA };
export const MAP_IDS = Object.keys(MAPS) as MapId[];

const STALL_W = 58;
export const STALL_UP = 46;

const segment = (ground: MapData['ground'], x: number) => {
  let lo = 0, hi = ground.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ground[mid].x <= x) lo = mid; else hi = mid - 1;
  }
  return ground[lo];
};

/** The shops, and every platform, worked out from the map's data. */
function build(m: MapData): { shops: Shop[]; platforms: Platform[] } {
  const ground = (x: number) => segment(m.ground, x).y;
  /** up = height above the ground at the platform's centre. */
  const p = (kind: PlatformKind, x: number, up: number, w: number): Platform => ({ kind, x, w, y: ground(x + w / 2) - up });
  const shops = m.houses.flatMap((h, house) => {
    const b: BuildingSpec = BUILDINGS[h.kind], { sells } = b;
    if (!sells) return [];
    const x = h.x + (h.flip ? b.side : 0);
    const spots = Array.from({ length: SHOP_LOOKS }, (_, look): Spot => {
      const up = storey(shopSpec(sells, look));
      return up ? { x: x - 3, y: ground(x) - up, w: b.half * 2 + 6 } : { x: x + b.half - 22, y: ground(x), w: 44 };
    });
    return [{ x, sells, flip: !!h.flip, house, spots }];
  });
  const platforms: Platform[] = [
    ...m.platforms.map((f) => p(...f)),
    // Things already in the scenery that you can stand on
    ...m.props.filter(([k]) => k.startsWith('stall')).map(([, x]) => p('awning', x - STALL_W / 2, STALL_UP, STALL_W)),
    // Every way each shop can look, with its steps and roof
    ...shops.flatMap((s, shop) => s.spots.flatMap((spot, look): Platform[] => {
      const b = shopSpec(s.sells, look), up = storey(b), part = { shop, look }, right = s.x + b.half * 2, base = ground(s.x);
      const all: Platform[] = [{ kind: 'roof', x: m.houses[s.house].x + b.half, w: b.side, y: base - ridge(b).up }];
      if (up) all.push({ kind: 'plank', x: s.flip ? s.x - 40 : right + 8, y: base - 27, w: 32 }, { kind: 'balcony', ...spot });
      if (up > 60) all.push({ kind: 'balcony', x: s.flip ? s.x - 38 : right + 10, y: base - 54, w: 28 });
      return all.map((f) => ({ ...f, part }));
    })),
    ...m.houses.filter((h) => !('sells' in BUILDINGS[h.kind])).map((h): Platform => {
      const spec = BUILDINGS[h.kind], r = ridge(spec);
      return { kind: 'roof', x: h.x + r.x, w: r.w, y: ground(h.x + spec.half) - r.up };
    }),
  ];
  return { shops, platforms };
}

const built = { cottage: build(VILLAGE), cuba: build(CUBA) };

export let MAP: MapData = VILLAGE;
export let ZONES = MAP.zones, LEVEL_WIDTH = MAP.width, START = MAP.start, GOAL_X = MAP.goal;
export let GROUND = MAP.ground, PITS = MAP.pits, WATER = MAP.water, ROOMS = MAP.rooms, HOUSES = MAP.houses, PROPS = MAP.props, ROPES = MAP.ropes;
export let SHOPS = built.cottage.shops, PLATFORMS = built.cottage.platforms;

const watching: (() => void)[] = [];

/** Makes this the map everything here describes. Costs nothing when it already is. */
export function useMap(id: MapId) {
  if (MAP.id === id) return;
  MAP = MAPS[id];
  ZONES = MAP.zones; LEVEL_WIDTH = MAP.width; START = MAP.start; GOAL_X = MAP.goal;
  GROUND = MAP.ground; PITS = MAP.pits; WATER = MAP.water; ROOMS = MAP.rooms; HOUSES = MAP.houses; PROPS = MAP.props; ROPES = MAP.ropes;
  SHOPS = built[id].shops; PLATFORMS = built[id].platforms;
  for (const f of watching) f();
}

/** For anything worked out from the map once: make runs once for each map, and set is called with the current one's now and at every change. */
export function perMap<T>(make: () => T, set: (made: T) => void) {
  const ready = new Map<MapId, T>();
  const now = () => { if (!ready.has(MAP.id)) ready.set(MAP.id, make()); set(ready.get(MAP.id)!); };
  watching.push(now); now();
}

export const segmentAt = (x: number) => segment(GROUND, x);
export const groundAt = (x: number) => segmentAt(x).y;
export const pitAt = (x: number) => PITS.find((h) => x >= h.x && x < h.x + h.w);
/** Like groundAt, but with nothing to stand on over a pit. */
export const floorAt = (x: number) => (pitAt(x) ? Infinity : groundAt(x));
export const indoors = (x: number) => ROOMS.some((r) => x >= r.x && x < r.x + r.w);
/** How far under water a point is, or 0 when it is not. */
export function depthAt(x: number, y: number) {
  const w = WATER.find((o) => x >= o.x && x < o.x + o.w);
  return w ? Math.max(0, y - w.y) : 0;
}

/** Where the water is over x, in a pool, the sea or a hole full of it. Infinity where there is none. */
export function surfaceAt(x: number) {
  const w = WATER.find((o) => x >= o.x && x < o.x + o.w), h = w ? undefined : pitAt(x);
  return w ? w.y : h?.wet === undefined ? Infinity : Math.max(groundAt(h.x - 1), groundAt(h.x + h.w)) + h.wet;
}

export function zoneIndexAt(x: number) {
  let i = 0;
  while (i + 1 < ZONES.length && ZONES[i + 1].x <= x) i++;
  return i;
}

/** How a shop looks in this race. 60 is what this luck is for. */
export const shopLook = (seed: number, shop: number) => Math.floor(chance(seed, 60, shop) * SHOP_LOOKS);
export const spotOf = (seed: number, shop: number) => SHOPS[shop].spots[shopLook(seed, shop)];

/** How high the rope over x is, or nothing where there is none. */
export function ropeAt(x: number) {
  const r = ROPES.find((o) => x >= o.x && x <= o.to);
  if (!r) return undefined;
  const u = (x - r.x) / (r.to - r.x);
  return r.y + (r.down - r.y) * u + 4 * r.sag * u * (1 - u);
}
