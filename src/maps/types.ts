import type { BuildingName } from './buildings.ts';
import type { Good } from '../game/goods.ts';

// What a map is made of. World units are art pixels, y grows downward.

export type MapId = 'cottage' | 'cuba';
export type ZoneId = 'village' | 'market' | 'beaverton' | 'forest' | 'falls' | 'hill' | 'lobby' | 'bar' | 'lounge' | 'pool' | 'jungle' | 'beachbar' | 'beach';
export interface Zone { id: ZoneId; name: string; x: number }
export interface GroundSegment { x: number; y: number; ice?: boolean }
/** wet: full of water, up to this far below its edge. Falling in is still falling in. */
export interface Pit { x: number; w: number; wet?: number }
/** Water to wade and swim in. y is its surface; the ground below it is the bottom. */
export interface Water { x: number; w: number; y: number }
/** A stretch of road that is indoors: no rain, no lightning. */
export interface Room { x: number; w: number }
export interface Building { x: number; kind: BuildingName; flip?: boolean }

/** Where racers stand to buy: the road in front of a counter, or a balcony. */
export interface Spot { x: number; y: number; w: number }
/** A shop has one spot for each way it can look. x is the left of its front. flip: its side is on the left. */
export interface Shop { x: number; sells: Good; flip: boolean; house: number; spots: Spot[] }

export type PropKind =
  | 'barrel' | 'lamp' | 'bush' | 'shrub' | 'bare' | 'pine' | 'pineTall' | 'well' | 'fence' | 'snowman'
  | 'fountain' | 'bigTree' | 'tower' | 'icefall' | 'crystal' | 'rock' | 'woodpile' | 'sign' | 'beaverton' | 'beaver' | 'massCottage' | 'finish' | 'statue' | 'lanternGate' | 'lanternTree' | 'beacon' | 'snowLight' | 'rack' | 'squatRed' | 'squatBlue' | 'stallRed' | 'stallGreen' | 'stallBlue'
  // Cuba
  | 'reception' | 'column' | 'sofa' | 'pottedPalm' | 'clocks' | 'bottleWall' | 'piano' | 'congas' | 'havana' | 'palm' | 'palmLean' | 'hibiscus' | 'torch' | 'firepit' | 'poolBar' | 'stallRice'
  | 'jungleTree' | 'banana' | 'fern' | 'parrot' | 'tikiBar' | 'oldCar' | 'surfRack' | 'volley' | 'shells' | 'jetty' | 'oceanFinish';

export type PlatformKind = 'roof' | 'plank' | 'awning' | 'ledge' | 'bridge' | 'crates' | 'pillar' | 'balcony' | 'lantern'
  // Cuba, by zone
  | 'luggage' | 'counter' | 'gallery' | 'chandelier' | 'trolley' | 'cask' | 'barTop' | 'shelf' | 'fan' | 'parasol' | 'lounger' | 'glass' | 'float' | 'board' | 'thatch' | 'deck' | 'vine' | 'trunk' | 'surf' | 'hammock' | 'boat' | 'watch' | 'castle';

/** One-way: jump up through it, land on top, hold down to drop. */
export interface Platform {
  x: number; y: number; w: number; kind: PlatformKind;
  /** Part of a shop: only there in races where that shop has this look. */
  part?: { shop: number; look: number };
}
/** x, y, to, down: from point to point. sag is how far the middle drops. */
export interface Rope { x: number; y: number; to: number; down: number; sag: number }
/** Somebody who only stands there. behind: the height of the counter they are behind. */
export interface Extra { x: number; skin: 'Vendor' | 'Barman' | 'Singer'; behind?: number; dances?: boolean }

export interface MapData {
  id: MapId;
  name: string;
  /** No snow and no ice, and everything is painted without it. */
  tropical: boolean;
  zones: Zone[];
  width: number;
  start: { x: number; y: number };
  /** The finish line. Getting past it in any way finishes the race. */
  goal: number;
  /** Each segment runs from its x to the next segment's x. */
  ground: GroundSegment[];
  /** Holes in the ground. Fall in and you are dropped back from the sky. Keep houses and props clear of them. */
  pits: Pit[];
  water: Water[];
  rooms: Room[];
  houses: Building[];
  /** x is the centre of the prop. */
  props: [PropKind, number][];
  /** Kind, left edge, height above the ground at its middle, width. Shops, roofs and stalls add their own. */
  platforms: [PlatformKind, number, number, number][];
  ropes: Rope[];
  /** Lines of bulbs strung between two points: x, x, height above the ground. */
  strings: [number, number, number][];
  extras: Extra[];
  /** Where Muttley waits in the scene after a rainy race. */
  dog: number;
  /** The middle of the view in that scene. */
  finale: number;
  words: { home: string; reached: string; one: string; many: string; both: string };
}
