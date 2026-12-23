import { ROSTER } from '../game/characters.ts';
import { MAP_IDS } from '../maps/level.ts';

// Where the character cards sit and how the choice moves. No drawing here.

export const CARD_W = 52, CARD_H = 50;
/** Never more than two rows, so they fit the smallest screen. */
const COLS = Math.max(6, Math.ceil(ROSTER.length / 2)), GAP_X = COLS > 6 ? 2 : 4, GAP_Y = 5;
const ROWS = Math.ceil(ROSTER.length / COLS);
const GRID_H = ROWS * CARD_H + (ROWS - 1) * GAP_Y;
const TITLE = 24;
/** Kept clear at the bottom, so the chosen racer can stand in the street below the cards. */
const STREET = 102;

export const titleY = (h: number) => Math.max(6, Math.round((h - STREET - TITLE - GRID_H) / 2));

/** The last row can be shorter, and is centred. */
const rowLength = (row: number) => Math.min(COLS, ROSTER.length - row * COLS);

export function cardAt(i: number, w: number, h: number) {
  const row = Math.floor(i / COLS), n = rowLength(row);
  return {
    x: Math.round((w - n * CARD_W - (n - 1) * GAP_X) / 2) + (i % COLS) * (CARD_W + GAP_X),
    y: titleY(h) + TITLE + row * (CARD_H + GAP_Y),
  };
}

/** The card under a point on the canvas, or -1. */
export const cardUnder = (px: number, py: number, w: number, h: number) =>
  ROSTER.findIndex((_, i) => {
    const c = cardAt(i, w, h);
    return px >= c.x && px < c.x + CARD_W && py >= c.y && py < c.y + CARD_H;
  });

export type Direction = 'left' | 'right' | 'up' | 'down';

export function moveChoice(i: number, dir: Direction) {
  if (dir === 'left' || dir === 'right') return (i + (dir === 'left' ? -1 : 1) + ROSTER.length) % ROSTER.length;
  const row = (Math.floor(i / COLS) + (dir === 'up' ? -1 : 1) + ROWS) % ROWS;
  return row * COLS + Math.min(i % COLS, rowLength(row) - 1);
}

/** Like moveChoice, but passes over racers that are taken. Stays put when there is nowhere to go. */
export function moveToFree(i: number, dir: Direction, taken: readonly string[]) {
  let to = moveChoice(i, dir);
  for (let n = 0; n < ROSTER.length; n++) {
    if (to !== i && !taken.includes(ROSTER[to])) return to;
    to = moveChoice(to, dir === 'left' ? 'left' : 'right');
  }
  return i;
}

/** The two maps, side by side. */
export const MAP_W = 164, MAP_H = 112;
export const mapCardAt = (i: number, w: number, h: number) => ({ x: Math.round(w / 2 + (i - MAP_IDS.length / 2) * (MAP_W + 12) + 6), y: Math.max(32, Math.round((h - STREET - MAP_H) / 2) + 6) });
/** The map under a point on the canvas, or -1. */
export const mapUnder = (px: number, py: number, w: number, h: number) => MAP_IDS.findIndex((_, i) => { const c = mapCardAt(i, w, h); return px >= c.x && px < c.x + MAP_W && py >= c.y && py < c.y + MAP_H + 6; });
/** Back to choosing a racer, in the top left corner. */
export const BACK = { x: 6, y: 6, w: 34, h: 15 };
export const onBack = (px: number, py: number) => px < BACK.x + BACK.w + 6 && py < BACK.y + BACK.h + 6;
