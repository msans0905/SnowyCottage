// The roster as data. One entry per picture in "References/Character reference", named
// after the file. No drawing code here, so the simulation can import it.

/** Colours run base, lit, dark. */
export type Tone = readonly [base: number, lit: number, dark: number];
export type HairStyle = 'curly' | 'long' | 'swept' | 'mop' | 'spiky' | 'cap' | 'fringe' | 'messy' | 'sack';

export interface Look {
  skin: Tone;
  hair: Tone;
  style: HairStyle;
  coat: Tone;
  /** Hem and boot cuffs. */
  trim: Tone;
  /** Also the gloves. The main way to tell racers apart at speed. */
  scarf: Tone;
  legs: Tone;
  glasses?: number;
  beard?: 'stubble' | 'goatee' | 'full';
  grin?: boolean;
  /** What is on the front of the coat. */
  front?: 'emblem' | 'stripes' | 'scribble' | 'splash' | 'buttons' | 'tie' | 'target';
  /** The cap is a police cap. */
  uniform?: boolean;
  /** A long, pointed face. */
  pointed?: boolean;
}

const WHITE: Tone = [0xe4ebf8, 0xffffff, 0xb4c0e0];
const GREY: Tone = [0xa3aacb, 0xc0c6e0, 0x7a80a8];
const FUR: Tone = [0xf6efe2, 0xffffff, 0xcfc3c0];
const NAVY: Tone = [0x39406e, 0x4b548a, 0x292d52];
const BLACK_HAIR: Tone = [0x2f2742, 0x544a6e, 0x211a33];
const DARK_HAIR: Tone = [0x3d2b3a, 0x664a52, 0x2a1d2e];
const BROWN_HAIR: Tone = [0x5a3a35, 0x865a48, 0x3e2730];

export const CHARACTERS = {
  Aidan: {
    skin: [0xd99a68, 0xeeb682, 0xb0704e], hair: BLACK_HAIR, style: 'curly', grin: true, front: 'emblem',
    coat: [0x3f3a5c, 0x595380, 0x2d2846], trim: FUR, scarf: [0xd0413c, 0xea6350, 0x96283a], legs: [0x6a6f9a, 0x8187b0, 0x4d5178],
  },
  Brad: {
    skin: [0xf0be92, 0xfbd4ac, 0xcc9070], hair: [0xe8502a, 0xff8040, 0xb0332a], style: 'spiky', beard: 'goatee', front: 'stripes', pointed: true,
    coat: [0xf07c2e, 0xff9c4a, 0xbf5628], trim: FUR, scarf: [0x3f78c8, 0x62a0e4, 0x2a4f92], legs: [0x2f3f8a, 0x4456a8, 0x222d66],
  },
  Dan: {
    skin: [0xf6c6a6, 0xffdcc0, 0xd8947c], hair: BROWN_HAIR, style: 'cap',
    coat: [0x2c9fd6, 0x55c0ec, 0x1f719f], trim: FUR, scarf: [0xf3ead8, 0xffffff, 0xc4b4b4], legs: NAVY,
  },
  Deez: {
    skin: [0xeab48a, 0xf8cca4, 0xc48264], hair: BROWN_HAIR, style: 'curly', beard: 'stubble', front: 'scribble',
    coat: WHITE, trim: [0x9a6cc8, 0xb890de, 0x6c4696], scarf: [0x9a6cc8, 0xb890de, 0x6c4696], legs: NAVY,
  },
  Gio: {
    skin: [0xe8b088, 0xf8caa2, 0xc07c60], hair: DARK_HAIR, style: 'long', glasses: 0x5a3432, grin: true, front: 'splash',
    coat: WHITE, trim: [0xe85f96, 0xff8ab4, 0xac3f74], scarf: [0xe85f96, 0xff8ab4, 0xac3f74], legs: [0x5b4a78, 0x74629a, 0x43365c],
  },
  Jewca: {
    skin: [0xf4c4a2, 0xffdabc, 0xd08c74], hair: DARK_HAIR, style: 'long', front: 'buttons',
    coat: WHITE, trim: [0x2a9f9a, 0x4cc4b8, 0x1c6c74], scarf: [0x2a9f9a, 0x4cc4b8, 0x1c6c74], legs: [0x33725f, 0x4a8d72, 0x1d4240],
  },
  Jonathan: {
    skin: [0xeeb890, 0xfcd0aa, 0xc88468], hair: BLACK_HAIR, style: 'swept', grin: true, front: 'buttons',
    coat: GREY, trim: FUR, scarf: [0x5fa04a, 0x86c264, 0x3c6e40], legs: NAVY,
  },
  JP: {
    skin: [0xf2c09a, 0xffd8b6, 0xce8e70], hair: [0x6a4636, 0x9a6e50, 0x46302e], style: 'fringe',
    coat: [0x383552, 0x514d74, 0x272440], trim: [0xc2da4c, 0xe2f08a, 0x84983a], scarf: [0xc2da4c, 0xe2f08a, 0x84983a], legs: [0x5a4a6c, 0x74628a, 0x423452],
  },
  Kai: {
    skin: [0xe0a676, 0xf2c08e, 0xb87a56], hair: BLACK_HAIR, style: 'mop', beard: 'goatee', grin: true, front: 'tie',
    coat: [0x2f3b6c, 0x44538e, 0x222a50], trim: WHITE, scarf: [0xa58cc0, 0xc4aedb, 0x766092], legs: [0x2f3b6c, 0x44538e, 0x222a50],
  },
  Mass: {
    skin: [0xf0c09c, 0xfed6b4, 0xcc8a70], hair: DARK_HAIR, style: 'fringe', beard: 'full', front: 'buttons',
    coat: GREY, trim: FUR, scarf: [0xf5bd3f, 0xffdc78, 0xcd8a2c], legs: [0x65302a, 0x7f3f2e, 0x4a2226],
  },
  Seb: {
    skin: [0xe6b088, 0xf6c8a0, 0xbe7e60], hair: BLACK_HAIR, style: 'messy', glasses: 0x2a2140, front: 'buttons',
    coat: WHITE, trim: [0xf08a2c, 0xffb050, 0xb85c28], scarf: [0xf08a2c, 0xffb050, 0xb85c28], legs: NAVY,
  },
  // DEV: temporary, to get to the end quickly. To remove it, delete everything marked DEV
  Dev: {
    skin: [0xb4e08a, 0xd4f4a8, 0x86b466], hair: [0x2fae7a, 0x5ce0a0, 0x1c7458], style: 'spiky', glasses: 0x2a2140, front: 'emblem',
    coat: [0x2a2f4e, 0x3f466e, 0x1c2038], trim: [0x2fe0a0, 0x9cffd0, 0x1f9a74], scarf: [0x2fe0a0, 0x9cffd0, 0x1f9a74], legs: [0x2a2f4e, 0x3f466e, 0x1c2038],
  },
} satisfies Record<string, Look>;

export type CharacterName = keyof typeof CHARACTERS;
export const ROSTER = Object.keys(CHARACTERS) as CharacterName[];

/** The training dummy: a stuffed sack in a coat. Not on the select screen. */
const DUMMY: Look = {
  skin: [0xd0a86c, 0xe8c78c, 0xa67c4e], hair: [0xc4965c, 0xdfba7e, 0x94623d], style: 'sack', front: 'target',
  coat: [0xb07a4a, 0xc89459, 0x774c33], trim: [0xf0b13f, 0xffd978, 0xb9642c], scarf: [0x86382c, 0x9f4a35, 0x4f1f24], legs: [0x94623d, 0xb07a4a, 0x5b3a2c],
};

/** Behind the counter in every shop, for now. Only drawn, never in the race. */
const KEEPER: Look = {
  skin: [0xeab48a, 0xf8cca4, 0xc48264], hair: GREY, style: 'swept', beard: 'full', grin: true, front: 'buttons',
  coat: [0x7f5a48, 0x9c735a, 0x5e3f38], trim: WHITE, scarf: [0xf6efe2, 0xffffff, 0xcfc3c0], legs: NAVY,
};

/** Police and border patrol. Only drawn, never in the race. */
const OFFICER: Look = {
  skin: [0xe6b088, 0xf6c8a0, 0xbe7e60], hair: BROWN_HAIR, style: 'cap', uniform: true, front: 'emblem',
  coat: [0x2f54b0, 0x4f78d4, 0x223a80], trim: [0xf5bd3f, 0xffdc78, 0xcd8a2c], scarf: [0x292d52, 0x4b548a, 0x211a33], legs: NAVY,
};

/** Anything that can be drawn as a fighter. */
export type SkinName = CharacterName | 'Dummy' | 'Keeper' | 'Officer';
export const SKINS: SkinName[] = [...ROSTER, 'Dummy', 'Keeper', 'Officer'];
export const lookOf = (name: SkinName): Look => (name === 'Dummy' ? DUMMY : name === 'Keeper' ? KEEPER : name === 'Officer' ? OFFICER : CHARACTERS[name]);
