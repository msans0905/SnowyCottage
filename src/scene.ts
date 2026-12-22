import { BUILDINGS, type BuildingName } from './buildings.ts';
import { GOAL_X, HOUSES, LEVEL_WIDTH, PLATFORMS, PROPS, ZONES, groundAt, segmentAt, zoneIndexAt } from './level.ts';
import type { Player } from './physics.ts';
import { mirror, paintBuilding, type Sprite } from './art/buildings.ts';
import { drawText } from './art/font.ts';
import { SNOW, puff } from './art/materials.ts';
import { FRAMES, PLAYER_FOOT, PLAYER_H, PLAYER_W, SCARF_COLORS, paintPlayer, type Pose } from './art/player.ts';
import { PROP_ART, icefall, pine, platformArt, smokeDabs, tower } from './art/props.ts';
import { Surface, clamp, hash, lerp, mix, noise, smooth } from './art/surface.ts';
import { CHUNK, GROUND_TOP, gentleGround, hills, mountains, paintGround } from './art/terrain.ts';

/** How far the path sits above the bottom of the screen. */
const FLOOR = 62;
const MARGIN = 420;
const MAX_W = 800, MAX_H = 360;

/** Sky and light for each zone. The hour moves on as you walk: morning to starlit night. */
interface Mood { top: number; mid: number; low: number; haze: number; ambient: number; lamps: number; stars: number; aurora: number }
const MOODS: Mood[] = [
  { top: 0x4a96d6, mid: 0x7cc4ea, low: 0xc6eef8, haze: 0xa9d6f0, ambient: 0xffffff, lamps: 0.12, stars: 0, aurora: 0 },
  { top: 0x5688d2, mid: 0xa5c4e8, low: 0xffe6c0, haze: 0xdccfdf, ambient: 0xffefdc, lamps: 0.35, stars: 0, aurora: 0 },
  { top: 0x5459ac, mid: 0xdb86a4, low: 0xffc888, haze: 0xd598b4, ambient: 0xf2c0c0, lamps: 0.7, stars: 0.15, aurora: 0 },
  { top: 0x262c70, mid: 0x5c55a8, low: 0xcf8cc2, haze: 0x6963b0, ambient: 0xa89fe2, lamps: 0.9, stars: 0.7, aurora: 0.25 },
  { top: 0x0c1238, mid: 0x1c2a68, low: 0x3d62a4, haze: 0x26367a, ambient: 0x7785cc, lamps: 1, stars: 1, aurora: 1 },
];

function moodAt(x: number): Mood {
  let m = MOODS[0];
  for (let i = 1; i < ZONES.length; i++) {
    const t = smooth((x - ZONES[i].x + 450) / 900);
    if (t <= 0) break;
    const n = MOODS[i], a = m;
    m = {
      top: mix(a.top, n.top, t), mid: mix(a.mid, n.mid, t), low: mix(a.low, n.low, t), haze: mix(a.haze, n.haze, t), ambient: mix(a.ambient, n.ambient, t),
      lamps: lerp(a.lamps, n.lamps, t), stars: lerp(a.stars, n.stars, t), aurora: lerp(a.aurora, n.aurora, t),
    };
  }
  return m;
}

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

/** Lines of bulbs strung between two points: x, x, height above the ground. */
const STRINGS: [number, number, number][] = [
  [1582, 1756, 58], [1756, 1990, 66], [1990, 2212, 60], [2360, 2492, 60], [2492, 2660, 58],
  [6540, 6590, 58], [6590, 6780, 62], [6780, 6880, 60],
];
const BULBS = ['#ffd257', '#ff7a5c', '#8fe0ff', '#ffe9b0'];

export interface Hud { time: number; started: boolean; touch: boolean }

export class Scene {
  w = 480;
  h = 270;
  camX = 0;
  camY = 0;

  private sky = layer(MAX_W, MAX_H);
  private work = layer(MAX_W, MAX_H);
  private lit = layer(MAX_W, MAX_H);
  private body = layer(PLAYER_W, PLAYER_H);
  private skyKey = '';
  private ground = paintGround();
  private far = mountains(0.12, MARGIN);
  private hills = hills(0.26, MARGIN);
  private clouds = this.paintClouds();
  private solid: Placed[] = [];
  private behind: Placed[] = [];
  private planks: { img: HTMLCanvasElement; x: number; y: number }[] = [];
  private front: { img: HTMLCanvasElement; x: number }[] = [];
  private smoke = smokeDabs();
  private warm = lightPool(255, 176, 84);
  private cold = lightPool(96, 190, 255);
  private player = paintPlayer();
  private tail = Array.from({ length: 7 }, () => ({ x: 0, y: 0 }));
  private dust: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
  private flakes = Array.from({ length: 130 }, (_, i) => ({ x: hash(i, 1) * 2000, y: hash(i, 2) * 2000, z: 0.4 + hash(i, 3) * 1.1, s: hash(i, 4) }));
  private tick = 0;
  private wasGrounded = true;
  private card = { zone: -1, at: 0 };

  constructor() {
    const houses = {} as Record<BuildingName, Sprite & { width: number }>;
    for (const k of Object.keys(BUILDINGS) as BuildingName[]) houses[k] = paintBuilding(BUILDINGS[k]);

    for (const [kind, x] of PROPS) {
      const p = { s: PROP_ART[kind](x), x, y: groundAt(x) - 2, cool: kind === 'crystal' };
      // tall scenery stands behind the houses, small things in front
      if (/pine|bare|icefall|tower|bigTree/.test(kind)) this.solid.unshift(p); else this.solid.push(p);
    }
    const at = this.solid.findIndex((p) => p.s.img.height < 100);
    this.solid.splice(at, 0, ...HOUSES.map((h) => ({ s: h.flip ? mirror(houses[h.kind]) : houses[h.kind], x: h.x, y: groundAt(h.x) - 2 })));

    for (const f of PLATFORMS) {
      if (f.kind === 'roof' || f.kind === 'awning') continue;
      const a = platformArt(f.kind, f.w, f.x, groundAt(f.x + f.w / 2) - f.y);
      this.planks.push({ img: a.img, x: f.x - a.ox, y: f.y - a.top });
    }

    // The street behind: x is the world position at which each piece is centred on screen.
    const back = (x: number): Sprite | null => {
      const r = hash(x, 40);
      switch (ZONES[zoneIndexAt(clamp(x, 0, LEVEL_WIDTH))].id) {
        case 'village': return r < 0.62 ? houses[(['cottage', 'gardenCottage', 'stoneCottage'] as const)[Math.floor(r * 4.8)]] : pine(76 + r * 30, x);
        case 'market': return r < 0.85 ? houses[r < 0.45 ? 'townhouse' : 'shop'] : r < 0.93 ? tower() : pine(90, x);
        case 'forest': return pine(70 + r * 85, x);
        case 'falls': return r < 0.5 ? icefall(x) : pine(60 + r * 45, x);
        case 'hill': return r < 0.5 ? houses[r < 0.25 ? 'cottage' : 'stoneCottage'] : pine(70 + r * 45, x);
      }
    };
    for (let x = -500; x < LEVEL_WIDTH + 600;) {
      const s = back(Math.round(x));
      if (s) {
        const wide = s.img.width;
        this.behind.push({ s: hash(x, 41) > 0.5 && 'width' in s ? mirror(s as Sprite & { width: number }) : s, x: x + wide * 0.5, y: 0 });
        x += wide * (wide > 90 ? 2.1 : 1.15) + hash(x, 42) * 70;
      }
    }

    // Dark, snow-laden bushes sliding past close to the camera
    const near = [0, 1, 2, 3].map((k) => {
      const s = new Surface(170, 70), c: [number, number, number][] = [];
      for (let i = 0; i < 13; i++) c.push([18 + i * 11, 62 - Math.sin((i / 12) * Math.PI) * 20 - hash(i, k, 60) * 9, 10 + hash(i, k, 61) * 8]);
      puff(s, c, [SNOW[1], SNOW[2], SNOW[3], SNOW[4], 0x56709f, 0x3b5480, 0x2c3f68], k, 0.75);
      return s.toCanvas();
    });
    for (let x = 60, k = 0; x < LEVEL_WIDTH * 1.35 + 700; k++, x += 330 + hash(k, 0, 62) * 420) this.front.push({ img: near[k % 4], x });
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
  snap(p: Player) {
    this.camX = this.targetX(p); this.camY = p.y - this.h + FLOOR;
    for (const t of this.tail) { t.x = p.x; t.y = p.y - 17; }
    this.dust = []; this.card = { zone: -1, at: 0 };
  }

  private targetX = (p: Player) => clamp(p.x - this.w / 2 + p.facing * 26, 0, LEVEL_WIDTH - this.w);

  /** Camera, scarf and particles. Runs once per simulation step. */
  update(p: Player) {
    this.tick++;
    this.camX += (this.targetX(p) - this.camX) * 0.07;
    const want = p.y - this.h + FLOOR, gap = want - this.camY;
    // in the air, hold still until the player nears the edge of the frame
    this.camY += p.grounded ? gap * 0.08 : gap > 10 ? (gap - 10) * 0.16 : gap < -78 ? (gap + 78) * 0.14 : 0;

    // scarf: each point trails the one before it
    const neck = { x: p.x - p.facing * 5, y: p.y - 18 };
    this.tail.forEach((t, i) => {
      const lead = i ? this.tail[i - 1] : neck;
      t.x += -p.facing * 0.5 + Math.sin(this.tick / 11 + i) * 0.14;
      t.y += 0.45 - p.vy * 0.0012 - Math.min(0.75, Math.abs(p.vx) * 0.0045) + Math.sin(this.tick / 8 - i * 0.9) * 0.22;
      const dx = t.x - lead.x, dy = t.y - lead.y, d = Math.hypot(dx, dy) || 1, max = i ? 2.7 : 0.5;
      if (d > max) { t.x = lead.x + (dx / d) * max; t.y = lead.y + (dy / d) * max; }
    });

    const kick = (n: number, speed: number) => {
      for (let i = 0; i < n; i++) this.dust.push({ x: p.x + (Math.random() - 0.5) * 10, y: p.y, vx: (Math.random() - 0.5) * speed - p.vx * 0.002, vy: -Math.random() * speed * 0.6, life: 14 + Math.random() * 14 });
    };
    if (p.grounded && !this.wasGrounded) kick(9, 2);
    else if (p.grounded && Math.abs(p.vx) > 90 && this.tick % 7 === 0) kick(2, 1);
    this.wasGrounded = p.grounded;
    this.dust = this.dust.filter((d) => { d.x += d.vx; d.y += d.vy; d.vy += 0.07; return --d.life > 0; });
  }

  render(out: CanvasRenderingContext2D, p: Player, hud: Hud) {
    const { w, h } = this, cx = Math.round(this.camX), cy = Math.round(this.camY);
    const mid = this.camX + w / 2, mood = moodAt(mid), t = this.tick;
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
    const dark = mood.lamps ** 2;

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
    work.fillStyle = css(SNOW[3]); work.fillRect(0, hy + 40, w, h);
    haze(0.42 + dark * 0.25);

    // The street behind
    const sy = baseline(0.5, 12), so = offset(0.5);
    const seen = this.behind.map((b) => ({ b, x: Math.round(so + b.x * 0.5) - (b.s.img.width >> 1) })).filter(({ b, x }) => x < w && x > -b.s.img.width);
    work.fillStyle = css(SNOW[2]); work.fillRect(0, sy - 3, w, h);
    for (const { b, x } of seen) work.drawImage(b.s.img, x, sy - b.s.oy);
    haze(0.3 + dark * 0.34);
    out.globalAlpha = dark * 0.85;
    for (const { b, x } of seen) if (b.s.glow) out.drawImage(b.s.glow, x, sy - b.s.oy);
    out.globalAlpha = 1;

    // The street itself: painted in daylight, then tinted to the hour
    const inView = this.solid.map((s) => ({ s: s.s, cool: s.cool, x: Math.round(s.x - s.s.ox - cx), y: s.y - s.s.oy - cy }))
      .filter((o) => o.x < w + 60 && o.x > -o.s.img.width - 60);
    for (const o of inView) if (o.s.smoke) this.paintSmoke(work, o.x + o.s.ox + o.s.smoke.x, o.y + o.s.oy + o.s.smoke.y, t + o.s.img.width * 7);
    for (let i = Math.max(0, Math.floor(cx / CHUNK)); i * CHUNK < cx + w && i < this.ground.length; i++) work.drawImage(this.ground[i], i * CHUNK - cx, GROUND_TOP - cy);
    for (const o of inView) work.drawImage(o.s.img, o.x, o.y);
    for (const b of this.planks) if (b.x - cx < w && b.x + b.img.width > cx) work.drawImage(b.img, b.x - cx, b.y - cy);
    this.paintShadow(work, p, cx, cy);
    this.tint(work, this.lit.g, mood.ambient);
    out.drawImage(this.lit.c, 0, 0);
    work.clearRect(0, 0, w, h);

    // Lamps, windows and bulbs
    out.globalAlpha = clamp(mood.lamps * 1.1);
    for (const o of inView) if (o.s.glow) out.drawImage(o.s.glow, o.x, o.y);
    out.globalAlpha = 1;
    this.paintStrings(out, cx, cy, mood.lamps);
    out.globalCompositeOperation = 'lighter';
    for (const o of inView) for (const l of o.s.lights) {
      const flicker = 1 + noise(t / 13, o.x + cx + l.x, 70) * 0.12, r = l.r * flicker;
      out.globalAlpha = mood.lamps * 0.62;
      out.drawImage(o.cool ? this.cold : this.warm, Math.round(o.x + o.s.ox + l.x - r), Math.round(o.y + o.s.oy + l.y - r), Math.round(r * 2), Math.round(r * 2));
    }
    out.globalCompositeOperation = 'source-over'; out.globalAlpha = 1;

    this.paintPlayer(out, p, cx, cy, mix(0xffffff, mood.ambient, 0.5));
    out.fillStyle = css(mix(0xffffff, mood.ambient, 0.6));
    for (const d of this.dust) out.fillRect(Math.round(d.x - cx), Math.round(d.y - cy), d.life > 14 ? 2 : 1, d.life > 14 ? 2 : 1);

    // Close to the camera
    const no = Math.round(w / 2 - mid * 1.35), ny = Math.round(h - 38 - lift * 1.1);
    for (const f of this.front) { const x = Math.round(no + f.x); if (x < w && x > -170) work.drawImage(f.img, x, ny); }
    this.tint(work, this.lit.g, mix(mood.ambient, mood.haze, 0.3));
    out.drawImage(this.lit.c, 0, 0);
    work.clearRect(0, 0, w, h);

    this.paintSnowfall(out, mid, t);
    this.paintHud(out, p, hud);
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
    const moon = clamp((m.stars - 0.3) / 0.7);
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

  private paintStrings(g: CanvasRenderingContext2D, cx: number, cy: number, lamps: number) {
    for (const [x0, x1, up] of STRINGS) {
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

  private paintShadow(g: CanvasRenderingContext2D, p: Player, cx: number, cy: number) {
    let y = groundAt(p.x);
    for (const f of PLATFORMS) if (p.x > f.x && p.x < f.x + f.w && f.y >= p.y - 1 && f.y < y) y = f.y;
    const r = Math.max(3, 9 - (y - p.y) / 14);
    g.fillStyle = segmentAt(p.x).ice ? '#3a66a2' : '#4f639c'; g.globalAlpha = 0.45;
    g.fillRect(Math.round(p.x - r) - cx, y - cy, Math.round(r * 2), 2); g.fillRect(Math.round(p.x - r + 2) - cx, y - cy - 1, Math.round(r * 2 - 4), 4);
    g.globalAlpha = 1;
  }

  private paintPlayer(out: CanvasRenderingContext2D, p: Player, cx: number, cy: number, light: number) {
    const pose: Pose = p.finished ? 'cheer' : !p.grounded ? (p.vy < 40 ? 'rise' : 'fall') : Math.abs(p.vx) > 12 ? 'run' : 'idle';
    const rate = pose === 'run' ? 5 : pose === 'cheer' ? 12 : 22;
    const art = this.player[pose][Math.floor(this.tick / rate) % FRAMES[pose]][p.facing > 0 ? 'right' : 'left'];

    const { w, h } = this;
    const { g: work } = this.work;
    // scarf, outlined, behind the body
    for (const pass of [2, 0] as const) {
      this.tail.forEach((t, i) => {
        const r = pass ? 5 : 3;
        work.fillStyle = pass ? SCARF_COLORS[2] : SCARF_COLORS[i % 3 === 2 ? 1 : 0];
        work.fillRect(Math.round(t.x - cx) - (r >> 1), Math.round(t.y - cy) - (r >> 1), r, r);
      });
    }
    this.tint(work, this.lit.g, light);
    out.drawImage(this.lit.c, 0, 0); work.clearRect(0, 0, w, h);

    const g = this.body.g;
    g.globalCompositeOperation = 'copy'; g.drawImage(art, 0, 0);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = css(light); g.fillRect(0, 0, PLAYER_W, PLAYER_H);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(art, 0, 0);
    out.drawImage(this.body.c, Math.round(p.x) - cx - (PLAYER_W >> 1), Math.round(p.y) - cy - PLAYER_FOOT + 1);
  }

  private paintSnowfall(out: CanvasRenderingContext2D, mid: number, t: number) {
    const { w, h } = this;
    out.fillStyle = '#ffffff';
    for (const f of this.flakes) {
      const x = f.x + Math.sin(t / 50 + f.s * 9) * 7 - t * 0.12 * f.z - mid * f.z, y = f.y + t * 0.42 * f.z - this.camY * f.z;
      const s = f.z > 1.25 ? 2 : 1;
      out.globalAlpha = 0.5 + f.z * 0.32;
      out.fillRect(Math.floor(((x % w) + w) % w), Math.floor(((y % h) + h) % h), s, s);
    }
    out.globalAlpha = 1;
  }

  private paintHud(out: CanvasRenderingContext2D, p: Player, hud: Hud) {
    const { w, h } = this, t = this.tick;

    // progress along the road, one mark per zone
    const bw = 132, bx = Math.round((w - bw) / 2), by = 12, at = (x: number) => bx + Math.round((clamp(x / GOAL_X)) * bw);
    out.fillStyle = '#2a2140'; out.fillRect(bx - 2, by - 2, bw + 5, 6);
    out.fillStyle = '#7d8fc4'; out.fillRect(bx, by, bw + 1, 2);
    out.fillStyle = '#ffffff'; out.fillRect(bx, by, at(p.x) - bx, 2);
    for (const z of ZONES.slice(1)) { out.fillStyle = '#2a2140'; out.fillRect(at(z.x), by - 2, 1, 6); }
    out.fillStyle = '#2a2140'; out.fillRect(at(p.x) - 3, by - 4, 7, 9); out.fillStyle = '#d0413c'; out.fillRect(at(p.x) - 2, by - 3, 5, 4); out.fillStyle = '#f6efe2'; out.fillRect(at(p.x) - 2, by + 1, 5, 3);

    if (p.finished) {
      out.fillStyle = '#1c1636'; out.globalAlpha = 0.5; out.fillRect(0, h * 0.24, w, 82); out.globalAlpha = 1;
      const s = hud.time, clock = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
      drawText(out, 'Home at last!', w / 2, h * 0.24 + 12, 3, '#ffe08f');
      drawText(out, `You reached the lodge in ${clock}`, w / 2, h * 0.24 + 42);
      drawText(out, hud.touch ? 'Tap to walk it again' : 'Press R to walk it again', w / 2, h * 0.24 + 60);
      return;
    }

    const zone = zoneIndexAt(p.x);
    if (zone !== this.card.zone) this.card = { zone, at: t };
    if (!hud.started) {
      drawText(out, 'Snowy Cottage', w / 2, 34, 3, '#ffffff');
      drawText(out, hud.touch ? 'Use the buttons to move and jump' : 'Arrows or A D to move', w / 2, 68);
      if (!hud.touch) { drawText(out, 'Space to jump, twice in the air', w / 2, 80); drawText(out, 'Down to drop through ledges', w / 2, 92); }
      this.card.at = t;
      return;
    }
    const age = t - this.card.at;
    if (age < 190) {
      out.globalAlpha = clamp(Math.min(age / 20, (190 - age) / 40));
      drawText(out, ZONES[zone].name, w / 2, 32, 2, '#ffffff');
      out.globalAlpha = 1;
    }
  }
}

function disc(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); g.fillRect(x - w, y + j, w * 2 + 1, 1); }
}
