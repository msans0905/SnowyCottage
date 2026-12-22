// Building sizes, shared by the level (roof ridges are platforms) and the art.
// Kept free of drawing code so the simulation can run without a browser.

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
}

export const BUILDINGS = {
  cottage: { half: 38, side: 58, wall: 54, roof: 70, front: 'plaster', door: 'red', ivy: 'green', seed: 11 },
  stoneCottage: { half: 36, side: 54, wall: 50, roof: 64, front: 'stone', door: 'blue', seed: 23 },
  gardenCottage: { half: 36, side: 62, wall: 56, roof: 64, front: 'plaster', door: 'green', ivy: 'autumn', seed: 37 },
  bigHouse: { half: 44, side: 78, wall: 60, roof: 78, front: 'plaster', door: 'red', ivy: 'green', seed: 41 },
  townhouse: { half: 32, side: 36, wall: 88, roof: 54, front: 'plaster', door: 'blue', seed: 53 },
  shop: { half: 34, side: 44, wall: 80, roof: 56, front: 'stone', door: 'green', ivy: 'autumn', seed: 67 },
  cabin: { half: 38, side: 60, wall: 44, roof: 58, front: 'log', door: 'red', seed: 71 },
  lodge: { half: 56, side: 104, wall: 72, roof: 92, front: 'plaster', door: 'red', ivy: 'green', seed: 97 },
} satisfies Record<string, BuildingSpec>;

export type BuildingName = keyof typeof BUILDINGS;

export const buildingWidth = (b: BuildingSpec) => b.half * 2 + b.side;

/** The flat top of the roof, relative to the building's left edge and its base. */
export function ridge(b: BuildingSpec) {
  // Mirrored: width - half - side, which is also half.
  return { x: b.half, up: b.wall + b.roof, w: b.side };
}
