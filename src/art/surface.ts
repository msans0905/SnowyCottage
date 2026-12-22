// A small pixel buffer. All art is painted into these once at start-up.

export type Shade = (x: number, y: number) => number;

export class Surface {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray<ArrayBuffer>;

  constructor(w: number, h: number) {
    this.w = Math.ceil(w); this.h = Math.ceil(h);
    this.data = new Uint8ClampedArray(this.w * this.h * 4);
  }

  set(x: number, y: number, rgb: number, a = 255) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.data[i] = rgb >> 16; this.data[i + 1] = (rgb >> 8) & 255; this.data[i + 2] = rgb & 255; this.data[i + 3] = a;
  }

  /** The colour at a point, without its alpha. */
  at(x: number, y: number) {
    const i = ((y | 0) * this.w + (x | 0)) * 4;
    return (this.data[i] << 16) | (this.data[i + 1] << 8) | this.data[i + 2];
  }

  filled(x: number, y: number) {
    x |= 0; y |= 0;
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.data[(y * this.w + x) * 4 + 3] > 0;
  }

  rect(x: number, y: number, w: number, h: number, c: number | Shade) {
    for (let j = Math.round(y); j < Math.round(y + h); j++)
      for (let i = Math.round(x); i < Math.round(x + w); i++) this.set(i, j, typeof c === 'number' ? c : c(i, j));
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number | Shade, t = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) {
      this.rect(Math.round(x0 + ((x1 - x0) * i) / n - (t - 1) / 2), Math.round(y0 + ((y1 - y0) * i) / n - (t - 1) / 2), t, t, c);
    }
  }

  /** One-pixel outline around everything painted so far. */
  outline(c: number) {
    const hit: [number, number][] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!this.filled(x, y) && (this.filled(x - 1, y) || this.filled(x + 1, y) || this.filled(x, y - 1) || this.filled(x, y + 1))) hit.push([x, y]);
    }
    for (const [x, y] of hit) this.set(x, y, c);
  }

  toCanvas(flip = false) {
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    const g = c.getContext('2d')!;
    g.putImageData(new ImageData(this.data, this.w, this.h), 0, 0);
    if (!flip) return c;
    const f = document.createElement('canvas');
    f.width = this.w; f.height = this.h;
    const fg = f.getContext('2d')!;
    fg.scale(-1, 1); fg.drawImage(c, -this.w, 0);
    return f;
  }
}

export const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };

export function mix(a: number, b: number, t: number) {
  const f = (s: number) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t)) << s;
  return f(16) | f(8) | f(0);
}

/** Repeatable random number in 0..1 for a grid point. */
export function hash(x: number, y = 0, seed = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Smooth noise in 0..1. */
export function noise(x: number, y = 0, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
  return lerp(
    lerp(hash(xi, yi, seed), hash(xi + 1, yi, seed), u),
    lerp(hash(xi, yi + 1, seed), hash(xi + 1, yi + 1, seed), u), v);
}
export const fbm = (x: number, y = 0, seed = 0) =>
  noise(x, y, seed) * 0.55 + noise(x * 2.1, y * 2.1, seed + 1) * 0.3 + noise(x * 4.3, y * 4.3, seed + 2) * 0.15;

export const pick = (pal: readonly number[], t: number) => pal[clamp(Math.floor(t * pal.length), 0, pal.length - 1)];
