// What the shops sell, as data. All times are in frames, 60 to a second.

export type Good = 'jump' | 'ghost' | 'snow' | 'police';
export const GOODS: Record<Good, { name: string }> = { jump: { name: 'Movement Boost' }, ghost: { name: 'Ghost dash' }, snow: { name: 'Snowballs' }, police: { name: 'Zyn Bandits' } };

/** Standing still on the balcony for this long buys. Each shop serves each racer once a race. */
export const SERVE = 30;
/** After a sale a shop is shut for this long, for everyone. Whoever is waiting when it opens is served together. */
export const SHUT = 240;
/**
 * The Movement Boost: jumps go about a fifth higher (jump is the push off the ground), and running is a fifth faster to match. Both shrink while an ultimate is already making the racer fast,
 * so the two together are not too much. Being slowed still counts in full: the boost only takes the edge off.
 */
export const BOOST = { time: 600, pace: 1.2, jump: 1.1, stacked: 1.06 };
/** For this long nothing can touch a racer in the middle of a dash. The dash itself is the usual one. */
export const GHOST = { time: 900 };
/**
 * Snowballs are kept for the whole race. A tapped punch throws one when it is ready, wait frames apart.
 * speed is pixels a second, a little faster than running. frozen is how long it holds someone, and guard is how long they are safe after.
 */
export const SNOWBALL = { wait: 180, speed: 185, hand: 15, half: 5, life: 130, frozen: 180, guard: 60 };
/**
 * The bad one. Any purchase has these odds of turning the shop into a police station for as long as it is shut, and the buyer gets
 * nothing but trouble: border patrol stops them for search frames at each of the next few borders between zones.
 * guard is how long they are safe after a search.
 */
export const BANDITS = { odds: 0.1, raid: SHUT, borders: 2, search: 180, guard: 60 };
/**
 * Whoever came last smells. odds are a shopkeeper throwing them out for it, notice frames after they stop at the counter, which shuts nothing.
 * If their luck was going to be the police, those come first, at the usual time. police are the odds that they then mind the smell too, and hold is
 * how long they stand it. push, lift and stun are how far out they go. A shop they are thrown out of will not have them back that race.
 */
export const STINK = { odds: 0.1, notice: 15, police: 0.1, hold: 50, push: 230, lift: 150, stun: 28 };
