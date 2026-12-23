import { announcement, ANNOUNCED, type Finale } from '../game/finale.ts';
import { STAND, rivalry } from '../game/rivals.ts';   // RIVALS
import { STAND_ART, botStand } from '../art/places/botStand.ts';   // RIVALS
import { HELLO, dogWeather, dogsNow, type Dog } from '../game/dog.ts';
import { paintDog } from '../art/people/dog.ts';
import { FRONT_TOP, cottageFront } from '../art/places/cottage.ts';
import { onFire, stinks, type Tally } from '../game/tally.ts';
import { BUILDINGS, SHOP_LOOKS, shopSpec, type BuildingName } from '../maps/buildings.ts';
import { MAP, MAPS, MAP_IDS, START, COTTAGE, GOAL_X, indoors, surfaceAt, useMap, type MapId, HOUSES, LEVEL_WIDTH, PLATFORMS, PROPS, ROPES, SHOPS, ZONES, ropeAt, floorAt, shopLook, spotOf, groundAt, pitAt, segmentAt, zoneIndexAt } from '../maps/level.ts';
import { FLOOR, followY, restingY } from './camera.ts';
import { beside, newAgent, runOff } from '../game/patrol.ts';
import { ROSTER, SKINS, lookOf, type CharacterName, type Outfit } from '../game/characters.ts';
import { BACK, CARD_H, CARD_W, MAP_W, MAP_H, cardAt, mapCardAt, titleY } from './select.ts';
import { hurtBox } from '../game/combat.ts';
import { projectileBox, type Projectile } from '../game/projectiles.ts';
import { BUDDY, BLEED, ULTS, ULT_FRAMES } from '../game/ultimates.ts';
import { DEBT, FALCONS, HOOPS, PEN, PHONE, REEL, RHINO, SKATES, BUY, SHIELD, SPIN, SYMBOLS, reelAt } from '../game/ultimates.ts';
import type { Falcon } from '../game/specials.ts';
import { PANEL_W, REEL_H, REEL_W, REEL_X, REEL_Y, paintSlots } from '../art/effects/slots.ts';
import { breakable, platformBoxes, touches } from '../game/platforms.ts';
import { CHARGE, DASH, PUNCH, SMASH, fistPower, type Player, type Power } from '../game/physics.ts';
import { BANDITS, BOOST, GHOST, GOODS, SERVE, SHUT, SNOWBALL, type Good } from '../game/goods.ts';
import { raided, shopAt } from '../game/shops.ts';
import type { World } from '../game/world.ts';
import { paintEffects } from '../art/effects/effects.ts';
import { goodIcon, shutter } from '../art/effects/goods.ts';
import { ashes, icePatch } from '../art/effects/weather.ts';
import { moodAt, zoneBlend, type Mood } from './sky.ts';
import { paintWater } from './water.ts';
import { leaves, sea, streetColour, town } from '../art/places/cuba/backdrop.ts';
import { casa, jungleTree, palm } from '../art/places/cuba/props.ts';
import { rooms } from '../art/places/cuba/rooms.ts';
import { postcards } from '../art/places/postcards.ts';
import { SURFACES, onIce, type Sheet } from '../game/ice.ts';
import { FIRE, LIGHTNING, fireBox, icePatches, type Bolt, type Fire, type Weather } from '../game/weather.ts';
import { mirror, paintBuilding, type Sprite } from '../art/places/buildings.ts';
import { textWidth, drawText } from '../art/tools/font.ts';
import { OUTLINE, SNOW, inClimate, puff } from '../art/tools/materials.ts';
import { phoneAt, FIST, FRAMES, PLAYER_FOOT, PLAYER_H, PLAYER_W, STAR, playerArt, type Pose } from '../art/people/player.ts';
import { CARD_OX, CARD_OY, paintCards } from '../art/people/portraits.ts';
import { BEACON_LIGHT, littleLanterns, skyLantern } from '../art/places/lanterns.ts';
import { PROP_ART, crack, icefall, pine, platformArt, smokeDabs, tower } from '../art/places/props.ts';
import { pick, Surface, clamp, hash, lerp, mix, noise } from '../art/tools/surface.ts';
import { CHUNK, GROUND_TOP, gentleGround, hills, mountains, paintGround } from '../art/places/terrain.ts';

const MARGIN = 420;
const MAX_W = 800, MAX_H = 360;

const css = (c: number) => '#' + c.toString(16).padStart(6, '0');

interface Placed { s: Sprite; x: number; y: number; cool?: boolean }
interface Layer { c: HTMLCanvasElement; g: CanvasRenderingContext2D }

function layer(w: number, h: number): Layer {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return { c, g };
}

/** Soft light in stepped rings, to match the pixel art. */
function lightPool(r: number, g: number, b: number) {
  const l = layer(96, 96), img = l.g.createImageData(96, 96);
  for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
    const d = Math.hypot(x - 47.5, y - 47.5) / 48, a = Math.floor(clamp(1 - d) ** 1.7 * 12 + (((x + y) & 1) ? 0.25 : 0)) / 12;
    img.data.set([r, g, b, a * 150], (y * 96 + x) * 4);
  }
  l.g.putImageData(img, 0, 0);
  return l.c;
}

const BULBS = ['#ffd257', '#ff7a5c', '#8fe0ff', '#ffe9b0'];

export interface Hud {
  time: number; started: boolean; touch: boolean; choosing: boolean; boxes: boolean;
  /** Lines at the bottom of the select screen, or under the results. */
  notes: string[];
  party?: { taken: CharacterName[]; ready: CharacterName[]; count: number; notice: string };
  /** Races won in a row, for the select screen. */
  streaks: Tally['streaks'];
  /** Last places in a row, likewise. */
  losses: Tally['losses'];
  /** The winner going into the cottage. */
  finale?: Finale;
  /** The scoreboard, once the race is over. age is in steps. */
  board?: Tally & { age: number };
  /** Choosing where to race. */
  maps?: { at: MapId };
}

/** Everything painted for one map, kept once it has been. */
type Stage = Pick<Scene, 'ground' | 'far' | 'hills' | 'solid' | 'shops' | 'behind' | 'planks' | 'front' | 'frozen'>;
/** Steps until the new win is marked on the scoreboard. */
export const TALLIED = 45;
/** And until whoever came last gets theirs. */
export const PLOPPED = TALLIED + 40;
/** The longest an agent stays in sight after a search. */
const AGENT = 420;
/** What is on Kai's phone: three colours for each video. */
const VIDEOS = [['#ff8ac4', '#ffe08f', '#9a6cc8'], ['#8ee6a0', '#3f9ad8', '#fff2c8'], ['#ff8a4a', '#d8443c', '#ffe08f'], ['#a8e4ff', '#ffffff', '#5a9ad0'], ['#c8b8ff', '#ff8ac4', '#8ee6e0']];
const HOUR = { day: 'Daytime', evening: 'Evening', night: 'Night' }, WEATHER: Record<Weather, string> = { clear: 'clear skies', snow: 'snow and icy roads', rain: 'rain', storm: 'thunderstorm' };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const ordinal = (n: number) => n + (['', 'st', 'nd', 'rd'][n] ?? 'th');

/** A square cut from a broken platform's own picture. */
interface Shard { img: HTMLCanvasElement; sx: number; sy: number; x: number; y: number; vx: number; vy: number; life: number }
const SHARD = 8;
/** How far a struck platform sinks, frame by frame. */
const DIP = [1, 2, 3, 3, 2, 1, 0, -1, -1, 0];

/** Where the camera should think the feet are: the road, for anyone dropping from the sky. */
const cameraFeet = (p: Player) => (p.gone || p.dropping ? groundAt(p.x) : p.y);

interface View { dropping: boolean; action: string; tail: { x: number; y: number }[]; wasGrounded: boolean; rhino: number; hoops: number; pen: number; skates: number; served: number; denied: number; frozen: number; search: number; minWin: boolean; bald: boolean; gone: boolean; bleed: number; x: number; y: number; burnt: number; zap: number; haul: number; wet: boolean; outfit?: Outfit }
const newView = (p: Player): View => ({ tail: Array.from({ length: 7 }, () => ({ x: p.x, y: p.y - 17 })), wasGrounded: true, dropping: false, action: 'none', rhino: p.rhino, hoops: p.hoops, pen: p.pen, skates: p.skates, served: p.served.length, denied: p.denied.length, frozen: p.frozen, search: p.search, minWin: false, bald: p.bald, gone: p.gone > 0, bleed: p.bleed, x: p.x, y: p.y, burnt: p.burnt, zap: -99, haul: p.haul, wet: p.y > surfaceAt(p.x) + 2, outfit: p.buddy ? 'suit' : undefined });

export class Scene {
  /** Which fighter this screen follows. Each device has its own. */
  me = 0;
  w = 480;
  h = 270;
  /** What to look at instead of a racer. */
  look: number | null = null;
  camX = 0;
  camY = 0;

  private rail = { front: cottageFront(), kept: layer(COTTAGE.half * 2, 214) };
  private sky = layer(MAX_W, MAX_H);
  private work = layer(MAX_W, MAX_H);
  private lit = layer(MAX_W, MAX_H);
  private blur = layer(MAX_W, MAX_H);
  private body = layer(Math.max(PLAYER_W, STAR.w), Math.max(PLAYER_H, STAR.h));
  private skyKey = '';
  private stages = new Map<MapId, Stage>();
  private postcards = postcards();
  private botStands = [botStand(false), botStand(true)];   // RIVALS
  ground!: HTMLCanvasElement[];
  far!: HTMLCanvasElement;
  hills!: HTMLCanvasElement;
  private clouds = this.paintClouds();
  solid!: Placed[];
  /** Each shop on the street, every way it can look, as itself and as a police station. */
  shops!: { on: Placed; usual: Sprite[]; police: Sprite[]; raid: boolean; refuse: { at: number; x: number } | null }[];
  /** When this screen's racer was last thrown out of a shop. */
  private refused = -999;
  private shutters = {} as Record<Good, HTMLCanvasElement>;
  /** Border patrol on their way out, after a search. */
  /** Speech over the shopkeepers this frame. */
  private shouts: { img: HTMLCanvasElement; x: number; y: number }[] = [];
  /** Border patrol agents on their way off, each a body of its own. */
  private leaving: { o: Player; age: number }[] = [];
  private broken: readonly number[] = [];
  behind!: Placed[];
  /** lit: how far down the picture its light is. */
  planks!: { img: HTMLCanvasElement; glow?: HTMLCanvasElement; cracked: HTMLCanvasElement[]; x: number; y: number; lit: number }[];
  front!: { img: HTMLCanvasElement; x: number }[];
  private smoke = smokeDabs();
  private warm = lightPool(255, 176, 84);
  private rim = layer(Math.max(PLAYER_W, STAR.w) + 12, Math.max(PLAYER_H, STAR.h) + 12);
  private cold = lightPool(96, 190, 255);
  private cards = paintCards(ROSTER);
  private effects = paintEffects();
  private slots = paintSlots();
  /** Drawing state for each fighter, in the same order as the world's list. */
  private views: View[] = [];
  private flashes: { kind: 'burst' | 'wave' | 'hoop'; x: number; y: number; age: number; power: Power }[] = [];
  private dust: { x: number; y: number; vx: number; vy: number; life: number; c?: string }[] = [];
  /** Projectiles last seen, to notice when one ends. */
  private flying = new Map<number, Projectile>();
  /** Vapour from the pen, drifting up. */
  /** Green wafts off whoever came last. */
  private fumes: { x: number; y: number; age: number; way: number }[] = [];
  private vapour: { x: number; y: number; vx: number; age: number; big: number }[] = [];
  private marks: { x: number; y: number; age: number; good?: Good }[] = [];
  /** The latest thing this screen's racer bought. */
  private bought: { good: Good; at: number } | null = null;
  private flakes = Array.from({ length: 130 }, (_, i) => ({ x: hash(i, 1) * 2000, y: hash(i, 2) * 2000, z: 0.4 + hash(i, 3) * 1.1, s: hash(i, 4) }));
  private shards: Shard[] = [];
  /** How brightly the last lightning still lights everything, and which bolts have landed. */
  private flash = 0;
  private landed = new Set<number>();
  private keeperGone = -999;
  /** When this screen's racer last reached for nobody. */
  private missed = -999;
  private mine: Player | null = null;
  private ash = ashes();
  private dogArt = paintDog();
  /** When each dog last barked, by where he is. */
  private woofs = new Map<number, number>();
  private spirit = goodIcon('ghost', 7).toCanvas();
  /** For each of SURFACES that Plax has frozen any of, all of it as ice. Only the frozen part is drawn. */
  frozen!: HTMLCanvasElement[];
  private ice: { seed: number; sheets: { img: HTMLCanvasElement; x: number; y: number }[] } = { seed: -1, sheets: [] };
  /** Frames since each platform was last knocked. */
  private little = littleLanterns();
  private aloft = [0, 1, 1, 3].map(skyLantern);
  private knocks = new Map<number, { age: number; hard: boolean }>();
  /** The fighters in the frame being drawn. */
  private shown: Player[] = [];
  private tick = 0;
  private on: MapId | null = null;
  private card = { zone: -1, at: 0 };

  constructor() {
    for (const name of SKINS) playerArt(name);   // so nothing is painted mid-race
    for (const bald of [false, true]) playerArt('Deez', { bald, hatless: false, rhino: 1 });
    for (const bald of [false, true]) { playerArt('Jonathan', { bald, hatless: false, outfit: 'suit' }); playerArt('Mass', { bald, hatless: false, outfit: 'jersey' }); }
    for (const bald of [false, true]) playerArt('Seb', { bald, hatless: false, hoops: 1 });
    for (const good of Object.keys(GOODS) as Good[]) this.shutters[good] = shutter(good).toCanvas();
    this.wear(MAP.id);
  }

  /** Puts a map's scenery up, painting it the first time. */
  wear(id: MapId) {
    useMap(id);
    if (this.on === id) return;
    this.on = id;
    let stage = this.stages.get(id);
    if (!stage) this.stages.set(id, stage = inClimate(MAP.tropical, () => this.paintStage()));
    Object.assign(this, stage);
  }

  private paintStage(): Stage {
    const warm = MAP.tropical, solid: Placed[] = [], behind: Placed[] = [], planks: Stage['planks'] = [], front: Stage['front'] = [], painted: Partial<Record<BuildingName, Sprite & { width: number }>> = {};
    const house = (k: BuildingName) => painted[k] ??= paintBuilding(BUILDINGS[k]);

    for (const [kind, x] of PROPS) {
      const p = { s: PROP_ART[kind](x), x, y: groundAt(x) - 2, cool: kind === 'crystal' };
      // tall scenery stands behind the houses, small things in front
      if (/pine|bare|icefall|tower|bigTree|lanternGate|lanternTree|beacon|column|palm|jungle|banana|oceanFinish|bottleWall|reception|clocks|havana/.test(kind)) solid.unshift(p); else solid.push(p);
    }
    const at = solid.findIndex((p) => p.s.img.height < 100);
    const looks = (good: Good) => Array.from({ length: SHOP_LOOKS }, (_, n) => paintBuilding(shopSpec(good, n)));
    const goods = {} as Record<Good, ReturnType<typeof looks>>;
    for (const good of Object.keys(GOODS) as Good[]) goods[good] = looks(good);
    const placed = HOUSES.map((h, n): Placed => {
      const shop = SHOPS.find((o) => o.house === n), s = shop ? goods[shop.sells][0] : house(h.kind);
      return { s: h.flip ? mirror(s) : s, x: h.x, y: groundAt(h.x) - 2 };
    });
    solid.splice(at, 0, ...placed);
    const shops: Stage['shops'] = SHOPS.map((s) => {
      const turn = (all: typeof goods.jump) => (s.flip ? all.map(mirror) : all);
      return { on: placed[s.house], usual: turn(goods[s.sells]), police: turn(goods.police), raid: false, refuse: null };
    });

    for (const f of PLATFORMS) {
      const a = platformArt(f.kind, f.w, f.x, groundAt(f.x + f.w / 2) - f.y + ((f.kind === 'ledge' || f.kind === 'pillar') && pitAt(f.x + f.w / 2) ? 110 : 0));
      planks.push({ img: a.img, glow: a.glow, cracked: breakable(f) ? [1, 2].map((n) => crack(a.img, n, f.x)) : [], x: f.x - a.ox, y: f.y - a.top, lit: warm ? a.top + 10 : 26 });
    }

    const palms = warm ? [0, 1, 2, 3].map((k) => palm(84 + k * 13, (k - 1.5) * 16, k + 3)) : [], casas = warm ? [0, 1, 2, 3, 4, 5].map(casa) : [], trees = warm ? [0, 1, 2].map((k) => jungleTree(130 + k * 26, k + 5)) : [];
    // The street behind: x is the world position at which each piece is centred on screen.
    const back = (x: number): Sprite | null => {
      const r = hash(x, 40);
      switch (ZONES[zoneIndexAt(clamp(x, 0, LEVEL_WIDTH))].id) {
        case 'village': return r < 0.62 ? house((['cottage', 'gardenCottage', 'stoneCottage'] as const)[Math.floor(r * 4.8)]) : pine(76 + r * 30, x);
        case 'market': return r < 0.85 ? house(r < 0.45 ? 'townhouse' : 'shop') : r < 0.93 ? tower() : pine(90, x);
        case 'beaverton': return r < 0.5 ? house(r < 0.3 ? 'cabin' : 'stoneCottage') : pine(70 + r * 60, x);
        case 'forest': return pine(70 + r * 85, x);
        case 'falls': return r < 0.5 ? icefall(x) : pine(60 + r * 45, x);
        case 'hill': return r < 0.5 ? house(r < 0.25 ? 'cottage' : 'stoneCottage') : pine(70 + r * 45, x);
        case 'jungle': return trees[Math.floor(r * trees.length)];
        case 'beach': case 'beachbar': return x < GOAL_X - 90 && r < 0.5 ? palms[Math.floor(r * 2 * palms.length)] : null;
        default: return r < 0.5 ? casas[Math.floor(r * 2 * casas.length)] : palms[Math.floor((r - 0.5) * 2 * palms.length)];
      }
    };
    for (let x = -500; x < LEVEL_WIDTH + 600;) {
      const s = back(Math.round(x));
      if (!s) x += 90; else {
        const wide = s.img.width;
        behind.push({ s: hash(x, 41) > 0.5 && 'width' in s ? mirror(s as Sprite & { width: number }) : s, x: x + wide * 0.5, y: 0 });
        x += wide * (wide > 90 ? 2.1 : 1.15) + hash(x, 42) * 70;
      }
    }

    // Dark bushes sliding past close to the camera, snow-laden or tropical, but none indoors
    const near = warm ? leaves() : [0, 1, 2, 3].map((k) => {
      const s = new Surface(170, 70), c: [number, number, number][] = [];
      for (let i = 0; i < 13; i++) c.push([18 + i * 11, 62 - Math.sin((i / 12) * Math.PI) * 20 - hash(i, k, 60) * 9, 10 + hash(i, k, 61) * 8]);
      puff(s, c, [SNOW[1], SNOW[2], SNOW[3], SNOW[4], 0x56709f, 0x3b5480, 0x2c3f68], k, 0.75);
      return s.toCanvas();
    });
    for (let x = 60, k = 0; x < LEVEL_WIDTH * 1.35 + 700; k++, x += 330 + hash(k, 0, 62) * 420) if (!indoors(Math.max(0, x / 1.35 - 280))) front.push({ img: near[k % 4], x });
    if (warm) solid.unshift(...rooms().map(({ s, x }) => ({ s, x, y: 0 })));
    return { ground: paintGround(), far: warm ? sea(0.12, MARGIN) : mountains(0.12, MARGIN), hills: warm ? town(0.26, MARGIN) : hills(0.26, MARGIN), solid, shops, behind, planks, front, frozen: [] };
  }

  private paintClouds() {
    return [0, 1, 2, 3, 4].map((k) => {
      const s = new Surface(170, 84), c: [number, number, number][] = [];
      for (let i = 0; i < 11; i++) {
        const u = i / 10, r = 8 + Math.sin(u * Math.PI) * (13 + hash(i, k, 50) * 11);
        c.push([22 + u * 126, 78 - r * 0.7 - Math.sin(u * Math.PI) * hash(i, k, 51) * 26, r]);
      }
      puff(s, c, [0xffffff, 0xeefaff, 0xd3f0fb, 0xb4e1f5, 0x9ed3ee], k, 0.12);
      return s.toCanvas();
    });
  }

  resize(w: number, h: number) { this.w = Math.min(w, MAX_W); this.h = Math.min(h, MAX_H); this.skyKey = ''; }

  /** Put the camera straight onto the player, e.g. at the start of a run. */
  snap({ fighters, map }: World) {
    this.wear(map);
    const p = fighters[this.me];
    this.camX = this.targetX(p); this.camY = restingY(cameraFeet(p), this.camX + this.w / 2, this.h);
    this.views = fighters.map(newView);
    this.dust = []; this.flashes = []; this.shards = []; this.marks = []; this.vapour = []; this.fumes = []; this.bought = null; this.refused = -999; for (const o of this.shops) o.refuse = null; this.leaving = []; this.flying.clear(); this.knocks.clear(); this.flash = 0; this.landed.clear(); this.woofs.clear(); this.missed = -999; this.keeperGone = -999; this.card = { zone: -1, at: 0 };
  }

  private targetX = (p: Player) => clamp((this.look ?? (p.finished ? Math.max(p.x, GOAL_X + 140) : p.x + p.facing * 26)) - this.w / 2, 0, LEVEL_WIDTH - this.w);

  /** Camera, scarf and particles. Runs once per simulation step. */
  update({ map, fighters, falcons, hits, breaks, strikes, projectiles, seed, sky, storm, ice, platforms: { broken } }: World) {
    this.wear(map);
    const p = fighters[this.me];
    this.tick++; this.broken = broken;
    this.camX += (this.targetX(p) - this.camX) * (p.flying ? 0.25 : 0.07);   // DEV: keeps up with flying
    this.camY = followY(this.camY, cameraFeet(p), this.camX + this.w / 2, this.h);

    fighters.forEach((f, i) => {
      const v = this.views[i] ??= newView(f);
      if (f.served.length > v.served) {
        const good = f.raid ? 'police' : SHOPS[f.served[f.served.length - 1]].sells;
        if (i === this.me) this.bought = { good, at: this.tick };
        this.flashes.push({ kind: 'burst', x: f.x, y: f.y - 14, age: 0, power: 0 });
        for (let k = 0; k < 6; k++) this.marks.push({ x: f.x - 18 + k * 7, y: f.y - 6 - (k % 3) * 9, age: 0, good });
      }
      v.served = f.served.length;
      if (f.denied.length > v.denied) {
        const shop = f.denied[f.denied.length - 1], s = spotOf(seed, shop);
        this.shops[shop].refuse = { at: this.tick, x: v.x };
        if (i === this.me && !f.raid) this.refused = this.tick;
        this.flashes.push({ kind: 'burst', x: v.x, y: s.y - 12, age: 0, power: 1 });
        this.kick(v.x, s.y, 14, 4, -1.2);
        for (let k = 0; k < 12; k++) this.fumes.push({ x: v.x + (Math.random() - 0.5) * 24, y: s.y - Math.random() * 22, age: Math.floor(Math.random() * 14), way: Math.random() * 6 });
      }
      v.denied = f.denied.length;
      // Jonathan dresses up for Sienna, and Mass supports his falcons for as long as they are about
      const outfit = f.buddy ? 'suit' : ULTS[f.character]?.kind === 'falcons' && (f.action === 'ult' || falcons.some((b) => b.by === i)) ? 'jersey' : undefined;
      if (outfit !== v.outfit && !f.gone && !f.finished) { this.kick(f.x, f.y - 6, 14, 4); this.kick(f.x, f.y - 18, 10, 3); this.flashes.push({ kind: 'burst', x: f.x, y: f.y - 14, age: 0, power: 0 }); }
      v.outfit = outfit;
      this.follow(f, v);
    });
    this.shops.forEach((o, i) => {
      const raid = raided(fighters, i);
      if (raid === o.raid) return;
      // a cloud of snow hides the change
      o.raid = raid;
      const s = spotOf(seed, i);
      for (let k = 0; k < 70; k++) this.dust.push({ x: s.x + Math.random() * s.w, y: s.y + 50 - Math.random() * 150, vx: (Math.random() - 0.5) * 2.6, vy: -Math.random() * 1.4, life: 26 + Math.random() * 26, c: ['#ffffff', '#d8e4fa', raid ? '#5c8ce8' : '#b4c8ee'][k % 3] });
      for (let k = 0; k < 16; k++) this.puff(s.x + Math.random() * s.w, s.y + 40 - Math.random() * 120, (Math.random() - 0.5) * 0.8, 1);
    });
    this.mine = fighters[this.me];
    this.watchStorm(storm.bolts, storm.fires);
    for (const d of dogsNow({ sky, seed, storm })) if (d.sad) {
      if (this.tick % 50 === 0) this.puff(d.x + (Math.random() - 0.5) * 18, groundAt(d.x) - 34, (Math.random() - 0.5) * 0.4, 1);   // still smoking a little
    } else if (d.pose !== 'sleep' && !this.woofs.has(d.x) && Math.abs(fighters[this.me].x - d.x) < HELLO && !fighters[this.me].gone) this.woofs.set(d.x, this.tick);
    if (this.tick % 4 === 0) for (const f of fighters) if (!f.skates && Math.abs(f.vx) > 50 && onIce({ sky, seed, ice }, f)) this.dust.push({ x: f.x - Math.sign(f.vx) * 6, y: f.y - 1, vx: -Math.sign(f.vx) * 0.6, vy: -0.9, life: 14, c: '#dff6ff' });
    this.leaving = this.leaving.filter((l) => {
      const { o } = l, stays = runOff(o, broken, strikes, storm.fires);
      if (o.burnt && this.tick % 7 === 0) this.puff(o.x + (Math.random() - 0.5) * 12, o.y - 34, (Math.random() - 0.5) * 0.4, 1);
      return stays && ++l.age < AGENT && Math.abs(o.x - this.camX - this.w / 2) < this.w / 2 + 60;
    });
    for (const hit of hits) {
      if (hit.kind === 'pen') { for (let i = 0; i < 7; i++) this.puff(hit.x + (Math.random() - 0.5) * 16, hit.y + Math.random() * 14, (Math.random() - 0.5) * 0.9, 1); continue; }
      if (hit.kind === 'bolt') this.views[hit.to].zap = this.tick;
      if (hit.kind === 'group') { this.coins(hit.x, hit.y, 14); continue; }
      if (hit.kind === 'falcon') for (let i = 0; i < 20; i++) this.dust.push({ x: hit.x + (Math.random() - 0.5) * 16, y: hit.y - Math.random() * 14, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 2.4, life: 30 + Math.random() * 20, c: ['#241c38', '#c02c40', '#f1f6ff'][i % 3] });
      this.flashes.push({ kind: 'burst', x: hit.x, y: hit.y, age: 0, power: hit.power });
      this.kick(hit.x, hit.y, 10 + hit.power * 8, 3 + hit.power);
    }
    // Platforms: break into pieces, or sink and shed snow
    for (const b of breaks) this.shatter(b.platform, fighters[b.by].x);
    for (const s of strikes) PLATFORMS.forEach((f, i) => { if (!broken[i] && !this.knocks.has(i) && touches(s, f)) this.knock(i, true); });
    for (const [i, k] of this.knocks) if (++k.age >= DIP.length) this.knocks.delete(i);
    this.watchProjectiles(projectiles, fighters);
    this.vapour = this.vapour.filter((c) => { c.x += c.vx; c.vx *= 0.96; c.y -= 0.35; return ++c.age < 50; });
    this.fumes = this.fumes.filter((c) => { c.y -= 0.42; c.x += Math.sin(c.age / 7 + c.way) * 0.35; return ++c.age < 62; });
    this.marks = this.marks.filter((m) => { m.y -= 0.5; return ++m.age < 40; });
    this.shards = this.shards.filter((s) => { s.x += s.vx; s.y += s.vy; s.vy += 0.16; return --s.life > 0; });
    this.flashes = this.flashes.filter((f) => ++f.age < (f.kind === 'hoop' ? 40 : 12));
    this.dust = this.dust.filter((d) => { d.x += d.vx; d.y += d.vy; d.vy += 0.07; return --d.life > 0; });
  }

  /** Sparks where lightning is about to land, what it throws up when it does, and smoke and embers from fires. */
  private watchStorm(bolts: Bolt[], fires: Fire[]) {
    this.flash *= 0.86;
    const spark = (x: number, y: number, wide: number, tall: number, c: string) => this.dust.push({ x: x + (Math.random() - 0.5) * wide, y: y - Math.random() * tall, vx: (Math.random() - 0.5) * 1.6, vy: -0.6 - Math.random() * 1.2, life: 8 + Math.random() * 10, c });
    for (const b of bolts) {
      if (b.kind !== 'far' && b.age < LIGHTNING.warn && this.tick % 2) spark(b.x, b.y, 24, 30, Math.random() < 0.5 ? '#fff6b0' : '#c8b8ff');
      if (b.age < LIGHTNING.warn || this.landed.has(b.id)) continue;
      this.landed.add(b.id);
      const near = b.kind !== 'far' && Math.abs(b.x - this.camX - this.w / 2) < this.w * 0.7;
      this.flash = near ? 1 : 0.4;
      if (b.kind === 'keeper') this.keeperGone = this.tick;
      if (b.kind === 'far') continue;
      this.flashes.push({ kind: 'burst', x: b.x, y: b.y - 8, age: 0, power: 0 }, { kind: 'wave', x: b.x, y: b.y, age: 0, power: 0 });
      for (let i = 0; i < 26; i++) spark(b.x, b.y, 30, 24, ['#ffffff', '#fff6b0', '#c8b8ff', '#f0a048'][i & 3]);
      this.kick(b.x, b.y, 14, 5);
    }
    for (const f of fires) {
      if (this.tick % 5 === 0) this.dust.push({ x: f.x + (Math.random() - 0.5) * f.half * 2, y: f.y - 10 - Math.random() * 20, vx: (Math.random() - 0.5) * 0.6, vy: -1.4 - Math.random(), life: 22 + Math.random() * 16, c: ['#ffe59a', '#f0a048', '#e87e34'][this.tick % 3] });
      if (this.tick % 11 === 0) this.puff(f.x + (Math.random() - 0.5) * 16, f.y - 34 - Math.random() * 12, (Math.random() - 0.3) * 0.5, 2);
    }
  }

  /** Puffs and pieces where a projectile ended. */
  private watchProjectiles(now: Projectile[], fighters: Player[]) {
    for (const [id, o] of this.flying) if (!now.some((n) => n.id === id)) {
      this.flying.delete(id);
      if (o.kind === 'huh') this.kick(o.x, o.y, 14, 3);
      else if (o.kind === 'snow') { this.kick(o.x, o.y, 16, 3.4); this.chips(o.x, o.y, 6); }
      else if (fighters[o.by]?.hatless && !fighters[o.by].gone) {
        const img = this.effects.hat[0];
        for (let sy = 0; sy < img.height; sy += SHARD) for (let sx = 0; sx < img.width; sx += SHARD) this.shards.push({ img, sx, sy, x: o.x - 9 + sx, y: o.y - 5 + sy, vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 2, life: 45 });
        this.kick(o.x, o.y, 12, 3);
      }
    }
    for (const o of now) this.flying.set(o.id, { ...o });
  }

  private shatter(i: number, from: number) {
    const { img, x, y } = this.planks[i], f = PLATFORMS[i];
    for (let sy = 0; sy < img.height; sy += SHARD) for (let sx = 0; sx < img.width; sx += SHARD) {
      if (sy > 90) break;
      const px = x + sx, away = Math.sign(px + 4 - from) || 1;
      this.shards.push({ img, sx, sy, x: px, y: y + sy, vx: away * Math.random() * 1.5 + (Math.random() - 0.5), vy: -Math.random() * 2.4 + sy * 0.012, life: 34 + Math.random() * 26 });
    }
    this.kick(f.x + f.w / 2, f.y, 14, 4);
  }

  private knock(i: number, hard: boolean) {
    this.knocks.set(i, { age: 0, hard });
    const f = PLATFORMS[i];
    for (let k = 0; k < (hard ? 12 : 4); k++) this.dust.push({ x: f.x + Math.random() * f.w, y: f.y + 6, vx: 0, vy: Math.random() * 0.5, life: 14 + Math.random() * 16 });
  }

  private kick(x: number, y: number, n: number, speed: number, drift = 0) {
    const c = y > surfaceAt(x) ? '#d8fbf6' : MAP.tropical && indoors(x) ? '#e4d8cc' : undefined;   // water, or indoor dust
    for (let i = 0; i < n; i++) this.dust.push({ x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * speed + drift, vy: -Math.random() * speed * 0.6, life: 14 + Math.random() * 14, c });
  }

  /** Water thrown up by someone falling in, or a few drops for wading. */
  private splash(x: number, y: number, hard: number) {
    for (let i = 0; i < 6 + hard * 30; i++) this.dust.push({ x: x + (Math.random() - 0.5) * (12 + hard * 12), y: y - Math.random() * 3, vx: (Math.random() - 0.5) * (1.2 + hard * 3), vy: -0.6 - Math.random() * (0.8 + hard * 3.2), life: 16 + Math.random() * (12 + hard * 14), c: ['#ffffff', '#b8f8f4', '#5cd8d4'][i % 3] });
  }

  private coins(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) this.dust.push({ x: x + (Math.random() - 0.5) * 12, y, vx: (Math.random() - 0.5) * 2.6, vy: -1 - Math.random() * 2.2, life: 26 + Math.random() * 14, c: i % 3 ? '#f5bd3f' : '#ffe59a' });
  }

  private puff(x: number, y: number, vx: number, big = 0) { this.vapour.push({ x, y, vx, age: 0, big }); }

  private chips(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) this.dust.push({ x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 3.4, vy: -0.5 - Math.random() * 2, life: 24 + Math.random() * 16, c: ['#f4fdff', '#98d6f0', '#4a8bc4'][i % 3] });
  }

  /** Smoke for a rhino coming and going, dust under its feet, and coins round a group buy. */
  private specials(p: Player, v: View) {
    if (p.action === 'slam' && v.action !== 'slam') {
      this.flashes.push({ kind: 'hoop', x: p.x + p.facing * 16, y: p.y - 70, age: 0, power: 0 }, { kind: 'wave', x: p.x, y: p.y, age: 0, power: 0 });
      this.kick(p.x - 14, p.y, 12, 4, -0.8); this.kick(p.x + 14, p.y, 12, 4, 0.8);
      for (let i = 0; i < 16; i++) this.dust.push({ x: p.x, y: p.y - 8, vx: (Math.random() - 0.5) * 5, vy: -1 - Math.random() * 2.5, life: 22 + Math.random() * 14, c: ['#f07c2e', '#ffb050', '#6a3aa8'][i % 3] });
    }
    if (!p.rhino !== !v.rhino || !p.hoops !== !v.hoops) { this.kick(p.x, p.y - 6, 16, 4); this.kick(p.x, p.y - 18, 12, 3); this.flashes.push({ kind: 'burst', x: p.x, y: p.y - 14, age: 0, power: 0 }); }
    if (p.rhino && p.grounded && Math.abs(p.vx) > 60 && this.tick % 3 === 0) this.kick(p.x - p.facing * 8, p.y, 3, 3, -p.facing * 0.9);
    if (!p.pen !== !v.pen && !p.gone) for (let i = 0; i < 6; i++) this.puff(p.x, p.y - 6 - i * 4, (Math.random() - 0.5) * 1.4, 1);
    if (p.pen && this.tick % 4 === 0) this.puff(p.x - p.facing * 9, p.y - 8 - Math.random() * 14, -p.vx * 0.002);
    // breathed out in front, twice a second
    if (p.puff && this.tick % 30 < 9 && this.tick % 3 === 0) this.puff(p.x + p.facing * 13, p.y - 20 - (p.hoops ? 13 : 0), p.facing * (0.5 + Math.random() * 0.5));
    v.pen = p.pen;
    // a flash as the skates go on or off, then ice thrown up behind the blades, and a sheet of it on a hard turn
    if (!p.skates !== !v.skates && !p.gone) { this.chips(p.x, p.y - 4, 14); this.flashes.push({ kind: 'burst', x: p.x, y: p.y - 6, age: 0, power: 0 }); }
    if (p.skates && p.grounded && Math.abs(p.vx) > 50) {
      const way = Math.sign(p.vx), hard = p.facing !== way;
      if (hard || this.tick % 2) for (let i = 0; i < (hard ? 4 : 1); i++) this.dust.push({ x: p.x + (hard ? way * 7 : -way * 8), y: p.y - 1, vx: hard ? way * (0.6 + Math.random() * 1.6) : -way * (0.4 + Math.random() * 0.6), vy: -0.6 - Math.random() * (hard ? 2.2 : 0.8), life: 12 + Math.random() * 10, c: i & 1 ? '#98d6f0' : '#f4fdff' });
    }
    v.skates = p.skates;
    if (p.haul && !v.haul) { this.flashes.push({ kind: 'burst', x: p.x, y: p.y - 14, age: 0, power: p.grab.length ? 2 : 0 }); this.kick(p.x, p.y, 12, 3); }
    if (p.haul && this.tick % 2) this.dust.push({ x: p.x + (Math.random() - 0.5) * 8, y: p.y - 4 - Math.random() * 20, vx: 0, vy: 0, life: 10, c: p.grab.length ? '#e2f08a' : undefined });
    if (!p.haul && v.haul && !p.gone) this.kick(p.x, p.y, 8, 2);
    v.haul = p.haul;
    if (ULTS[p.character]?.kind === 'sling' && p.action === 'ult' && p.actionFrame === ULT_FRAMES.sling.hit && !p.grab.length && p === this.mine) this.missed = this.tick;
    // specks of light sliding off whoever is caught, towards the phone
    if (p.stare && this.tick % 5 === 0) this.dust.push({ x: p.x + p.stare * 7, y: p.y - 8 - Math.random() * 16, vx: p.stare * (1.4 + Math.random()), vy: -0.7, life: 16 + Math.random() * 8, c: ['#a8e4ff', '#ff8ac4', '#ffffff'][Math.floor(Math.random() * 3)] });
    if (p.burnt && !v.burnt) for (let i = 0; i < 16; i++) this.dust.push({ x: p.x + (Math.random() - 0.5) * 16, y: p.y - Math.random() * 24, vx: (Math.random() - 0.5) * 2, vy: -0.6 - Math.random() * 1.6, life: 14 + Math.random() * 16, c: ['#453f5c', '#e87e34', '#ffe59a'][i % 3] });
    if (p.burnt && this.tick % (p.stun ? 5 : 11) === 0) this.puff(p.x + (Math.random() - 0.5) * 12, p.y - 34 - Math.random() * 5, (Math.random() - 0.5) * 0.4, p.stun ? 1 : 0);
    if (stinks(p) && !p.gone && !p.frozen && this.tick % 6 === 0) this.fumes.push({ x: p.x - p.facing * 7 + (Math.random() - 0.5) * 12, y: p.y - 7 - Math.random() * 9, age: 0, way: Math.random() * 6 });
    if (!p.frozen !== !v.frozen) this.chips(v.x, v.y - 16, p.frozen ? 12 : 26);
    v.frozen = p.frozen;
    if (v.search && !p.search && !p.gone) { const at = beside(p, this.broken); this.leaving.push({ o: newAgent(at.x, at.y), age: 0 }); }
    v.search = p.search;
    if (p.boost && !p.gone && this.tick % 26 === 0) this.marks.push({ x: p.x - p.facing * 7 + (Math.random() - 0.5) * 14, y: p.y - 4, age: 12, good: 'jump' });
    if (p.ghost && !p.gone && this.tick % 7 === 0) this.dust.push({ x: p.x + (Math.random() - 0.5) * 16, y: p.y - Math.random() * 22, vx: 0, vy: -0.9, life: 22, c: Math.random() < 0.5 ? '#c4d2fa' : '#8f9ae0' });
    if (p.debt && !p.gone && this.tick % 22 === 0) this.coins(p.x, p.y - 12, 1);
    if (p.gone && !v.gone && v.minWin) {
      this.flashes.push({ kind: 'burst', x: v.x, y: v.y - 14, age: 0, power: 1 });
      this.coins(v.x, v.y - 14, 24);
    }
    v.minWin = p.owed === SYMBOLS && p.debt > 0 && p.debt < 8;
    v.rhino = p.rhino; v.hoops = p.hoops;
  }

  /** Drops, falling hair and healing for one fighter. */
  private afflictions(p: Player, v: View) {
    if (p.follows >= 0 && !p.gone !== !v.gone) {
      // Sienna comes and goes in a swirl of snow and red ribbon
      const { x, y } = p.gone ? v : p;
      this.flashes.push({ kind: 'burst', x, y: y - 14, age: 0, power: 0 });
      for (let i = 0; i < 22; i++) this.dust.push({ x: x + (Math.random() - 0.5) * 16, y: y - Math.random() * 28, vx: (Math.random() - 0.5) * 2.6, vy: -0.4 - Math.random() * 1.8, life: 18 + Math.random() * 16, c: ['#ffffff', '#ea6350', '#d8e4fa', '#d0413c'][i & 3] });
    }
    const drop = (x: number, y: number, vx: number, vy: number, c: string, life = 26) => this.dust.push({ x, y, vx, vy, life, c });
    if (p.bald && !v.bald) {
      const [a, b] = lookOf(p.character).hair;
      for (let i = 0; i < 26; i++) drop(p.x + (Math.random() - 0.5) * 16, p.y - (p.hoops ? 40 : 26) - Math.random() * 9, (Math.random() - 0.5) * 2.4, -Math.random() * 1.6, css(i % 3 ? a : b), 40);
    }
    if (p.gone && !v.gone && v.bleed === 1) {
      // out of time
      this.flashes.push({ kind: 'burst', x: v.x, y: v.y - 14, age: 0, power: 1 });
      for (let i = 0; i < 22; i++) drop(v.x, v.y - 14, (Math.random() - 0.5) * 3.4, -Math.random() * 2.6, i % 2 ? '#d0413c' : '#96283a', 36);
    }
    if (v.bleed && !p.bleed && !p.gone && !p.finished) {
      this.flashes.push({ kind: 'burst', x: p.x, y: p.y - 14, age: 0, power: 0 });
      for (let i = 0; i < 5; i++) this.marks.push({ x: p.x - 14 + i * 7, y: p.y - 8 - (i % 2) * 12, age: 0 });
    }
    if (p.bleed && !p.gone) {
      // faster as time runs out, and easing off while standing still
      const every = Math.max(4, Math.round(5 + (p.bleed / BLEED.time) * 13)) * (p.still > 10 ? 3 : 1);
      if (this.tick % every === 0) drop(p.x - p.facing * 3 + (Math.random() - 0.5) * 8, p.y - 10 - Math.random() * 8, -p.vx * 0.003, 0.2, Math.random() < 0.6 ? '#d0413c' : '#96283a', 24);
      if (p.still > 10 && this.tick % 9 === 0) this.marks.push({ x: p.x + (Math.random() - 0.5) * 24, y: p.y - 4 - Math.random() * 14, age: 0 });
    }
    Object.assign(v, { burnt: p.burnt, bald: p.bald, gone: p.gone > 0, bleed: p.bleed, x: p.x, y: p.y });
  }

  /** Scarf and snow for one fighter. */
  private follow(p: Player, v: View) {
    this.specials(p, v); this.afflictions(p, v);
    const top = surfaceAt(p.x), wet = !p.gone && p.y > top + 2;
    if (wet !== v.wet && !p.gone) this.splash(p.x, top, wet ? clamp(p.vy / 260) : 0.12);
    else if (wet && Math.abs(p.vx) > 30 && p.y - top < 30 && this.tick % 6 === 0) this.splash(p.x + p.facing * 6, top, 0);
    v.wet = wet;
    if (p.gone) { for (const t of v.tail) { t.x = p.x; t.y = p.y - 17; } v.wasGrounded = false; return; }
    if (p.grounded && !v.wasGrounded) {
      const i = PLATFORMS.findIndex((f) => f.y === p.y && p.x + 6 > f.x && p.x - 6 < f.x + f.w);
      if (i >= 0 && !this.knocks.has(i)) this.knock(i, p.action === 'land');
      if (v.dropping) this.flashes.push({ kind: 'wave', x: p.x, y: p.y, age: 0, power: 0 });
    }
    v.dropping = p.dropping;
    if (onFire(p.streak) && this.tick % 4 === 0) this.dust.push({ x: p.x + (Math.random() - 0.5) * 18, y: p.y - 6 - Math.random() * 20, vx: (Math.random() - 0.5) * 0.5 - p.vx / 400, vy: -0.9 - Math.random() * 0.7, life: 18 + Math.random() * 14, c: ['#ffe59a', '#f0a048', '#e87e34'][Math.floor(Math.random() * 3)] });
    // scarf: each point trails the one before it
    const neck = { x: p.x - p.facing * 5, y: p.y - 18 };
    v.tail.forEach((t, i) => {
      const lead = i ? v.tail[i - 1] : neck;
      t.x += -p.facing * 0.5 + Math.sin(this.tick / 11 + i) * 0.14;
      t.y += 0.45 - p.vy * 0.0012 - Math.min(0.75, Math.abs(p.vx) * 0.0045) + Math.sin(this.tick / 8 - i * 0.9) * 0.22;
      const dx = t.x - lead.x, dy = t.y - lead.y, d = Math.hypot(dx, dy) || 1, max = i ? 2.7 : 0.5;
      if (d > max) { t.x = lead.x + (dx / d) * max; t.y = lead.y + (dy / d) * max; }
    });

    if (p.action === 'land' && v.action !== 'land') {
      this.flashes.push({ kind: 'wave', x: p.x, y: p.y, age: 0, power: 0 });
      this.kick(p.x - 14, p.y, 10, 3, -0.8); this.kick(p.x + 14, p.y, 10, 3, 0.8);
    } else if (p.grounded && !v.wasGrounded) this.kick(p.x, p.y, 9, 2);
    else if (p.grounded && p.dash) this.kick(p.x, p.y, 2, 2, -p.facing * 0.6);
    else if (p.grounded && !p.held.left && !p.held.right && Math.abs(p.vx) > 40 && this.tick % 3 === 0) this.kick(p.x + Math.sign(p.vx) * 5, p.y, 1, 1.4, Math.sign(p.vx) * 0.5);   // sliding to a stop
    else if (p.grounded && Math.abs(p.vx) > 90 && this.tick % 7 === 0) this.kick(p.x, p.y, 2, 1);
    v.wasGrounded = p.grounded; v.action = p.action;
  }

  render(out: CanvasRenderingContext2D, world: World, hud: Hud) {
    this.wear(world.map);
    const { fighters } = world, p = fighters[this.me];
    this.shown = fighters;
    const { w, h } = this, cx = Math.round(this.camX), cy = Math.round(this.camY);
    const mid = this.camX + w / 2, mood = moodAt(mid, world.sky), t = this.tick;
    const lift = this.camY + h - FLOOR - gentleGround(mid); // how far above the usual view we are
    const baseline = (f: number, rise: number) => Math.round(h - FLOOR - rise - lift * f);
    const offset = (f: number) => Math.round(w / 2 - mid * f);

    this.paintSky(out, mood);
    this.paintHeavens(out, mood, t);

    const { c: wc, g: work } = this.work;
    const haze = (amount: number) => {
      work.globalCompositeOperation = 'source-atop'; work.globalAlpha = amount;
      work.fillStyle = css(mood.haze); work.fillRect(0, 0, w, h);
      work.globalAlpha = 1; work.globalCompositeOperation = 'source-over';
      out.drawImage(wc, 0, 0); work.clearRect(0, 0, w, h);
    };
    for (const b of world.storm.bolts) if (b.kind === 'far') this.paintBolt(out, b, Math.round(w / 2 + (b.x - mid) * 0.5), Math.round(h * 0.52), 1);
    const dark = Math.max(mood.stars, mood.gloom, clamp((mood.lamps - 0.55) * 1.6));

    // Clouds
    const cloudY = baseline(0.05, 60), span = w + 340;
    work.globalAlpha = 1 - dark * 0.6;
    this.clouds.forEach((c, i) => {
      const x = (((i * span) / 5 + hash(i, 9) * 50 - mid * 0.05 + t * 0.03) % span + span) % span - 170;
      work.drawImage(c, Math.round(x), cloudY - 84 - Math.round(hash(i, 10) * 46) + 8);
    });
    work.globalAlpha = 1;
    haze(0.1 + dark * 0.68);

    work.drawImage(this.far, offset(0.12) - MARGIN, baseline(0.12, 50) - 190);
    haze(0.36 + dark * 0.34);

    const hy = baseline(0.26, 30);
    work.drawImage(this.hills, offset(0.26) - MARGIN, hy - 130);
    const street = MAP.tropical ? css(streetColour((i) => zoneBlend(mid, i))) : css(SNOW[2]);
    work.fillStyle = MAP.tropical ? street : css(SNOW[3]); work.fillRect(0, hy + 40, w, h);
    haze(0.42 + dark * 0.25);

    if (!MAP.tropical && (world.sky.weather === 'clear' || world.sky.weather === 'snow')) this.paintSkyLanterns(out, mid, dark);

    // The street behind
    const sy = baseline(0.5, 12), so = offset(0.5);
    const seen = this.behind.map((b) => ({ b, x: Math.round(so + b.x * 0.5) - (b.s.img.width >> 1) })).filter(({ b, x }) => x < w && x > -b.s.img.width);
    work.fillStyle = street; work.fillRect(0, sy - 3, w, h);
    if (MAP.tropical) {
      // the beach behind runs out into the sea too
      const from = Math.round(so + (GOAL_X + 30) * 0.5);
      for (let k = 0; k < 14; k++) { work.fillStyle = css(k ? 0x34b4c4 : 0xffffff); work.fillRect(Math.max(0, from + 26 - k * 2 - (k ? 0 : 3)), sy - 3 + k * 2, w, k ? h : 2); }
    }
    for (const { b, x } of seen) work.drawImage(b.s.img, x, sy - b.s.oy);
    haze(0.58 + dark * 0.16);
    out.globalAlpha = dark * 0.5;
    for (const { b, x } of seen) if (b.s.glow) out.drawImage(b.s.glow, x, sy - b.s.oy);
    out.globalAlpha = 1;

    // The street itself: painted in daylight, then tinted to the hour
    this.shops.forEach((o, i) => { o.on.s = (o.raid ? o.police : o.usual)[shopLook(world.seed, i)]; });
    const inView = this.solid.map((s) => ({ s: s.s, cool: s.cool, x: Math.round(s.x - s.s.ox - cx), y: s.y - s.s.oy - cy }))
      .filter((o) => o.x < w + 60 && o.x > -o.s.img.width - 60);
    const dogs = this.dogs(world, hud), sitting: typeof inView = [];
    for (const d of dogs) {
      // he watches whoever this screen follows, pants, wags and blinks
      const { pose } = d, side = this.dogArt[d.sad ? (pose === 'sit' ? 'sadSit' : 'sadLie') : pose][pose !== 'sleep' && fighters[this.me].x < d.x ? 'left' : 'right'], at = t + Math.round(d.x);
      const s = side[d.sad ? (at % 160 < 100 ? 0 : 1) : pose === 'sit' && at % 190 < 7 ? 2 : pose === 'sleep' ? (at % 110 < 55 ? 0 : 1) : (at >> 3) & 1], x = Math.round(d.x) - s.ox - cx;
      if (x < w && x > -s.img.width) sitting.push({ s, cool: false, x, y: Math.round(groundAt(d.x)) - s.oy - cy });
    }
    inView.push(...sitting);
    // Scenery is faded back a step; the ground and platforms keep full colour
    for (const o of inView) work.drawImage(o.s.img, o.x, o.y);
    work.globalCompositeOperation = 'source-atop'; work.globalAlpha = 0.24;
    work.fillStyle = css(mood.haze); work.fillRect(0, 0, w, h);
    work.globalAlpha = 1; work.globalCompositeOperation = 'destination-over';
    for (let i = Math.max(0, Math.floor(cx / CHUNK)); i * CHUNK < cx + w && i < this.ground.length; i++) work.drawImage(this.ground[i], i * CHUNK - cx, GROUND_TOP - cy);
    if (world.sky.weather === 'snow') { work.globalCompositeOperation = 'source-over'; for (const o of this.iceSheets(world.seed)) if (o.x < cx + w && o.x + o.img.width > cx) work.drawImage(o.img, o.x - cx, o.y - cy); work.globalCompositeOperation = 'destination-over'; }
    work.globalCompositeOperation = 'source-over'; this.paintFrozen(work, world.ice, true, cx, cy); work.globalCompositeOperation = 'destination-over';
    for (const o of inView) if (o.s.smoke) this.paintSmoke(work, o.x + o.s.ox + o.s.smoke.x, o.y + o.s.oy + o.s.smoke.y, t + o.s.img.width * 7);
    work.globalCompositeOperation = 'source-over';
    this.planks.forEach((b, i) => {
      if (b.x - cx >= w || b.x + b.img.width <= cx) return;
      const back = world.platforms.broken[i], k = this.knocks.get(i);
      if (back > 60 || back < 0) return;
      // a broken piece shimmers for a second before it is solid again
      if (back) work.globalAlpha = (t >> 2) & 1 ? 0.5 : 0.25;
      work.drawImage(b.cracked[world.platforms.damage[i] - 1] ?? b.img, b.x - cx, b.y - cy + (k ? (k.hard ? DIP[k.age] : Math.sign(DIP[k.age])) : 0));
      work.globalAlpha = 1;
    });
    this.paintFrozen(work, world.ice, false, cx, cy);
    for (const s of this.shards) work.drawImage(s.img, s.sx, s.sy, SHARD, SHARD, Math.round(s.x) - cx, Math.round(s.y) - cy, SHARD, SHARD);
    for (const f of fighters) if (!f.gone && !(hud.finale && f.y < groundAt(f.x))) this.paintShadow(work, f, cx, cy, world.platforms.broken);
    this.tint(work, this.lit.g, mood.ambient);
    out.drawImage(this.lit.c, 0, 0);
    work.clearRect(0, 0, w, h);

    // Lamps, windows and bulbs
    for (const o of inView) if (o.s.glow) work.drawImage(o.s.glow, o.x, o.y);
    work.globalCompositeOperation = 'destination-out';   // a window behind the dog, or behind a platform, does not shine through
    for (const o of sitting) work.drawImage(o.s.img, o.x, o.y);
    this.planks.forEach((b, i) => { if (!world.platforms.broken[i] && b.x - cx < w && b.x + b.img.width > cx) work.drawImage(b.img, b.x - cx, b.y - cy); });
    work.globalCompositeOperation = 'source-over';
    this.planks.forEach((b, i) => { if (b.glow && b.x - cx < w && b.x + b.img.width > cx) { const k = this.knocks.get(i); work.drawImage(b.glow, b.x - cx, b.y - cy + (k ? (k.hard ? DIP[k.age] : Math.sign(DIP[k.age])) : 0)); } });
    out.globalAlpha = clamp(mood.lamps * 1.1); out.drawImage(wc, 0, 0); out.globalAlpha = 1;
    work.clearRect(0, 0, w, h);
    this.paintStrings(out, cx, cy, mood.lamps);
    this.paintRopes(out, cx, cy, mood);
    out.globalCompositeOperation = 'lighter';
    for (const o of inView) for (const l of o.s.lights) {
      const flicker = 1 + noise(t / 13, o.x + cx + l.x, 70) * 0.12, r = l.r * flicker;
      out.globalAlpha = mood.lamps * 0.62;
      out.drawImage(o.cool ? this.cold : this.warm, Math.round(o.x + o.s.ox + l.x - r), Math.round(o.y + o.s.oy + l.y - r), Math.round(r * 2), Math.round(r * 2));
    }
    for (const b of this.planks) if (b.glow && b.x - cx < w + 40 && b.x + b.img.width > cx - 40) { out.globalAlpha = mood.lamps * 0.62; out.drawImage(this.warm, b.x - cx + (b.img.width >> 1) - 40, b.y - cy + b.lit - 40, 80, 80); }
    this.paintBeam(out, cx, cy, mood.lamps);
    out.globalCompositeOperation = 'source-over'; out.globalAlpha = 1;

    for (const f of world.storm.fires) this.paintBlaze(out, f, cx, cy);
    for (const f of fighters) if (f.phone && !f.gone) this.paintPull(out, f, cx, cy);

    // Shopkeepers, to one side of a lit room, and pleased when someone stops
    SHOPS.forEach(({ sells }, i) => {
      const s = spotOf(world.seed, i), shut = world.shut[i];
      const x = Math.round(s.x + s.w / 2) - 14 - cx;
      if (x < -60 || x > w + 60) return;
      if (world.storm.lost.includes(i)) {
        // nobody left: ashes on the counter, the shutter half down, and for a moment their ghost
        const mx = Math.round(s.x + s.w / 2) - cx, top = s.y - cy - 38, age = t - this.keeperGone;
        out.drawImage(this.shutters[sells], 0, 18, 52, 20, mx - 26, top, 52, 20);
        out.globalCompositeOperation = 'multiply'; out.fillStyle = css(mix(0xffffff, mood.ambient, 0.8)); out.fillRect(mx - 26, top, 52, 20); out.globalCompositeOperation = 'source-over';
        out.drawImage(this.ash, mx - 13, s.y - cy - 15); drawText(out, 'R.I.P.', mx, top + 6);
        if (world.storm.bolts.some((b) => b.kind === 'keeper' && b.at === i) || age < 150) if (age > 20 && age < 150) { out.globalAlpha = clamp((150 - age) / 60) * 0.85; out.drawImage(this.spirit, mx - 9 + Math.round(Math.sin(age / 11) * 5), s.y - cy - 24 - Math.round(age * 0.5)); out.globalAlpha = 1; }
        return;
      }
      const raid = this.shops[i].raid, busy = fighters.some((f) => shopAt(f, world.seed) === i && !f.denied.includes(i)), no = this.shops[i].refuse, since = no ? t - no.at : 999, angry = since < 85, held = fighters.find((f) => f.evict && f.served[f.served.length - 1] === i);
      // a shove out of the door, then a shout after them
      const pose = since < 12 ? 'punch' : raid || angry ? 'shout' : busy ? 'cheer' : 'idle', near = (held?.x ?? (angry ? no!.x - 20 : fighters[this.me].x)) < s.x + s.w / 2 ? 'left' : 'right';
      if (held || angry) this.shouts.push({ img: held || since < 40 ? this.effects.stink.pew : this.effects.stink.out, x: x + (near === 'left' ? 16 : -16), y: s.y - cy - 34 });
      out.drawImage(playerArt(raid ? 'Officer' : 'Keeper')[pose][pose === 'punch' ? 1 : Math.floor(t / (busy || angry ? 12 : 26)) % FRAMES[pose]][near], x - (PLAYER_W >> 1), s.y - cy - PLAYER_FOOT);
      // what is left of the wait, on the sign, where everyone can see it
      const count = () => { if (shut) drawText(out, String(Math.ceil(shut / 60)), Math.round(s.x + s.w / 2) - cx, s.y - cy - 44 - Math.round(shopSpec(sells, shopLook(world.seed, i)).roof * 0.36) - 10, 3); };
      if (!raid && shut) {
        // the shutter rolls down after a sale, and up again just before opening
        const down = Math.round(38 * clamp(Math.min((SHUT - shut) / 14, shut / 14))), left = Math.round(s.x + s.w / 2) - 26 - cx, top = s.y - cy - 38;
        if (down) {
          out.drawImage(this.shutters[sells], 0, 38 - down, 52, down, left, top, 52, down);
          out.globalCompositeOperation = 'multiply'; out.fillStyle = css(mix(0xffffff, mood.ambient, 0.8)); out.fillRect(left, top, 52, down); out.globalCompositeOperation = 'source-over';
        }
        if (down === 38) drawText(out, 'Closed', left + 26, top + 2);
      }
      count();
      if (!raid) return;
      // red and blue in turn, on the awning
      const mx = Math.round(s.x + s.w / 2) - cx, y = s.y - cy - 47, red = (t >> 3) & 1;
      for (const [side, on, c] of [[-1, red, '#ff5a4a'], [1, !red, '#5c9cff']] as const) {
        const lx = mx + side * 30;
        if (on) for (const [q, a] of [[26, 0.12], [17, 0.18], [9, 0.3]]) { out.globalAlpha = a; out.fillStyle = c; for (let j = -q; j <= q; j++) { const n = Math.floor(Math.sqrt(q * q - j * j)); out.fillRect(lx - n, y + 3 + j, n * 2 + 1, 1); } }
        out.globalAlpha = 1; out.fillStyle = css(OUTLINE); out.fillRect(lx - 5, y - 1, 11, 9);
        out.fillStyle = on ? c : side < 0 ? '#8a3040' : '#2f54b0'; out.fillRect(lx - 4, y, 9, 7);
        if (on) { out.fillStyle = '#ffffff'; out.fillRect(lx - 3, y + 1, 3, 2); }
      }
      if (!held && !angry) drawText(out, 'Police', mx, y, 1, '#cfe0ff');
    });

    // your own racer goes on top
    const light = mix(0xffffff, mood.ambient, 0.5);
    this.paintExtras(out, fighters[this.me], cx, cy, light);
    if (!hud.choosing && !hud.finale) this.paintBotStand(out, world, cx, cy, light);   // RIVALS
    const draw = (f: Player, i: number) => { if (!f.gone) this.paintPlayer(out, f, this.views[i] ??= newView(f), cx, cy, light); };
    if (hud.finale && !MAP.tropical) this.paintEntry(out, hud.finale, cx, cy, draw);
    else if (hud.finale) for (let i = fighters.length - 1; i >= 0; i--) draw(fighters[i], i);
    else { fighters.forEach((f, i) => { if (i !== this.me) draw(f, i); }); draw(p, this.me); }
    for (const d of dogs) {
      const x = Math.round(d.x) - cx, y = Math.round(groundAt(d.x)) - cy, woof = t - (this.woofs.get(d.x) ?? -999);
      if (x < -60 || x > w + 60) continue;
      if (d.pose === 'sleep') for (let k = 0; k < 3; k++) { const n = (t + k * 40) % 120; out.globalAlpha = clamp((120 - n) / 40); drawText(out, 'z', x + 16 + (n >> 3) + Math.round(Math.sin(n / 14) * 2), y - 34 - (n >> 2)); }
      out.globalAlpha = 1;
      if (woof < 70) drawText(out, 'Woof!', x, y - 56 - (woof < 6 ? woof >> 1 : 3));
    }
    for (const f of fighters) if (ULTS[f.character]?.kind === 'sling' && !f.gone && (f.haul ? f.grab.length : f.action === 'ult' && f.actionFrame >= ULT_FRAMES.sling.hit)) this.paintArms(out, f, fighters, cx, cy, light);
    for (const f of world.storm.fires) this.paintFlames(out, f, cx, cy);
    for (const b of world.storm.bolts) if (b.kind !== 'far') this.paintBolt(out, b, Math.round(b.x) - cx, Math.round(b.y) - cy, 3);
    for (const f of fighters) if (f.search && !f.gone) this.paintPatrol(out, f, cx, cy);
    for (const { o, age } of this.leaving) {
      if (age > AGENT - 30 && age & 2) continue;
      this.paintOfficer(out, o.stun ? 'hurt' : o.grounded ? 'run' : o.vy < 40 ? 'rise' : 'fall', Math.floor(age / 5), 'right', o.x, o.y, cx, cy);
      if (o.stun) this.paintStars(out, Math.round(o.x) - cx, Math.round(o.y) - cy, true);
    }
    paintWater(out, { cx, cy, w, h, tick: t, ambient: mix(0xffffff, mood.ambient, 0.9), lamps: mood.lamps, light: this.cold });
    for (const c of this.fumes) { const d = this.effects.stink.fumes[Math.min(2, c.age >> 4)]; out.globalAlpha = clamp((62 - c.age) / 40) * 0.8; out.drawImage(d, Math.round(c.x - cx - d.width / 2), Math.round(c.y - cy - d.height / 2)); }
    out.globalAlpha = 1;
    this.paintFlashes(out, cx, cy);
    for (const { img, x, y } of this.shouts) out.drawImage(img, x - (img.width >> 1), y - img.height);
    this.shouts = [];
    for (const c of this.vapour) { const d = this.smoke[Math.min(4, (c.age >> 4) + c.big)]; out.globalAlpha = clamp((50 - c.age) / 40) * 0.5; out.drawImage(d, Math.round(c.x - cx - d.width / 2), Math.round(c.y - cy - d.height / 2)); }
    out.globalAlpha = 1;
    out.fillStyle = css(mix(MAP.tropical ? 0xf4dca4 : 0xffffff, mood.ambient, 0.6));
    const snow = out.fillStyle;
    for (const d of this.dust) { out.fillStyle = d.c ?? snow; out.fillRect(Math.round(d.x - cx), Math.round(d.y - cy), d.life > 14 ? 2 : 1, d.life > 14 ? 2 : 1); }
    for (const m of this.marks) { out.globalAlpha = clamp((40 - m.age) / 16); const img = m.good ? this.effects.goods[m.good] : this.effects.plus; out.drawImage(img, Math.round(m.x) - cx - (img.width >> 1), Math.round(m.y) - cy - (img.height >> 1)); }
    out.globalAlpha = 1;
    for (const o of world.projectiles) this.paintProjectile(out, o, cx, cy);

    if (hud.boxes) this.paintBoxes(out, world, cx, cy);

    // Close to the camera
    const no = Math.round(w / 2 - mid * 1.35), ny = Math.round(h - 38 - lift * 1.1);
    for (const f of this.front) { const x = Math.round(no + f.x); if (x < w && x > -170) work.drawImage(f.img, x, ny); }
    this.tint(work, this.lit.g, mix(mood.ambient, mood.haze, 0.3));
    out.drawImage(this.lit.c, 0, 0);
    work.clearRect(0, 0, w, h);

    if (MAP.tropical && (hud.choosing || world.sky.weather === 'clear')) this.paintMotes(out, mid, t, mood);
    else if (hud.choosing || world.sky.weather === 'clear' || world.sky.weather === 'snow') this.paintSnowfall(out, mid, t, world.sky.weather === 'snow');
    else this.paintRain(out, mid, t, world.sky.weather === 'storm', cy);
    if (this.flash > 0.03) { out.globalAlpha = this.flash * 0.42; out.fillStyle = '#eceaff'; out.fillRect(0, 0, w, h); out.globalAlpha = 1; }
    for (const f of world.falcons) this.paintFalcon(out, f, fighters[f.to], cx, cy);
    if (p.haze && !hud.choosing) this.paintHaze(out, p.haze);
    if (hud.maps) this.paintMaps(out, hud, hud.maps.at);
    else if (hud.choosing) this.paintSelect(out, p, hud); else { this.paintHud(out, p, hud, world); if (!p.finished) this.paintReels(out, fighters); }
  }

  /**
   * After the pen: this screen sways and swims. Made of whole-pixel copies laid over each other, so the pixels stay square.
   * It comes on and wears off gently, and the text on top stays readable.
   */
  private paintHaze(out: CanvasRenderingContext2D, left: number) {
    const { w, h, tick: t } = this, { c, g } = this.blur, amount = Math.min(1, (PEN.haze - left) / 40, left / 90);
    const copy = () => { g.globalCompositeOperation = 'copy'; g.drawImage(out.canvas, 0, 0); };
    copy();
    for (let y = 0; y < h; y += 2) {
      const dx = Math.round((Math.sin(t / 34 + y / 24) * 2.6 + Math.sin(t / 21 - y / 11) * 0.8) * amount);
      if (dx) out.drawImage(c, 0, y, w, 2, dx, y, w, 2);
    }
    copy();
    // each copy counts equally in the average
    const r = (1.5 + Math.sin(t / 45) * 0.5) * amount;
    [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 1], [-2, -1], [-1, 2], [1, -2]].forEach(([x, y], i) => {
      out.globalAlpha = 1 / (i + 2); out.drawImage(c, Math.round(x * r), Math.round(y * r));
    });
    // one last ghost, drifting further off
    out.globalAlpha = 0.22 * amount; out.drawImage(c, Math.round(Math.sin(t / 52) * 11 * amount), Math.round(Math.cos(t / 40) * 4 * amount));
    out.globalAlpha = 0.13 * amount; out.fillStyle = Math.sin(t / 60) > 0 ? '#86c264' : '#b46cff'; out.fillRect(0, 0, w, h);
    out.globalAlpha = 1;
  }

  /** Multiply src by a colour without touching its transparent parts. */
  private tint(src: CanvasRenderingContext2D, dst: CanvasRenderingContext2D, color: number) {
    const { w, h } = this;
    dst.globalCompositeOperation = 'copy'; dst.drawImage(src.canvas, 0, 0);
    dst.globalCompositeOperation = 'multiply'; dst.fillStyle = css(color); dst.fillRect(0, 0, w, h);
    dst.globalCompositeOperation = 'destination-in'; dst.drawImage(src.canvas, 0, 0);
    dst.globalCompositeOperation = 'source-over';
  }

  private paintSky(out: CanvasRenderingContext2D, m: Mood) {
    const key = `${m.top},${m.mid},${m.low}`;
    if (key !== this.skyKey) {
      this.skyKey = key;
      const { w, h } = this, img = this.sky.g.createImageData(w, h), px = new Uint32Array(img.data.buffer);
      const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bands = 26, end = h - FLOOR - 30;
      const ramp = Array.from({ length: bands + 2 }, (_, i) => {
        const u = i / bands, c = u < 0.55 ? mix(m.top, m.mid, u / 0.55) : mix(m.mid, m.low, clamp((u - 0.55) / 0.45));
        return (255 << 24) | ((c & 255) << 16) | (c & 0xff00) | (c >> 16);
      });
      for (let y = 0; y < h; y++) {
        const v = clamp(y / end) * bands, i = Math.floor(v), f = v - i;
        for (let x = 0; x < w; x++) px[y * w + x] = ramp[i + (f > (bayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? 1 : 0)];
      }
      this.sky.g.putImageData(img, 0, 0);
    }
    out.drawImage(this.sky.c, 0, 0);
  }

  private paintHeavens(out: CanvasRenderingContext2D, m: Mood, t: number) {
    const { w, h } = this;
    if (m.stars > 0.02) for (let i = 0; i < 120; i++) {
      const tw = 0.55 + 0.45 * Math.sin(t / 40 + i * 1.7);
      out.globalAlpha = m.stars * tw; out.fillStyle = i % 5 ? '#ffffff' : '#ffe9b0';
      const x = Math.floor(hash(i, 80) * w), y = Math.floor(hash(i, 81) ** 1.4 * h * 0.62);
      out.fillRect(x, y, 1, 1);
      if (i % 17 === 0) { out.globalAlpha *= 0.5; out.fillRect(x - 1, y, 3, 1); out.fillRect(x, y - 1, 1, 3); }
    }
    if (m.aurora > 0.02) {
      out.globalCompositeOperation = 'lighter';
      for (const [k, color, y0] of [[0, '#2fe0a0', 62], [1, '#4aa8ff', 44], [2, '#b46cff', 32]] as const) {
        out.fillStyle = color;
        for (let x = 0; x < w; x += 3) {
          const y = y0 + Math.sin(x / 61 + t / 260 + k * 2) * 15 + Math.sin(x / 23 - t / 190 + k) * 5;
          const power = m.aurora * noise(x / 26 + t / 170, k, 82) * 0.3;
          for (let j = 0; j < 6; j++) { out.globalAlpha = power * (1 - j / 6); out.fillRect(x, Math.round(y - j * 7), 3, 7); }
        }
      }
      out.globalCompositeOperation = 'source-over';
    }
    if (m.sun > 0.02) {
      // going down behind the hills
      const x = Math.round(w * 0.24), y = Math.round(h * 0.25);
      for (const [r, a] of [[62, 0.1], [46, 0.14], [32, 0.24]]) { out.globalAlpha = m.sun * a; out.fillStyle = '#ffd08a'; disc(out, x, y, r); }
      out.globalAlpha = m.sun; out.fillStyle = '#ffdf9a'; disc(out, x, y, 21); out.fillStyle = '#fff2c8'; disc(out, x - 2, y - 2, 16);
    }
    const { moon } = m;
    if (moon > 0) {
      const x = Math.round(w * 0.8), y = Math.round(44 + (1 - moon) * 60);
      out.globalAlpha = moon * 0.12; out.fillStyle = '#cfe0ff'; disc(out, x, y, 24); disc(out, x, y, 18);
      out.globalAlpha = moon; out.fillStyle = '#f6f1dc'; disc(out, x, y, 12);
      out.fillStyle = '#dcd7cb'; disc(out, x - 4, y - 3, 2); disc(out, x + 3, y + 4, 3); disc(out, x + 5, y - 5, 1);
    }
    out.globalAlpha = 1;
  }

  private paintSmoke(g: CanvasRenderingContext2D, x: number, y: number, t: number) {
    for (let i = 0; i < 9; i++) {
      const a = ((t / 230 + i / 9) % 1), d = this.smoke[Math.min(4, Math.floor(a * 5))];
      g.globalAlpha = 1 - a * 0.75;
      g.drawImage(d, Math.round(x + a * 34 + Math.sin(a * 7 + i) * 4 * a - d.width / 2), Math.round(y - a * 58 - d.height / 2));
    }
    g.globalAlpha = 1;
  }

  /** The ropes over Lantern Hill: little lanterns all along, and a cord down to each big one. */
  private paintRopes(g: CanvasRenderingContext2D, cx: number, cy: number, mood: Mood) {
    if (!ROPES.length || ROPES[0].x > cx + this.w) return;
    const put = (x: number, k: number) => {
      const y = Math.round(ropeAt(x)!) - cy, { img, glow } = this.little[k % this.little.length];
      g.drawImage(img, x - cx - 4, y); if (mood.lamps < 0.1) return;
      g.globalAlpha = mood.lamps; g.drawImage(glow, x - cx - 4, y); g.globalAlpha = mood.lamps * 0.2; g.fillStyle = '#ffcf6b'; disc(g, x - cx, y + 6, 9); g.globalAlpha = 1;
    };
    g.fillStyle = '#3a3554';
    for (const f of PLATFORMS) if (f.kind === 'lantern') { const x = Math.round(f.x + f.w / 2), y = Math.round(ropeAt(x)!); if (x > cx && x < cx + this.w) g.fillRect(x - cx, y - cy, 1, f.y - 1 - y); }
    ROPES.forEach((r, n) => {
      for (let x = r.x, last = Math.round(r.y); x <= r.to; x++) { const y = Math.round(ropeAt(x)!), a = Math.min(y, last); g.fillStyle = '#3a3554'; g.fillRect(x - cx, a - cy, 1, Math.abs(y - last) + 1); last = y; }
      for (let x = r.x + 12, k = n * 2; x < r.to - 6; x += 19, k++) if (!PLATFORMS.some((f) => f.kind === 'lantern' && (Math.abs(f.x + f.w / 2 - x) < 7 || (Math.abs(f.x + f.w / 2 - x) < f.w / 2 + 5 && ropeAt(x)! + 14 > f.y - 7)))) put(x, k);
    });
  }

  /** The beacon's light sweeping round: long to one side, short as it comes past, then long to the other. */
  private paintBeam(g: CanvasRenderingContext2D, cx: number, cy: number, lamps: number) {
    const beacon = PROPS.find(([k]) => k === 'beacon');
    if (lamps < 0.1 || !beacon) return;
    const [, at] = beacon, x = at - cx, y = groundAt(at) - 2 - BEACON_LIGHT - cy, turn = Math.cos(this.tick / 110), long = Math.round(Math.abs(turn) * 330), way = Math.sign(turn);
    if (x < -340 || x > this.w + 340) return;
    g.fillStyle = '#ffe9b0';
    for (let k = 0; k < 6; k++) {
      // brightest near the lamp, in steps
      g.globalAlpha = lamps * 0.05;
      const reach = Math.round((long * (6 - k)) / 6);
      for (let i = 14; i < reach; i += 2) { const half = Math.round(5 + i * 0.1); g.fillRect(way > 0 ? x + i : x - i - 2, y - half, 2, half * 2); }
    }
    g.globalAlpha = 1;
  }

  /** Paper lanterns let go from the hill, drifting up behind it. */
  private paintSkyLanterns(g: CanvasRenderingContext2D, mid: number, dark: number) {
    const near = clamp((mid - 6860) / 260);
    if (!near) return;
    for (let i = 0; i < 16; i++) {
      const deep = 0.16 + hash(i, 1, 95) * 0.2, high = this.h * 0.8, up = (this.tick * (0.1 + deep * 0.35) + hash(i, 2, 95) * high) % high, span = this.w + 80;
      const x = Math.round((((hash(i, 3, 95) * span - mid * deep + Math.sin(this.tick / 90 + i) * 5) % span) + span) % span - 40), y = Math.round(this.h * 0.74 - up);
      g.globalAlpha = near * clamp(up / 40) * clamp((high - up) / 50) * (0.75 + dark * 0.25);
      if (dark > 0.2) { const a = g.globalAlpha; g.globalAlpha = a * dark * 0.16; g.fillStyle = '#ffcf6b'; disc(g, x + 3, y + 5, 11); disc(g, x + 3, y + 5, 7); g.globalAlpha = a; }
      g.drawImage(this.aloft[i % this.aloft.length], x, y);
    }
    g.globalAlpha = 1;
  }

  private paintStrings(g: CanvasRenderingContext2D, cx: number, cy: number, lamps: number) {
    for (const [x0, x1, up] of MAP.strings) {
      if (x1 < cx || x0 > cx + this.w) continue;
      const a = groundAt(x0) - up, b = groundAt(x1) - up, sag = 9 + (x1 - x0) * 0.055;
      for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / (x1 - x0), y = Math.round(lerp(a, b, u) + 4 * sag * u * (1 - u)) - cy;
        g.fillStyle = '#3a3554'; g.fillRect(x - cx, y, 1, 1);
        const n = x - x0;
        if (n % 12 === 6) {
          const c = BULBS[((n / 12) | 0) % 4];
          g.fillStyle = c; g.fillRect(x - cx - 1, y + 1, 3, 3); g.fillStyle = '#fff'; g.fillRect(x - cx, y + 1, 1, 1);
          g.globalAlpha = lamps * 0.24; g.fillStyle = c; disc(g, x - cx, y + 2, 6); g.globalAlpha = 1;
        }
      }
    }
  }

  private paintShadow(g: CanvasRenderingContext2D, p: Player, cx: number, cy: number, broken: readonly number[]) {
    let y = floorAt(p.x);
    for (const [i, f] of PLATFORMS.entries()) if (!broken[i] && p.x > f.x && p.x < f.x + f.w && f.y >= p.y - 1 && f.y < y) y = f.y;
    if (y === Infinity) return;   // nothing below but the pit
    const r = Math.max(3, 9 - (y - p.y) / 14);
    g.fillStyle = segmentAt(p.x).ice ? '#3a66a2' : '#4f639c'; g.globalAlpha = 0.45;
    g.fillRect(Math.round(p.x - r) - cx, y - cy, Math.round(r * 2), 2); g.fillRect(Math.round(p.x - r + 2) - cx, y - cy - 1, Math.round(r * 2 - 4), 4);
    g.globalAlpha = 1;
  }

  private paintFlashes(out: CanvasRenderingContext2D, cx: number, cy: number) {
    for (const f of this.flashes) {
      if (f.kind === 'hoop') { if (f.age < 28 || f.age & 2) out.drawImage(this.effects.hoop, Math.round(f.x) - cx - 17, Math.round(f.y) - cy - 18 + (f.age < 6 ? 3 - (f.age >> 1) : 0)); continue; }
      const img = (f.kind === 'wave' ? this.effects.wave : this.effects.burst[f.power])[Math.min(2, f.age >> 2)];
      out.drawImage(img, Math.round(f.x) - cx - (img.width >> 1), Math.round(f.y) - cy - (f.kind === 'wave' ? img.height - 1 : img.height >> 1));
    }
  }

  private paintProjectile(out: CanvasRenderingContext2D, o: Projectile, cx: number, cy: number) {
    const x = Math.round(o.x) - cx, y = Math.round(o.y) - cy;
    if (o.kind === 'hat') {
      const img = this.effects.hat[Math.floor(o.age / 3) % 4], way = o.back ? -o.dir : o.dir;
      out.fillStyle = css(SNOW[0]);
      for (const [d, n] of [[-3, 9], [1, 13], [5, 7]]) out.fillRect(way > 0 ? x - 11 - n : x + 11, y + d, n, 1);
      out.drawImage(img, x - (img.width >> 1), y - (img.height >> 1));
      return;
    }
    if (o.kind === 'snow') {
      out.fillStyle = css(SNOW[0]);
      for (let k = 1; k <= 4; k++) out.fillRect(x - o.dir * (6 + k * 5), y - 2 + ((k * 5 + o.age) % 5), k < 3 ? 2 : 1, k < 3 ? 2 : 1);
      const img = this.effects.snowball[Math.floor(o.age / 5) & 1]; out.drawImage(img, x - 6, y - 6);
      return;
    }
    // sound rings trailing behind the word
    for (let k = 1; k <= 3; k++) {
      const r = 8 - k * 2, rx = x - o.dir * (18 + k * 6 + (Math.floor(o.age / 4) % 3));
      out.fillStyle = k % 2 ? '#b46cff' : '#ffffff';
      for (let j = -r; j <= r; j++) out.fillRect(rx - o.dir * Math.round((j * j) / (r * 1.6)), y + j, 1, 1);
    }
    const img = o.dir > 0 ? this.effects.huh.right : this.effects.huh.left;
    out.drawImage(img, x - (img.width >> 1), y - 9 + ((o.age >> 3) & 1));
  }

  /** In from the side, a hover at the top of every screen, then down onto the target, wherever that is. */
  private paintFalcon(out: CanvasRenderingContext2D, f: Falcon, target: Player | undefined, cx: number, cy: number) {
    const { flap, dive } = this.slots, { arrives, dives, strikes, leaves } = FALCONS, { w } = this;
    const side = f.slot % 2 ? 1 : -1, bob = Math.sin((this.tick + f.slot * 17) / 9) * 3;
    const hx = w / 2 + (f.slot - (f.of - 1) / 2) * Math.min(62, (w - 60) / f.of), hy = 58 + (f.slot % 2) * 12 + bob;
    let x = hx, y = hy, img = flap[Math.floor((this.tick + f.slot * 5) / 5) % 4][side < 0 ? 'right' : 'left'];
    if (f.age < arrives) {
      const u = 1 - f.age / arrives, e = u * u;
      x += side * e * (w / 2 + 60 + f.slot * 20); y -= e * 50;
    } else if (f.age >= dives && target) {
      // a short pull up, then faster and faster
      const u = clamp((f.age - dives) / (strikes - dives)), e = u * u * u, tx = f.x - cx, ty = f.y - cy - 16, ahead = tx >= x ? 'right' : 'left';
      if (f.age <= strikes) {
        x += (tx - x) * e; y += (ty - y) * e - Math.sin(u * Math.PI) * 12;
        img = dive[Math.abs(tx - hx) > 90 ? 1 : 0][ahead];
      } else { const go = f.age - strikes; x = tx + (ahead === 'right' ? 1 : -1) * go * 4; y = ty - go * go * 0.14; img = flap[Math.floor(this.tick / 3) % 4][ahead]; }
    } else if (f.age >= dives) { const go = (f.age - dives) / (leaves - dives); y -= go * go * 160; }
    out.drawImage(img, Math.round(x) - (img.width >> 1), Math.round(y) - (img.height >> 1));
  }

  /** The slot machine square: your own if you were drawn in, or Jewca's, which everyone sees. */
  private paintReels(out: CanvasRenderingContext2D, fighters: Player[]) {
    const p = fighters[this.me], buyer = fighters.find((f) => f.reel);
    if (p.spin) {
      const { share, time } = DEBT[p.owed];
      this.paintReel(out, SPIN.time - p.spin, SPIN.stop, p.owed, SPIN.time, 'Group buy', `Slowed ${Math.round((1 - share) * 100)}% for ${time / 60}s`, 'min');
    } else if (buyer) {
      this.paintReel(out, REEL.time - buyer.reel, REEL.stop, buyer.rolled, REEL.time, buyer === p ? 'Group buy' : `${buyer.character} group buy`, buyer.rolled === 1 ? '1 person gets drawn in' : `${buyer.rolled} people get drawn in`, 'max');
    }
  }

  private paintReel(out: CanvasRenderingContext2D, frame: number, stop: number, symbol: number, total: number, title: string, result: string, rare: 'max' | 'min') {
    const { panel } = this.slots, symbols = [...this.slots.symbols, rare === 'max' ? this.slots.maxWin : this.slots.minWin], t = this.tick, done = frame >= stop, hit = done && symbol === SYMBOLS, best = hit && rare === 'max', worst = hit && rare === 'min';
    // drops in from above, and lifts away at the end
    const drop = Math.max(0, 1 - frame / 8, 1 - (total - frame) / 6), x = Math.round((this.w - 84) / 2), y = 39 - Math.round(drop * drop * 130) + (worst && frame < stop + 18 ? ((t >> 1) & 1) * 2 - 1 : 0);
    if (best) for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8 + t / 40, near = 50, far = 62 + ((t >> 2) + k * 3) % 12;
      for (let r = near; r < far; r += 2) { out.fillStyle = k % 2 ? '#ffe08f' : '#f080dc'; out.fillRect(Math.round(x + 42 + Math.cos(a) * r), Math.round(y + 42 + Math.sin(a) * r), 2, 2); }
    }
    out.drawImage(panel[frame > 6 && frame < 26 ? 1 : 0], x, y);
    // the reel turns downwards
    const at = reelAt(frame, stop, symbol), whole = Math.floor(at), part = Math.round((at - whole) * REEL_H);
    out.save(); out.beginPath(); out.rect(x + REEL_X, y + REEL_Y, REEL_W, REEL_H); out.clip();
    for (const k of [0, 1]) out.drawImage(symbols[(whole + k) % SYMBOLS], x + REEL_X, y + REEL_Y + part - k * REEL_H);
    out.restore();
    for (let k = 0; k < 9; k++) { out.fillStyle = (k + (t >> (done ? 2 : 3))) % (done ? 2 : 3) ? '#8f5328' : worst ? '#ff5a4c' : '#ffe59a'; out.fillRect(x + 8 + k * 8, y + 17, 3, 3); }
    if (done && (t >> 2) & 1) { out.fillStyle = best ? '#ffb0ec' : worst ? '#ff5a4c' : '#ffe08f'; for (const [a, b, c, d] of [[-2, -2, 44, 2], [-2, 34, 44, 2], [-2, 0, 2, 34], [40, 0, 2, 34]]) out.fillRect(x + REEL_X + a, y + REEL_Y + b, c, d); }
    const mid = x + PANEL_W / 2 - 4;
    // the result takes the title's place, so nothing covers the racers
    drawText(out, best ? 'Max win! 5 people and 3s invincible' : worst ? `Min win! ${result}, then out` : done ? result : title, mid, y - 11, 1, best ? '#ffb0ec' : worst ? '#ff8a78' : done ? '#ffffff' : '#ffe08f');
  }

  /** For testing: blue where fighters can be hit, red where attacks land, green for what can be broken. */
  private paintBoxes(out: CanvasRenderingContext2D, { fighters, strikes, projectiles, storm, platforms: { broken } }: World, cx: number, cy: number) {
    const ice = PLATFORMS.flatMap((f, i) => (breakable(f) && !broken[i] ? platformBoxes(f) : []));
    const all = [...ice.map((box) => ({ box, c: '#2fe0a0' })), ...fighters.filter((f) => !f.gone).map((f) => ({ box: hurtBox(f), c: f.guard ? '#9a6cc8' : '#4aa8ff' })), ...strikes.map(({ box }) => ({ box, c: '#ff3b3b' })), ...projectiles.map((o) => ({ box: projectileBox(o), c: '#ff3b3b' })), ...storm.fires.map((f) => ({ box: fireBox(f), c: '#ff3b3b' }))];
    for (const { box: b, c } of all) {
      const x = Math.round(b.x) - cx, y = Math.round(b.y) - cy;
      out.fillStyle = c; out.globalAlpha = 0.3; out.fillRect(x, y, b.w, b.h); out.globalAlpha = 1;
      out.fillRect(x, y, b.w, 1); out.fillRect(x, y + b.h - 1, b.w, 1); out.fillRect(x, y, 1, b.h); out.fillRect(x + b.w - 1, y, 1, b.h);
    }
  }

  /** JP's arms, stretched like rubber from his shoulders to whoever he has hold of. They bow while loose and pull straight. */
  private paintArms(out: CanvasRenderingContext2D, p: Player, fighters: Player[], cx: number, cy: number, light: number) {
    const { hit, over } = ULT_FRAMES.sling, going = p.haul ? 1 : clamp((p.actionFrame - hit + 1) / (over - hit - 3)), { coat, scarf } = lookOf(p.character), { g: work } = this.work;
    // with nobody there they shoot out a little way and spring back
    const ends = p.grab.length ? p.grab.map((i) => fighters[i]) : [null, null], miss = going < 0.5 ? going * 2 : 2 - going * 2;
    ends.forEach((to, k) => {
      const x0 = p.x + (p.haul ? 4 : 2), y0 = p.y - 15 - k * 2, x1 = to ? to.x - 4 : p.x + 70, y1 = to ? to.y - 14 : p.y - 16 - k * 9, far = to ? going : miss;
      const ex = lerp(x0, x1, far), ey = lerp(y0, y1, far), n = Math.max(2, Math.ceil(Math.max(Math.abs(ex - x0), Math.abs(ey - y0)))), bow = p.haul ? 0 : (k ? -1 : 1) * (1 - far) * 14;
      const at = (i: number) => { const u = i / n; return [Math.round(lerp(x0, ex, u) - cx), Math.round(lerp(y0, ey, u) + bow * 4 * u * (1 - u) + (p.haul && n > 20 ? (((i >> 2) + this.tick) & 7 ? 0 : 1) : 0) - cy)]; };
      for (const [r, c] of [[5, OUTLINE], [3, coat[k ? 2 : 1]]] as const) { work.fillStyle = css(c); for (let i = 0; i <= n; i++) { const [x, y] = at(i); work.fillRect(x - (r >> 1), y - (r >> 1), r, r); } }
      work.fillStyle = css(coat[0]); for (let i = 0; i <= n; i += 6) { const [x, y] = at(i); work.fillRect(x, y - 1, 1, 3); }   // creases
      // a glove, open on the way and shut once it has hold
      const [x, y] = at(n);
      work.fillStyle = css(OUTLINE); work.fillRect(x - 4, y - 4, 9, 9); work.fillStyle = css(scarf[k ? 2 : 0]); work.fillRect(x - 3, y - 3, 7, 7); work.fillStyle = css(scarf[1]); work.fillRect(x - 3, y - 3, 5, 2);
      if (!p.haul) { work.fillStyle = css(OUTLINE); work.fillRect(x + 2, y - 1, 3, 1); work.fillRect(x + 2, y + 2, 3, 1); }
    });
    this.tint(work, this.lit.g, light);
    out.drawImage(this.lit.c, 0, 0); work.clearRect(0, 0, this.w, this.h);
  }

  /** How far Kai's phone reaches: rings of dots closing in on him, the way everyone near is drawn. */
  private paintPull(out: CanvasRenderingContext2D, p: Player, cx: number, cy: number) {
    const x = p.x - cx, y = p.y - cy - 14, fade = clamp(Math.min(p.phone, PHONE.time - p.phone) / 20);
    for (let k = 0; k < 3; k++) {
      const t = ((this.tick / 60 + k / 3) % 1), r = PHONE.reach * (1 - t * 0.8), dots = Math.round(r * 0.55);
      out.fillStyle = ['#3fa8e8', '#e85f96', '#9a6cc8'][k];
      for (let i = 0; i < dots; i++) { const a = ((i + k * 0.4) / dots) * Math.PI * 2; out.globalAlpha = fade * Math.min(1, t * 5) * (1 - t * 0.4); out.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * (PHONE.tall / PHONE.reach)), 2, r > 40 ? 2 : 1); }
    }
    out.globalAlpha = 1;
  }

  /** Rings of light that follow a racer's own shape, one whole-pixel step at a time. */
  private paintGlow(out: CanvasRenderingContext2D, art: HTMLCanvasElement, x: number, y: number, rings: readonly (readonly [size: number, colour: string, strength: number])[]) {
    const { c, g } = this.rim;
    for (const [n, colour, strength] of rings) {
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height);
      for (const [dx, dy] of [[n, 0], [-n, 0], [0, n], [0, -n], [n - 1, n - 1], [1 - n, n - 1], [n - 1, 1 - n], [1 - n, 1 - n]]) g.drawImage(art, 6 + dx, 6 + dy);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height);
      out.globalAlpha = strength; out.drawImage(c, x - 6, y - 6);
    }
    out.globalAlpha = 1;
  }

  private paintPlayer(out: CanvasRenderingContext2D, p: Player, view: View, cx: number, cy: number, light: number) {
    if (p.slow || p.debt || p.frozen) light = mix(light, 0x86b8ff, p.frozen ? 0.25 : 0.55);   // chilled while slowed
    if (p.mellow) light = mix(light, 0xa4dc9c, 0.45);
    if (p.burnt) light = mix(light, 0x3e4a70, 0.85 * clamp(p.burnt / 50));   // sooty
    const { effects } = this, px = Math.round(p.x) - cx, py = Math.round(p.y) - cy;
    const kind = ULTS[p.character]?.kind, timing = kind && ULT_FRAMES[kind];
    // flickers while changing, and again just before changing back
    const rhino = kind === 'rhino' && p.action === 'ult' && !p.rhino ? (p.actionFrame >> 2) & 1 : p.rhino && p.rhino < 45 ? (this.tick >> 2) & 1 : p.rhino;
    const hoops = kind === 'hoops' && p.action === 'ult' && !p.hoops ? (p.actionFrame >> 2) & 1 : p.hoops && p.hoops < 45 && p.action !== 'dunk' && p.action !== 'slam' ? (this.tick >> 2) & 1 : p.hoops;
    const skates = kind === 'skates' && p.action === 'ult' && !p.skates ? (p.actionFrame >> 2) & 1 : p.skates && p.skates < 45 ? (this.tick >> 2) & 1 : p.skates;
    const pulling = p.spin >= SPIN.time - SPIN.pull;   // drawn in, and still at the lever
    // Sienna celebrates with Jonathan at the finish, once she has caught him up
    const home = p.follows >= 0 && p.x > GOAL_X - 60 && this.shown[p.follows].finished && this.shown[p.follows].facing > 0 && Math.abs(p.vx) < 12 && p.grounded && !this.look;
    const pose: Pose = p.flying ? (p.vx ? 'dash' : 'rise') : p.finished || p.search || home ? 'cheer' : p.haul ? (p.grab.length ? 'dash' : 'hurt') : p.stun || p.frozen ? 'hurt' : p.action === 'throw' ? 'punch' : p.action === 'ult' ? (kind === 'pen' || kind === 'phone' || kind === 'skates' || (kind === 'sling' && p.actionFrame >= ULT_FRAMES.sling.hit) ? (Math.abs(p.vx) > 12 ? 'run' : 'idle') : kind === 'hoops' ? 'cheer' : kind === 'huh' || kind === 'rhino' || kind === 'falcons' || kind === 'buddy' ? 'shout' : kind !== 'slots' || (p.actionFrame > 6 && p.actionFrame < 26) ? 'punch' : 'idle') : pulling ? (p.spin > SPIN.time - 26 && p.spin < SPIN.time - 6 ? 'punch' : 'idle') : p.action === 'dunk' ? 'smash' : p.action === 'slam' ? 'land' : p.action !== 'none' ? p.action : p.dash ? 'dash' : !p.grounded ? (p.vy < 40 ? 'rise' : 'fall') : Math.abs(p.vx) > 12 ? 'run' : 'idle';
    const rate = pose === 'run' ? (p.rhino ? 3 : p.skates ? 8 : 5) : pose === 'cheer' ? 12 : 22;
    const glides = p.skates && pose === 'run' && !p.held.left && !p.held.right;   // carried along, not pushing
    const atSlots = pulling || (kind === 'slots' && p.action === 'ult');
    const at = glides ? 0 : atSlots && pose === 'punch' ? 1 : p.action === 'ult' && timing && (pose === 'punch' || pose === 'shout')
      ? (p.actionFrame < timing.hit ? 0 : pose === 'shout' || p.actionFrame < timing.over + 4 ? 1 : 2)
      : pose === 'punch' ? (p.actionFrame < PUNCH.hit ? 0 : p.actionFrame < PUNCH.over ? 1 : 2)
      : pose === 'charge' ? (p.grounded && Math.abs(p.vx) > 12 ? Math.floor(this.tick / 6) % FRAMES.charge : 0)
      : pose === 'smash' ? (p.action === 'dunk' || p.actionFrame < SMASH.windup ? 0 : 1) : Math.floor(this.tick / rate) % FRAMES[pose];
    const art = playerArt(p.character, rhino === p.rhino && hoops === p.hoops && skates === p.skates && !((kind === 'phone' || kind === 'sling') && (p.action === 'ult' || p.haul)) ? (view.outfit ? { ...p, outfit: view.outfit } : p) : { ...p, rhino, hoops, skates, phone: p.phone || Number(kind === 'phone' && p.actionFrame > 4), armless: kind === 'sling' && (p.haul > 0 || p.actionFrame >= ULT_FRAMES.sling.hit) })[pose][at][p.facing > 0 ? 'right' : 'left'];

    if (atSlots) {
      const img = this.slots.machine[pose === 'punch' ? 1 : 0][p.facing > 0 ? 'left' : 'right'];
      out.drawImage(img, px + p.facing * 25 - (img.width >> 1), py - img.height + 2);
    }

    // the star is bigger, so whatever goes round a racer moves out with him
    const grown = hoops ? STAR.size : 1, reach = hoops ? 8 : 0, tall = hoops ? 14 : 0;
    const { w, h } = this;
    const { g: work } = this.work;
    // scarf, outlined, behind the body
    const { scarf, dress } = lookOf(p.character);
    if (!hoops && !dress && view.outfit !== 'suit') for (const pass of [2, 0] as const) {
      view.tail.forEach((t, i) => {
        const r = pass ? 5 : 3;
        work.fillStyle = css(pass ? OUTLINE : scarf[i % 3 === 2 ? 2 : 0]);
        work.fillRect(Math.round(t.x - cx) - (r >> 1), Math.round(t.y - cy) - (r >> 1), r, r);
      });
    }
    this.tint(work, this.lit.g, light);
    out.drawImage(this.lit.c, 0, 0); work.clearRect(0, 0, w, h);
    if (p.stun) this.paintStars(out, px, py - tall, false);
    this.paintCoins(out, p, px, py, false);

    const blazing = onFire(p.streak) && !p.frozen, ax = px - (art.width >> 1), ay = py - (hoops ? STAR.foot : PLAYER_FOOT) + 1, beat = (this.tick >> 3) & 1;
    if (blazing) {
      const r = (hoops || rhino ? 52 : 36) + beat;
      out.globalCompositeOperation = 'lighter'; out.globalAlpha = 0.5; out.drawImage(this.warm, px - r, py - (hoops ? 26 : 15) - r, r * 2, r * 2); out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
      this.paintGlow(out, art, ax, ay, [[4 + beat, '#e0452a', 0.3], [3, '#ff7a1e', 0.5], [2, '#ffb03c', 0.75], [1, '#ffe59a', 0.95]]);
    } else if (p.burnt > 90) this.paintGlow(out, art, ax, ay, [[3, '#e0452a', 0.3 * clamp((p.burnt - 90) / 60)], [1, '#ff7a1e', 0.7 * clamp((p.burnt - 90) / 60)]]);
    const g = this.body.g;
    g.globalCompositeOperation = 'copy'; g.drawImage(art, 0, 0);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = css(light); g.fillRect(0, 0, art.width, art.height);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(art, 0, 0);
    // lit up from inside
    if (this.tick - view.zap < 26 && (this.tick >> 2) & 1) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.8; g.fillStyle = '#fff6b0'; g.fillRect(0, 0, art.width, art.height); g.globalAlpha = 1; }
    if (p.burnt) {
      // embers still glowing in the soot, going out one by one
      const left = clamp((p.burnt - 40) / 130);
      g.globalCompositeOperation = 'source-atop';
      for (let y = 0; y < art.height; y += 2) for (let x = 0; x < art.width; x += 2) {
        const ember = hash(x, y, 77);
        if (ember < left * 0.34 && hash(x, y, this.tick >> 3) > 0.25) { g.fillStyle = ember < 0.06 ? '#ffe08a' : ember < 0.17 ? '#ff9a3c' : '#e0452a'; g.fillRect(x + (y >> 1 & 1), y, 2, 1); }
      }
    }
    if (blazing) {
      // lit from inside, brightest at the feet, with heat running up through it
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#ff7a1e';
      for (let y = 0, foot = hoops ? STAR.foot : PLAYER_FOOT; y < art.height; y++) { const up = clamp((foot - y) / (hoops ? 46 : 30)); g.globalAlpha = 0.16 + Math.round((1 - up) * 4) * 0.09 + (((y + (this.tick >> 1)) % 14) < 3 ? 0.16 : 0); g.fillRect(0, y, art.width, 1); }
      g.globalAlpha = 1;
    }
    if (p.ghost && p.dash) {
      // gone thin, with paler copies left behind
      g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.5; g.fillStyle = '#7f86e8'; g.fillRect(0, 0, art.width, art.height); g.globalAlpha = 1;
      for (const n of [3, 2, 1]) { out.globalAlpha = 0.62 - n * 0.14; out.drawImage(this.body.c, px - (art.width >> 1) - p.facing * n * 11, py - (hoops ? STAR.foot : PLAYER_FOOT) + 1); }
      out.globalAlpha = 0.8;
    }
    out.drawImage(this.body.c, px - (art.width >> 1), py - (hoops ? STAR.foot : PLAYER_FOOT) + 1);
    out.globalAlpha = 1;

    if (pose === 'punch' && at === 1 && p.action === 'punch') out.drawImage(effects.swoosh[p.power][p.facing > 0 ? 'right' : 'left'], p.facing > 0 ? px + 11 + reach : px - 27 - reach, py - (hoops ? 30 : 23));
    if (kind === 'scissors' && p.action === 'ult') {
      // held back open, then snipping
      const shut = at === 1 && (p.actionFrame >> 1) & 1, img = effects.scissors[shut || at === 2 ? 1 : 0][p.facing > 0 ? 'right' : 'left'], [ahead, up] = FIST.punch[at];
      out.drawImage(img, p.facing > 0 ? px + ahead - 5 : px - ahead + 5 - img.width, py - up - 9);
    }
    if (hoops) {
      // dribbling on the ground, in hand for everything else
      const f = p.frame % HOOPS.dribble, fist = FIST.punch[pose === 'punch' ? at : 0], held: Partial<Record<Pose, [number, number]>> = { rise: [12, 34], fall: [15, 34], cheer: [0, 50], charge: [-12, 21], punch: [fist[0] * grown + 4, fist[1] * grown], dash: [-10, 14], hurt: [14, 30], smash: [10, 52], land: [15, 9] };
      const [ahead, up] = held[pose] ?? [17, 7 + Math.round(12 * Math.abs(Math.cos((f / HOOPS.dribble) * Math.PI)))];
      out.drawImage(effects.ball[(this.tick >> 3) & 1], Math.round(px + ahead * p.facing) - 7, Math.round(py - up) - 7);
    }
    if ((p.puff || p.pen || (kind === 'pen' && p.action === 'ult')) && !p.stun) {
      // the pen, in the corner of the mouth: pink band, tip lit on each draw
      const f = p.facing, lean = pose === 'run' || pose === 'charge' ? 2 : pose === 'dash' ? 5 : 0, x = px + (6 + lean) * f, y = py - 20 - tall, on = p.action === 'ult' || (p.puff ? this.tick % 30 >= 12 : (this.tick >> 4) & 1);
      const bar = (from: number, n: number, dy: number, high: number, c: string) => { out.fillStyle = c; out.fillRect(f > 0 ? x + from : x - from - n + 1, y + dy, n, high); };
      bar(0, 11, -1, 4, css(OUTLINE)); bar(0, 2, 0, 2, '#d8e4fa'); bar(2, 5, 0, 2, '#5b4a78'); bar(4, 1, 0, 2, '#ff8ab4'); bar(7, 3, 0, 2, on ? '#9df07a' : '#3c6e40');
      if (on) bar(8, 1, 0, 1, '#ffffff');
    }
    if (p.phone) {
      // a new video every second, sliding up as he swipes, and its light on everything near
      const [ahead, up] = phoneAt(pose, at), x = px + ahead * p.facing, y = py - up, n = Math.floor(p.phone / 60), fresh = 60 - (p.phone % 60), slide = Math.min(6, fresh), left = p.facing > 0 ? x - 2 : x;
      const show = (k: number, from: number, rows: number) => { for (let j = 0; j < rows; j++) { out.fillStyle = VIDEOS[((k % 5) + 5) % 5][((j + from) >> 1) % 3]; out.fillRect(left, y - 3 + j + (from ? 0 : 6 - rows), 3, 1); } };
      if (slide < 6) show(n + 1, slide, 6 - slide);
      show(n, 0, slide);
      if ((this.tick >> 2) & 1) { out.fillStyle = '#ffffff'; out.fillRect(left + 1, y - 1 + (n & 1), 1, 1); }
      const r = 24 + ((this.tick >> 3) & 1);
      out.globalCompositeOperation = 'lighter'; out.globalAlpha = 0.55; out.drawImage(this.cold, x - r, y - r, r * 2, r * 2); out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
    }
    if (p.stare && !p.stun) {
      // two wide eyes over their head, fixed on it
      const y = py - 43 - tall - ((this.tick >> 4) & 1);
      for (const x of [px - 7, px + 1]) {
        out.fillStyle = css(OUTLINE); out.fillRect(x, y - 1, 6, 8); out.fillRect(x - 1, y, 8, 6);
        out.fillStyle = '#ffffff'; out.fillRect(x + 1, y, 4, 6); out.fillRect(x, y + 1, 6, 4);
        out.fillStyle = '#3f78c8'; out.fillRect(p.stare > 0 ? x + 3 : x + 1, y + 2, 2, 3); out.fillStyle = css(OUTLINE); out.fillRect(p.stare > 0 ? x + 4 : x + 1, y + 2, 1, 2);
      }
    }
    const power = fistPower(p);
    if (power && (pose === 'charge' || pose === 'punch')) {
      const [ahead, up] = FIST[pose][pose === 'punch' ? at : 0], shake = power === 2 && pose === 'charge' ? (this.tick >> 1) & 1 : 0;
      const x = px + Math.round(ahead * grown) * p.facing + (p.facing < 0 ? -1 : 0) + shake, y = py - Math.round(up * grown) + 1;
      const since = p.actionFrame - (power === 2 ? CHARGE.purple : CHARGE.red);
      const img = effects.fist[power][pose === 'punch' || (this.tick >> 3) & 1 ? 1 : 0];
      if (pose === 'charge') {
        // a flash on reaching a stage, then sparks drawn in to the fist
        if (since < 8) { const b = effects.burst[power][since < 4 ? 1 : 0]; out.drawImage(b, x - (b.width >> 1), y - (b.height >> 1)); }
        for (let i = 0; i < 3 + power * 2; i++) {
          const t = ((this.tick / 22 + i * 0.37) % 1), a = i * 2.4 + Math.floor(this.tick / 22 + i * 0.37), d = (1 - t) * (9 + power * 3) + 3;
          out.fillStyle = css(effects.sparks[power][1 + (i % 3)]); out.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), 1, 1);
        }
      }
      out.drawImage(img, x - (img.width >> 1), y - (img.height >> 1));
    }
    if (pose === 'smash' && at === 1) for (const [x, y, n] of [[-9, 34, 12], [0, 44, 14], [8, 36, 10]]) { out.fillStyle = css(SNOW[0]); out.fillRect(px + x, py - y, 1, n); out.fillStyle = css(SNOW[4]); out.fillRect(px + x + 1, py - y + 2, 1, n - 2); }
    if (pose === 'dash') for (const [y, n] of [[25, 12], [16, 18], [7, 14]]) {
      const x = p.facing > 0 ? px - 14 - reach - n : px + 14 + reach, off = (DASH.frames - p.dash) * p.facing;
      out.fillStyle = css(SNOW[0]); out.fillRect(x - off, py - Math.round(y * grown), n, 1); out.fillStyle = css(SNOW[4]); out.fillRect(x - off, py - Math.round(y * grown) + 1, n - 4, 1);
    }
    if (p.snow && !p.snowWait && !hoops && !rhino && !p.stun && !p.frozen && (pose === 'idle' || pose === 'run')) {
      // one ready in the hand
      const x = px + (pose === 'run' ? 9 : 7) * p.facing - 2, y = py - 13;
      out.fillStyle = '#3a66a2'; out.fillRect(x - 1, y, 7, 5); out.fillRect(x, y - 1, 5, 7); out.fillStyle = '#d8e4fa'; out.fillRect(x, y, 5, 5); out.fillStyle = '#ffffff'; out.fillRect(x, y, 3, 3);
    }
    if (p.frozen) {
      // shivers just before it breaks
      const img = effects.ice[hoops ? 'big' : 'small'], shake = p.frozen < 40 ? ((this.tick >> 1) & 1) * 2 - 1 : 0;
      out.drawImage(img, px - (img.width >> 1) + shake, py - img.height + 3);
    }
    if (p.stun) this.paintStars(out, px, py - tall, true);
    this.paintCoins(out, p, px, py, true);
    if (p.shield) this.paintShield(out, p, px, py);
    if (p.confused) for (let i = 0; i < 3; i++) {
      const a = this.tick / 13 + i * 2.1, near = Math.sin(a) > 0;
      drawText(out, '?', px + Math.round(Math.cos(a) * 14), py - tall - 48 + Math.round(Math.sin(a) * 4) + ((this.tick >> 3) + i & 1), 1, near ? '#e6c8ff' : '#b46cff');
    }
    if (p.buys && !p.finished) drawText(out, `x${p.buys}`, px, py - (p.stun || p.confused ? 62 : 49) - ((this.tick >> 3) & 1), 1, '#ffe08f');
    if (p.debt) {
      const { time } = DEBT[p.owed], y = py - tall - (p.stun || p.confused ? 60 : 46) - (p.bleed ? 8 : 0);
      out.fillStyle = css(OUTLINE); out.fillRect(px - 11, y - 1, 22, 4);
      out.fillStyle = p.owed === SYMBOLS ? ((this.tick >> 3) & 1 ? '#ff8a78' : '#d0413c') : '#f5bd3f'; out.fillRect(px - 10, y, Math.ceil((p.debt / time) * 20), 2);
    }
    if (stinks(p)) this.paintFlies(out, px - p.facing * 5, py - 11, p.x & 7);
    if (p.browse) {
      const y = py - 42 - tall;
      out.fillStyle = css(OUTLINE); out.fillRect(px - 11, y - 1, 22, 4); out.fillStyle = '#7be05c'; out.fillRect(px - 10, y, Math.ceil((p.browse / SERVE) * 20), 2);
    }
    if (p.bleed) {
      // time left in red, and how close standing still is to healing in green
      const y = py - tall - (p.stun || p.confused ? 60 : 46), n = Math.ceil((p.bleed / BLEED.time) * 20), low = p.bleed < 180 && (this.tick >> 3) & 1;
      out.fillStyle = css(OUTLINE); out.fillRect(px - 11, y - 1, 22, p.still ? 7 : 4);
      out.fillStyle = low ? '#ffffff' : '#d0413c'; out.fillRect(px - 10, y, n, 2);
      if (p.still) { out.fillStyle = '#86c264'; out.fillRect(px - 10, y + 3, Math.round((p.still / BLEED.heal) * 20), 2); }
    }
  }

  /** Jewca's coins: one for each person who can still be drawn in. */
  private paintCoins(out: CanvasRenderingContext2D, p: Player, px: number, py: number, near: boolean) {
    if (p.finished) return;
    for (let i = 0; i < p.buys; i++) {
      const a = this.tick / 20 + (i * Math.PI * 2) / p.buys, s = Math.sin(a), img = this.slots.coin[(Math.floor(this.tick / 6) + i) % 4];
      if (s >= 0 === near) out.drawImage(img, Math.round(px + Math.cos(a) * 21) - 6, Math.round(py - 17 + s * 7) - 6);
    }
  }

  /** The max win's shield: a turning ring of gold and pink, blinking when nearly gone. */
  private paintShield(out: CanvasRenderingContext2D, p: Player, px: number, py: number) {
    if (p.shield < SHIELD / 4 && (this.tick >> 2) & 1) return;
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18 + this.tick / 30;
      const x = Math.round(px + Math.cos(a) * 18), y = Math.round(py - 17 + Math.sin(a) * 23);
      out.fillStyle = i % 6 < 3 ? '#cd8a2c' : '#8a48d8'; out.fillRect(x, y + 1, 3, 2);
      out.fillStyle = i % 6 < 3 ? '#ffd257' : '#f080dc'; out.fillRect(x, y, 3, 2);
    }
  }

  /** Stars circling a dazed head. The far half is drawn before the body, the near half after. */
  private paintStars(out: CanvasRenderingContext2D, px: number, py: number, near: boolean) {
    for (let i = 0; i < 4; i++) {
      const a = this.tick / 8 + (i * Math.PI) / 2, s = Math.sin(a);
      if (s >= 0 === near) out.drawImage(this.effects.star, px - 2 + Math.round(Math.cos(a) * 14), py - 38 + Math.round(s * 4));
    }
  }

  /** How long until the ultimate is ready. */
  private paintUltimate(out: CanvasRenderingContext2D, p: Player, touch: boolean) {
    const u = ULTS[p.character];
    if (!u) return;
    // while a long one is going, the bar shows what is left of it
    const busy = p.rhino / RHINO.time || p.hoops / HOOPS.time || p.pen / PEN.time || p.phone / PHONE.time || p.skates / SKATES.time || p.buddy / BUDDY.time || (p.buys && p.buyTime / BUY.time);
    const full = 34, n = Math.round(full * (busy || 1 - p.ultWait / u.cooldown)), ready = !p.ultWait && !busy;
    out.fillStyle = '#2a2140'; out.fillRect(10, 20, full + 4, 7);
    out.fillStyle = '#4f639c'; out.fillRect(12, 22, full, 3);
    out.fillStyle = ready ? ((this.tick >> 4) & 1 ? '#ffe08f' : '#f5bd3f') : busy ? '#ea6350' : '#b46cff'; out.fillRect(12, 22, n, 3);
    drawText(out, touch ? 'Star' : 'Shift', 12 + full / 2, 10, 1, ready ? '#ffe08f' : '#b4c8ee');
  }

  private paintOfficer(out: CanvasRenderingContext2D, pose: Pose, n: number, way: 'left' | 'right', x: number, y: number, cx: number, cy: number) {
    out.drawImage(playerArt('Officer')[pose][n % FRAMES[pose]][way], Math.round(x) - cx - (PLAYER_W >> 1), Math.round(y) - cy - PLAYER_FOOT);
  }

  /** Border patrol: runs in from ahead, then pats high, middle and low until the time is up. */
  private paintPatrol(out: CanvasRenderingContext2D, p: Player, cx: number, cy: number) {
    const age = BANDITS.search - p.search, px = Math.round(p.x) - cx, py = Math.round(p.y) - cy, tall = p.hoops ? 20 : 0;
    const at = beside(p, this.broken), way = at.side > 0 ? 'left' : 'right';
    if (age < 32) {
      // along the road, then a hop up to whatever they are standing on
      const x = at.x + at.side * (32 - age) * 3, road = groundAt(x), hop = clamp((age - 12) / 20), high = p.y < groundAt(p.x) - 4 || road !== p.y;
      const y = high ? road + (p.y - road) * hop - Math.sin(hop * Math.PI) * 16 : p.y;
      this.paintOfficer(out, high && hop > 0 ? 'rise' : 'run', Math.floor(age / 4), way, x, y, cx, cy);
    } else {
      const beat = Math.floor((age - 32) / 12), touch = (age - 32) % 12 < 6;
      this.paintOfficer(out, touch ? 'punch' : 'idle', 2, way, at.x, at.y, cx, cy);
      if (touch) { const y = py - [19, 13, 6][beat % 3]; out.fillStyle = '#ffffff'; for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) out.fillRect(px + 4 * at.side + a, y + b, 2, 1); }
    }
    const y = py - 44 - tall;
    out.fillStyle = css(OUTLINE); out.fillRect(px - 11, y - 1, 22, 4);
    out.fillStyle = (this.tick >> 3) & 1 ? '#ff5a4a' : '#5c9cff'; out.fillRect(px - 10, y, Math.ceil((p.search / BANDITS.search) * 20), 2);
  }

  /** Two flies going round and round. */
  private paintFlies(out: CanvasRenderingContext2D, x: number, y: number, turn: number) {
    for (const k of [0, 1]) {
      const a = this.tick / (6 + k * 2) + k * 2.6 + turn, fx = x + Math.round(Math.cos(a) * (9 + k * 3)), fy = y + Math.round(Math.sin(a * 1.7) * 7) - k * 4;
      out.fillStyle = css(OUTLINE); out.fillRect(fx, fy, 2, 1);
      if ((this.tick >> 1) + k & 1) { out.fillStyle = '#d8e4fa'; out.fillRect(fx, fy - 1, 1, 1); }
    }
  }

  /** The pile for this many last places in a row, standing on y, with its flies and fumes. */
  private paintPile(out: CanvasRenderingContext2D, losses: number, x: number, y: number) {
    const { piles, fumes } = this.effects.stink, img = piles[Math.min(3, losses) - 1];
    for (const k of [0, 1]) { const age = (this.tick + k * 26) % 52; out.globalAlpha = clamp((52 - age) / 30) * 0.85; const d = fumes[Math.min(2, age >> 4)]; out.drawImage(d, Math.round(x - 5 + k * 9 + Math.sin(age / 7 + k * 2) * 2 - d.width / 2), Math.round(y - img.height * 0.6 - age * 0.3 - d.height / 2)); }
    out.globalAlpha = 1;
    out.drawImage(img, x - (img.width >> 1), y - img.height);
    this.paintFlies(out, x, y - (img.height >> 1), 0);
  }

  /** What has been bought, and how long it lasts. */
  private paintGoods(out: CanvasRenderingContext2D, p: Player, { seed, shut, storm }: World) {
    let y = 32;
    for (const [good, left, colour] of [['jump', p.boost / BOOST.time, '#7be05c'], ['ghost', p.ghost / GHOST.time, '#c4d2fa']] as const) {
      if (!left) continue;
      if (left > 0.2 || (this.tick >> 3) & 1) out.drawImage(this.effects.goods[good], 9, y - 3);
      out.fillStyle = '#2a2140'; out.fillRect(23, y, 25, 7); out.fillStyle = '#4f639c'; out.fillRect(25, y + 2, 21, 3); out.fillStyle = colour; out.fillRect(25, y + 2, Math.ceil(left * 21), 3);
      y += 14;
    }
    if (p.snow) {
      // for good, so the bar shows the next snowball instead. Put away while a star or a rhino
      const away = p.hoops || p.rhino, ready = !p.snowWait && !away;
      if (away) out.globalAlpha = 0.4;
      out.drawImage(this.effects.goods.snow, 8, y - 3);
      out.fillStyle = '#2a2140'; out.fillRect(23, y, 25, 7); out.fillStyle = '#4f639c'; out.fillRect(25, y + 2, 21, 3);
      out.fillStyle = ready && (this.tick >> 4) & 1 ? '#ffffff' : '#98d6f0'; out.fillRect(25, y + 2, Math.round((1 - p.snowWait / SNOWBALL.wait) * 21), 3);
      out.globalAlpha = 1;
      y += 14;
    }
    if (p.checks) {
      // one light for each search still to come
      out.drawImage(this.effects.goods.police, 8, y - 3);
      for (let i = 0; i < p.checks; i++) { out.fillStyle = '#2a2140'; out.fillRect(23 + i * 10, y, 8, 7); out.fillStyle = ((this.tick >> 4) + i) & 1 ? '#ff5a4a' : '#5c9cff'; out.fillRect(25 + i * 10, y + 2, 4, 3); }
    }
    if (p.search) {
      drawText(out, 'Border patrol!', this.w / 2, this.h - 46, 2, '#cfe0ff');
      drawText(out, p.checks ? 'One more border to go' : 'Then you are free to go', this.w / 2, this.h - 26);
      return;
    }
    if (p.haul && !p.grab.length) { drawText(out, 'JP grabbed you!', this.w / 2, this.h - 46, 2, '#e2f08a'); return; }
    if (this.tick - this.missed < 70 && ULTS[p.character]?.kind === 'sling') { drawText(out, 'Nobody ahead to grab', this.w / 2, this.h - 46); return; }
    if (p.stare) { drawText(out, "You can't look away!", this.w / 2, this.h - 46, 2, '#a8e4ff'); return; }
    if (p.burnt && p.stun) { drawText(out, 'You got burnt!', this.w / 2, this.h - 46, 2, '#ffb95c'); return; }
    const age = this.bought ? this.tick - this.bought.at : 999, shop = shopAt(p, seed);
    if (age < (this.bought?.good === 'police' ? 170 : 100)) { out.globalAlpha = clamp(((this.bought!.good === 'police' ? 170 : 100) - age) / 25); drawText(out, `${GOODS[this.bought!.good].name}!`, this.w / 2, this.h - 46, 2, this.bought!.good === 'jump' ? '#c8ffa0' : this.bought!.good === 'police' ? '#ff8a7a' : '#c4d2fa');
      const more = this.bought!.good === 'snow' ? 'Tap punch to throw' : this.bought!.good === 'police' ? (p.checks > 1 ? `Border patrol at the next ${p.checks} borders` : p.checks ? 'Border patrol at the next border' : 'No power-up for you') : '';
      if (more) drawText(out, more, this.w / 2, this.h - 26);
      out.globalAlpha = 1; }
    else if (this.tick - this.refused < 110) { drawText(out, 'You stink!', this.w / 2, this.h - 46, 2, '#d4ee7c'); drawText(out, 'No service for you', this.w / 2, this.h - 26); }
    else if (shop >= 0) drawText(out, storm.lost.includes(shop) ? 'Nobody left to serve you' : p.denied.includes(shop) ? 'Not with that smell' : p.served.includes(shop) ? 'You have been served' : shut[shop] ? `Opens in ${Math.ceil(shut[shop] / 60)}: wait here` : `${GOODS[SHOPS[shop].sells].name}: stand still`, this.w / 2, this.h - 40);
  }

  /** Behind the bars and in the band, and the man selling chicken and rice. They look up when this screen's racer is near. */
  private paintExtras(out: CanvasRenderingContext2D, me: Player, cx: number, cy: number, light: number) {
    const { g: work } = this.work, t = this.tick; let any = false;
    for (const { x, skin, behind, dances } of MAP.extras) {
      const sx = x - cx, road = groundAt(x) - cy, y = road - (behind ? behind - 12 : 0), near = Math.abs(me.x - x) < 90, way = me.x < x ? 'left' : 'right';
      if (sx < -80 || sx > this.w + 80) continue;
      const pose = dances ? ((t + x) % 200 < 120 ? 'run' : 'cheer') : near ? 'cheer' : 'idle', beat = Math.floor((t + x) / (dances ? 9 : near ? 12 : 26));
      any = true; work.save(); work.beginPath(); work.rect(0, 0, this.w, behind ? road - behind : this.h); work.clip();
      work.drawImage(playerArt(skin)[pose][beat % FRAMES[pose]][dances ? ((t + x) % 260 < 130 ? 'left' : 'right') : way], sx - (PLAYER_W >> 1), y - PLAYER_FOOT); work.restore();
    }
    if (!any) return;
    this.tint(work, this.lit.g, light); out.drawImage(this.lit.c, 0, 0); work.clearRect(0, 0, this.w, this.h);
    for (const { x, skin, behind } of MAP.extras) if (skin === 'Vendor' && !behind && Math.abs(me.x - x) < 90) drawText(out, 'Arroz con pollo!', x - cx, groundAt(x) - cy - 46 - ((t >> 4) & 1), 1, '#ffe08f');
  }

  /** RIVALS: the stand that turns the dummies into opponents, and how much of the second has been stood there. */
  private paintBotStand(out: CanvasRenderingContext2D, world: World, cx: number, cy: number, light: number) {
    const r = rivalry(world), x = STAND.x - cx, y = groundAt(STAND.x) - cy, { g: work } = this.work;
    if (!r || x < -50 || x > this.w + 50) return;
    work.drawImage(this.botStands[Number(MAP.tropical)], x - (STAND_ART.w >> 1), y - STAND_ART.base);
    this.tint(work, this.lit.g, light); out.drawImage(this.lit.c, 0, 0); work.clearRect(0, 0, this.w, this.h);
    if (r.on || !r.stood) return;
    out.fillStyle = css(OUTLINE); out.fillRect(x - 17, y - 68, 34, 6); out.fillStyle = '#ffe08f'; out.fillRect(x - 16, y - 67, Math.round(32 * r.stood / STAND.hold), 4);
  }

  /** Specks of gold in the warm air: dust and pollen by day, fireflies by night. */
  private paintMotes(out: CanvasRenderingContext2D, mid: number, t: number, mood: Mood) {
    const { w, h } = this;
    for (const [i, f] of this.flakes.slice(0, 34).entries()) {
      const x = Math.floor((((f.x + Math.sin(t / 70 + i) * 16 - mid * f.z) % w) + w) % w), y = Math.floor((((f.y + Math.sin(t / 53 + i * 2) * 12 - t * 0.06 * f.z - this.camY * f.z) % h) + h) % h), on = 0.5 + 0.5 * Math.sin(t / 26 + i * 2.4);
      if (indoors(x + this.camX)) continue;
      out.globalAlpha = on * (0.35 + mood.stars * 0.5); out.fillStyle = mood.stars > 0.5 ? '#e4ff8a' : '#fff6cc'; out.fillRect(x, y, f.z > 1.1 ? 2 : 1, f.z > 1.1 ? 2 : 1);
      if (mood.stars > 0.5) { out.globalAlpha *= 0.16; disc(out, x, y, 5); }
    }
    out.globalAlpha = 1;
  }

  private paintSnowfall(out: CanvasRenderingContext2D, mid: number, t: number, heavy: boolean) {
    const { w, h } = this;
    out.fillStyle = '#ffffff';
    // a proper snowfall is three times as thick, and driven by the wind
    for (let n = 0; n < (heavy ? 3 : 1); n++) for (const f of this.flakes) {
      const x = f.x + Math.sin(t / 50 + f.s * 9) * 7 - t * (heavy ? 0.95 : 0.12) * f.z - mid * f.z + n * 317, y = f.y + t * (heavy ? 1.05 : 0.42) * f.z - this.camY * f.z + n * 211;
      const s = f.z > (heavy ? 0.95 : 1.25) ? 2 : 1;
      out.globalAlpha = 0.5 + f.z * 0.32;
      out.fillRect(Math.floor(((x % w) + w) % w), Math.floor(((y % h) + h) % h), s, s);
    }
    out.globalAlpha = 1;
  }

  /** After a race in the rain he is asleep by the steps until the winner's name wakes him. */
  private dogs(world: World, { finale, choosing }: Hud): Dog[] {
    if (choosing || !dogWeather(world.sky)) return [];
    if (!finale) return dogsNow(world);
    const awake = finale.age >= ANNOUNCED;
    if (awake && !this.woofs.has(MAP.dog)) this.woofs.set(MAP.dog, this.tick);
    return [{ x: MAP.dog, pose: awake ? 'sit' : 'sleep' }];
  }

  /** Slanting streaks, and drops bouncing off the road. */
  private paintRain(out: CanvasRenderingContext2D, mid: number, t: number, storm: boolean, cy: number) {
    const { w, h } = this, lean = storm ? 0.55 : 0.25;
    out.fillStyle = '#b8cdf4';
    for (let n = 0; n < (storm ? 3 : 2); n++) for (const f of this.flakes) {
      const long = Math.round(5 + f.z * 4), y = (((f.y + n * 211 + t * (6 + f.z * 3) - this.camY * f.z) % (h + 20)) + h + 20) % (h + 20) - 10;
      const x = (((f.x + n * 317 - t * (6 + f.z * 3) * lean - mid * f.z) % w) + w) % w;
      if (indoors(x + this.camX)) continue;
      out.globalAlpha = 0.22 + f.z * 0.2;
      for (let j = 0; j < long; j += 2) out.fillRect(Math.floor(x - j * lean), Math.floor(y + j), 1, 2);
    }
    out.fillStyle = '#dbe6fc'; out.globalAlpha = 0.7;
    for (let i = 0; i < (storm ? 34 : 20); i++) {
      const life = (t + i * 7) % 14, k = Math.floor((t + i * 7) / 14), x = Math.floor(hash(i, k, 90) * w), g = floorAt(x + this.camX);
      if (g === Infinity) continue;
      if (indoors(x + this.camX)) continue;
      const y = Math.round(g) - cy + Math.floor(hash(i, k, 91) * 12), up = life < 7 ? life >> 1 : (14 - life) >> 1;
      out.fillRect(x - 1 - (life >> 2), y - up, 1, 1); out.fillRect(x + 1 + (life >> 2), y - up, 1, 1); if (life < 4) out.fillRect(x, y, 1, 1);
    }
    out.globalAlpha = 1;
  }

  /** What Plax has frozen, on the road or on platforms: thinner towards both ends, and thinner on platforms so their outline still shows. */
  private paintFrozen(g: CanvasRenderingContext2D, ice: Sheet[], road: boolean, cx: number, cy: number) {
    for (const [on, from, to] of ice) {
      if (on >= PLATFORMS.length !== road || to < cx || from > cx + this.w) continue;
      const s = SURFACES[on], img = this.frozen[on] ??= icePatch(s.w + 24, s.x), skip = road ? 0 : 4, y = s.y - (road ? 3 : 0) - cy, full = road ? img.height : 6;
      const slice = (a: number, b: number, deep: number) => { if (b > a) g.drawImage(img, a - s.x + 12, skip, b - a, deep, a - cx, y, b - a, deep); };
      const ends = Math.min(4, (to - from) >> 2);
      for (let k = 0; k < ends; k++) { const deep = Math.min(full, 5 + k * 2); slice(from + k * 2, from + k * 2 + 2, deep); slice(to - k * 2 - 2, to - k * 2, deep); }
      slice(from + ends * 2, to - ends * 2, full);
    }
  }

  /** Ice on the road in this race, painted the first time it is seen. */
  private iceSheets(seed: number) {
    if (this.ice.seed !== seed) this.ice = { seed, sheets: icePatches(seed).map(({ x, w }) => ({ img: icePatch(w, x), x, y: groundAt(x) - 3 })) };
    return this.ice.sheets;
  }

  /** From the clouds down to x, y, jagged, with a fork or two. Thin ones are far away. */
  private paintBolt(out: CanvasRenderingContext2D, b: Bolt, x: number, y: number, thick: number) {
    const age = b.age - LIGHTNING.warn;
    if (age < 0) {
      if (b.kind === 'far') return;
      // crackling round whatever it is after
      out.fillStyle = (this.tick >> 1) & 1 ? '#fff6b0' : '#c8b8ff';
      for (let k = 0; k < 3; k++) { let px = x + Math.round((hash(k, this.tick >> 2, b.id) - 0.5) * 30), py = y - 6 - Math.round(hash(k, this.tick >> 2, b.id + 9) * 28); for (let j = 0; j < 4; j++) { out.fillRect(px, py, 2, 1); px += hash(j, k, this.tick >> 2) > 0.5 ? 2 : -2; py += 2; } }
      drawText(out, '!', x, y - 58 - ((this.tick >> 3) & 1), 2, '#fff6b0');
      return;
    }
    if (age > 16) return;
    const draw = (x0: number, y0: number, x1: number, y1: number, wide: number, id: number) => {
      const n = Math.max(2, Math.round((y1 - y0) / 13)); let px = x0, py = y0;
      for (let i = 1; i <= n; i++) {
        const u = i / n, nx = i === n ? x1 : lerp(x0, x1, u) + (hash(i, id, b.id) - 0.5) * 26, ny = lerp(y0, y1, u), steps = Math.ceil(Math.max(Math.abs(nx - px), ny - py));
        for (const [extra, c, a] of [[2, '#8f86f0', 0.55], [0, '#ffffff', 1]] as const) { out.fillStyle = c; out.globalAlpha = a * clamp((17 - age) / 9); for (let k = 0; k <= steps; k++) out.fillRect(Math.round(lerp(px, nx, k / steps)) - ((wide + extra) >> 1), Math.round(lerp(py, ny, k / steps)), wide + extra, 2); }
        if (thick > 1 && wide > 1 && (i === 3 || i === 6) && i < n - 1) draw(nx, ny, nx + (hash(i, 5, b.id) > 0.5 ? 34 : -34), ny + 38, 1, i + 20);
        px = nx; py = ny;
      }
    };
    draw(x + (hash(1, 2, b.id) - 0.5) * 70, -4, x, y, thick, 0);
    out.globalAlpha = 1;
  }

  /** The thing itself on fire, behind the racers: flames all the way up a tree. */
  private paintBlaze(out: CanvasRenderingContext2D, f: Fire, cx: number, cy: number) {
    const x = Math.round(f.x) - cx, y = Math.round(f.y) - cy, grow = clamp(Math.min((FIRE.time - f.left) / 30, f.left / 40)), { blaze, crown } = this.effects;
    if (x < -90 || x > this.w + 90) return;
    const thing = f.y === groundAt(f.x) ? this.solid.find((o) => o.x === f.x) : undefined, tall = thing ? Math.min(150, thing.s.oy) : 20;
    for (let up = Math.round((tall - 34) * grow), k = 0; up > (tall > 60 ? 38 : 8); up -= 17, k++) {   // a tree burns above head height, so the deadly part at its foot stays clear to see
      const img = (tall > 60 ? crown : blaze)[((this.tick >> 2) + k * 2) % 6], side = tall > 60 ? Math.round((tall - up) * 0.2) : 0;
      for (const s of side > 9 ? [-1, 1] : [0]) out.drawImage(img, x - (img.width >> 1) + s * side, y - up - img.height + 8);
    }
    out.globalCompositeOperation = 'lighter'; out.globalAlpha = 0.55 * grow;
    const r = 70 + Math.round(Math.sin(this.tick / 5) * 3); out.drawImage(this.warm, x - r, y - 30 - r, r * 2, r * 2);
    out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
  }

  /** The part that burns people, in front of everyone: a low wall of flame as wide as it is dangerous. A box burns at its foot as well. */
  private paintFlames(out: CanvasRenderingContext2D, f: Fire, cx: number, cy: number) {
    const { flames } = this.effects, grow = clamp(Math.min((FIRE.time - f.left) / 14, f.left / 30)), tall = Math.round(flames[0].height * grow), w = f.half * 2 + 4;
    if (tall > 1) for (const y of f.deep ? [f.y, f.y + f.deep] : [f.y]) out.drawImage(flames[((this.tick >> 2) + (y === f.y ? 0 : 3)) % 6], 0, 0, w, tall, Math.round(f.x) - cx - (w >> 1), Math.round(y) - cy - tall + 2, w, tall);
  }

  /** The winner on the deck, behind its rail, and in at the door. The others watch from the road. */
  private paintEntry(out: CanvasRenderingContext2D, { world, goers, where, open }: Finale, cx: number, cy: number, draw: (f: Player, i: number) => void) {
    const left = COTTAGE.x - COTTAGE.half - cx, road = groundAt(COTTAGE.x) - cy, { front, kept } = this.rail, door = left + COTTAGE.door - 9, sill = road - COTTAGE.sill;
    // the rail as already lit, to put back over whoever walks behind it
    kept.g.globalCompositeOperation = 'copy'; kept.g.drawImage(out.canvas, -left, FRONT_TOP - road);
    kept.g.globalCompositeOperation = 'destination-in'; kept.g.drawImage(front, 0, 0);
    if (open) {
      for (let y = 0; y < 33; y++) { out.fillStyle = css(pick([0xe8a04c, 0xffc060, 0xffd97e, 0xffeeb0], y / 33 + (y & 1) * 0.12)); out.fillRect(door, sill - 33 + y, 18, 1); }
      out.fillStyle = '#8fa4d6'; out.fillRect(door, sill - 33, 4, 33); out.fillStyle = '#e4ebf8'; out.fillRect(door, sill - 33, 1, 33);
      out.globalCompositeOperation = 'lighter'; out.globalAlpha = 0.7; out.drawImage(this.warm, door - 41, sill - 66, 100, 100); out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
    }
    goers.forEach((_, i) => {
      if (where[i] === 'deck') draw(world.fighters[i], i);
      if (where[i] !== 'doorway') return;
      out.save(); out.beginPath(); out.rect(door + 4, sill - 33, 14, 33); out.clip(); draw(world.fighters[i], i); out.restore();
    });
    out.drawImage(kept.c, left, road - FRONT_TOP);
    goers.forEach((_, i) => { if (where[i] === 'road') draw(world.fighters[i], i); });
    world.fighters.forEach((f, i) => { if (i >= goers.length) draw(f, i); });
  }

  /** The racers in their windows, with the chosen one waiting in the street below. */
  private paintSelect(out: CanvasRenderingContext2D, p: Player, hud: Hud) {
    const { w, h } = this;
    drawText(out, 'Choose BSTL member', w / 2, titleY(h), 2, '#ffffff');
    ROSTER.forEach((name, i) => {
      const chosen = name === p.character, c = cardAt(i, w, h);
      out.drawImage(chosen ? this.cards[i].lit : this.cards[i].idle, c.x - CARD_OX, c.y - CARD_OY - (chosen ? 1 : 0));
      if (!chosen && hud.party?.taken.includes(name)) {
        out.fillStyle = '#1c1636'; out.globalAlpha = 0.55; out.fillRect(c.x, c.y, CARD_W, CARD_H); out.globalAlpha = 1;
      }
      const streak = hud.streaks[name] ?? 0;
      if (onFire(streak)) {
        out.drawImage(this.effects.embers[(this.tick + i * 9 >> 2) % 6], c.x + 3, c.y + 23);
        out.drawImage(this.effects.flame[this.tick >> 3 & 1], c.x + CARD_W - 13, c.y + 3); drawText(out, String(streak), c.x + CARD_W - 16 - textWidth(String(streak)) / 2, c.y + 6);
      }
      const losses = hud.losses[name] ?? 0;
      if (losses) this.paintPile(out, losses, c.x + CARD_W - 14, c.y + 41);
      if (!chosen && hud.party?.taken.includes(name) && !hud.party.ready.includes(name)) drawText(out, 'Taken', c.x + CARD_W / 2, c.y + 14, 1, '#ffe08f');
      if (hud.party?.ready.includes(name)) drawText(out, 'Ready', c.x + CARD_W / 2, c.y + 31, 1, '#b8f0a0');
    });
    out.fillStyle = '#1c1636'; out.globalAlpha = 0.5; const top = h - 11 - hud.notes.length * 12; out.fillRect(0, top, w, hud.notes.length * 12 + 6); out.globalAlpha = 1;
    hud.notes.forEach((n, i) => drawText(out, n, w / 2, top + 5 + i * 12));
  }

  /** A postcard from each map, with the racer waiting at the start of whichever is chosen. */
  private paintMaps(out: CanvasRenderingContext2D, hud: Hud, at: MapId) {
    const { w, h } = this;
    out.fillStyle = '#1c1636'; out.globalAlpha = 0.28; out.fillRect(0, 0, w, h); out.globalAlpha = 1;
    drawText(out, 'Choose a map', w / 2, Math.max(6, mapCardAt(0, w, h).y - 26), 2, '#ffffff');
    out.fillStyle = css(OUTLINE); out.fillRect(BACK.x, BACK.y, BACK.w, BACK.h); drawText(out, 'Back', BACK.x + BACK.w / 2, BACK.y + 4, 1, '#b4c8ee');
    MAP_IDS.forEach((id, i) => {
      const c = mapCardAt(i, w, h), on = id === at, y = c.y - 6 - (on ? 2 + ((this.tick >> 5) & 1) : 0);
      if (on) { out.fillStyle = (this.tick >> 4) & 1 ? '#ffe08f' : '#f5bd3f'; out.fillRect(c.x - 3, y + 3, MAP_W + 6, MAP_H + 6); }
      out.drawImage(this.postcards[id], c.x, y);
      if (!on) { out.fillStyle = '#1c1636'; out.globalAlpha = 0.42; out.fillRect(c.x, c.y, MAP_W, MAP_H); out.globalAlpha = 1; }
      const name = MAPS[id].name, wide = textWidth(name) + 14, py = y + MAP_H - 5;
      out.fillStyle = css(OUTLINE); out.fillRect(c.x + ((MAP_W - wide) >> 1), py, wide, 13); out.fillStyle = on ? '#6a3a2c' : '#3a3058'; out.fillRect(c.x + ((MAP_W - wide) >> 1) + 1, py + 1, wide - 2, 11);
      drawText(out, name, c.x + MAP_W / 2, py + 3, 1, on ? '#ffe08f' : '#b4c8ee');
    });
    out.fillStyle = '#1c1636'; out.globalAlpha = 0.5; const top = h - 11 - hud.notes.length * 12; out.fillRect(0, top, w, hud.notes.length * 12 + 6); out.globalAlpha = 1;
    hud.notes.forEach((n, i) => drawText(out, n, w / 2, top + 5 + i * 12));
  }

  /** Names over the other racers, and their marks on the road. */
  private paintRivals(out: CanvasRenderingContext2D, me: Player) {
    const cx = Math.round(this.camX), cy = Math.round(this.camY), left = Math.round((this.w - 132) / 2);
    for (const f of this.shown) if (f !== me && (f.follows < 0 || !f.gone)) {
      const look = lookOf(f.character), x = Math.round(f.x) - cx, mark = left + Math.round(clamp(f.x / GOAL_X) * 132);
      // Sienna's name gives way to his
      const close = f.follows >= 0 && Math.abs(this.shown[f.follows].x - f.x) < 48 && !this.shown[f.follows].gone;
      if (!f.gone && !close && x > -20 && x < this.w + 20) drawText(out, f.character, x, Math.round(f.y) - cy - (f.bleed || f.debt || f.buys ? (f.stun || f.confused ? 74 : 60) + (f.bleed && f.debt ? 8 : 0) : f.stun || f.confused ? 62 : 50));
      if (f.follows >= 0) continue;
      out.fillStyle = '#2a2140'; out.fillRect(mark - 2, 19, 5, 5); out.fillStyle = css(look.scarf[0]); out.fillRect(mark - 1, 20, 3, 3);
    }
  }

  /** Every racer of this race, and anyone who has won before: face, name and one mark for each win. */
  private paintBoard(out: CanvasRenderingContext2D, { wins, streaks, losses, age }: NonNullable<Hud['board']>, notes: string[]) {
    const { w, h } = this, place = (n: CharacterName) => this.shown.find((f) => f.character === n)?.place || 99;
    const names = ROSTER.filter((n) => wins[n] || this.shown.some((f) => f.character === n)).sort((a, b) => (wins[b] ?? 0) - (wins[a] ?? 0) || place(a) - place(b));
    const two = names.length > 6, rows = two ? Math.ceil(names.length / 2) : names.length, wide = two ? Math.min(184, (w - 12) >> 1) : 200, step = Math.min(29, Math.floor((h - 46) / rows)), face = Math.min(25, step - 4);
    const top = Math.max(32, Math.round((h - rows * step) / 2) - 4), left = Math.round(w / 2 - (two ? wide + 2 : wide / 2));
    out.fillStyle = '#1c1636'; out.globalAlpha = 0.72; out.fillRect(0, 0, w, h); out.globalAlpha = 1;
    drawText(out, 'Scoreboard', w / 2, top - 23, 2, '#ffe08f');
    // whoever came last gets theirs once the winner has had their moment
    const last = age < PLOPPED ? [] : names.filter((n) => losses[n] && this.shown.some((f) => f.character === n));
    names.forEach((name, i) => {
      const x = left + (i < rows ? 0 : wide + 4), y = top + (i % rows) * step, won = place(name) === 1, n = (wins[name] ?? 0) - (won && age < TALLIED ? 1 : 0), fresh = won && age >= TALLIED && age < TALLIED + 24;
      const lost = last.includes(name);
      out.fillStyle = won ? '#f5bd3f' : lost ? '#82b83a' : '#4f639c'; out.fillRect(x, y, wide, step - 2);
      out.fillStyle = won ? '#4a3560' : lost ? '#37413f' : '#2f2a58'; out.fillRect(x + 1, y + 1, wide - 2, step - 4);
      // the same face as on the select screen, without its frame
      out.drawImage(this.cards[ROSTER.indexOf(name)][won ? 'lit' : 'idle'], 13, 13, 32, face, x + 1, y + 1, 32, face);
      drawText(out, name, x + 38 + textWidth(name, 1) / 2, y + 10, 1, won ? '#ffe08f' : lost ? '#d4ee7c' : '#ffffff');
      // in fives, the fifth struck across
      const marks = Math.min(n, 15), mx = x + 92, my = y + 7;
      for (let k = 0; k < marks; k++) {
        const g = mx + Math.floor(k / 5) * 17, last = fresh && k === n - 1;
        out.fillStyle = last && (age >> 2) & 1 ? '#ffffff' : '#ffe08f';
        if (k % 5 < 4) out.fillRect(g + (k % 5) * 3, my, 2, 12); else for (let j = 0; j < 14; j++) out.fillRect(g - 2 + j, my + 10 - Math.round(j * 0.7), 1, 2);
      }
      // alight from the third win in a row, as its mark goes up
      if (onFire((streaks[name] ?? 0) - (won && age < TALLIED ? 1 : 0))) out.drawImage(this.effects.flame[this.tick >> 3 & 1], x + wide - 34, y + 7);
      if (lost) this.paintPile(out, losses[name]!, x + wide - 33, y + 25 - Math.max(0, 8 - (age - PLOPPED)) * 3);
      drawText(out, String(n), x + wide - 14, y + (fresh ? 5 : 10), fresh ? 2 : 1, n ? '#ffffff' : '#8ea6da');
    });
    const under = [...(last.length ? [`${last.join(' and ')} came last and ${last.length > 1 ? 'stink' : 'stinks'}!`] : []), ...notes];
    under.forEach((n, i) => drawText(out, n, w / 2, Math.min(h - 12 * under.length, top + rows * step + 4) + i * 12, 1, last.length && !i ? '#d4ee7c' : '#ffffff'));
  }

  private paintResults(out: CanvasRenderingContext2D, p: Player, hud: Hud, from = 0) {
    const { w } = this, done = this.shown.filter((f) => f.place).sort((a, b) => a.place - b.place), rows = done.length > 6 ? Math.ceil(done.length / 2) : done.length;
    out.fillStyle = '#1c1636'; out.globalAlpha = 0.6; out.fillRect(0, 28, w, 42 + rows * 11 + hud.notes.length * 12); out.globalAlpha = 1;
    drawText(out, `You came ${ordinal(p.place)}`, w / 2, 36, 3, '#ffe08f');
    done.forEach((f, i) => drawText(out, `${f.place} ${f.character} ${clock((f.finishedAt - from) / 60)}`, w / 2 + (done.length > rows ? (i < rows ? -70 : 70) : 0), 66 + (i % rows) * 11, 1, f === p ? '#ffe08f' : '#ffffff'));
    hud.notes.forEach((n, i) => drawText(out, n, w / 2, 70 + rows * 11 + i * 12));
  }

  private paintHud(out: CanvasRenderingContext2D, p: Player, hud: Hud, world: World) {
    const { w, h } = this, t = this.tick;

    if (hud.board) { this.paintBoard(out, hud.board, hud.notes); return; }
    if (hud.finale) {
      const { winners, age } = hud.finale, [names, did] = announcement(hud.finale);
      if (age < ANNOUNCED || !winners.length) return;
      const top = h - 60; out.fillStyle = '#1c1636'; out.globalAlpha = 0.6; out.fillRect(0, top, w, 52); out.globalAlpha = 1;
      drawText(out, names, w / 2, top + 7, textWidth(names, 3) < w - 12 ? 3 : textWidth(names, 2) < w - 12 ? 2 : 1, '#ffe08f'); drawText(out, did, w / 2, top + 33, 2);
      return;
    }
    const bots = rivalry(world);   // RIVALS
    if (hud.party || bots?.on) this.paintRivals(out, p);
    if (!p.finished) { this.paintUltimate(out, p, hud.touch); this.paintGoods(out, p, world); }

    // progress along the road, one mark per zone
    const bw = 132, bx = Math.round((w - bw) / 2), by = 12, at = (x: number) => bx + Math.round((clamp(x / GOAL_X)) * bw);
    out.fillStyle = '#2a2140'; out.fillRect(bx - 2, by - 2, bw + 5, 6);
    out.fillStyle = '#7d8fc4'; out.fillRect(bx, by, bw + 1, 2);
    out.fillStyle = '#ffffff'; out.fillRect(bx, by, at(p.x) - bx, 2);
    for (const z of ZONES.slice(1)) { out.fillStyle = '#2a2140'; out.fillRect(at(z.x), by - 2, 1, 6); }
    out.fillStyle = '#2a2140'; out.fillRect(at(p.x) - 3, by - 4, 7, 9); const look = lookOf(p.character);
    out.fillStyle = css(look.scarf[0]); out.fillRect(at(p.x) - 2, by - 3, 5, 4); out.fillStyle = css(look.skin[0]); out.fillRect(at(p.x) - 2, by + 1, 5, 3);

    if (hud.party?.notice) drawText(out, hud.party.notice, w / 2, h - 18);
    if (p.finished && (hud.party || bots?.on)) { this.paintResults(out, p, hud, bots?.go); return; }
    if (p.finished) {
      out.fillStyle = '#1c1636'; out.globalAlpha = 0.5; out.fillRect(0, h * 0.24, w, 64); out.globalAlpha = 1;
      drawText(out, MAP.words.home, w / 2, h * 0.24 + 12, 3, '#ffe08f');
      drawText(out, `${MAP.words.reached} ${clock(hud.time)}`, w / 2, h * 0.24 + 42);
      return;
    }

    if (this.tick - this.keeperGone < 230) drawText(out, 'Lightning got a shopkeeper!', w / 2, 68, 1, '#fff6b0');
    const zone = zoneIndexAt(p.x);
    if (zone !== this.card.zone) this.card = { zone, at: t };
    if (hud.party ? hud.party.count || p.frame < 45 : bots?.on && bots.left > -45) {
      const n = Math.max(0, Math.ceil((hud.party?.count ?? bots!.left) / 60));
      drawText(out, n ? String(n) : 'Go!', w / 2, 52, 5, n ? '#ffffff' : '#ffe08f');
      this.card.at = t;
      return;
    }
    if (bots && !bots.on && p.x < STAND.x + 45) drawText(out, 'Race the bots: stand still', w / 2, h - 40);   // RIVALS
    if (!hud.started) {
      drawText(out, "Mass' Cottage", w / 2, 34, 3, '#ffffff');   // only the title: the user did not want the controls here
      this.card.at = t;
      return;
    }
    const age = t - this.card.at;
    if (age < 190) {
      out.globalAlpha = clamp(Math.min(age / 20, (190 - age) / 40));
      drawText(out, ZONES[zone].name, w / 2, 32, 2, '#ffffff');
      if (p.frame < 900 && zone === zoneIndexAt(START.x)) drawText(out, `${HOUR[world.sky.time]}, ${WEATHER[world.sky.weather]}`, w / 2, 52, 1, '#ffe08f');
      out.globalAlpha = 1;
    }
  }
}

function disc(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); g.fillRect(x - w, y + j, w * 2 + 1, 1); }
}
