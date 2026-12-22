import { ROSTER, type CharacterName } from './characters.ts';
import { START, groundAt } from './level.ts';
import { DT, NO_INPUT, type Input } from './physics.ts';
import { Music } from './music.ts';
import { Scene } from './scene.ts';
import { Party } from './party.ts';
import { cardUnder, moveToFree, type Direction } from './select.ts';
import { Speakers } from './speakers.ts';
import { createWorld, stepWorld } from './world.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const status = document.querySelector<HTMLElement>('#status')!;
const out = canvas.getContext('2d', { alpha: false })!;

// ---- Input ---------------------------------------------------------------

const KEYS: Record<string, keyof Input> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'punch', ShiftLeft: 'ult', ShiftRight: 'ult',
};
const CHOICE_KEYS: Record<string, Direction> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'up', KeyW: 'up',
};
const held = new Set<string>();
/** Pressed since the last step, so a tap shorter than one step still counts. */
const fresh = new Set<string>();
const hold = (code: string) => { held.add(code); fresh.add(code); };
const read = (): Input => {
  const input: Input = { ...NO_INPUT };
  for (const code of [...held, ...fresh]) input[KEYS[code]] = true;
  fresh.clear();
  return input;
};
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyH' && !e.repeat) boxes = !boxes;
  if (e.code === 'KeyN' && !e.repeat) speakers.toggle();
  if (e.code === 'KeyM') { if (!e.repeat) switchMusic(); return; }
  if (choosing) {
    const dir = CHOICE_KEYS[e.code];
    if (dir) move(dir);
    else if (e.code === 'Space' || e.code === 'Enter') { if (!e.repeat) begin(); }
    else return;
    e.preventDefault();
    return;
  }
  if (party) partyKey(e);
  else if (e.code === 'KeyR') restart();
  else if (e.code === 'Escape') { openSelect(); return; }
  if (!KEYS[e.code]) return;
  e.preventDefault();
  // Ignoring repeats keeps the Space that picked a racer from also making them punch.
  if (!e.repeat) hold(e.code);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());

const touch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', touch);
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-key]')) {
  const code = b.dataset.key!;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); hold(code); });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(end, () => held.delete(code));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
canvas.addEventListener('pointerdown', (e) => {
  if (choosing) {
    const i = cardUnder(e.offsetX * canvas.width / canvas.clientWidth, e.offsetY * canvas.height / canvas.clientHeight, scene.w, scene.h);
    if (i < 0) return;
    if (ROSTER[i] === racer) begin(); else choose(i);
  } else if (party) { if (party.lobby?.host && party.lobby.phase === 'over') party.send({ t: 'lobby' }); }
  else if (world.fighters[scene.me].finished) openSelect();
});

// ---- Music ---------------------------------------------------------------

const speakers = new Speakers();
const music = new Music(), musicButton = document.querySelector<HTMLButtonElement>('#music')!;
const showMusic = () => musicButton.setAttribute('aria-pressed', String(music.on));
function switchMusic() { music.toggle(); showMusic(); }
musicButton.addEventListener('pointerdown', (e) => e.preventDefault());   // keep the keys on the game
musicButton.addEventListener('click', switchMusic);
showMusic();

// ---- Game ----------------------------------------------------------------

const scene = new Scene();
let racer: CharacterName = ROSTER[0];
let world = createWorld([racer], false);
let boxes = false;
let choosing = true;
let racing: Party['race'] = null;
let started = false;
let time = 0;

// ---- Party ---------------------------------------------------------------
// Pages served by `npm run party` carry a version number. Without one, this is a solo game.

let endAsked = 0;
const party = document.body.dataset.party ? new Party(document.body.dataset.party, partyChanged) : null;

/** The lobby changed, or a race began or ended. */
function partyChanged() {
  if (!party) return;
  const { lobby, race } = party;
  if (race) {
    if (!choosing && race === racing) return;
    racing = race; choosing = false; endAsked = 0;
    held.clear(); fresh.clear();
    scene.me = race.me; world = race.view();
    show();
    status.textContent = 'The race is starting.';
  } else {
    choosing = true; racing = null;
    if (lobby) racer = lobby.me;
    // everyone who has joined waits in the street, you at the front
    scene.me = 0;
    world = createWorld([racer, ...(lobby?.racers ?? []).filter((r) => r !== racer)], false);
    show();
    status.textContent = notes().join('. ');
  }
  document.body.classList.toggle('choosing', choosing);
}

function partyKey(e: KeyboardEvent) {
  const l = party!.lobby;
  if (!l?.host || e.repeat) return;
  if (l.phase === 'over' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) party!.send({ t: 'lobby' });
  else if (e.code === 'Escape') {
    // twice, so one slip does not end everybody's race
    if (performance.now() - endAsked < 3000) party!.send({ t: 'lobby' }); else endAsked = performance.now();
  }
}

/** What the player should do next. */
function notes(): string[] {
  if (!party) return [touch ? 'Tap a racer, tap again to start' : 'Arrows to choose, Space to start'];
  const l = party.lobby;
  if (!l) return [party.trouble];
  if (!choosing) return [l.phase === 'over' ? (l.host ? (touch ? 'Tap for the lobby' : 'Space for the lobby') : 'Waiting for the host') : 'Waiting for the others'];
  const n = l.racers.length, crowd = `${n} ${n === 1 ? 'racer' : 'racers'} here`;
  if (l.phase !== 'lobby') return ['A race is on, you are in the next one'];
  return l.host ? [`Friends open ${l.address}`, `${crowd}, ${touch ? 'tap your racer' : 'Space'} to start`] : [`${crowd}, waiting for the host to start`];
}

function move(dir: Direction) {
  const i = ROSTER.indexOf(racer), to = moveToFree(i, dir, party?.lobby?.racers ?? []);
  if (to !== i) choose(to);
}

// ---- Solo ----------------------------------------------------------------

/** Cut to the world as it is now. */
function show() { scene.snap(world); speakers.reset(); }

function choose(i: number) {
  speakers.play('menu/move');
  if (party) { party.pick(ROSTER[i]); return; }
  racer = ROSTER[i];
  world.fighters[scene.me].character = racer;
  status.textContent = `${racer} selected.`;
}

function openSelect() {
  choosing = true;
  document.body.classList.add('choosing');
  held.clear(); fresh.clear();
  world = createWorld([racer], false);
  show();
  status.textContent = `Choose your racer. ${racer} selected.`;
}

function begin() {
  if (!party || party.lobby?.host) speakers.play('menu/start');
  if (party) { party.send({ t: 'start' }); return; }
  choosing = false;
  document.body.classList.remove('choosing');
  restart();
}

function restart() {
  world = createWorld([racer], true, Math.floor(Math.random() * 2 ** 31));
  const player = world.fighters[scene.me];
  time = 0; started = false; status.textContent = '';
  // Handy while building: open the page with ?x=3000 to start further along.
  const x = Number(new URLSearchParams(location.search).get('x'));
  if (x > 0) { player.x = Math.max(START.x, x); player.y = groundAt(player.x); }
  show();
}

/** Whole-number scaling keeps every art pixel the same size. */
function resize() {
  const ratio = devicePixelRatio || 1, w = innerWidth * ratio, h = innerHeight * ratio;
  const scale = Math.max(1, Math.floor(Math.min(w / 380, h / 236)));
  scene.resize(Math.ceil(w / scale), Math.ceil(h / scale));
  canvas.width = scene.w; canvas.height = scene.h;
  canvas.style.width = `${(scene.w * scale) / ratio}px`;
  canvas.style.height = `${(scene.h * scale) / ratio}px`;
  scene.snap(world);
}
addEventListener('resize', resize);
if (party) partyChanged(); else openSelect();
resize();

let last = performance.now(), owed = 0;
function loop(now: number) {
  owed = Math.min(owed + (now - last) / 1000, 0.1);
  last = now;
  while (owed >= DT) {
    owed -= DT;
    if (party) {
      const input = read();
      if (racing) {
        const m = racing.step(input), before = world.fighters[scene.me].finished;
        if (m) party.send(m);
        world = racing.view();
        const p = world.fighters[scene.me];
        if (p.finished && !before) status.textContent = `You finished in place ${p.place}.`;
      } else stepWorld(world, []);
      scene.update(world); speakers.follow(world, scene.me, racing?.count);
      continue;
    }
    const input = read(), player = world.fighters[scene.me], done = player.finished;
    if (Object.values(input).some(Boolean)) started = true;
    stepWorld(world, [input]);
    if (started && !player.finished) time += DT;
    if (player.finished && !done) status.textContent = `You reached the lodge in ${Math.floor(time)} seconds.`;
    scene.update(world); speakers.follow(world, scene.me);
  }
  scene.render(out, world, {
    time, started: started || !!party, touch, choosing, boxes, notes: notes(),
    party: party ? { taken: party.lobby?.racers ?? [], count: racing?.count ?? 0, notice: performance.now() - endAsked < 3000 && endAsked ? 'Esc again to end the race for everyone' : '' } : undefined,
  });
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
