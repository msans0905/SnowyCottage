import type { MapData } from './types.ts';

// Cuba: through a resort, out over the lagoon, across the pool, along the jungle boardwalk and down the beach into the sea.

const GOAL = 8460;
/** The jetty at the end, for the scene after a race. up is how far its deck is above the sand. */
export const JETTY = { x: GOAL + 24, w: 116, up: 18 };
/** The sea's surface, and the pool's. */
export const SEA = 217, POOL = 201;
/** Something floating in the pool: its height above the bottom, which is d below the surface. */
const afloat = (d: number) => d + 4;

export const CUBA: MapData = {
  id: 'cuba', name: 'Cuba', tropical: true, width: 9000, start: { x: 205, y: 200 }, goal: GOAL,
  zones: [
    { id: 'lobby', name: 'Resort Lobby', x: 0 }, { id: 'bar', name: 'Lobby Bar', x: 1250 }, { id: 'lounge', name: 'Outdoor Lounge', x: 2300 },
    { id: 'pool', name: 'The Pool', x: 3500 }, { id: 'jungle', name: 'Jungle Boardwalk', x: 5120 }, { id: 'beachbar', name: 'Beach Bar', x: 6620 }, { id: 'beach', name: 'The Beach', x: 7570 },
  ],
  ground: [
    { x: 0, y: 200 }, { x: 540, y: 186 }, { x: 930, y: 200 },
    { x: 1820, y: 184 }, { x: 2100, y: 200 },
    { x: 2320, y: 208 }, { x: 3300, y: 196 },
    // the pool: shallow, waist deep, over your head, and back up
    { x: 3640, y: 212 }, { x: 3800, y: 232 }, { x: 3980, y: 266 }, { x: 4260, y: 238 }, { x: 4410, y: 214 }, { x: 4560, y: 196 },
    { x: 5270, y: 180 }, { x: 5550, y: 170 }, { x: 5880, y: 150 }, { x: 6060, y: 160 }, { x: 6320, y: 178 }, { x: 6500, y: 196 },
    { x: 6620, y: 204 }, { x: 7020, y: 196 }, { x: 7220, y: 206 },
    { x: 7570, y: 210 }, { x: 7820, y: 200 }, { x: 8020, y: 212 },
    // out to sea
    { x: 8476, y: 222 }, { x: 8530, y: 238 }, { x: 8610, y: 262 }, { x: 8720, y: 290 },
  ],
  pits: [
    { x: 2640, w: 420, wet: 26 },                       // the lagoon, under the glass bridge
    { x: 5420, w: 260 },                                // the ravine
    { x: 5980, w: 170 }, { x: 6420, w: 48 },
    { x: 8130, w: 54, wet: 10 },                        // a rock pool
  ],
  water: [{ x: 3640, w: 920, y: POOL }, { x: GOAL + 6, w: 534, y: SEA }],
  rooms: [{ x: 0, w: 2300 }],
  houses: [
    { x: 2342, kind: 'jumpShop' }, { x: 3372, kind: 'jumpShop', flip: true },
    { x: 5706, kind: 'ghostShop' }, { x: 7050, kind: 'snowShop' },
  ],
  props: [
    ['pottedPalm', 60], ['sofa', 130], ['pottedPalm', 262], ['reception', 384], ['clocks', 384], ['column', 500], ['column', 760], ['sofa', 690], ['pottedPalm', 640], ['column', 915], ['havana', 1010], ['pottedPalm', 1075], ['sofa', 1150], ['column', 1238],
    ['bottleWall', 1436], ['havana', 1600], ['column', 1690], ['piano', 1890], ['congas', 1996], ['column', 2084], ['havana', 2180], ['pottedPalm', 2270],
    ['palm', 2326], ['hibiscus', 2496], ['lamp', 2520], ['palmLean', 2590], ['hibiscus', 2620], ['palm', 3096], ['firepit', 3176], ['hibiscus', 3276], ['lamp', 3352],
    ['palm', 3524], ['lamp', 3560], ['poolBar', 4660], ['palm', 4582], ['stallRice', 4832], ['palmLean', 4930], ['hibiscus', 4972], ['lamp', 4762], ['palm', 5030], ['hibiscus', 5074], ['lamp', 5108],
    ['banana', 5146], ['jungleTree', 5216], ['fern', 5262], ['palm', 5318], ['banana', 5386], ['jungleTree', 5862], ['fern', 5700], ['parrot', 5904], ['banana', 5950], ['jungleTree', 6186], ['fern', 6240], ['banana', 6276], ['parrot', 6302], ['palm', 6388], ['jungleTree', 6516], ['fern', 6560], ['banana', 6596],
    ['oldCar', 6684], ['tikiBar', 6826], ['torch', 6750], ['torch', 6902], ['palm', 6936], ['surfRack', 7004], ['palmLean', 7212], ['torch', 7244], ['shells', 7300], ['palm', 7404], ['palm', 7508], ['torch', 7540],
    ['palmLean', 7600], ['shells', 7680], ['volley', 7800], ['palm', 7900], ['shells', 8000], ['palmLean', 8076], ['shells', 8210], ['palm', 8250], ['shells', 8330], ['oceanFinish', GOAL], ['jetty', JETTY.x + JETTY.w / 2],
  ],
  platforms: [
    // Resort Lobby: suitcases, reception, the gallery and the chandeliers
    ['luggage', 286, 18, 30], ['counter', 330, 34, 108], ['gallery', 474, 84, 120], ['chandelier', 632, 122, 44], ['chandelier', 722, 96, 44], ['gallery', 800, 84, 124],
    ['trolley', 958, 42, 44], ['chandelier', 1000, 108, 44], ['gallery', 1086, 86, 112], ['luggage', 1116, 18, 30], ['chandelier', 1206, 132, 44],
    // Lobby Bar: rum casks, the bar, bottle shelves and ceiling fans
    ['cask', 1300, 22, 32], ['barTop', 1350, 36, 172], ['shelf', 1376, 82, 54], ['shelf', 1462, 104, 54], ['fan', 1548, 130, 56], ['fan', 1648, 104, 56], ['cask', 1732, 22, 32], ['fan', 1752, 84, 56],
    ['fan', 1860, 100, 56], ['fan', 1964, 86, 56], ['shelf', 2108, 62, 54], ['fan', 2186, 104, 56], ['cask', 2224, 22, 32],
    // Outdoor Lounge: parasols, and the glass bridge with stepping stones under it
    ['parasol', 2536, 62, 60], ['glass', 2596, 24, 40], ['glass', 2642, 46, 46], ['glass', 2692, 46, 46], ['glass', 2742, 46, 46], ['glass', 2836, 46, 46], ['glass', 2886, 46, 46], ['glass', 2980, 46, 46], ['glass', 3030, 46, 34],
    ['glass', 2790, 92, 40], ['glass', 2934, 92, 40], ['pillar', 2676, 8, 30], ['pillar', 2756, 22, 28], ['pillar', 2838, 8, 30], ['pillar', 2920, 22, 28], ['pillar', 3000, 10, 30],
    ['glass', 3070, 24, 36], ['parasol', 3112, 62, 60], ['lounger', 3204, 15, 44], ['parasol', 3216, 90, 60],
    // The Pool: what floats, the boards and the little thatched shades standing in it
    ['board', 3584, 56, 74], ['float', 3672, afloat(11), 42], ['float', 3762, afloat(11), 34], ['float', 3850, afloat(31), 42], ['float', 3936, afloat(31), 34], ['float', 4026, afloat(65), 42], ['float', 4116, afloat(65), 34], ['float', 4206, afloat(65), 42], ['float', 4296, afloat(37), 34], ['float', 4394, afloat(13), 42], ['float', 4478, afloat(13), 36],
    ['thatch', 3880, 86, 58], ['thatch', 4072, 148, 58], ['thatch', 4166, 168, 58], ['thatch', 4318, 98, 58], ['board', 4530, 56, 68],
    ['thatch', 4600, 72, 120], ['parasol', 4900, 62, 60], ['lounger', 4968, 15, 44], ['parasol', 4984, 92, 60],
    // Jungle Boardwalk: decks, swinging logs and breakable bridges
    ['deck', 5160, 46, 58], ['deck', 5236, 84, 54], ['vine', 5320, 108, 46], ['deck', 5350, 54, 54],
    ['pillar', 5464, 12, 30], ['pillar', 5548, 24, 28], ['pillar', 5628, 10, 30], ['bridge', 5428, 74, 38], ['vine', 5510, 100, 42], ['bridge', 5596, 78, 38],
    ['deck', 5860, 46, 58], ['vine', 5930, 92, 46], ['pillar', 6018, 8, 28], ['pillar', 6092, 22, 28], ['bridge', 6000, 62, 36], ['bridge', 6078, 92, 36],
    ['deck', 6158, 54, 54], ['vine', 6236, 98, 46], ['deck', 6300, 64, 54], ['vine', 6360, 104, 46], ['trunk', 6528, 20, 66],
    // Beach Bar: the bar's own roof, surfboards, hammocks
    ['thatch', 6766, 72, 120], ['cask', 6906, 22, 32], ['surf', 6930, 58, 62], ['hammock', 7252, 34, 60], ['surf', 7326, 72, 62], ['thatch', 7412, 98, 58], ['hammock', 7432, 34, 60], ['surf', 7500, 66, 62],
    // The Beach: rowing boats, sandcastles and lifeguards
    ['boat', 7624, 20, 58], ['watch', 7704, 60, 56], ['parasol', 7772, 94, 60], ['castle', 7850, 20, 46], ['parasol', 7930, 60, 60], ['parasol', 7996, 96, 60], ['boat', 8060, 20, 54],
    ['watch', 8234, 60, 56], ['parasol', 8300, 92, 60], ['castle', 8348, 20, 46],
  ],
  ropes: [],
  strings: [[2520, 2640, 62], [3060, 3352, 62], [3352, 3560, 60], [4762, 4910, 64], [4940, 5108, 60], [6750, 6902, 92], [7244, 7404, 74], [7404, 7540, 72]],
  extras: [
    { x: 366, skin: 'Barman', behind: 34 }, { x: 402, skin: 'Barman', behind: 34 }, { x: 1436, skin: 'Barman', behind: 36 },
    { x: 1922, skin: 'Singer', dances: true }, { x: 1996, skin: 'Vendor', behind: 28 }, { x: 2036, skin: 'Singer', dances: true },
    { x: 4660, skin: 'Barman', behind: 24 }, { x: 4882, skin: 'Vendor' }, { x: 6826, skin: 'Barman', behind: 24 },
  ],
  dog: GOAL - 8, finale: GOAL + 66,
  words: { home: 'Into the ocean!', reached: 'You reached the ocean in', one: 'has jumped in the ocean!', many: 'have jumped in the ocean!', both: 'jumped in the ocean!' },
};
