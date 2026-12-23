import { together } from './buddy.ts';
import { applyHit, hurtBox, overlaps, type Box, type Hit } from './combat.ts';
import { SNOWBALL } from './goods.ts';
import { LEVEL_WIDTH, PLATFORMS, groundAt } from '../maps/level.ts';
import { DT, PUNCH, type Player } from './physics.ts';
import { breakable, platformBoxes } from './platforms.ts';
import { HAT, HUH, ULTS, ULT_FRAMES } from './ultimates.ts';

// Things thrown: by ultimates, and snowballs. Pure, like physics.ts.

export interface Projectile {
  id: number;                     // the same on every device
  kind: 'huh' | 'hat' | 'snow';
  by: number;
  x: number; y: number;
  dir: 1 | -1;
  age: number;
  gone: number;                   // hat: distance flown outwards
  back: boolean;                  // hat: on its way home
  struck: number[];
}

export const projectileBox = (o: Projectile): Box => {
  if (o.kind === 'snow') return { x: o.x - SNOWBALL.half, y: o.y - SNOWBALL.half, w: SNOWBALL.half * 2, h: SNOWBALL.half * 2 };
  const { half, tall } = o.kind === 'huh' ? HUH : HAT;
  return { x: o.x - half, y: o.y - tall, w: half * 2, h: tall * 2 };
};

function release(p: Player, by: number): Projectile | null {
  // numbered well clear of the ultimates
  if (p.action === 'throw' && p.actionFrame === PUNCH.hit) return { id: by * 100000 + 50000 + p.thrown, kind: 'snow', by, x: p.x + p.facing * 10, y: p.y - SNOWBALL.hand, dir: p.facing, age: 0, gone: 0, back: false, struck: [] };
  const kind = ULTS[p.character]?.kind;
  if (p.action !== 'ult' || (kind !== 'huh' && kind !== 'hat') || p.actionFrame !== ULT_FRAMES[kind].hit) return null;
  if (kind === 'hat') p.hatless = true;
  const huh = kind === 'huh';
  return { id: by * 100000 + p.ults, kind, by, x: p.x + p.facing * (huh ? 18 : 8), y: p.y - (huh ? HUH.mouth : HAT.head), dir: p.facing, age: 0, gone: 0, back: false, struck: [] };
}

/** Moves one along. False when it is finished. */
function fly(o: Projectile, owner: Player, broken: readonly number[]) {
  o.age++;
  if (o.kind !== 'hat') {
    const { speed, half } = o.kind === 'huh' ? HUH : SNOWBALL;
    o.x += o.dir * speed * DT;
    if (o.x < 0 || o.x > LEVEL_WIDTH || groundAt(o.x + o.dir * half) < o.y || (o.kind === 'snow' && o.age > SNOWBALL.life)) return false;
    const box = projectileBox(o);
    return !PLATFORMS.some((f, i) => breakable(f) && !broken[i] && f.x < box.x + box.w && f.x + f.w > box.x && platformBoxes(f).some((b) => overlaps(b, box)));
  }
  if (owner.gone || o.age > HAT.life) return false;
  if (!o.back) {
    const by = Math.max(HAT.slowest, HAT.out * (1 - o.gone / HAT.range)) * DT;
    o.x += o.dir * by; o.gone += by;
    if (o.gone >= HAT.range || groundAt(o.x + o.dir * HAT.half) < o.y) o.back = true;
    return true;
  }
  const dx = owner.x - o.x, dy = owner.y - HAT.head - o.y, far = Math.sqrt(dx * dx + dy * dy), by = HAT.back * DT;
  if (far < by + 8) { owner.hatless = false; return false; }
  o.x += (dx / far) * by; o.y += (dy / far) * by;
  return true;
}

export function stepProjectiles(list: Projectile[], fighters: Player[], broken: readonly number[]): { projectiles: Projectile[]; hits: Hit[] } {
  const hits: Hit[] = [];
  const projectiles = list.filter((o) => {
    if (!fly(o, fighters[o.by], broken)) return false;
    const box = projectileBox(o);
    for (const [i, to] of fighters.entries()) {
      if (i === o.by || together(fighters, o.by, i) || to.finished || to.gone || to.guard || (o.kind === 'snow' && to.frozen) || o.struck.includes(i) || !overlaps(box, hurtBox(to))) continue;
      o.struck.push(i);
      hits.push({ by: o.by, to: i, kind: o.kind, power: o.kind === 'huh' ? 2 : 0, x: (o.x + to.x) / 2, y: o.y });
      applyHit(to, o.kind, 0, o.back ? Math.sign(fighters[o.by].x - o.x) || 1 : o.dir);
      if (o.kind === 'snow') return false;
      // The last one it can pierce breaks it: no hat until the cooldown is over
      if (o.kind === 'hat' && o.struck.length >= HAT.pierce) return false;
    }
    return true;
  });
  fighters.forEach((p, i) => { const o = release(p, i); if (o) projectiles.push(o); });
  return { projectiles, hits };
}
