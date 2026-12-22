import { GOAL_X, LEVEL_WIDTH, PLATFORMS, START, groundAt } from './level.ts';

// Movement rules only: no DOM, no clock, no randomness. The same inputs always
// give the same result, so this file can later run on a server or be replayed.

export const DT = 1 / 60;

export interface Input { left: boolean; right: boolean; down: boolean; jump: boolean }

export interface Player {
  x: number; y: number;           // centre of the feet
  vx: number; vy: number;
  facing: 1 | -1;
  grounded: boolean;
  airJumps: number;
  coyote: number;                 // frames left to jump after leaving a ledge
  buffer: number;                 // frames left on an early jump press
  drop: number;                   // frames left ignoring one-way platforms
  jumpHeld: boolean;
  finished: boolean;
  frame: number;
}

export const BODY = { half: 6, height: 27 };

const RUN = 138, GROUND_ACCEL = 1000, GROUND_STOP = 1300, AIR_ACCEL = 720;
const RISE_GRAVITY = 900, FALL_GRAVITY = 1150, MAX_FALL = 420;
const JUMP = 325, AIR_JUMP = 295;

export const createPlayer = (): Player => ({
  x: START.x, y: START.y, vx: 0, vy: 0, facing: 1, grounded: true, airJumps: 1,
  coyote: 0, buffer: 0, drop: 0, jumpHeld: false, finished: false, frame: 0,
});

const toward = (v: number, target: number, by: number) =>
  v < target ? Math.min(target, v + by) : Math.max(target, v - by);

export function step(p: Player, input: Input) {
  p.frame++;
  const dir = p.finished ? 0 : Number(input.right) - Number(input.left);
  const pressed = input.jump && !p.jumpHeld && !p.finished;
  p.jumpHeld = input.jump;

  if (dir) p.facing = dir as 1 | -1;
  const accel = p.grounded ? (dir ? GROUND_ACCEL : GROUND_STOP) : AIR_ACCEL;
  p.vx = toward(p.vx, dir * RUN, accel * DT);

  p.coyote = p.grounded ? 6 : Math.max(0, p.coyote - 1);
  p.buffer = pressed ? 7 : Math.max(0, p.buffer - 1);
  p.drop = Math.max(0, p.drop - 1);
  if (p.grounded) {
    p.airJumps = 1;
    if (input.down && !p.finished) p.drop = 8;
  }

  if (p.buffer && p.coyote) {
    p.vy = -JUMP; p.buffer = 0; p.coyote = 0; p.grounded = false;
  } else if (pressed && p.airJumps) {
    p.vy = -AIR_JUMP; p.buffer = 0; p.airJumps--;
  }
  if (!input.jump && p.vy < -120) p.vy = -120;     // short hop on early release

  p.vy = Math.min(MAX_FALL, p.vy + (p.vy < 0 ? RISE_GRAVITY : FALL_GRAVITY) * DT);

  // Sideways: a taller piece of ground is a wall.
  const half = BODY.half;
  let x = Math.max(half, Math.min(LEVEL_WIDTH - half, p.x + p.vx * DT));
  if (p.vx && groundAt(x + Math.sign(p.vx) * half) < p.y - 1) { x = p.x; p.vx = 0; }
  p.x = x;

  // Down: solid ground, or a one-way platform crossed from above this frame.
  const nextY = p.y + p.vy * DT;
  let floor = Math.min(groundAt(x - half + 0.01), groundAt(x + half - 0.01));
  if (p.vy >= 0 && !p.drop) {
    for (const f of PLATFORMS) {
      if (x + half > f.x && x - half < f.x + f.w && p.y <= f.y + 0.01 && f.y < floor) floor = f.y;
    }
  }
  p.grounded = p.vy >= 0 && nextY >= floor;
  p.y = p.grounded ? floor : nextY;
  if (p.grounded) p.vy = 0;

  if (p.grounded && Math.abs(p.x - GOAL_X) < 12) p.finished = true;
}
