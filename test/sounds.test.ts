import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import type { CharacterName } from '../src/game/characters.ts';
import { GOAL_X, PITS, PLATFORMS, floorAt, groundAt } from '../src/maps/level.ts';
import { NO_INPUT, type Input } from '../src/game/physics.ts';
import { Listener, SOUNDS } from '../src/audio/sounds.ts';
import { createWorld, stepWorld, type World } from '../src/game/world.ts';

const press = (o: Partial<Input>): Input => ({ ...NO_INPUT, ...o });
const DIR = new URL('../sounds/', import.meta.url);

/** Every sound heard, in order, without footsteps. */
function hear(w: World, frames: number, input: (i: number) => Partial<Input> = () => ({}), me = 0) {
  const l = new Listener(), all: string[] = [];
  l.hear(w, me, () => 0);
  for (let i = 0; i < frames; i++) { stepWorld(w, [press(input(i))]); all.push(...l.hear(w, me, () => 0).map((h) => h.name)); }
  return all.filter((n) => n !== 'movement/step');
}
function setup(name: CharacterName, ...gaps: number[]) {
  const w = createWorld([name, ...gaps.map(() => 'Mass' as const)], false);
  [0, ...gaps].forEach((g, i) => { w.fighters[i].x = 120 + g; });
  return w;
}

test('every sound has a file and a line in the guide, and every file is used', () => {
  const files = readdirSync(DIR, { recursive: true }).map((f) => String(f).replaceAll('\\', '/')).filter((f) => /\.(wav|mp3|m4a)$/.test(f));
  assert.deepEqual([...new Set(files.map((f) => f.replace(/\.\w+$/, '')))].sort(), [...SOUNDS].sort());
  const guide = readFileSync(new URL('README.md', DIR), 'utf8');
  for (const n of SOUNDS) assert.ok(guide.includes(`\`${n.split('/').at(-1)}\``), n);
});

test('each move makes its own sound once', () => {
  assert.deepEqual(hear(setup('Mass'), 90, (i) => ({ jump: i < 10 || (i > 20 && i < 30) })), ['movement/jump', 'movement/double-jump', 'movement/land']);
  assert.deepEqual(hear(setup('Mass'), 30, (i) => ({ dash: i < 2 })), ['movement/dash']);
  assert.deepEqual(hear(setup('Mass'), 60, (i) => ({ jump: i < 10, down: i === 20 })), ['movement/jump', 'attacks/smash-dive', 'attacks/smash-land']);
  assert.deepEqual(hear(setup('Mass', 20), 30, (i) => ({ punch: i < 2 })).slice(0, 2), ['attacks/punch', 'attacks/hit']);
  assert.deepEqual(hear(setup('Mass'), 110, (i) => ({ punch: i < 80 })), ['attacks/charge-red', 'attacks/charge-purple', 'attacks/punch-purple']);
});

test('ultimates are heard from throw to finish', () => {
  const ult = (i: number) => ({ ult: i < 2 });
  const cut = hear(setup('Aidan', 30), 200, ult);
  assert.deepEqual(cut.filter((n) => n.startsWith('ult') && !n.endsWith('bleeding')).map((n) => n.split('/').at(-1)), ['snip', 'cut', 'healed']);
  assert.ok(cut.includes('ultimates/aidan-scissors/bleeding'));
  assert.deepEqual(hear(setup('Brad', 50), 60, ult), ['ultimates/brad-huh/huh', 'ultimates/brad-huh/confused']);
  const hat = hear(setup('Dan', 60), 310, ult).filter((n) => n.startsWith('ult')).map((n) => n.split('/').at(-1));
  assert.deepEqual(hat, ['throw', 'stun', 'catch', 'ready']);
  assert.ok(hear(setup('Dan', 40, 80, 120), 100, ult).includes('ultimates/dan-hatarang/break'));
});

test('pits, bleeding out, ice and the finish are heard', () => {
  let w = setup('Mass'); Object.assign(w.fighters[0], { x: PITS[0].x + 20, y: groundAt(PITS[0].x) + 20, grounded: false });
  assert.deepEqual(hear(w, 130), ['movement/fall-in-pit', 'movement/drop-from-sky']);
  w = setup('Mass'); w.fighters[0].bleed = 3;
  assert.ok(hear(w, 10, () => ({ right: true })).includes('ultimates/aidan-scissors/bled-out'));
  const ledge = PLATFORMS.find((f) => f.kind === 'ledge' && floorAt(f.x + f.w / 2) < Infinity)!;
  w = setup('Mass'); Object.assign(w.fighters[0], { x: ledge.x + 2, y: groundAt(ledge.x + 2) });
  const ice = hear(w, 460, (i) => ({ punch: i < 60 && i % 20 < 2 })).filter((n) => n.startsWith('platforms'));
  assert.deepEqual(ice, ['platforms/crack', 'platforms/crack', 'platforms/break', 'platforms/grow-back']);
  w = setup('Mass'); Object.assign(w.fighters[0], { x: GOAL_X - 40, y: groundAt(GOAL_X - 40) });
  assert.deepEqual(hear(w, 60, () => ({ right: true })), ['race/win']);
});

test('the countdown beeps three times, then go', () => {
  const l = new Listener(), w = setup('Mass'), all: string[] = [];
  for (let c = 180; c >= 0; c -= 2) all.push(...l.hear(w, 0, () => 0, c).map((h) => h.name));
  assert.deepEqual(all, ['race/countdown', 'race/countdown', 'race/countdown', 'race/go']);
});

test('the rhino, the falcons and the group buy are heard, and the falcons by everyone', () => {
  const ult = (i: number) => ({ ult: i < 2, right: i > 30 }), short = (all: string[]) => all.filter((n) => n.startsWith('ult')).map((n) => n.split('/').at(-1)!);
  const rhino = short(hear(setup('Deez', 60), 360, ult));
  assert.ok(rhino[0] === 'transform' && rhino.includes('gallop') && rhino.includes('trample') && rhino.at(-1) === 'change-back');
  const w = setup('Mass', 60); w.fighters[1].x = 5400; w.fighters[1].y = groundAt(5400);
  const birds = hear(w, 200, (i) => ({ ult: i < 2 }), 1);
  for (const n of ['screech', 'dive', 'strike']) assert.equal(short(birds).filter((s) => s === n).length, 1, n);
  assert.ok(!birds.includes('movement/fall-in-pit'));
  const slots = short(hear(setup('Jewca', 60), 330, (i) => ({ ult: i < 2, right: i > 141 && i < 165 })));
  assert.equal(slots[0], 'lever'); assert.ok(slots.filter((s) => s === 'tick').length > 12);
  assert.equal(slots.filter((s) => s === 'joined').length, 1);
  assert.equal(slots.filter((s) => s === 'result' || s === 'max-win' || s === 'min-win').length, 2);
});

test('the min win sounds bad twice: when it lands, and when it finishes them', () => {
  const w = setup('Mass'); Object.assign(w.fighters[0], { spin: 125, owed: 5 });
  assert.deepEqual(hear(w, 420).filter((n) => n.includes('win')).map((n) => n.split('/').at(-1)), ['min-win', 'min-win-out']);
});

test('the star dribbles, grunts and dunks', () => {
  const w = setup('Seb', 70), all = hear(w, 580, (i) => ({ ult: i < 2, jump: i > 60 && i < 70, punch: (i > 130 && i < 133) || (i > 200 && i < 281) }));
  const s = all.filter((n) => n.startsWith('ultimates/seb')).map((n) => n.split('/').at(-1)!);
  for (const n of ['transform', 'grunt-jump', 'grunt-punch', 'grunt-dunk', 'grunt-charge', 'slam', 'dunked-on', 'change-back']) assert.equal(s.filter((k) => k === n).length, 1, n);
  assert.ok(s.filter((k) => k === 'dribble').length > 8 && !all.includes('movement/fall-in-pit'));
});

test('the star also grunts when he runs, dashes and is hit', () => {
  const w = setup('Seb', 60), all = hear(w, 300, (i) => ({ ult: i < 2, right: i > 47, dash: i > 47 && i < 50 }));
  assert.equal(all.filter((n) => n.endsWith('grunt-dash')).length, 1);
  assert.ok(all.filter((n) => n.endsWith('grunt-run')).length >= 2);
  const v = setup('Seb', 60); v.fighters[0].hoops = 400; hear(v, 2); const l = new Listener();
  l.hear(v, 0, () => 0); v.fighters[0].stun = 20; assert.ok(l.hear(v, 0, () => 0).some((h) => h.name.endsWith('grunt-hurt')));
});

test('the pen is heard, and the haze only by the one in it', () => {
  const go = (me: number) => hear(setup('Gio', 60), 720, (i) => ({ ult: i < 2, right: i > 24 && i < 60 }), me).filter((n) => n.includes('gio-pen')).map((n) => n.split('/').at(-1)!);
  const theirs = go(1), his = go(0), count = (all: string[], n: string) => all.filter((k) => k === n).length;
  for (const n of ['inhale', 'boost', 'passed', 'cough', 'clear']) assert.equal(count(theirs, n), 1, n);
  assert.equal(count(theirs, 'puff'), 3); assert.equal(count(theirs, 'haze'), 3);
  assert.ok(!his.includes('haze') && !his.includes('clear') && his.includes('cough'));
});
