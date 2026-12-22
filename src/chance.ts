// Luck that comes out the same on every device. Each draw is worked out from the
// race's seed and what it is for, so nobody's draw depends on who drew before.

/** 0 up to 1. */
export function chance(seed: number, ...what: number[]) {
  let h = Math.imul(seed | 0, 1274126177) ^ 0x5bd1e995;
  for (const n of what) {
    h = Math.imul(h ^ (n | 0), 2654435761 | 0); h ^= h >>> 15;
    h = Math.imul(h, 2246822519 | 0); h ^= h >>> 13;
  }
  h = Math.imul(h, 3266489917 | 0);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
