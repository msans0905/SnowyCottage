// Building sizes, shared by the level (roof ridges are platforms) and the art.
// Kept free of drawing code so the simulation can run without a browser.

import type { Good } from '../game/goods.ts';

export interface BuildingSpec {
  /** Half the width of the front gable. */
  half: number;
  /** Length of the long roof side. */
  side: number;
  /** Wall height, ground to eaves. */
  wall: number;
  /** Roof height, eaves to ridge. */
  roof: number;
  front: 'plaster' | 'stone' | 'log';
  door: 'red' | 'blue' | 'green';
  ivy?: 'green' | 'autumn';
  seed: number;
  /** A shop: open at the front, and dressed as what it sells. */
  sells?: Good;
  /** Its name on the front, and dressed to match: two restaurants and the lantern maker's. */
  named?: 'Pirates' | 'Crusty\'s' | 'Lanterns';
  /** Shops: how far the counter is above the road. */
  counter?: number;
}

/** The ways any shop can look: a log cottage selling at the road, a plaster house selling upstairs, a tall stone one selling at the top. */
export const SHOP_LOOKS = 3;
export function shopSpec(sells: Good, look: number): BuildingSpec {
  const counter = [0, 52, 78][look];
  return {
    half: 40, side: 44, wall: counter + 44, roof: [66, 58, 46][look], counter, sells,
    front: (['log', 'plaster', 'stone'] as const)[look], door: sells === 'jump' ? 'green' : 'blue', seed: { jump: 83, ghost: 89, snow: 101, police: 107 }[sells] + look * 200,
  };
}

export const BUILDINGS = {
  cottage: { half: 38, side: 58, wall: 54, roof: 70, front: 'plaster', door: 'red', ivy: 'green', seed: 11 },
  stoneCottage: { half: 36, side: 54, wall: 50, roof: 64, front: 'stone', door: 'blue', seed: 23 },
  gardenCottage: { half: 36, side: 62, wall: 56, roof: 64, front: 'plaster', door: 'green', ivy: 'autumn', seed: 37 },
  bigHouse: { half: 44, side: 78, wall: 60, roof: 78, front: 'plaster', door: 'red', ivy: 'green', seed: 41 },
  townhouse: { half: 32, side: 36, wall: 88, roof: 54, front: 'plaster', door: 'blue', seed: 53 },
  shop: { half: 34, side: 44, wall: 80, roof: 56, front: 'stone', door: 'green', ivy: 'autumn', seed: 67 },
  jumpShop: shopSpec('jump', 1),
  ghostShop: shopSpec('ghost', 1),
  snowShop: shopSpec('snow', 1),
  cabin: { half: 38, side: 60, wall: 44, roof: 58, front: 'log', door: 'red', seed: 71 },
  pirates: { half: 39, side: 54, wall: 58, roof: 60, front: 'log', door: 'red', seed: 113, named: 'Pirates' },
  crusties: { half: 38, side: 40, wall: 58, roof: 60, front: 'plaster', door: 'green', seed: 127, named: 'Crusty\'s' },
  lanternMaker: { half: 38, side: 58, wall: 58, roof: 64, front: 'plaster', door: 'blue', seed: 131, named: 'Lanterns' },
} satisfies Record<string, BuildingSpec>;

export type BuildingName = keyof typeof BUILDINGS;

/** Height of the second floor above the ground, in buildings tall enough to have one. */
export const storey = (b: BuildingSpec) => b.counter ?? b.wall - Math.round(b.wall * 0.42);

export const buildingWidth = (b: BuildingSpec) => b.half * 2 + b.side;

/** The flat top of the roof, relative to the building's left edge and its base. */
export function ridge(b: BuildingSpec) {
  // Mirrored: width - half - side, which is also half.
  return { x: b.half, up: b.wall + b.roof, w: b.side };
}
