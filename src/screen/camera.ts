import { gentleGround } from '../art/places/terrain.ts';

// Vertical camera rules. The view rests on the ground, not on the player, so
// jumping and climbing leave it still until the player nears the top.

/** How far the path sits above the bottom of the screen. */
export const FLOOR = 62;
/** Feet closer to the top than this start to lift the view. */
const HEADROOM = 58;
/** Feet are never allowed closer to the top than this. */
const LIMIT = 40;

/** Where the top of the view wants to be. mid is the world x at the middle of the screen. */
export const restingY = (feet: number, mid: number, h: number) =>
  Math.min(gentleGround(mid) - h + FLOOR, feet - HEADROOM);

/** One step of easing towards that. */
export const followY = (camY: number, feet: number, mid: number, h: number) =>
  Math.min(camY + (restingY(feet, mid, h) - camY) * 0.08, feet - LIMIT);
