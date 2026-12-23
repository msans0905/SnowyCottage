import { AWAY } from '../game/buddy.ts';
import { HELLO, dogsNow } from '../game/dog.ts';
import { LIGHTNING } from '../game/weather.ts';
import { BANDITS } from '../game/goods.ts';
import { PLATFORMS, SHOPS, depthAt, surfaceAt } from '../maps/level.ts';
import type { Hit } from '../game/combat.ts';
import { SWIM, powerAt, type Player } from '../game/physics.ts';
import { BLEED, FALCONS, HOOPS, PEN, REEL, SPIN, SYMBOLS, ULTS, ULT_FRAMES, reelAt } from '../game/ultimates.ts';
import type { World } from '../game/world.ts';

// Decides which sound effects happen, by comparing the race with a moment ago.
// Pure, so it can be tested. The files are in sounds/, and speakers.ts plays them.

/** Every sound effect. Each is a file in sounds/ with this name. */
export const SOUNDS = [
  'movement/step', 'movement/jump', 'movement/double-jump', 'movement/dash', 'movement/land', 'movement/fall-in-pit', 'movement/drop-from-sky', 'movement/splash', 'movement/swim', 'movement/wade',
  'attacks/punch', 'attacks/punch-red', 'attacks/punch-purple', 'attacks/charge-red', 'attacks/charge-purple',
  'attacks/hit', 'attacks/hit-red', 'attacks/hit-purple', 'attacks/smash-dive', 'attacks/smash-land', 'attacks/smash-hit',
  'ultimates/ready',
  'ultimates/aidan-scissors/snip', 'ultimates/aidan-scissors/cut', 'ultimates/aidan-scissors/bleeding', 'ultimates/aidan-scissors/healed', 'ultimates/aidan-scissors/bled-out',
  'ultimates/brad-huh/huh', 'ultimates/brad-huh/confused', 'ultimates/brad-huh/pop',
  'ultimates/dan-hatarang/throw', 'ultimates/dan-hatarang/stun', 'ultimates/dan-hatarang/catch', 'ultimates/dan-hatarang/break',
  'ultimates/deez-rhino/transform', 'ultimates/deez-rhino/gallop', 'ultimates/deez-rhino/trample', 'ultimates/deez-rhino/change-back',
  'ultimates/mass-falcons/whistle', 'ultimates/mass-falcons/screech', 'ultimates/mass-falcons/dive', 'ultimates/mass-falcons/strike',
  'ultimates/jewca-group-buy/lever', 'ultimates/jewca-group-buy/tick', 'ultimates/jewca-group-buy/result', 'ultimates/jewca-group-buy/max-win', 'ultimates/jewca-group-buy/joined',
  'ultimates/jewca-group-buy/min-win', 'ultimates/jewca-group-buy/min-win-out',
  'ultimates/seb-hoops/transform', 'ultimates/seb-hoops/dribble', 'ultimates/seb-hoops/grunt-jump', 'ultimates/seb-hoops/grunt-punch', 'ultimates/seb-hoops/grunt-dunk',
  'ultimates/seb-hoops/grunt-charge', 'ultimates/seb-hoops/grunt-dash', 'ultimates/seb-hoops/grunt-run', 'ultimates/seb-hoops/grunt-hurt',
  'ultimates/seb-hoops/slam', 'ultimates/seb-hoops/dunked-on', 'ultimates/seb-hoops/change-back',
  'ultimates/jp-slingshot/stretch', 'ultimates/jp-slingshot/grab', 'ultimates/jp-slingshot/snap', 'ultimates/jp-slingshot/miss',
  'ultimates/jonathan-sienna/call', 'ultimates/jonathan-sienna/arrive', 'ultimates/jonathan-sienna/leave',
  'ultimates/plax-skates/lace-up', 'ultimates/plax-skates/glide', 'ultimates/plax-skates/scrape', 'ultimates/plax-skates/take-off',
  'ultimates/kai-phone/open', 'ultimates/kai-phone/swipe', 'ultimates/kai-phone/caught', 'ultimates/kai-phone/close',
  'ultimates/gio-pen/inhale', 'ultimates/gio-pen/boost', 'ultimates/gio-pen/passed', 'ultimates/gio-pen/puff', 'ultimates/gio-pen/cough', 'ultimates/gio-pen/haze', 'ultimates/gio-pen/clear',
  'shops/browse', 'shops/pew', 'shops/movement-boost', 'shops/ghost-dash', 'shops/ghosting', 'shops/worn-off', 'shops/snowballs', 'shops/throw', 'shops/splat', 'shops/frozen', 'shops/thaw', 'shops/busted', 'shops/whistle', 'shops/pat', 'shops/move-along', 'shops/shut', 'shops/open',
  'platforms/crack', 'platforms/break', 'platforms/glass', 'platforms/grow-back',
  'weather/rain', 'weather/wind', 'weather/crackle', 'weather/thunder', 'weather/far-thunder', 'weather/struck', 'weather/ignite', 'weather/burnt', 'weather/rolling-1', 'weather/rolling-2', 'weather/rolling-3', 'weather/keeper-gone', 'weather/whimper',
  'race/woof',
  'race/countdown', 'race/go', 'race/over', 'race/win', 'race/finish', 'race/tally', 'race/streak', 'race/plop', 'race/door',
  'menu/move', 'menu/ready', 'menu/start',
] as const;
export type SoundName = (typeof SOUNDS)[number];
export interface Heard { name: SoundName; x: number }

const PUNCHES = ['attacks/punch', 'attacks/punch-red', 'attacks/punch-purple'] as const;
const HITS = ['attacks/hit', 'attacks/hit-red', 'attacks/hit-purple'] as const;
const ULT_SOUNDS = { scissors: 'ultimates/aidan-scissors/snip', huh: 'ultimates/brad-huh/huh', hat: 'ultimates/dan-hatarang/throw', rhino: 'ultimates/deez-rhino/transform', falcons: 'ultimates/mass-falcons/whistle', slots: 'ultimates/jewca-group-buy/lever', hoops: 'ultimates/seb-hoops/transform', pen: 'ultimates/gio-pen/inhale', phone: 'ultimates/kai-phone/open', skates: 'ultimates/plax-skates/lace-up', sling: 'ultimates/jp-slingshot/stretch', buddy: 'ultimates/jonathan-sienna/call' } as const;
const hitSound = (h: Hit): SoundName => ({
  punch: HITS[h.power], smash: 'attacks/smash-hit', scissors: 'ultimates/aidan-scissors/cut', huh: 'ultimates/brad-huh/confused', hat: 'ultimates/dan-hatarang/stun',
  rhino: 'ultimates/deez-rhino/trample', falcon: 'ultimates/mass-falcons/strike', group: 'ultimates/jewca-group-buy/joined', dunk: 'ultimates/seb-hoops/dunked-on', pen: 'ultimates/gio-pen/passed', snow: 'shops/frozen', bolt: 'weather/struck', fire: 'weather/burnt',
} as const)[h.kind];

/** Frames before the same fighter can repeat a sound, so a correction from the host is not heard twice. */
const REPEAT = 6;

export class Listener {
  private tick = 0;
  private were: Player[] = [];
  private flying = new Map<number, { kind: 'huh' | 'hat' | 'snow'; by: number; x: number }>();
  private damage: number[] = [];
  private broken: number[] = [];
  private shut: number[] = [];
  private last = new Map<string, number>();
  private count = 0;
  private end = 0;
  private birds = new Map<number, number>();
  private bolts = new Map<number, number>();
  private met = new Set<number>();

  /** Forget everything, for a new race or screen. */
  reset() { this.were = []; this.flying.clear(); this.damage = []; this.broken = []; this.shut = []; this.last.clear(); this.birds.clear(); this.bolts.clear(); this.met.clear(); this.end = 0; this.count = 0; }

  /** Call once per step. me is the racer this screen follows. */
  hear(world: World, me: number, platformX: (i: number) => number, count = 0, end = 0): Heard[] {
    const { fighters, hits, breaks, projectiles, platforms } = world, heard: Heard[] = [];
    this.tick++;
    const say = (name: SoundName, x: number, who: number | string = '') => {
      const key = `${name} ${who}`;
      if (this.tick - (this.last.get(key) ?? -REPEAT) < REPEAT) return;
      this.last.set(key, this.tick);
      heard.push({ name, x });
    };

    const mine = fighters[me]?.x ?? 0;
    const caught = new Set(world.falcons.filter((f) => f.age >= FALCONS.strikes).map((f) => f.to));
    fighters.forEach((p, i) => { const v = this.were[i]; if (v) this.fighter(p, v, i === me, caught.has(i) || world.strikes.some((s) => s.kind === 'dunk' && Math.abs(s.box.x + s.box.w / 2 - v.x) < 50), mine, (name, x = p.x) => say(name, x, i)); });
    // Falcons are in everyone's sky, so everyone hears them
    for (const f of world.falcons) {
      const age = this.birds.get(f.id) ?? -1;
      if (age < 0 && f.slot === 0) say('ultimates/mass-falcons/screech', mine);
      if (age < FALCONS.dives && f.age >= FALCONS.dives && f.to >= 0) say('ultimates/mass-falcons/dive', mine);
      this.birds.set(f.id, f.age);
    }
    for (const id of this.birds.keys()) if (!world.falcons.some((f) => f.id === id)) this.birds.delete(id);
    // Muttley says hello once, to whoever this device follows. Once struck he only whimpers
    for (const d of dogsNow(world)) if (d.pose !== 'sleep' && !this.met.has(d.x) && Math.abs(mine - d.x) < HELLO && !world.fighters[me].gone) { this.met.add(d.x); say(d.sad ? 'weather/whimper' : 'race/woof', d.x); }
    // Thunder carries, so everyone hears it, softer for a strike far off
    for (const b of world.storm.bolts) {
      const age = this.bolts.get(b.id) ?? 0, lands = age < LIGHTNING.warn && b.age >= LIGHTNING.warn;
      if (!age && b.kind !== 'far' && b.age < LIGHTNING.warn) say('weather/crackle', b.x, b.id);
      if (lands) say(b.kind === 'far' || Math.abs(b.x - mine) > 420 ? 'weather/far-thunder' : 'weather/thunder', mine, b.id);
      if (lands && b.kind === 'wood') say('weather/ignite', b.x, b.id);
      if (lands && b.kind === 'dog') { this.met.add(b.x); say('weather/whimper', b.x, b.id); }
      if (lands && b.kind === 'keeper') say('weather/keeper-gone', mine, b.id);
      this.bolts.set(b.id, b.age);
    }
    for (const id of this.bolts.keys()) if (!world.storm.bolts.some((b) => b.id === id)) this.bolts.delete(id);
    for (const h of hits) say(hitSound(h), h.x, h.to);
    for (const b of breaks) say(PLATFORMS[b.platform]?.kind === 'glass' ? 'platforms/glass' : 'platforms/break', platformX(b.platform), b.platform);
    platforms.damage.forEach((n, i) => { if (n > (this.damage[i] ?? n)) say('platforms/crack', platformX(i), i); });
    platforms.broken.forEach((n, i) => { if (!n && this.broken[i]) say('platforms/grow-back', platformX(i), i); });
    world.shut.forEach((n, i) => {
      if (n > (this.shut[i] ?? n)) say('shops/shut', SHOPS[i].x + 40, i);
      else if (!n && this.shut[i]) say('shops/open', SHOPS[i].x + 40, i);
    });
    for (const [id, o] of this.flying) if (!projectiles.some((n) => n.id === id)) {
      this.flying.delete(id);
      const owner = fighters[o.by];
      if (o.kind === 'huh') say('ultimates/brad-huh/pop', o.x, id);
      else if (o.kind === 'snow') say('shops/splat', o.x, id);
      else if (owner && !owner.gone) say(owner.hatless ? 'ultimates/dan-hatarang/break' : 'ultimates/dan-hatarang/catch', o.x, id);
    }
    const left = Math.ceil(count / 60);
    if (left && left !== Math.ceil(this.count / 60)) say('race/countdown', mine, left);
    if (!count && this.count) say('race/go', mine);

    this.count = count;
    if (!end && this.end) say('race/over', mine);
    this.end = end;
    this.were = fighters.map((p) => ({ ...p }));
    this.damage = [...platforms.damage]; this.broken = [...platforms.broken]; this.shut = [...world.shut];
    for (const o of projectiles) this.flying.set(o.id, { kind: o.kind, by: o.by, x: o.x });
    return heard;
  }

  private fighter(p: Player, v: Player, own: boolean, caught: boolean, mine: number, say: (name: SoundName, x?: number) => void) {
    // Jewca's reel is on every screen
    if (p.reel && v.reel) this.reel(REEL.time - v.reel, REEL.time - p.reel, REEL.stop, p.rolled, 'max-win', (n) => say(n, mine));
    if (p.follows >= 0 && !p.gone !== !v.gone) { say(p.gone === AWAY ? 'ultimates/jonathan-sienna/leave' : p.gone ? 'movement/fall-in-pit' : 'ultimates/jonathan-sienna/arrive', p.gone ? v.x : p.x); return; }
    if (p.gone) {
      const minWin = v.owed === SYMBOLS && v.debt > 0 && v.debt <= REPEAT;
      if (!v.gone && !caught) say(minWin ? 'ultimates/jewca-group-buy/min-win-out' : v.bleed && !p.bleed ? 'ultimates/aidan-scissors/bled-out' : 'movement/fall-in-pit', v.x);
      return;
    }
    // Moving
    const top = surfaceAt(p.x), wet = p.y > top + 2;
    if (wet && v.y <= surfaceAt(v.x) + 2 && v.vy > 60) say('movement/splash');
    if (p.vy < -90 && (v.vy >= 0 || p.airJumps < v.airJumps) && depthAt(v.x, v.y) > SWIM.swim) say('movement/swim');
    else if (p.airJumps < v.airJumps) say('movement/double-jump');
    else if (!p.stun && v.vy >= 0 && p.vy < -90 && p.action !== 'dunk') say('movement/jump');
    if (p.dash > v.dash) say('movement/dash');
    if (p.grounded && !v.grounded) {
      if (v.dropping) say('movement/drop-from-sky');
      else if (p.action === 'land') say('attacks/smash-land');
      else if (v.vy > 150 && p.action !== 'slam') say('movement/land');
    } else if (own && !p.skates && p.grounded && Math.abs(p.vx) > 60 && this.tick % 15 === 0) say(wet ? 'movement/wade' : 'movement/step');

    if (p.hoops) {
      if (p.airJumps < v.airJumps || (!p.stun && v.vy >= 0 && p.vy < -90 && p.action !== 'dunk')) say('ultimates/seb-hoops/grunt-jump');
      if (p.action === 'punch' && v.action !== 'punch') say('ultimates/seb-hoops/grunt-punch');
      if (p.action === 'dunk' && v.action !== 'dunk') say('ultimates/seb-hoops/grunt-dunk');
      if (p.action === 'charge' && v.action === 'charge' && powerAt(p.actionFrame) === 1 && !powerAt(v.actionFrame)) say('ultimates/seb-hoops/grunt-charge');
      if (p.dash > v.dash) say('ultimates/seb-hoops/grunt-dash');
      if (p.stun && !v.stun) say('ultimates/seb-hoops/grunt-hurt');
      if (p.grounded && p.action === 'none' && !p.dash && !p.stun && Math.abs(p.vx) > 60 && this.tick % 64 === 0) say('ultimates/seb-hoops/grunt-run');
      if (p.action === 'slam' && v.action !== 'slam') say('ultimates/seb-hoops/slam');
      const bounce = (f: number) => Math.floor((f + HOOPS.dribble / 2) / HOOPS.dribble);
      if (p.grounded && p.action === 'none' && !p.dash && !p.stun && bounce(p.frame) !== bounce(v.frame)) say('ultimates/seb-hoops/dribble');
    }
    if (v.hoops && !p.hoops && !p.finished) say('ultimates/seb-hoops/change-back');

    const special = ULTS[p.character];
    if (p.haul && !v.haul && p.grab.length) say('ultimates/jp-slingshot/grab');
    if (v.haul && !p.haul && v.grab.length && !p.gone) say('ultimates/jp-slingshot/snap');
    if (special?.kind === 'sling' && p.action === 'ult' && !p.grab.length && p.actionFrame >= ULT_FRAMES.sling.hit && (v.action !== 'ult' || v.actionFrame < ULT_FRAMES.sling.hit)) say('ultimates/jp-slingshot/miss');
    if (p.phone && v.phone && Math.floor(p.phone / 60) !== Math.floor(v.phone / 60)) say('ultimates/kai-phone/swipe');
    if (v.phone && !p.phone && !p.finished && !p.gone) say('ultimates/kai-phone/close');
    if (p.stare && !v.stare) say('ultimates/kai-phone/caught');
    if (p.skates && p.grounded && Math.abs(p.vx) > 60 && !p.stun && this.tick % 20 === 0) say('ultimates/plax-skates/glide');
    if (p.skates && p.grounded && p.facing * p.vx < -80 && v.facing * v.vx > 0) say('ultimates/plax-skates/scrape');
    if (v.skates && !p.skates && !p.finished && !p.gone) say('ultimates/plax-skates/take-off');
    if (p.pen && !v.pen) say('ultimates/gio-pen/boost');
    if (p.puff && v.puff && Math.floor((p.puff - 30) / 60) !== Math.floor((v.puff - 30) / 60)) say('ultimates/gio-pen/puff');
    if (v.puff && !p.puff && !p.finished) say('ultimates/gio-pen/cough');
    // only the one whose head is swimming hears that
    if (own && p.haze && p.haze < PEN.haze && p.haze % 150 === 0) say('ultimates/gio-pen/haze');
    if (own && v.haze && !p.haze && !p.finished) say('ultimates/gio-pen/clear');

    // Shopping
    if (own && p.browse === 1 && !v.browse) say('shops/browse');
    if (p.served.length > v.served.length) say(p.raid > v.raid ? 'shops/busted' : p.boost > v.boost ? 'shops/movement-boost' : p.snow && !v.snow ? 'shops/snowballs' : 'shops/ghost-dash');
    if (p.denied.length > v.denied.length || (p.evict && !v.evict)) say('shops/pew');
    if (p.search && !v.search) say('shops/whistle');
    // in time with the hands: every 12 frames once the officer is there
    if (p.search && v.search && BANDITS.search - p.search >= 32 && Math.floor((BANDITS.search - p.search - 32) / 12) !== Math.floor((BANDITS.search - v.search - 32) / 12)) say('shops/pat');
    if (v.search && !p.search && !p.gone) say('shops/move-along');
    if (p.thrown > v.thrown) say('shops/throw');
    if (v.frozen && !p.frozen && !p.gone) say('shops/thaw');
    if (p.ghost && p.dash > v.dash) say('shops/ghosting');
    if (own && !p.finished && ((v.boost && !p.boost) || (v.ghost && !p.ghost))) say('shops/worn-off');

    // Attacking
    const fresh = p.action !== v.action || p.actionFrame < v.actionFrame;
    if (p.action === 'punch' && fresh) say(PUNCHES[p.power]);
    if (p.action === 'smash' && fresh) say('attacks/smash-dive');
    if (p.action === 'charge' && v.action === 'charge' && powerAt(p.actionFrame) > powerAt(v.actionFrame)) say(powerAt(p.actionFrame) === 2 ? 'attacks/charge-purple' : 'attacks/charge-red');
    if (special && p.action === 'ult') {
      const at = special.kind === 'scissors' || special.kind === 'rhino' || special.kind === 'hoops' || special.kind === 'pen' || special.kind === 'phone' || special.kind === 'buddy' || special.kind === 'skates' ? 2 : special.kind === 'slots' ? 1 : ULT_FRAMES[special.kind].hit;
      if (p.actionFrame >= at && (v.action !== 'ult' || v.actionFrame < at)) say(ULT_SOUNDS[special.kind], special.kind === 'slots' ? mine : p.x);
    }
    if (own && special && v.ultWait && !p.ultWait) say('ultimates/ready');

    if (p.spin && v.spin) this.reel(SPIN.time - v.spin, SPIN.time - p.spin, SPIN.stop, p.owed, 'min-win', (n) => say(n));
    if (p.rhino && p.grounded && Math.abs(p.vx) > 60 && this.tick % 10 === 0) say('ultimates/deez-rhino/gallop');
    if (v.rhino && !p.rhino && !p.finished) say('ultimates/deez-rhino/change-back');

    // Bleeding: quicker as time runs out
    if (p.bleed && this.tick % (15 + Math.round((p.bleed / BLEED.time) * 3) * 15) === 0) say('ultimates/aidan-scissors/bleeding');
    if (v.bleed && !p.bleed && !p.finished) say('ultimates/aidan-scissors/healed');
    // The place is set in the same step as the finish
    if (p.finished && !v.finished && p.follows < 0) say(p.place === 1 ? 'race/win' : 'race/finish');
  }

  /** A tick for each symbol that goes by, then the one it stops on. */
  private reel(from: number, to: number, stop: number, symbol: number, rare: 'max-win' | 'min-win', say: (name: SoundName) => void) {
    if (from < stop && to >= stop) say(symbol === SYMBOLS ? `ultimates/jewca-group-buy/${rare}` : 'ultimates/jewca-group-buy/result');
    else if (Math.floor(reelAt(to, stop, symbol)) !== Math.floor(reelAt(from, stop, symbol))) say('ultimates/jewca-group-buy/tick');
  }
}
