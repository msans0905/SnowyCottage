import type { MapData } from './types.ts';

// Mass' Cottage: the snowy village.

const GOAL = 8136;
/** Mass's cottage. steps and door are across from its left edge; deck and sill are up from the road. */
export const COTTAGE = { x: 8340, half: 150, steps: 52, door: 114, deck: 34, sill: 43 };

export const VILLAGE: MapData = {
  id: 'cottage', name: "Mass' Cottage", tropical: false, width: 8540, start: { x: 205, y: 220 }, goal: GOAL,
  zones: [
  { id: 'village', name: 'Cottage Row', x: 0 },
  { id: 'market', name: 'Market Square', x: 1450 },
  { id: 'beaverton', name: 'Beaverton', x: 2900 },
  { id: 'forest', name: 'Pinewood Trail', x: 4100 },
  { id: 'falls', name: 'Frozen Falls', x: 5600 },
  { id: 'hill', name: 'Lantern Hill', x: 7000 },
],
  ground: [
  { x: 0, y: 220 }, { x: 560, y: 204 }, { x: 860, y: 220 }, { x: 1080, y: 204 }, { x: 1240, y: 188 },
  { x: 1900, y: 204 }, { x: 2200, y: 188 }, { x: 2500, y: 204 },
  { x: 3340, y: 190 }, { x: 3518, y: 204 },
  { x: 4260, y: 180 }, { x: 4440, y: 160 }, { x: 4680, y: 184 }, { x: 4900, y: 200 },
  { x: 4960, y: 214, ice: true }, { x: 5260, y: 196 }, { x: 5460, y: 172 },
  { x: 5760, y: 148 }, { x: 5880, y: 124 }, { x: 6120, y: 148 }, { x: 6280, y: 172 },
  { x: 6400, y: 186, ice: true }, { x: 6760, y: 164 }, { x: 6900, y: 140 },
  { x: 7180, y: 120 }, { x: 7360, y: 100 }, { x: 7550, y: 80 }, { x: 7750, y: 60 },
],
  pits: [
  { x: 1420, w: 42 }, { x: 2178, w: 54 },
  { x: 3590, w: 374 },                                // the beaver pond
  { x: 4480, w: 238 },                                // the gully
  { x: 5006, w: 208 },                                // under the broken bridge
  { x: 5950, w: 150 }, { x: 6332, w: 46 },
  { x: 6460, w: 280 },                                // the lake
  { x: 6956, w: 52 }, { x: 7822, w: 54 },
],
  water: [], rooms: [], extras: [],
  houses: [
  { x: 30, kind: 'cottage' }, { x: 262, kind: 'stoneCottage', flip: true }, { x: 408, kind: 'gardenCottage' },
  { x: 590, kind: 'cottage', flip: true }, { x: 885, kind: 'jumpShop', flip: true }, { x: 1276, kind: 'gardenCottage', flip: true },
  { x: 1470, kind: 'townhouse' }, { x: 1772, kind: 'snowShop', flip: true }, { x: 2070, kind: 'townhouse', flip: true },
  { x: 2370, kind: 'shop' }, { x: 2520, kind: 'townhouse' }, { x: 2740, kind: 'cottage', flip: true },
  { x: 3050, kind: 'jumpShop', flip: true }, { x: 3200, kind: 'pirates' }, { x: 3378, kind: 'crusties' },
  { x: 4725, kind: 'cabin' }, { x: 5285, kind: 'ghostShop', flip: true },
  { x: 7196, kind: 'lanternMaker' },
],
  props: [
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
  ['massCottage', COTTAGE.x], ['finish', GOAL], ['pine', 8205], ['pineTall', 8232], ['pineTall', 8300], ['pine', 8392], ['pineTall', 8438], ['pineTall', 8494], ['pine', 8525],
],
  platforms: [
  // Cottage Row: steps up to the rooftops
  ['crates', 366, 18, 28], ['plank', 746, 46, 44], ['plank', 802, 84, 40], ['plank', 842, 120, 38],
  ['crates', 1036, 18, 28], ['plank', 1066, 50, 50], ['plank', 1130, 88, 44], ['plank', 1190, 124, 40],
  // Market Square: a second storey over the stalls
  ['plank', 1636, 84, 40], ['plank', 1704, 116, 44], ['plank', 1908, 84, 40], ['plank', 1990, 112, 44],
  ['plank', 2700, 84, 46], ['plank', 2850, 84, 40],
  // Beaverton: the beaver pond. Small stones below, breakable ice above
  ['plank', 3340, 70, 36],
  ['pillar', 3640, 12, 30], ['pillar', 3724, 36, 28], ['pillar', 3806, 10, 34], ['pillar', 3890, 34, 28],
  ['ledge', 3676, 80, 36], ['ledge', 3764, 100, 34], ['ledge', 3850, 86, 32],
  // Pinewood Trail: up through the trees, over the gully, then what is left of the bridge
  ['plank', 4214, 44, 44], ['plank', 4290, 72, 44], ['plank', 4364, 100, 40], ['plank', 4424, 84, 40],
  ['pillar', 4532, 14, 30], ['pillar', 4616, 40, 28], ['ledge', 4494, 84, 34], ['ledge', 4572, 104, 34], ['ledge', 4654, 86, 34],
  ['bridge', 4972, 32, 46], ['bridge', 5018, 32, 40], ['bridge', 5108, 46, 34], ['bridge', 5192, 32, 46],
  ['pillar', 5070, 6, 26], ['pillar', 5152, 12, 26], ['ledge', 5056, 84, 34], ['ledge', 5140, 100, 34],
  ['plank', 5470, 48, 52], ['plank', 5545, 82, 44],
  // Frozen Falls: a climb, a chasm at the top, and the lake
  ['ledge', 5620, 42, 46], ['ledge', 5700, 78, 42], ['ledge', 5790, 104, 40], ['ledge', 5810, 56, 50], ['ledge', 5880, 84, 36],
  ['pillar', 5996, 26, 30], ['ledge', 5950, 66, 34], ['ledge', 6030, 92, 38], ['ledge', 6072, 46, 30],
  ['ledge', 6140, 64, 50], ['ledge', 6240, 40, 44],
  ['ledge', 6420, 34, 40], ['ledge', 6512, 14, 34], ['pillar', 6600, 38, 30], ['ledge', 6684, 12, 28],
  ['ledge', 6470, 72, 34], ['ledge', 6556, 96, 32], ['ledge', 6640, 90, 34], ['ledge', 6790, 52, 60],
  // Lantern Hill: from lantern to lantern, over the maker's roof, up through the lantern tree and round the beacon
  ['crates', 7150, 18, 28], ['lantern', 7124, 62, 36], ['lantern', 7163, 90, 32], ['lantern', 7314, 60, 36],
  ['balcony', 7392, 54, 42], ['balcony', 7470, 92, 46], ['balcony', 7420, 132, 40], ['lantern', 7526, 100, 36],
  ['balcony', 7588, 44, 38], ['balcony', 7674, 80, 40], ['balcony', 7618, 107, 64], ['lantern', 7718, 96, 36],
  ['plank', 7760, 56, 48], ['lantern', 7832, 74, 36], ['lantern', 7920, 90, 36], ['plank', 7944, 50, 60],
  ],
  // over Lantern Hill, for its lanterns to hang on
  ropes: [
  { x: 7122, y: 38, to: 7238, down: -4, sag: 10 }, { x: 7288, y: -4, to: 7400, down: -30, sag: 16 }, { x: 7512, y: -34, to: 7634, down: -48, sag: 10 },
  { x: 7666, y: -48, to: 7890, down: -66, sag: 16 }, { x: 7890, y: -66, to: 8070, down: -34, sag: 12 },
],
  strings: [[1582, 1756, 58], [1756, 1990, 66], [1990, 2212, 60], [2360, 2492, 60], [2492, 2660, 58]],
  dog: COTTAGE.x - COTTAGE.half + 8, finale: COTTAGE.x - 50,
  words: { home: 'Home at last!', reached: "You reached Mass's cottage in", one: 'has entered the cottage!', many: 'have entered the cottage!', both: 'entered the cottage!' },
};
