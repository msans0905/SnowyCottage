import { ROSTER, type SkinName } from './characters.ts';
import { GOAL_X, LEVEL_WIDTH, PLATFORMS, START, floorAt, groundAt } from './level.ts';
import { BLEED, DEBT, DUNK, HOOPS, REEL, RHINO, SPIN, SYMBOLS, ULTS, ULT_FRAMES } from './ultimates.ts';

// How one fighter moves and acts. No DOM, no clock, no randomness. The same
// inputs always give the same result, so this can run on a server or be
// replayed. What happens when fighters meet is in combat.ts.

export const DT = 1 / 60;

export interface Input { left: boolean; right: boolean; down: boolean; jump: boolean; punch: boolean; ult: boolean }
export const NO_INPUT: Readonly<Input> = { left: false, right: false, down: false, jump: false, punch: false, ult: false };

/** charge is the fist held back, punch is its release. smash is the dive, land is the slam that ends it. */
export type Action = 'none' | 'charge' | 'punch' | 'smash' | 'land' | 'ult' | 'dunk' | 'slam';

/** 0 is a plain punch, 1 a red fist, 2 a purple one. */
export type Power = 0 | 1 | 2;

/** Racers, dummies and enemies are all players. Every timer counts down in frames. */
export interface Player {
  character: SkinName;            // looks only, every racer moves the same
  pace: number;                   // share of full running speed
  x: number; y: number;           // centre of the feet
  vx: number; vy: number;
  facing: 1 | -1;
  grounded: boolean;
  airJumps: number;
  airDashes: number;
  coyote: number;                 // left to jump after leaving a ledge
  buffer: number;                 // left on an early jump press
  drop: number;                   // left ignoring one-way platforms
  held: Input;                    // last frame's input, to tell a press from a hold
  tapDir: -1 | 0 | 1;             // direction last tapped, which wins when both are held
  tap: number;                    // left to tap it again for a dash
  dash: number;                   // left in the current dash
  dashWait: number;               // left until the next dash
  action: Action;
  actionFrame: number;            // frames since the action began
  power: Power;                   // how charged the current punch is
  queued: number;                 // left on a punch pressed before the last one ended
  struck: number[];               // who this attack has already hit
  chipped: number[];              // which platforms this attack has already damaged
  stun: number;                   // left unable to act
  slow: number;                   // left running slowly
  guard: number;                  // left immune to hits, so nobody is locked down
  ultWait: number;                // left until the ultimate is ready
  ults: number;                   // how many used, to tell their projectiles apart
  bleed: number;                  // left before bleeding out, 0 when well
  still: number;                  // stood still so far to stop the bleeding
  confused: number;               // left with left/right and up/down swapped
  bald: boolean;                  // cut by the scissors, for the rest of the race
  hatless: boolean;               // Dan's hat is in the air or broken
  hoops: number;                  // Seb: left as a basketball star
  rhino: number;                  // Deez: left as a rhino
  reel: number;                   // Jewca: left of the square on every screen
  rolled: number;                 // Jewca: the symbol on the reel, 1 to 5
  buys: number;                   // Jewca: how many more can be drawn in
  buyTime: number;                // Jewca: left to find them
  shield: number;                 // Jewca: left unable to be hurt, after a max win
  bought: number[];               // Jewca: who has been
  spin: number;                   // left of their own square, once drawn in
  spins: number;                  // how many so far, so each is a new draw
  owed: number;                   // the symbol it lands on
  debt: number;                   // left slowed by it
  gone: number;                   // left out of play after falling in a pit
  dropping: boolean;              // falling back in from the sky
  finished: boolean;
  finishedAt: number;             // frame it happened on
  place: number;                  // 1 for the winner, 0 while still racing. Set by the world
  frame: number;
}

export const BODY = { half: 6, height: 27 };

const RUN = 138, GROUND_ACCEL = 1000, GROUND_STOP = 1300, AIR_ACCEL = 720;
const RISE_GRAVITY = 900, FALL_GRAVITY = 1150, MAX_FALL = 420;
const JUMP = 325, AIR_JUMP = 295;
const KNOCKED_STOP = 380;         // a stunned fighter slides instead of stopping dead

/** Frames out of play, how high the drop starts (above any screen), frames of protection, and pixels of extra room before the pit. */
export const RESPAWN = { wait: 60, height: 300, guard: 90, runUp: 30 };
/** This far below the road is off the bottom of the screen. */
const LOST = 92;

export const DASH = { window: 15, frames: 10, speed: 330, wait: 45 };
/** Frames: the fist lands from hit up to over, and the punch ends at total. */
export const PUNCH = { hit: 4, over: 9, total: 18, speed: 0.7 };
/** Frames held to reach each stage, and the share of running speed left at the last one. */
export const CHARGE = { red: 30, purple: 75, speed: 0.35 };
/** Frames: hang in the air for windup, then dive. After landing the shockwave lasts until over. */
export const SMASH = { windup: 7, fall: 540, over: 5, total: 16 };
/** Running speed while slowed. */
export const SLOWED = 0.55;

export const createPlayer = (character: SkinName = ROSTER[0]): Player => ({
  character, pace: 1,
  x: START.x, y: START.y, vx: 0, vy: 0, facing: 1, grounded: true, airJumps: 1, airDashes: 1,
  coyote: 0, buffer: 0, drop: 0, held: { ...NO_INPUT }, tapDir: 0, tap: 0, dash: 0, dashWait: 0,
  action: 'none', actionFrame: 0, power: 0, queued: 0, struck: [], chipped: [], stun: 0, slow: 0, guard: 0, ultWait: 0, ults: 0, bleed: 0, still: 0, confused: 0, bald: false, hatless: false, hoops: 0, rhino: 0, reel: 0, rolled: 0, buys: 0, buyTime: 0, shield: 0, bought: [], spin: 0, spins: 0, owed: 0, debt: 0, gone: 0, dropping: false, finished: false, finishedAt: 0, place: 0, frame: 0,
});

const toward = (v: number, target: number, by: number) =>
  v < target ? Math.min(target, v + by) : Math.max(target, v - by);
const less = (n: number) => Math.max(0, n - 1);

/** The stage a fist held for this many frames has reached. */
export const powerAt = (frames: number): Power => (frames >= CHARGE.purple ? 2 : frames >= CHARGE.red ? 1 : 0);
/** The power of the fist right now, charging or thrown. */
export const fistPower = (p: Player): Power => (p.action === 'charge' ? powerAt(p.actionFrame) : p.action === 'punch' ? p.power : 0);

export function begin(p: Player, action: Action) {
  p.action = action; p.actionFrame = 0; p.struck = []; p.chipped = [];
}

const firm = (x: number) => floorAt(x) < Infinity && floorAt(x - 18) === floorAt(x) && floorAt(x + 18) === floorAt(x);
/** Where someone lost at x comes back: level ground just behind that point, never ahead of it. */
export function returnX(x: number) {
  let to = Math.floor(x);
  while (to > 18 && !firm(to)) to--;
  // a little run-up, where there is room for one
  for (let i = 0; i < RESPAWN.runUp && to > 18 && firm(to - 1); i++) to--;
  return to;
}

/** Out of play, waiting above the ground behind where they were lost. */
export function fallOut(p: Player) {
  const x = returnX(p.x);
  if (p.action === 'ult') p.reel = 0;   // the lever was never pulled
  begin(p, 'none');
  Object.assign(p, {
    x, y: groundAt(x) - RESPAWN.height, vx: 0, vy: 0, grounded: false, gone: RESPAWN.wait, dropping: false,
    stun: 0, slow: 0, still: 0, hoops: 0, rhino: 0, spin: 0, debt: 0, dash: 0, tap: 0, buffer: 0, coyote: 0, queued: 0, drop: 0, airJumps: 1, airDashes: 1,
  });
}

/** What a confused racer's buttons really do. */
const swapped = (i: Input): Input => ({ ...i, left: i.right, right: i.left, jump: i.down, down: i.jump });

/** broken: platforms that are not there at the moment, by position in PLATFORMS. */
export function step(p: Player, raw: Input, broken: readonly number[] = []) {
  p.frame++;
  const special = ULTS[p.character], timing = special && ULT_FRAMES[special.kind];
  // Long ultimates start their cooldown when they end
  if (!p.rhino && !p.hoops && !p.buys && !p.reel) p.ultWait = less(p.ultWait);
  p.reel = less(p.reel);
  if (!p.ultWait) p.hatless = false;
  if (p.gone) {
    p.held = { ...raw };
    if (--p.gone === 0) { p.dropping = true; p.vy = MAX_FALL; p.guard = RESPAWN.guard; }
    return;
  }
  if (p.spin) {
    p.spin--;
    if (p.spin === SPIN.time - SPIN.stop) p.debt = DEBT[p.owed].time;
    if (p.spin >= SPIN.time - SPIN.pull) {
      // Frozen while pulling the lever, even in mid-air, and safe from everything but falcons
      p.held = { ...raw }; p.guard = 2;
      return;
    }
  }
  // Nobody can steer while dropping in, or they would drift over the pit they fell into
  const free = !p.stun && !p.finished && !p.dropping;
  const input = !free ? NO_INPUT : p.confused ? swapped(raw) : raw, was = p.confused ? swapped(p.held) : p.held;
  const pressed = (k: keyof Input) => input[k] && !was[k];
  const jump = pressed('jump'), down = pressed('down'), punch = pressed('punch') && !p.rhino, ult = pressed('ult');
  const tapped = pressed('left') ? -1 : pressed('right') ? 1 : 0;
  p.held = { ...raw };

  if (p.finished) p.bleed = p.confused = p.hoops = p.rhino = p.reel = p.buys = p.buyTime = p.spin = p.debt = 0;
  if (p.bleed && !p.shield && --p.bleed === 0) { fallOut(p); return; }
  p.confused = less(p.confused);
  p.stun = less(p.stun); p.slow = less(p.slow); p.guard = less(p.guard);
  if (p.debt && --p.debt === 0 && p.owed === SYMBOLS) { fallOut(p); return; }   // the min win
  if (p.shield) { p.shield--; p.guard = Math.max(p.guard, 2); }
  if (p.rhino) { p.rhino--; p.guard = Math.max(p.guard, 2); }   // nothing stops a rhino
  if (p.hoops > 1 || (p.action !== 'dunk' && p.action !== 'slam')) p.hoops = less(p.hoops);   // never mid-dunk
  p.buyTime = less(p.buyTime);
  if (!p.buyTime) p.buys = 0;
  p.dashWait = less(p.dashWait); p.tap = less(p.tap); p.drop = less(p.drop);
  if (p.grounded) { p.airJumps = 1; p.airDashes = 1; }

  // Attacks
  if (p.action !== 'none') p.actionFrame++;
  if ((p.action === 'punch' && p.actionFrame >= PUNCH.total) || ((p.action === 'land' || p.action === 'slam') && p.actionFrame >= SMASH.total)) begin(p, 'none');
  if (p.action === 'ult' && special!.kind === 'rhino' && p.actionFrame === timing!.hit) p.rhino = RHINO.time;
  if (p.action === 'ult' && special!.kind === 'hoops' && p.actionFrame === timing!.hit) p.hoops = HOOPS.time;
  if (p.action === 'ult' && p.actionFrame >= timing!.total) begin(p, 'none');
  if (ult && special && p.action === 'none' && !p.ultWait && !p.hatless && !p.rhino && !p.hoops && !p.reel && !p.buys) {
    begin(p, 'ult'); p.ultWait = special.cooldown; p.ults++; p.dash = 0;
    if (special.kind === 'slots') p.reel = REEL.time;
  }
  p.queued = punch ? 10 : less(p.queued);
  if (p.action === 'none' && p.queued) { begin(p, 'charge'); p.queued = 0; }
  if (p.action === 'charge' && !input.punch) {
    // Time spent holding counts as the wind-up, so a quick tap is not delayed.
    const held = p.actionFrame;
    if (p.hoops && powerAt(held) === 2) {
      begin(p, 'dunk');
      p.vy = -DUNK.up; p.grounded = false; p.dash = 0;
    } else {
      begin(p, 'punch');
      // every punch from the star counts as one stage stronger
      p.power = (powerAt(held) + (p.hoops ? 1 : 0)) as Power; p.actionFrame = Math.min(held, PUNCH.hit - 1);
    }
  }
  if (down && (p.action === 'none' || p.action === 'charge')) {
    if (p.grounded) p.drop = 8;
    else if (!p.rhino) { begin(p, 'smash'); p.dash = 0; }
  }
  const rooted = p.action === 'smash' || p.action === 'land' || p.action === 'dunk' || p.action === 'slam' || (p.action === 'ult' && special!.kind === 'slots');

  // Dash: the same direction tapped twice
  if (tapped) {
    const twice = p.tap > 0 && p.tapDir === tapped;
    p.tapDir = tapped; p.tap = twice ? 0 : DASH.window;
    if (twice && p.action === 'none' && !p.rhino && !p.dashWait && (p.grounded || p.airDashes)) {
      p.dash = p.hoops ? HOOPS.dash.frames : DASH.frames; p.dashWait = DASH.wait; p.facing = tapped;
      if (!p.grounded) p.airDashes--;
    }
  }

  // Sideways speed
  const dir = rooted ? 0 : input.left && input.right ? p.tapDir : Number(input.right) - Number(input.left);
  if (dir && dir !== p.facing) p.dash = 0;
  // A punch can be turned up to and including the frame it lands
  const swinging = (p.action === 'punch' && p.actionFrame > PUNCH.hit && p.actionFrame < PUNCH.over) || (p.action === 'ult' && p.actionFrame > timing!.hit);
  if (dir && !swinging) p.facing = dir as 1 | -1;
  const weight = p.hoops ? 1 : p.action === 'charge' ? 1 - (1 - CHARGE.speed) * Math.min(1, p.actionFrame / CHARGE.purple) : 1;
  const share = p.pace * (p.rhino ? RHINO.pace : p.hoops ? HOOPS.pace : 1) * Math.min(p.slow ? SLOWED : 1, p.debt ? DEBT[p.owed].share : 1) * weight * (p.bleed ? p.bleed / BLEED.time : 1);
  if (rooted) p.vx = p.action === 'dunk' ? p.facing * DUNK.forward : 0;
  else if (p.stun) p.vx = toward(p.vx, 0, KNOCKED_STOP * DT);
  else if (p.dash) p.vx = p.facing * (p.hoops ? HOOPS.dash.speed / HOOPS.pace : DASH.speed) * share;
  else {
    const accel = p.grounded ? (dir ? GROUND_ACCEL : GROUND_STOP) : AIR_ACCEL;
    p.vx = toward(p.vx, dir * RUN * share * ((p.action === 'punch' || p.action === 'ult') && p.grounded ? PUNCH.speed : 1), accel * DT);
  }

  // Jumps
  const spring = p.hoops ? HOOPS.jump : 1;
  p.coyote = p.grounded ? 6 : less(p.coyote);
  p.buffer = jump ? 7 : less(p.buffer);
  if (!rooted && !p.stun) {
    if (p.buffer && p.coyote) {
      p.vy = -JUMP * spring; p.buffer = 0; p.coyote = 0; p.grounded = false; p.dash = 0;
    } else if (jump && p.airJumps) {
      p.vy = -AIR_JUMP * spring; p.buffer = 0; p.airJumps--; p.dash = 0;
    }
    if (!input.jump && p.vy < -120) p.vy = -120;   // short hop on early release
  }

  // Up and down
  if (p.action === 'smash') p.vy = p.actionFrame < SMASH.windup ? 0 : SMASH.fall;
  else if (p.action === 'dunk' && p.actionFrame >= DUNK.rise) p.vy = DUNK.fall;
  else if (p.dash) p.vy = 0;
  else p.vy = Math.min(MAX_FALL, p.vy + (p.vy < 0 ? RISE_GRAVITY : FALL_GRAVITY) * DT);
  if (p.dash && --p.dash === 0) p.vx = p.facing * RUN * share;

  // Sideways: a taller piece of ground is a wall.
  const half = BODY.half;
  let x = Math.max(half, Math.min(LEVEL_WIDTH - half, p.x + p.vx * DT));
  if (p.vx && floorAt(x + Math.sign(p.vx) * half) < p.y - 1) { x = p.x; p.vx = 0; p.dash = 0; }
  p.x = x;

  // Down: solid ground, or a one-way platform crossed from above this frame.
  const nextY = p.y + p.vy * DT;
  let floor = Math.min(floorAt(x - half + 0.01), floorAt(x + half - 0.01));
  if (p.vy >= 0 && !p.drop) {
    for (let i = 0; i < PLATFORMS.length; i++) {
      const f = PLATFORMS[i];
      if (!broken[i] && x + half > f.x && x - half < f.x + f.w && p.y <= f.y + 0.01 && f.y < floor) floor = f.y;
    }
  }
  p.grounded = p.vy >= 0 && nextY >= floor;
  p.y = p.grounded ? floor : nextY;
  if (p.grounded) {
    p.vy = 0; p.dropping = false;
    if (p.action === 'smash') { p.action = 'land'; p.actionFrame = 0; }
    if (p.action === 'dunk') { p.action = 'slam'; p.actionFrame = 0; }
  }

  // Standing still on anything solid stops the bleeding
  if (p.bleed) {
    p.still = p.grounded && !dir && !p.vx && p.action === 'none' ? p.still + 1 : 0;
    if (p.still >= BLEED.heal) p.bleed = p.still = 0;
  }

  if (p.y > groundAt(p.x) + LOST) { fallOut(p); return; }

  if (p.grounded && Math.abs(p.x - GOAL_X) < 12 && !p.finished) { p.finished = true; p.finishedAt = p.frame; }
}
