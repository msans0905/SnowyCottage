import type { SkinName } from './characters.ts';

// Each character's ultimate, as data. All times are in frames, 60 to a second.

export type UltKind = 'scissors' | 'huh' | 'hat' | 'rhino' | 'falcons' | 'slots' | 'hoops' | 'pen' | 'phone' | 'sling' | 'buddy' | 'skates';
export interface Ult { kind: UltKind; cooldown: number }

/** For testing. Give each character their own number later. */
const TEST_COOLDOWN = 300;

export const ULTS: Partial<Record<SkinName, Ult>> = {
  Aidan: { kind: 'scissors', cooldown: TEST_COOLDOWN },
  Brad: { kind: 'huh', cooldown: TEST_COOLDOWN },
  Dan: { kind: 'hat', cooldown: TEST_COOLDOWN },
  Deez: { kind: 'rhino', cooldown: TEST_COOLDOWN },      // counted from when the rhino ends
  Gio: { kind: 'pen', cooldown: TEST_COOLDOWN },         // counted from when the boost ends
  Jonathan: { kind: 'buddy', cooldown: TEST_COOLDOWN }, // counted from when Sienna leaves
  JP: { kind: 'sling', cooldown: TEST_COOLDOWN },
  Kai: { kind: 'phone', cooldown: TEST_COOLDOWN },       // counted from when he puts it away
  Mass: { kind: 'falcons', cooldown: TEST_COOLDOWN },
  Plax: { kind: 'skates', cooldown: TEST_COOLDOWN },     // counted from when he takes them off
  Seb: { kind: 'hoops', cooldown: TEST_COOLDOWN },       // counted from when he changes back
  Jewca: { kind: 'slots', cooldown: TEST_COOLDOWN },     // counted from when the group buy ends
};

/** When each move takes effect, when it stops (scissors only), and when the racer can act again. */
export const ULT_FRAMES: Record<UltKind, { hit: number; over: number; total: number }> = {
  scissors: { hit: 8, over: 16, total: 28 },
  huh: { hit: 10, over: 10, total: 26 },
  hat: { hit: 7, over: 7, total: 20 },
  hoops: { hit: 22, over: 22, total: 26 },
  pen: { hit: 18, over: 18, total: 24 },
  rhino: { hit: 22, over: 22, total: 26 },
  phone: { hit: 12, over: 12, total: 16 },
  sling: { hit: 8, over: 22, total: 24 },                // arms out from hit, holding on at over
  buddy: { hit: 14, over: 14, total: 20 },
  skates: { hit: 12, over: 12, total: 16 },
  falcons: { hit: 14, over: 14, total: 30 },
  slots: { hit: 6, over: 26, total: 30 },                // only the lever. The reel carries on, see REEL
};

/** Slower and slower for time, then out, unless they stand still for heal. */
export const BLEED = { time: 600, heal: 60 };
export const CONFUSED = 300;
export const SCISSORS = { reach: 34 };
/** Speeds are pixels a second. The mouth is this far above the feet. */
export const HUH = { speed: 260, mouth: 20, half: 15, tall: 7 };
/** range is about half of what a screen shows. life is a safety net, and must be shorter than Dan's cooldown. */
export const HAT = { range: 220, out: 430, slowest: 70, back: 400, head: 28, half: 9, tall: 6, pierce: 3, stun: 90, life: 240 };

/** time as a rhino, and speed compared with running. */
export const RHINO = { time: 300, pace: 1.35 };

/** Ages at which a falcon has flown in (then hovers for a second), dives, strikes and is gone. self is the chance of turning on Mass. */
export const FALCONS = { arrives: 36, dives: 96, strikes: 122, leaves: 165, most: 5, self: 0.025 };
/** No more than 60% of everyone playing. */
export const falconLimit = (players: number) => Math.max(1, Math.min(FALCONS.most, Math.floor((players * 3) / 5)));

/** The five symbols, 1 to 5. The last is rare: the max win on Jewca's reel, the min win (IKF) on anyone else's. */
export const SYMBOLS = 5, RARE = 0.075;
export const symbolFrom = (luck: number) => (luck < RARE ? SYMBOLS : 1 + Math.floor(((luck - RARE) / (1 - RARE)) * (SYMBOLS - 1)));
/** How long the max win keeps Jewca from being hurt. */
export const SHIELD = 180;
/** How long Jewca has to find people, and how close they must be. */
export const BUY = { time: 600, reach: 8 };
/** Jewca's square: the reel stops after stop, which opens the group buy, and the square goes after time. Jewca can move once the lever is pulled. */
export const REEL = { stop: 95, time: 140 };
/** The same for someone drawn in. They are frozen for pull, and slowed from stop. */
export const SPIN = { pull: 30, stop: 85, time: 125 };
/** What each symbol costs someone drawn in: speed left, and for how long. The min win slows like a 4, and then they are out. */
export const DEBT: Record<number, { share: number; time: number }> = {
  1: { share: 0.9, time: 120 }, 2: { share: 0.8, time: 180 }, 3: { share: 0.65, time: 240 }, 4: { share: 0.5, time: 300 }, 5: { share: 0.5, time: 300 },
};
/** Where a reel is, in symbols: fast at first, then easing onto the one it stops at. */
export function reelAt(frame: number, stop: number, symbol: number) {
  const left = 1 - Math.min(1, frame / stop);
  return symbol - 1 + 20 - 20 * left * left * left;
}

/** Seb as a basketball star. jump and pace multiply the usual; dash is longer and quicker. dribble is frames per bounce. */
export const HOOPS = { time: 480, jump: 1.2, pace: 1.1, dash: { frames: 14, speed: 370 }, dribble: 24, body: { half: 8, height: 42 } };
/** The slam dunk: a leap forward for rise frames, then straight down at fall. over is how long the landing still hits. */
export const DUNK = { rise: 16, up: 300, forward: 190, fall: 520, over: 5 };

/** Gio's pen: how long his boost lasts, its speed, and how close he must pass. Then, all counted from being passed: how long they puff, are slowed (to share) and see a blur. */
export const PEN = { time: 360, pace: 1.35, reach: 6, puff: 180, slow: 300, share: 0.4, haze: 600 };

/**
 * Kai watching his phone, for time. Anyone within reach to either side and tall above or below cannot look away, and drifts
 * towards him at pull pixels a second on top of their own running, which is 138. They stop gap away from him.
 */
export const PHONE = { time: 360, reach: 115, tall: 60, pull: 60, gap: 13 };

/**
 * JP's slingshot. He grabs the nearest two ahead within reach, about as far as his screen shows, and no more than tall above or below.
 * They come back by share of how far ahead they were, never more than back, and he lands between them. haul is how long that takes.
 * stretch is how much further they can run before his arms let go, stun how long they need to recover, and after his speed as he lands.
 * With nobody to grab he only waits miss. All distances are pixels.
 */
export const SLING = { reach: 240, tall: 140, back: 90, share: 0.6, stretch: 60, haul: 28, stun: 24, after: 100, miss: 60, apart: 16 };

/**
 * Sienna, for time. pace is how much faster it makes Jonathan, and how fast she fights; catchUp is her speed when she has dropped behind.
 * She stays behind him by that many pixels, goes for the nearest rival within reach (a little further than Kai's phone) and tall, and is brought
 * back to him from leash away, which is about the edge of his screen. back is how long she takes to return from anything, guard how long she is safe then.
 * close is where she stops walking up to them, fist where she swings, rest the wait between punches.
 */
export const BUDDY = { time: 720, pace: 1.15, catchUp: 1.4, behind: 26, reach: 140, tall: 70, leash: 200, back: 18, guard: 20, close: 12, fist: 24, rest: 55 };

/**
 * Plax on skates, for time. pace is speed compared with running. grip is like ICE in physics.ts: he slides on after letting go, further than
 * boots do on ice because he is faster, but pushes off and turns as well as boots do on firm ground. Whatever he skates over is ice from then on.
 */
export const SKATES = { time: 360, pace: 1.5, grip: { push: 1, stop: 0.45 } };
